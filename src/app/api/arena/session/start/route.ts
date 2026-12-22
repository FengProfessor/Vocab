import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, safeErrorResponse, unauthorized } from '@/lib/api-security';
import { startArenaSoloSession } from '@/lib/arena/arena-store';
import { clampDifficultyTier } from '@/lib/arena/difficulty-engine';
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
      mode?: unknown;
      difficulty?: unknown;
    };

    const mode = String(body.mode ?? '') as ArenaGameMode;
    if (!VALID_SOLO_MODES.has(mode)) {
      return NextResponse.json({ success: false, error: 'Chế độ chơi không hợp lệ' }, { status: 400 });
    }

    const difficulty = clampDifficultyTier(body.difficulty);
    const session = await startArenaSoloSession({
      userId: auth.userId,
      mode,
      difficulty,
    });

    return NextResponse.json({
      success: true,
      ...session,
    });
  } catch (err) {
    return safeErrorResponse(err, 'Không khởi tạo được phiên chơi');
  }
}
