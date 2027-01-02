import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { applyWatchdogActionServer, invalidateWatchdogOverviewCache } from '@/lib/health-watchdog-server';

export const dynamic = 'force-dynamic';

const VALID_ACTIONS = new Set(['resolve', 'mute', 'reopen', 'repair']);

export async function POST(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
    }
    const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const fingerprint = typeof body.fingerprint === 'string' ? body.fingerprint.trim() : '';

    if (!VALID_ACTIONS.has(action) || !fingerprint) {
      return NextResponse.json({ success: false, error: 'Thiếu thao tác hoặc mã nhóm lỗi.' }, { status: 400 });
    }

    const probeOrigin =
      process.env.NODE_ENV === 'production'
        ? `http://127.0.0.1:${process.env.PORT || 3000}`
        : new URL(req.url).origin;

    const result = await applyWatchdogActionServer(
      auth.supabase!,
      action as 'resolve' | 'mute' | 'reopen' | 'repair',
      fingerprint,
      probeOrigin,
    );

    if (result.ok) {
      invalidateWatchdogOverviewCache();
    }

    return NextResponse.json({
      success: result.ok,
      tableReady: result.tableReady,
      message: result.message,
    });
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Chưa cập nhật được trạng thái sự cố');
  }
}
