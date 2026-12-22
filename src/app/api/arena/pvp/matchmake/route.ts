import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse, unauthorized } from '@/lib/api-security';
import { cancelMatchmaking, matchmakePvP } from '@/lib/arena/arena-store';
import { clampDifficultyTier } from '@/lib/arena/difficulty-engine';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json().catch(() => ({}))) as {
      difficulty?: unknown;
      preferBot?: unknown;
      botTier?: unknown;
      elapsedWaitMs?: unknown;
    };

    const difficulty = clampDifficultyTier(body.difficulty);
    const preferBot = Boolean(body.preferBot);
    const botTier = body.botTier !== undefined ? clampDifficultyTier(body.botTier) : difficulty;
    const elapsedWaitMs = Math.max(0, Math.min(60_000, Number(body.elapsedWaitMs ?? 0)));

    const res = await matchmakePvP({
      userId: auth.userId,
      difficulty,
      preferBot,
      botTier,
      elapsedWaitMs,
    });

    return NextResponse.json({
      success: true,
      ...res,
    });
  } catch (err) {
    return safeErrorResponse(err, 'Không thể ghép trận PvP');
  }
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    await cancelMatchmaking(auth.userId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return safeErrorResponse(err, 'Không thể hủy tìm trận');
  }
}
