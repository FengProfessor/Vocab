import { NextResponse } from 'next/server';
import {
  clientHint,
  requestCookie,
  sessionCookieName,
  SessionRequestError,
  SessionStoreUnavailableError,
  verifiedAppSession,
} from '@/lib/server-auth-session';
import { PRIVATE_SESSION_HEADERS, sessionErrorResponse } from '@/lib/session-response';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try {
    const session = await verifiedAppSession(req);
    if (!session) {
      const rawCookie = req.headers.get('cookie') ?? '';
      const name = sessionCookieName();
      if (rawCookie.includes(`${name}=`) && !requestCookie(req, name)) {
        console.warn('[AuthSession] rejected: malformed_or_duplicate_cookie', clientHint(req));
      }
    }
    return NextResponse.json({ session: session?.publicSession ?? null }, {
      status: session ? 200 : 401, headers: PRIVATE_SESSION_HEADERS,
    });
  } catch (error) {
    const category =
      error instanceof SessionRequestError
        ? error.status === 403
          ? 'forbidden_403'
          : 'unauthorized_401'
        : error instanceof SessionStoreUnavailableError
          ? 'store_unavailable'
          : 'unexpected_error';
    console.warn('[AuthSession] failed:', category, clientHint(req));
    return sessionErrorResponse(error) ?? NextResponse.json({ error: 'Authentication temporarily unavailable' }, {
      status: 503, headers: PRIVATE_SESSION_HEADERS,
    });
  }
}
