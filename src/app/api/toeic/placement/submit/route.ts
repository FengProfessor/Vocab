import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimitAsync,
  getRateLimitClientKey,
  rateLimitUnavailableResponse,
  tooManyRequests,
} from '@/lib/api-security';
import { gradePlacementSession } from '@/lib/toeic-placement-engine';
import { verifyPlacementToken } from '@/lib/toeic-placement-token';
import type {
  PlacementDailyMinutes,
  PlacementSubmitRequest,
} from '@/lib/toeic-placement-types';
import type { ToeicLearningTrack, ToeicTargetBand } from '@/lib/use-toeic-encyclopedia';
import type { ToeicOptionKey } from '@/types/toeic';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const VALID_ANSWERS = new Set(['A', 'B', 'C', 'D', 'SKIP']);
const VALID_BANDS = new Set<string>(['350', '450', '600', '730', '860', '990']);

function sanitizeAnswerMap(raw: unknown): Record<string, ToeicOptionKey | 'SKIP'> {
  const out: Record<string, ToeicOptionKey | 'SKIP'> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 40)) {
    const val = String(v ?? '').trim().toUpperCase();
    if (typeof k === 'string' && k.length <= 80 && VALID_ANSWERS.has(val)) {
      out[k] = val as ToeicOptionKey | 'SKIP';
    }
  }
  return out;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const rlKey = `toeic-placement-submit:${getRateLimitClientKey(req)}`;
    try {
      const allowed = await checkRateLimitAsync(rlKey, 20, 60_000);
      if (!allowed) return tooManyRequests(60);
    } catch (err) {
      const unavail = rateLimitUnavailableResponse(err);
      if (unavail) return unavail;
    }

    let body: Partial<PlacementSubmitRequest> = {};
    try {
      body = (await req.json()) as Partial<PlacementSubmitRequest>;
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
    }

    const tokenData = verifyPlacementToken(body.sessionToken);
    if (!tokenData || !tokenData.stage2Ids || !tokenData.route) {
      return NextResponse.json(
        { success: false, error: 'Phiên test chưa hoàn tất hoặc đã hết hạn. Vui lòng thử lại.' },
        { status: 401, headers: NO_STORE }
      );
    }

    const targetBand: ToeicTargetBand | undefined =
      typeof body.targetBand === 'string' && VALID_BANDS.has(body.targetBand)
        ? (body.targetBand as ToeicTargetBand)
        : undefined;
    const dailyMinutes: PlacementDailyMinutes =
      body.dailyMinutes === 15 || body.dailyMinutes === 30 || body.dailyMinutes === 45
        ? body.dailyMinutes
        : 30;
    const learningTrack: ToeicLearningTrack =
      body.learningTrack === 'four_skills' ? 'four_skills' : 'lr_only';

    const result = gradePlacementSession({
      mode: tokenData.mode,
      route: tokenData.route,
      stage1Ids: tokenData.stage1Ids,
      stage2Ids: tokenData.stage2Ids,
      stage1Answers: sanitizeAnswerMap(body.stage1Answers),
      stage2Answers: sanitizeAnswerMap(body.stage2Answers),
      excludeIds: tokenData.excludeIds || [],
      targetBand,
      dailyMinutes,
      learningTrack,
    });

    return NextResponse.json({ success: true, result }, { headers: NO_STORE });
  } catch (err) {
    console.error('[toeic/placement/submit] error:', err);
    return NextResponse.json(
      { success: false, error: 'Không thể chấm bài test đầu vào. Vui lòng thử lại.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
