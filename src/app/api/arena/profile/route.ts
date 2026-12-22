import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse, unauthorized } from '@/lib/api-security';
import { getArenaProfileSummary } from '@/lib/arena/arena-store';
import { getRankTier } from '@/lib/arena/scoring';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const summary = await getArenaProfileSummary(auth.userId);
    const rankTier = getRankTier(summary.profile.mmr);

    return NextResponse.json(
      {
        success: true,
        profile: summary.profile,
        rankTier,
        todayGamesPlayed: summary.todayGamesPlayed,
        fatigueMultiplier: summary.fatigueMultiplier,
        recentEvents: summary.recentEvents,
        modeBests: summary.modeBests,
        storageMode: summary.storageMode,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    return safeErrorResponse(err, 'Không tải được hồ sơ Arena');
  }
}
