import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  assertAppRequest,
  clientHint,
  createVerifiedAppSession,
  serverAuthClient,
  SessionRequestError,
  SessionStoreUnavailableError,
} from '@/lib/server-auth-session';
import { PRIVATE_SESSION_HEADERS, sessionErrorResponse } from '@/lib/session-response';
import { checkRateLimitAsync, getClientIp, rateLimitUnavailableResponse } from '@/lib/api-security';

export async function POST(req: Request) {
  const hint = clientHint(req);
  try {
    assertAppRequest(req);
    const ipDigest = createHash('sha256').update(getClientIp(req)).digest('base64url');
    const body: unknown = await req.json();
    if (!body || typeof body !== 'object' || !('email' in body) || !('password' in body) ||
        typeof body.email !== 'string' || typeof body.password !== 'string' ||
        body.email.length > 254 || body.password.length > 1024) {
      const limit = await checkRateLimitAsync(`auth-login:${ipDigest}`, 360, 60_000);
      if (!limit.allowed) {
        console.warn('[AuthLogin] rejected: ip_rate_limited', hint);
        return NextResponse.json({ error: 'Thử lại sau một phút.' }, {
          status: 429, headers: PRIVATE_SESSION_HEADERS,
        });
      }
      return NextResponse.json({ error: 'Email hoặc mật khẩu không hợp lệ.' }, { status: 400, headers: PRIVATE_SESSION_HEADERS });
    }
    const normalizedEmail = body.email.trim().toLowerCase();
    if (!normalizedEmail) {
      return NextResponse.json({ error: 'Email hoặc mật khẩu không hợp lệ.' }, { status: 400, headers: PRIVATE_SESSION_HEADERS });
    }
    const emailDigest = createHash('sha256').update(normalizedEmail).digest('base64url');
    const [limit, accountLimit] = await Promise.all([
      checkRateLimitAsync(`auth-login:${ipDigest}`, 360, 60_000),
      checkRateLimitAsync(`auth-login-acct:${emailDigest}`, 10, 60_000),
    ]);
    if (!limit.allowed) {
      console.warn('[AuthLogin] rejected: ip_rate_limited', hint);
      return NextResponse.json({ error: 'Thử lại sau một phút.' }, {
        status: 429, headers: PRIVATE_SESSION_HEADERS,
      });
    }
    if (!accountLimit.allowed) {
      console.warn('[AuthLogin] rejected: acct_rate_limited', hint);
      return NextResponse.json({ error: 'Thử lại sau một phút.' }, {
        status: 429, headers: PRIVATE_SESSION_HEADERS,
      });
    }
    const { data, error } = await serverAuthClient().client.auth.signInWithPassword({
      email: body.email.trim(), password: body.password,
    });
    if (error || !data.session) {
      const isProviderOutage =
        error !== null &&
        (error.name === 'AuthRetryableFetchError' ||
          error.status === 0 ||
          (typeof error.status === 'number' && error.status >= 500));
      console.warn('[AuthLogin] rejected:', isProviderOutage ? 'provider_5xx' : 'invalid_credentials', hint);
      if (isProviderOutage) {
        return NextResponse.json({ error: 'Authentication temporarily unavailable' }, {
          status: 503, headers: PRIVATE_SESSION_HEADERS,
        });
      }
      return NextResponse.json({ error: 'Email hoặc mật khẩu không đúng, hoặc email chưa xác minh.' }, {
        status: 401, headers: PRIVATE_SESSION_HEADERS,
      });
    }
    const session = await createVerifiedAppSession(req, data.session);
    return NextResponse.json({ session: session.publicSession }, {
      headers: { ...PRIVATE_SESSION_HEADERS, 'Set-Cookie': session.setCookie },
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
    console.warn('[AuthLogin] failed:', category, hint);
    return sessionErrorResponse(error) ?? rateLimitUnavailableResponse(error) ??
      NextResponse.json({ error: 'Authentication temporarily unavailable' }, { status: 503, headers: PRIVATE_SESSION_HEADERS });
  }
}
