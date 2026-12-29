import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamily, setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { createClient, type Session, type User } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase-server';
import type { AppSession, AppUser } from '@/lib/app-session-types';
import {
  acquireSessionLease, createSessionVault, readSessionVault, releaseSessionLease,
  replaceSessionVault, revokeSessionVault, SessionStoreUnavailableError,
  SESSION_LIFETIME_MS, type SessionVault, type StoredSession,
} from '@/lib/server-session-store';

if (typeof window === 'undefined') {
  try {
    setDefaultResultOrder('ipv4first');
    if (typeof setDefaultAutoSelectFamily === 'function') {
      setDefaultAutoSelectFamily(true);
    }
    if (typeof setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
      setDefaultAutoSelectFamilyAttemptTimeout(1500);
    }
  } catch {
    // Ignore in restricted test runtimes
  }
}

export { SessionStoreUnavailableError };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY_RE = /^[A-Za-z0-9_-]{43}$/;

export class SessionRequestError extends Error {
  constructor(public readonly status: 401 | 403) {
    super(status === 403 ? 'Forbidden' : 'Unauthorized');
    this.name = 'SessionRequestError';
  }
}

export function sessionCookieName() {
  return process.env.NODE_ENV === 'production' ? '__Host-lingopro-session' : 'lingopro-session-dev';
}
export function flowCookieName() {
  return process.env.NODE_ENV === 'production' ? '__Host-lingopro-auth-flow' : 'lingopro-auth-flow-dev';
}

/** Duplicate cookie names are ambiguous; never guess which identity was intended. */
export function requestCookie(req: Request, name: string): string | null {
  const values = (req.headers.get('cookie') ?? '').split(';')
    .map(value => value.trim()).filter(value => value.startsWith(`${name}=`));
  if (values.length !== 1) return null;
  const value = values[0].slice(name.length + 1);
  return KEY_RE.test(value) ? value : null;
}

export function cookieHeader(name: string, value: string, maxAge: number): string {
  const safeAge = Math.max(0, Math.floor(maxAge));
  const expires = safeAge > 0
    ? ` Expires=${new Date(Date.now() + safeAge * 1000).toUTCString()};`
    : ' Expires=Thu, 01 Jan 1970 00:00:00 GMT;';
  return `${name}=${value};${expires} Path=/; HttpOnly; SameSite=Lax; Max-Age=${safeAge}` +
    (process.env.NODE_ENV === 'production' ? '; Secure' : '');
}

export function clientHint(req: Request): string {
  const ua = req.headers.get('user-agent') ?? '';
  if (!ua) return 'unknown';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    if (/Zalo|FBAN|FBAV|FB_IAB|FBIOS|Instagram|\bLine\/|TikTok|BytedanceWebview|GSA\//i.test(ua)) return 'ios_inapp';
    if (/CriOS/i.test(ua)) return 'ios_chrome';
    if (/FxiOS|OPiOS|EdgiOS/i.test(ua)) return 'ios_alt';
    if (/Safari/i.test(ua)) return 'ios_safari';
    return 'ios_standalone_or_webview';
  }
  if (/Android/i.test(ua)) {
    if (/Zalo|FBAN|FBAV|Instagram|\bLine\/|TikTok|; wv\)/i.test(ua)) return 'android_inapp';
    return 'android_browser';
  }
  return 'desktop';
}

export function appOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://lingopro.online' : 'http://localhost:3000');
  const hint = clientHint(req);
  try {
    const allowed = new URL(configured).origin;
    const production = process.env.NODE_ENV === 'production';
    const requestUrl = new URL(req.url);
    const host = req.headers.get('host');
    // Next standalone có thể dùng hostname nội bộ trong req.url. Chỉ nhận public
    // Host thuộc allowlist; không tin X-Forwarded-Host hoặc nới CSRF theo proxy.
    if (production && host !== null && !/^[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(host)) {
      console.warn('[AuthRequest] rejected: invalid_host', hint);
      throw new SessionRequestError(403);
    }
    const actual = production && host !== null ? new URL(`https://${host}`).origin : requestUrl.origin;
    const origins = production
      ? [allowed, 'https://lingopro.online', 'https://www.lingopro.online'] : [allowed];
    if (!origins.includes(actual) || (production && requestUrl.protocol !== 'https:')) {
      console.warn('[AuthRequest] rejected: disallowed_origin_or_proto', hint);
      throw new SessionRequestError(403);
    }
    return actual;
  } catch (err) {
    if (err instanceof SessionRequestError) throw err;
    console.warn('[AuthRequest] rejected: app_origin_error', hint);
    throw new SessionRequestError(403);
  }
}

/** CSRF applies to login and every cookie-auth request, including legacy mutating GETs. */
export function assertAppRequest(req: Request, requireOrigin = true): void {
  const hint = clientHint(req);
  if (req.headers.has('authorization')) {
    console.warn('[AuthRequest] rejected: unexpected_auth_header', hint);
    throw new SessionRequestError(403);
  }
  const expected = appOrigin(req);
  const origin = req.headers.get('origin');
  if (requireOrigin && origin !== expected) {
    console.warn('[AuthRequest] rejected:', origin === null ? 'origin_missing' : 'origin_mismatch', hint);
    throw new SessionRequestError(403);
  }
  if (origin !== null && origin !== expected) {
    console.warn('[AuthRequest] rejected: origin_mismatch', hint);
    throw new SessionRequestError(403);
  }
  if (req.headers.get('x-lingopro-request') !== '1') {
    console.warn('[AuthRequest] rejected: missing_x_header', hint);
    throw new SessionRequestError(403);
  }
  const site = req.headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin') {
    console.warn('[AuthRequest] rejected: invalid_fetch_site', hint);
    throw new SessionRequestError(403);
  }
}

/** Server public Auth client. Custom PKCE storage only holds a verifier in this request. */
export function serverAuthClient(verifier?: string) {
  if (typeof window !== 'undefined') throw new SessionStoreUnavailableError();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new SessionStoreUnavailableError();
  let storedVerifier = verifier ?? null;
  const storage = {
    getItem: (name: string) => name.endsWith('-code-verifier') ? storedVerifier : null,
    setItem: (name: string, value: string) => { if (name.endsWith('-code-verifier')) storedVerifier = value; },
    removeItem: (name: string) => { if (name.endsWith('-code-verifier')) storedVerifier = null; },
  };
  const deadline = Date.now() + 20_000;
  const client = createClient(url, key, {
    auth: {
      flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
      storage, storageKey: 'lingopro-server-auth',
    },
    global: {
      fetch: async (input, init) => {
        const method = (init?.method ?? 'GET').toUpperCase();
        const targetUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const isReadOnly = method === 'GET' || method === 'HEAD';
        const isPasswordGrant = method === 'POST' && targetUrl.includes('grant_type=password');
        const canRetry = isReadOnly || isPasswordGrant;
        for (let attempt = 0; attempt < (canRetry ? 2 : 1); attempt++) {
          const remaining = deadline - Date.now();
          if (remaining <= 0) {
            throw new DOMException('Auth request deadline exceeded', 'TimeoutError');
          }
          const attemptTimeout = isReadOnly ? (attempt === 0 ? 7_500 : 8_500) : isPasswordGrant ? 9_500 : 12_000;
          try {
            return await fetch(input, {
              ...init,
              signal: AbortSignal.timeout(Math.min(attemptTimeout, remaining)),
              cache: 'no-store',
            });
          } catch (err) {
            if (!canRetry || attempt > 0 || deadline - Date.now() <= 1_000) throw err;
            await new Promise((resolve) => setTimeout(resolve, 150));
          }
        }
        throw new DOMException('Auth request deadline exceeded', 'TimeoutError');
      },
    },
  });
  return { client, verifier: () => storedVerifier };
}

/** Read provider session_id only after Auth has verified the JWT/user. */
export function providerSessionId(accessToken: string): string {
  try {
    const claims: unknown = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'));
    if (claims && typeof claims === 'object' && 'session_id' in claims &&
        typeof claims.session_id === 'string' && UUID_RE.test(claims.session_id)) return claims.session_id;
  } catch { /* Fail closed without logging JWT. */ }
  throw new SessionRequestError(401);
}

async function checkProviderSessionActive(providerSessionUuid: string, userId: string): Promise<{
  data: unknown;
  error: unknown;
}> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await createServiceClient().rpc('is_app_auth_session_active', {
        p_session_id: providerSessionUuid,
        p_user_id: userId,
      });
      if (!res.error && typeof res.data === 'boolean') return res;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        continue;
      }
      return res;
    } catch (err) {
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        continue;
      }
      return { data: null, error: err };
    }
  }
  return { data: null, error: new Error('session_state_retry_exhausted') };
}

class AccessTokenRefreshRequiredError extends Error {
  constructor() {
    super('Access token refresh required');
    this.name = 'AccessTokenRefreshRequiredError';
  }
}

export async function verifiedProviderUser(
  vault: Pick<SessionVault, 'accessToken' | 'userId' | 'providerSessionId'>,
  options?: { allowRefreshOnJwt401?: boolean },
): Promise<User> {
  const [{ data, error }, { data: active, error: stateError }] = await Promise.all([
    serverAuthClient().client.auth.getUser(vault.accessToken),
    checkProviderSessionActive(vault.providerSessionId, vault.userId),
  ]);
  if (typeof active === 'boolean' && !active) {
    console.warn('[AuthSession] provider_check: session_inactive');
    throw new SessionRequestError(401);
  }
  if (error) {
    if (error.status === 401 || error.status === 403 || error.status === 400) {
      if (options?.allowRefreshOnJwt401 && active === true) {
        throw new AccessTokenRefreshRequiredError();
      }
      console.warn('[AuthSession] provider_check: provider_auth_401');
      throw new SessionRequestError(401);
    }
    console.warn('[AuthSession] provider_check: provider_auth_error');
    throw new SessionStoreUnavailableError();
  }
  if (!data.user || data.user.id !== vault.userId || !data.user.email_confirmed_at ||
      providerSessionId(vault.accessToken) !== vault.providerSessionId) {
    console.warn('[AuthSession] provider_check: provider_user_invalid');
    throw new SessionRequestError(401);
  }
  if (stateError || typeof active !== 'boolean') {
    console.warn('[AuthSession] provider_check: session_state_error');
    throw new SessionStoreUnavailableError();
  }
  return data.user;
}

const PUBLIC_METADATA = new Set(['full_name', 'name', 'avatar_url', 'picture', 'role',
  'lingopro_onboarding_completed', 'lingopro_onboarding_version', 'force_onboarding', 'referral_source']);
export function publicAppUser(user: User): AppUser {
  return { id: user.id, email: user.email, user_metadata: Object.fromEntries(
    Object.entries(user.user_metadata ?? {}).filter(([key, value]) => PUBLIC_METADATA.has(key) &&
      (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null)),
  ) };
}

export interface VerifiedAppSession {
  id: string;
  vault: SessionVault;
  user: User;
  publicSession: AppSession;
}

export async function createVerifiedAppSession(req: Request, session: Session): Promise<{
  publicSession: AppSession; setCookie: string;
}> {
  if (!session.user?.email_confirmed_at || !session.expires_at) throw new SessionRequestError(401);
  const input = {
    userId: session.user.id, providerSessionId: providerSessionId(session.access_token),
    accessToken: session.access_token, refreshToken: session.refresh_token,
    tokenExpiresAt: session.expires_at * 1000,
  };
  const user = await verifiedProviderUser(input);
  // Old browser session không được giữ sau authentication boundary mới.
  const previous = requestCookie(req, sessionCookieName());
  if (previous) {
    shortVerifiedCache.delete(previous);
  }
  const [, id] = await Promise.all([
    previous ? revokeSessionVault(previous) : Promise.resolve(),
    createSessionVault(input),
  ]);
  const now = Date.now();
  const expiresAt = now + SESSION_LIFETIME_MS;
  const publicSession: AppSession = { user: publicAppUser(user), expires_at: Math.floor(expiresAt / 1000) };
  const cacheUntil = Math.min(now + SHORT_VERIFY_CACHE_TTL_MS, input.tokenExpiresAt - 60_000, expiresAt);
  if (cacheUntil > now) {
    if (shortVerifiedCache.size >= MAX_SHORT_VERIFY_CACHE_ENTRIES) {
      const oldestKey = shortVerifiedCache.keys().next().value;
      if (oldestKey !== undefined) shortVerifiedCache.delete(oldestKey);
    }
    shortVerifiedCache.set(id, {
      session: { id, vault: { ...input, createdAt: now, expiresAt }, user, publicSession },
      expiresAt: cacheUntil,
    });
  }
  return {
    publicSession,
    setCookie: cookieHeader(sessionCookieName(), id, SESSION_LIFETIME_MS / 1000),
  };
}

/**
 * Single-flight in-flight deduplication for concurrent requests carrying the same session ID.
 * Prevents 10 parallel requests on dashboard mount from multiplying into 60 external HTTPS calls
 * while keeping 0ms post-request caching (preserving immediate revocation/logout semantics).
 */
const inFlightSessionVerifications = new Map<string, Promise<VerifiedAppSession | null>>();

export interface VerifiedSessionOptions {
  allowShortCache?: boolean;
}

const SHORT_VERIFY_CACHE_TTL_MS = 30_000;
const MAX_SHORT_VERIFY_CACHE_ENTRIES = 1000;
const shortVerifiedCache = new Map<string, { session: VerifiedAppSession; expiresAt: number }>();

export function invalidateCachedSessionById(id: string): void {
  shortVerifiedCache.delete(id);
}

export function invalidateCachedSessionsForUser(userId: string): void {
  for (const [key, entry] of shortVerifiedCache.entries()) {
    if (entry.session.user.id === userId) shortVerifiedCache.delete(key);
  }
}

async function refreshStoredSession(
  id: string,
  initialStored: StoredSession,
  hint: string,
  forceRefresh: boolean,
): Promise<StoredSession | null> {
  const owner = await acquireSessionLease(id);
  if (owner) {
    try {
      // Re-read after lock: another refresher may already have rotated credentials.
      let stored = await readSessionVault(id, initialStored.vault.userId);
      if (!stored) {
        shortVerifiedCache.delete(id);
        return null;
      }
      const needsRefresh =
        stored.vault.tokenExpiresAt <= Date.now() + 60_000 ||
        (forceRefresh && stored.revision === initialStored.revision);
      if (needsRefresh) {
        const { data, error } = await serverAuthClient().client.auth.refreshSession({
          refresh_token: stored.vault.refreshToken,
        });
        if (error || !data.session?.expires_at) {
          if (error && (error.status === 400 || error.status === 401 || error.status === 403)) {
            shortVerifiedCache.delete(id);
            console.warn('[AuthSession] rejected: refresh_denied', hint);
            await revokeSessionVault(id);
            return null;
          }
          throw new SessionStoreUnavailableError();
        }
        const nextProviderSessionId = providerSessionId(data.session.access_token);
        if (
          data.session.user &&
          (data.session.user.id !== stored.vault.userId || !data.session.user.email_confirmed_at)
        ) {
          throw new SessionRequestError(401);
        }
        const next: SessionVault = {
          ...stored.vault,
          providerSessionId: nextProviderSessionId,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          tokenExpiresAt: data.session.expires_at * 1000,
        };
        // Persist rotated tokens BEFORE provider user verification so transient 503 never drops them.
        if (!await replaceSessionVault(id, stored, owner, next)) {
          // Mất lease/CAS không đồng nghĩa đăng xuất. Chỉ trả 401 nếu vault đã bị thu hồi.
          if (!await readSessionVault(id, stored.vault.userId)) {
            shortVerifiedCache.delete(id);
            return null;
          }
          throw new SessionStoreUnavailableError();
        }
        stored = { vault: next, revision: stored.revision };
      }
      return stored;
    } finally {
      await releaseSessionLease(id, owner);
    }
  }
  // Bounded wait; never retry a mutation automatically or fall back to an old bearer.
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 100));
    const next = await readSessionVault(id, initialStored.vault.userId);
    if (!next) {
      shortVerifiedCache.delete(id);
      return null;
    }
    if (
      next.vault.tokenExpiresAt > Date.now() + 60_000 &&
      (!forceRefresh || next.revision !== initialStored.revision)
    ) {
      return next;
    }
  }
  throw new SessionStoreUnavailableError();
}

async function verifySessionById(id: string, hint = 'unknown'): Promise<VerifiedAppSession | null> {
  try {
    let stored = await readSessionVault(id);
    if (!stored) {
      shortVerifiedCache.delete(id);
      console.warn('[AuthSession] rejected: vault_not_found', hint);
      return null;
    }
    let didRefresh = false;
    if (stored.vault.tokenExpiresAt <= Date.now() + 60_000) {
      const refreshed = await refreshStoredSession(id, stored, hint, false);
      if (!refreshed) return null;
      stored = refreshed;
      didRefresh = true;
    }
    let user: User;
    try {
      user = await verifiedProviderUser(stored.vault, { allowRefreshOnJwt401: !didRefresh });
    } catch (err) {
      if (err instanceof AccessTokenRefreshRequiredError && !didRefresh) {
        const refreshed = await refreshStoredSession(id, stored, hint, true);
        if (!refreshed) return null;
        stored = refreshed;
        didRefresh = true;
        user = await verifiedProviderUser(stored.vault, { allowRefreshOnJwt401: false });
      } else {
        throw err;
      }
    }
    // Concurrent logout while provider requests were pending must also be denied.
    if (!await readSessionVault(id, stored.vault.userId)) {
      shortVerifiedCache.delete(id);
      return null;
    }
    const verified: VerifiedAppSession = {
      id,
      vault: stored.vault,
      user,
      publicSession: { user: publicAppUser(user), expires_at: Math.floor(stored.vault.expiresAt / 1000) },
    };
    const cacheUntil = Math.min(
      Date.now() + SHORT_VERIFY_CACHE_TTL_MS,
      stored.vault.tokenExpiresAt - 60_000,
      stored.vault.expiresAt,
    );
    if (cacheUntil > Date.now()) {
      if (shortVerifiedCache.size >= MAX_SHORT_VERIFY_CACHE_ENTRIES) {
        const oldestKey = shortVerifiedCache.keys().next().value;
        if (oldestKey !== undefined) shortVerifiedCache.delete(oldestKey);
      }
      shortVerifiedCache.set(id, { session: verified, expiresAt: cacheUntil });
    }
    return verified;
  } catch (error) {
    if (error instanceof SessionRequestError && error.status === 401) {
      shortVerifiedCache.delete(id);
      await revokeSessionVault(id);
      return null;
    }
    if (error instanceof Error && error.name === 'TimeoutError') {
      console.warn('[AuthSession] provider_verify_timeout', hint);
    }
    if (error instanceof SessionStoreUnavailableError || error instanceof SessionRequestError) throw error;
    throw new SessionStoreUnavailableError();
  }
}

export async function verifiedAppSession(
  req: Request,
  options: VerifiedSessionOptions = {},
): Promise<VerifiedAppSession | null> {
  assertAppRequest(req, !['GET', 'HEAD'].includes(req.method));
  const id = requestCookie(req, sessionCookieName());
  if (!id) return null;

  if (options.allowShortCache === true) {
    const cached = shortVerifiedCache.get(id);
    if (cached) {
      if (cached.expiresAt > Date.now()) {
        return cached.session;
      }
      shortVerifiedCache.delete(id);
    }
  }

  const existing = inFlightSessionVerifications.get(id);
  if (existing) return existing;

  const promise = verifySessionById(id, clientHint(req)).finally(() => {
    inFlightSessionVerifications.delete(id);
  });
  inFlightSessionVerifications.set(id, promise);
  return promise;
}

/** Browser-only API identity; legacy bearer/extension credentials cannot mint a web session. */
export async function getWebUser(req: Request, options: VerifiedSessionOptions = {}) {
  const hasCookie = (req.headers.get('cookie') ?? '').split(';')
    .some(value => value.trim().startsWith(`${sessionCookieName()}=`));
  if (!hasCookie) return { data: { user: null }, error: null };
  const session = await verifiedAppSession(req, options);
  return { data: { user: session?.user ?? null }, error: null };
}

export async function logoutAppSession(req: Request): Promise<string> {
  assertAppRequest(req);
  const id = requestCookie(req, sessionCookieName());
  if (id) {
    shortVerifiedCache.delete(id);
    const session = await readSessionVault(id);
    await revokeSessionVault(id);
    shortVerifiedCache.delete(id);
    if (session) {
      const { error } = await createServiceClient().auth.admin.signOut(session.vault.accessToken, 'local');
      if (error && error.status !== 401 && error.status !== 403) throw new SessionStoreUnavailableError();
    }
  }
  return cookieHeader(sessionCookieName(), '', 0);
}

export const ALLOWED_DATA_TABLES = new Set([
  'profiles',
  'user_gamification',
  'orders',
  'words',
  'grammar_exercises',
  'user_toeic_question_history',
  'srs_progress',
  'classrooms',
  'grammar_micro_progress',
  'enrollments',
]);

export const ALLOWED_DATA_RPCS = new Set(['claim_teacher_role', 'claim_onboarding_xp']);
