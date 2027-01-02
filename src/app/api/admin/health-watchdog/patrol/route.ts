import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { runWatchdogPatrolServer } from '@/lib/health-watchdog-server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    const requestOrigin = new URL(req.url).origin;
    const probeOrigin =
      process.env.NODE_ENV === 'production'
        ? `http://127.0.0.1:${process.env.PORT || 3000}`
        : requestOrigin;

    const overview = await runWatchdogPatrolServer(auth.supabase!, { probeOrigin });
    return NextResponse.json(
      {
        ...overview,
        message: 'Đã quét xong các trang chính, phòng thi và dữ liệu hệ thống.',
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Chưa hoàn tất lượt quét kiểm tra');
  }
}
