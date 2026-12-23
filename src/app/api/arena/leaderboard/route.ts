import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse } from '@/lib/api-security';
import { queryArenaLeaderboard } from '@/lib/arena/arena-store';
import { isValidPeriod } from '@/lib/arena/periods';
import type { LeaderboardPeriod, LeaderboardScope, LeaderboardTrack } from '@/lib/arena/types';
import { createServiceClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req).catch(() => null);
    const sp = req.nextUrl.searchParams;

    const rawPeriod = sp.get('period');
    const period: LeaderboardPeriod = isValidPeriod(rawPeriod) ? rawPeriod : 'week';

    const rawScope = sp.get('scope');
    const scope: LeaderboardScope = rawScope === 'classroom' ? 'classroom' : 'global';

    const rawTrack = sp.get('track');
    const track: LeaderboardTrack =
      rawTrack === 'pvp' || rawTrack === 'solo' ? rawTrack : 'overall';

    const classroomId = sp.get('classroomId')?.trim() || null;
    const rawLimit = Number(sp.get('limit') ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.max(5, Math.min(100, Math.round(rawLimit))) : 50;

    if (scope === 'classroom') {
      if (!auth) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
      if (!classroomId) {
        return NextResponse.json({ success: false, error: 'Thiếu classroomId' }, { status: 400 });
      }
      const supabase = createServiceClient();
      const [{ data: cls }, { data: enr }] = await Promise.all([
        supabase
          .from('classrooms')
          .select('id, teacher_id')
          .eq('id', classroomId)
          .maybeSingle(),
        supabase
          .from('enrollments')
          .select('classroom_id')
          .eq('classroom_id', classroomId)
          .eq('student_id', auth.userId)
          .maybeSingle(),
      ]);

      if (!cls) {
        return NextResponse.json({ success: false, error: 'Không tìm thấy lớp học' }, { status: 404 });
      }

      if (cls.teacher_id !== auth.userId && !enr) {
        return NextResponse.json({ success: false, error: 'Bạn chưa tham gia lớp này' }, { status: 403 });
      }
    }

    const result = await queryArenaLeaderboard({
      period,
      scope,
      classroomId,
      track,
      limit,
      currentUserId: auth?.userId ?? null,
    });

    const cacheControl =
      !auth && scope === 'global'
        ? 'public, max-age=10, s-maxage=20, stale-while-revalidate=60'
        : 'private, no-store';

    return NextResponse.json(result, {
      headers: { 'Cache-Control': cacheControl },
    });
  } catch (err) {
    return safeErrorResponse(err, 'Không tải được bảng xếp hạng Arena');
  }
}
