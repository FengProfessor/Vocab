import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import type { WatchdogOverviewPayload } from '@/lib/health-watchdog';
import { loadWatchdogOverviewServer } from '@/lib/health-watchdog-server';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 30_000;
let cachedEntry: { data: WatchdogOverviewPayload; updatedAt: number } | null = null;
let inFlight: Promise<WatchdogOverviewPayload> | null = null;

export async function GET(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get('refresh') === '1';

    if (!forceRefresh && cachedEntry && Date.now() - cachedEntry.updatedAt < CACHE_TTL_MS) {
      return NextResponse.json(cachedEntry.data);
    }

    if (!inFlight) {
      inFlight = loadWatchdogOverviewServer(auth.supabase!)
        .then((payload) => {
          cachedEntry = { data: payload, updatedAt: Date.now() };
          return payload;
        })
        .finally(() => {
          inFlight = null;
        });
    }

    const data = await inFlight;
    return NextResponse.json(data);
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Không tải được dữ liệu sức khỏe web');
  }
}
