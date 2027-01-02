import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimitAsync,
  getRateLimitClientKey,
  rateLimitUnavailableResponse,
  tooManyRequests,
} from '@/lib/api-security';
import { computeStage1Route, sampleStage2 } from '@/lib/toeic-placement-engine';
import { signPlacementToken, verifyPlacementToken } from '@/lib/toeic-placement-token';
import type { PlacementStage2Request } from '@/lib/toeic-placement-types';
import type { ToeicOptionKey } from '@/types/toeic';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const VALID_ANSWERS = new Set(['A', 'B', 'C', 'D', 'SKIP']);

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
    const rlKey = `toeic-placement-stage2:${getRateLimitClientKey(req)}`;
    try {
      const allowed = await checkRateLimitAsync(rlKey, 25, 60_000);
      if (!allowed) return tooManyRequests(60);
    } catch (err) {
      const unavail = rateLimitUnavailableResponse(err);
      if (unavail) return unavail;
    }

    let body: Partial<PlacementStage2Request> = {};
    try {
      body = (await req.json()) as Partial<PlacementStage2Request>;
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
    }

    const tokenData = verifyPlacementToken(body.sessionToken);
    if (!tokenData) {
      return NextResponse.json(
        { success: false, error: 'Phiên test không hợp lệ hoặc đã hết hạn. Vui lòng bắt đầu lại.' },
        { status: 401, headers: NO_STORE }
      );
    }

    const stage1Answers = sanitizeAnswerMap(body.stage1Answers);
    const routing = computeStage1Route(tokenData.stage1Ids, stage1Answers);

    const exclude = Array.from(
      new Set([...(tokenData.excludeIds || []), ...tokenData.stage1Ids])
    );
    const { itemIds, groups } = sampleStage2(
      tokenData.mode,
      routing.route,
      exclude,
      tokenData.stage1Ids.length + 1
    );

    const updatedToken = signPlacementToken({
      ...tokenData,
      route: routing.route,
      stage2Ids: itemIds,
      issuedAt: Date.now(),
    });

    return NextResponse.json(
      {
        success: true,
        sessionToken: updatedToken,
        route: routing.route,
        routeLabelVi: routing.routeLabelVi,
        routeReasonVi: routing.routeReasonVi,
        stage1Summary: routing.summary,
        stage2Groups: groups,
        stage2QuestionCount: itemIds.length,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error('[toeic/placement/stage2] error:', err);
    return NextResponse.json(
      { success: false, error: 'Không thể tạo giai đoạn 2. Vui lòng thử lại.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
