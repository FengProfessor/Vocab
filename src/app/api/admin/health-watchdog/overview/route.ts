import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { getWatchdogOverviewCachedServer } from '@/lib/health-watchdog-server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get('refresh') === '1';

    const data = await getWatchdogOverviewCachedServer(auth.supabase!, { forceRefresh });
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Không tải được dữ liệu sức khỏe web');
  }
}
