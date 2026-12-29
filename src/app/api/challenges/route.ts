import { sessionErrorResponse } from '@/lib/session-response';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthUser, unauthorized, forbidden, safeErrorResponse } from '@/lib/api-security';
import { slugify } from '@/lib/challenge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CHALLENGE_MISSING_BACKOFF_MS = 60 * 60 * 1000;
const CHALLENGE_CACHE_TTL_MS = 20_000;
const PUBLIC_CHALLENGE_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=120',
};
let challengeTableMissingUntil = 0;
const challengesCache = new Map<string, { challenges: unknown[]; expiresAt: number }>();
const challengesInflight = new Map<string, Promise<unknown[]>>();

function isMissingChallengeTableError(error: { code?: string | null; message?: string | null } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST205' || /Could not find the table/i.test(error.message ?? '');
}

async function fetchChallengesRows(status: string | null, includeAll: boolean): Promise<unknown[]> {
  const supabase = createServiceClient();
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
      return [];
    }
    throw error;
  }

  return (data || []).map((c: Record<string, unknown> & { challenge_participants?: { count?: number }[] }) => ({
    ...c,
    participant_count: c.challenge_participants?.[0]?.count ?? 0,
  }));
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get('status');
    const includeAll = url.searchParams.get('includeAll') === '1';
    const cacheHeaders = includeAll ? undefined : { headers: PUBLIC_CHALLENGE_CACHE_HEADERS };

    if (Date.now() < challengeTableMissingUntil) {
      return NextResponse.json({ success: true, challenges: [] }, cacheHeaders);
    }

    if (includeAll) {
      const challenges = await fetchChallengesRows(status, true);
      return NextResponse.json({ success: true, challenges }, cacheHeaders);
    }

    const cacheKey = `status:${status ?? '__non_draft__'}`;
    const hit = challengesCache.get(cacheKey);
    if (hit && Date.now() < hit.expiresAt) {
      return NextResponse.json({ success: true, challenges: hit.challenges }, cacheHeaders);
    }

    let pending = challengesInflight.get(cacheKey);
    if (!pending) {
      pending = fetchChallengesRows(status, false)
        .then((challenges) => {
          if (Date.now() >= challengeTableMissingUntil) {
            if (challengesCache.size >= 32) challengesCache.clear();
            challengesCache.set(cacheKey, { challenges, expiresAt: Date.now() + CHALLENGE_CACHE_TTL_MS });
          }
          return challenges;
        })
        .finally(() => {
          challengesInflight.delete(cacheKey);
        });
      challengesInflight.set(cacheKey, pending);
    }

    const challenges = await pending;
    return NextResponse.json({ success: true, challenges }, cacheHeaders);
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

    challengesCache.clear();
    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Lỗi khi tạo challenge');
  }
}
