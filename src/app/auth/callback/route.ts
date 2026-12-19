import { NextResponse } from 'next/server';
import {
  appOrigin,
  clientHint,
  cookieHeader,
  createVerifiedAppSession,
  flowCookieName,
  requestCookie,
  serverAuthClient,
  SessionRequestError,
  SessionStoreUnavailableError,
} from '@/lib/server-auth-session';
import { consumeAuthFlow } from '@/lib/server-session-store';
import { safeInternalRedirect } from '@/lib/internal-redirect';
import { PRIVATE_SESSION_HEADERS, sessionErrorResponse } from '@/lib/session-response';
import { createServiceClient } from '@/lib/supabase-server';

export async function GET(req: Request) {
  const hint = clientHint(req);
  try {
    const origin = appOrigin(req);
    const url = new URL(req.url);
    const id = requestCookie(req, flowCookieName());
    const code = url.searchParams.get('code');
    const fail = (reason: string, errorCode = 'oauth_relogin') => {
      console.warn('[AuthCallback] rejected:', reason, hint);
      return NextResponse.redirect(new URL(`/auth?error=${encodeURIComponent(errorCode)}`, origin), {
        status: 303, headers: { ...PRIVATE_SESSION_HEADERS, 'Set-Cookie': cookieHeader(flowCookieName(), '', 0) },
      });
    };
    if (url.searchParams.has('error')) {
      if (id) await consumeAuthFlow(id).catch(() => null);
      const rawErr = (url.searchParams.get('error') ?? '').toLowerCase();
      const rawDesc = (url.searchParams.get('error_description') ?? '').toLowerCase();
      const mappedErr =
        rawErr === 'disallowed_useragent' || rawDesc.includes('disallowed_useragent')
          ? 'disallowed_useragent'
          : rawErr === 'access_denied'
            ? 'access_denied'
            : 'oauth_relogin';
      return fail('provider_error', mappedErr);
    }
    if (!id) return fail('missing_flow_cookie');
    if (req.headers.has('authorization')) return fail('unexpected_authorization');
    if (!code || code.length > 2048) return fail('invalid_code');
    const flow = await consumeAuthFlow(id);
    if (!flow) return fail('flow_not_found');
    const { data, error } = await serverAuthClient(flow.verifier).client.auth.exchangeCodeForSession(code);
    if (error || !data.session) return fail('code_exchange_failed');
    if (!data.session.user.email_confirmed_at) return fail('email_unconfirmed');
    if (flow.kind === 'signup') {
      // Confirmation verifies email only; registration never creates an application login.
      await createServiceClient().auth.admin.signOut(data.session.access_token, 'local');
      return NextResponse.redirect(new URL(safeInternalRedirect(flow.next, '/auth?confirmed=1'), origin), {
        status: 303, headers: { ...PRIVATE_SESSION_HEADERS, 'Set-Cookie': cookieHeader(flowCookieName(), '', 0) },
      });
    }
    const session = await createVerifiedAppSession(req, data.session);
    const response = NextResponse.redirect(new URL(safeInternalRedirect(flow.next, '/auth/complete'), origin), {
      status: 303, headers: PRIVATE_SESSION_HEADERS,
    });
    response.headers.append('Set-Cookie', session.setCookie);
    response.headers.append('Set-Cookie', cookieHeader(flowCookieName(), '', 0));
    return response;
  } catch (error) {
    const category =
      error instanceof SessionRequestError
        ? 'session_request_error'
        : error instanceof SessionStoreUnavailableError
          ? 'store_unavailable'
          : 'unexpected_error';
    console.warn('[AuthCallback] failed:', category, hint);
    if (error instanceof SessionStoreUnavailableError && (req.headers.get('accept') ?? '').includes('text/html')) {
      try {
        const origin = appOrigin(req);
        return NextResponse.redirect(new URL('/auth?error=auth_unavailable', origin), {
          status: 303, headers: { ...PRIVATE_SESSION_HEADERS, 'Set-Cookie': cookieHeader(flowCookieName(), '', 0) },
        });
      } catch { /* fall through to fail-closed JSON response */ }
    }
    return sessionErrorResponse(error) ?? NextResponse.json({ error: 'Authentication temporarily unavailable' }, {
      status: 503, headers: PRIVATE_SESSION_HEADERS,
    });
  }
}
