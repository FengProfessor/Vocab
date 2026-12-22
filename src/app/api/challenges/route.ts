import { sessionErrorResponse } from '@/lib/session-response';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthUser, unauthorized, forbidden, safeErrorResponse } from '@/lib/api-security';
import { slugify } from '@/lib/challenge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CHALLENGE_MISSING_BACKOFF_MS = 60 * 60 * 1000;
let challengeTableMissingUntil = 0;

function isMissingChallengeTableError(error: { code?: string | null; message?: string | null } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST205' || /Could not find the table/i.test(error.message ?? '');
}

export async function GET(req: NextRequest) {
  try {
    if (Date.now() < challengeTableMissingUntil) {
      return NextResponse.json({ success: true, challenges: [] });
    }
    const supabase = createServiceClient();
    const url = new URL(req.url);
    const status = url.searchParams.get('status');
    const includeAll = url.searchParams.get('includeAll') === '1';

    let query = supabase.from('challenges').select('*, challenge_participants(count)');
    if (status) {
      query = query.eq('status', status);
    } else if (!includeAll) {
      query = query.neq('status', 'draft');
    }

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) {
      if (isMissingChallengeTableError(error)) {
        challengeTableMissingUntil = Date.now() + CHALLENGE_MISSING_BACKOFF_MS;
        console.info('[Challenges] challenge tables absent; suppressing lookup for 1h');
        return NextResponse.json({ success: true, challenges: [] });
      }
      throw error;
    }

    // Transform participant count for frontend
    const challenges = (data || []).map((c: Record<string, unknown> & { challenge_participants?: { count?: number }[] }) => ({
      ...c,
      participant_count: c.challenge_participants?.[0]?.count ?? 0,
    }));

    return NextResponse.json({ success: true, challenges });
  } catch (error) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Lỗi khi tải danh sách challenge');
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) return unauthorized();
    const user = { id: authUser.userId };

    const supabase = createServiceClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'teacher') {
      return forbidden('Teacher access required');
    }

    const body = await req.json();
    const slug = slugify(body.name);

    const { data, error } = await supabase
      .from('challenges')
      .insert({ ...body, slug })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Lỗi khi tạo challenge');
  }
}
