import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import {
  checkRateLimitAsync,
  getClientIp,
  getRateLimitClientKey,
  rateLimitUnavailableResponse,
  tooManyRequests,
} from '@/lib/api-security';
import { hashIpForSession } from '@/lib/toeic-anti-scraping';
import { sampleStage1 } from '@/lib/toeic-placement-engine';
import { signPlacementToken } from '@/lib/toeic-placement-token';
import type { PlacementMode, PlacementStartRequest } from '@/lib/toeic-placement-types';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const rlKey = `toeic-placement-start:${getRateLimitClientKey(req)}`;
    try {
      const allowed = await checkRateLimitAsync(rlKey, 20, 60_000);
      if (!allowed) return tooManyRequests(60);
    } catch (err) {
      const unavail = rateLimitUnavailableResponse(err);
      if (unavail) return unavail;
    }

    let body: Partial<PlacementStartRequest> = {};
    try {
      body = (await req.json()) as Partial<PlacementStartRequest>;
    } catch {
      body = {};
    }

    const mode: PlacementMode = body.mode === 'reading_only' ? 'reading_only' : 'lr';
    const excludeIds = Array.isArray(body.excludeIds)
      ? body.excludeIds.filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(-60)
      : [];

    const { itemIds, groups, stats } = sampleStage1(mode, excludeIds);
    const sid = randomBytes(12).toString('hex');
    const ipHash = hashIpForSession(getClientIp(req));

    const sessionToken = signPlacementToken({
      v: 1,
      sid,
      ipHash,
      mode,
      stage1Ids: itemIds,
      excludeIds,
      issuedAt: Date.now(),
    });

    return NextResponse.json(
      {
        success: true,
        sessionToken,
        mode,
        corpusStats: stats,
        stage1Groups: groups,
        stage1QuestionCount: itemIds.length,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error('[toeic/placement/start] error:', err);
    return NextResponse.json(
      { success: false, error: 'Không thể khởi tạo bài test đầu vào. Vui lòng thử lại.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
