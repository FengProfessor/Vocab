import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { checkRateLimitAsync, getAuthUser, getClientIp, safeErrorResponse } from '@/lib/api-security';
import { isWatchdogNoiseEvent } from '@/lib/health-watchdog';
import { invalidateWatchdogOverviewCache, recordWatchdogEventServer } from '@/lib/health-watchdog-server';
import { sessionErrorResponse } from '@/lib/session-response';

const ALLOWED_KINDS = new Set([
  'ui_crash',
  'chunk_load',
  'audio_error',
  'network_timeout',
  'server_500',
  'client_error',
]);

/**
 * POST /api/watchdog/ingest
 * Lightweight client error telemetry endpoint for LingoPro Health Watchdog.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (req.headers.get('x-lingopro-request') !== '1') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`watchdog-ingest:${ip}`, 30, 60_000);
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
    const rawKind = typeof body.kind === 'string' ? body.kind.trim().toLowerCase() : 'client_error';
    const kind = ALLOWED_KINDS.has(rawKind) ? rawKind : 'client_error';
    const rawMessage = typeof body.rawMessage === 'string' ? body.rawMessage.slice(0, 400) : '';
    const stack = typeof body.stack === 'string' ? body.stack.slice(0, 800) : '';
    const screenPath = typeof body.screenPath === 'string' ? body.screenPath.slice(0, 140) : '';
    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.slice(0, 200) : '';
    const userAgent = req.headers.get('user-agent') || '';

    if (isWatchdogNoiseEvent(rawMessage, stack, `${screenPath} ${endpoint}`, userAgent)) {
      return NextResponse.json({ success: true, ignored: true });
    }

    const auth = await getAuthUser(req, { allowShortCache: true }).catch(() => null);
    const supabase = createServiceClient();

    // Never trust client-supplied roles; derive role strictly from authenticated profile row.
    let role: string = 'guest';
    let actorLabel: string | null = null;
    if (auth?.userId) {
      role = 'student';
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', auth.userId)
        .maybeSingle();
      if (profile?.role === 'admin' || profile?.role === 'teacher' || profile?.role === 'student') {
        role = profile.role;
      }
      if (typeof profile?.full_name === 'string' && profile.full_name.trim()) {
        actorLabel = profile.full_name.trim().slice(0, 48);
      }
    }

    const result = await recordWatchdogEventServer(supabase, {
      kind,
      role,
      actorId: auth?.userId ?? null,
      actorLabel,
      screenPath,
      endpoint,
      method: typeof body.method === 'string' ? body.method.slice(0, 12) : '',
      statusCode: typeof body.statusCode === 'number' ? body.statusCode : 0,
      errorCode: typeof body.errorCode === 'string' ? body.errorCode.slice(0, 64) : '',
      lastActionLabel: typeof body.lastActionLabel === 'string' ? body.lastActionLabel.slice(0, 64) : '',
      rawMessage,
      stack,
      userAgent,
    });

    if (result.ok) {
      invalidateWatchdogOverviewCache();
    }

    return NextResponse.json({
      success: true,
      recorded: result.ok,
      tableReady: result.tableReady,
    });
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Internal Server Error');
  }
}
