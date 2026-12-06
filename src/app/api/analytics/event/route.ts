import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { checkRateLimitAsync, getAuthUser, safeErrorResponse } from '@/lib/api-security';
import { EVENT_TYPE_SET, FEATURE_KEY_SET } from '@/lib/feature-analytics';
import { sessionErrorResponse } from '@/lib/session-response';

const MODE_RE = /^[a-zA-Z0-9_:,.-]{1,64}$/;
const SESSION_RE = /^[a-zA-Z0-9_-]{4,64}$/;

/**
 * POST /api/analytics/event
 * Lightweight first-party feature-usage ingestion endpoint.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (req.headers.get('x-lingopro-request') !== '1') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const rl = await checkRateLimitAsync(`analytics-event:${ip}`, 90, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetIn / 1000)) } },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 });
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
    }

    const body = rawBody as Record<string, unknown>;
    const feature = typeof body.feature === 'string' ? body.feature.trim() : '';
    const eventType = typeof body.eventType === 'string' ? body.eventType.trim() : '';
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const rawMode = typeof body.mode === 'string' ? body.mode.trim() : '';
    const rawPath = typeof body.path === 'string' ? body.path.trim() : '';

    if (!FEATURE_KEY_SET.has(feature) || !EVENT_TYPE_SET.has(eventType)) {
      return NextResponse.json({ success: false, error: 'Invalid feature or eventType' }, { status: 400 });
    }

    if (!SESSION_RE.test(sessionId)) {
      return NextResponse.json({ success: false, error: 'Invalid sessionId' }, { status: 400 });
    }

    const mode = rawMode && MODE_RE.test(rawMode) ? rawMode : null;
    const path = rawPath.startsWith('/') && rawPath.length <= 120 ? rawPath : null;

    let meta: Record<string, unknown> = {};
    if (body.meta && typeof body.meta === 'object' && !Array.isArray(body.meta)) {
      const serialized = JSON.stringify(body.meta);
      if (serialized.length <= 512) {
        meta = body.meta as Record<string, unknown>;
      }
    }

    const auth = await getAuthUser(req, { allowShortCache: true }).catch(() => null);
    const supabase = createServiceClient();

    const { error } = await supabase.from('feature_usage_events').insert({
      user_id: auth?.userId ?? null,
      session_id: sessionId,
      feature,
      event_type: eventType,
      mode,
      path,
      meta,
    });

    if (error) {
      return NextResponse.json({ success: false, error: 'Storage failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Internal Server Error');
  }
}
