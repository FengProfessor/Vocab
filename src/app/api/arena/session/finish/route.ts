import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse, unauthorized } from '@/lib/api-security';
import { finishArenaSoloSession } from '@/lib/arena/arena-store';
import { clampDifficultyTier } from '@/lib/arena/difficulty-engine';
import { getRankTier, validateAntiCheat } from '@/lib/arena/scoring';
import type { ArenaGameMode } from '@/lib/arena/types';

export const dynamic = 'force-dynamic';

const VALID_SOLO_MODES = new Set<ArenaGameMode>([
  'wordcrush_solo',
  'sprint',
  'memory',
  'scramble',
  'detective',
  'grammar',
  'sentence',
  'word_chain',
  'synonym_clash',
  'audio_blitz',
]);

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: unknown;
      mode?: unknown;
      difficulty?: unknown;
      rawScore?: unknown;
      accuracy?: unknown;
      bestCombo?: unknown;
      durationMs?: unknown;
      attempts?: unknown;
    };

    const sessionId = typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim()
      : 'direct';
    const mode = String(body.mode ?? '') as ArenaGameMode;
    if (!VALID_SOLO_MODES.has(mode)) {
      return NextResponse.json({ success: false, error: 'Chế độ chơi không hợp lệ' }, { status: 400 });
    }

    const difficulty = clampDifficultyTier(body.difficulty);
    const rawScore = Number(body.rawScore ?? 0);
    const accuracy = Number(body.accuracy ?? 0);
    const bestCombo = Math.max(0, Math.min(100, Math.round(Number(body.bestCombo ?? 0))));
    const durationMs = Number(body.durationMs ?? 0);
    const attempts = Number(body.attempts ?? 1);

    const check = validateAntiCheat({
      mode,
      difficulty,
      rawScore,
      accuracy,
      durationMs,
      attempts,
    });
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.reason }, { status: 400 });
    }

    const result = await finishArenaSoloSession({
      userId: auth.userId,
      sessionId,
      mode,
      difficulty,
      rawScore,
      accuracy,
      bestCombo,
      durationMs,
    });

    return NextResponse.json({
      success: true,
      breakdown: result.breakdown,
      profile: result.profile,
      rankTier: getRankTier(result.profile.mmr),
      dailyGamesUsed: result.todayGamesPlayed,
      storageMode: result.storageMode,
    });
  } catch (err) {
    return safeErrorResponse(err, 'Không ghi nhận được kết quả phiên chơi');
  }
}
