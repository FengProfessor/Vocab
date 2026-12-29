import { NextResponse } from 'next/server';
import {
  clientHint,
  cookieHeader,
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
      const hadSessionCookie = rawCookie
        .split(';')
        .some((v) => v.trim().startsWith(`${name}=`));
      if (hadSessionCookie && !requestCookie(req, name)) {
        console.warn('[AuthSession] rejected: malformed_or_duplicate_cookie', clientHint(req));
      }
      const headers: Record<string, string> = {
        ...PRIVATE_SESSION_HEADERS,
        ...(hadSessionCookie ? { 'Set-Cookie': cookieHeader(name, '', 0) } : {}),
      };
      return NextResponse.json({ session: null }, { status: 401, headers });
    }
    return NextResponse.json({ session: session.publicSession }, {
      status: 200, headers: PRIVATE_SESSION_HEADERS,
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
