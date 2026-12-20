import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamily, setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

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

export const DEFAULT_SERVICE_FETCH_TIMEOUT_MS = 15_000;

/**
 * Returns true only for missing-RPC / schema-cache errors where a SQL fallback is legitimate.
 * Transient timeouts or pool exhaustion must NOT trigger heavy fallback scans.
 */
export function isMissingRpcError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  if (code === 'PGRST202' || code === '42883') return true;
  const message = typeof record.message === 'string' ? record.message : '';
  return /Could not find the function|schema cache/i.test(message);
}

/**
 * Returns true for transient Postgres/PostgREST/network outage or timeout errors
 * so read paths can fail fast with 503 Retry-After instead of spinning or caching 404.
 */
export function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as {
    name?: unknown;
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    details?: unknown;
  };
  const name = typeof record.name === 'string' ? record.name : '';
  if (name === 'TimeoutError' || name === 'AbortError') return true;

  const code = typeof record.code === 'string' ? record.code : '';
  if (code === '57014' || code === 'PGRST003' || code === '53300' || code === '57P03') {
    return true;
  }

  const rawStatus = record.status ?? record.statusCode;
  const status = typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  if (status === 408 || status === 502 || status === 503 || status === 504 || status === 522 || status === 524 || status === 544) {
    return true;
  }

  const text = [record.message, record.details]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ');
  return /statement timeout|canceling statement|timeout|timed out|abort|connection pool|too many clients|connection terminated|fetch failed|ECONNRESET|ECONNREFUSED|522|504/i.test(
    text,
  );
}

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(DEFAULT_SERVICE_FETCH_TIMEOUT_MS);
  const signal = init?.signal
    ? (typeof AbortSignal.any === 'function' ? AbortSignal.any([init.signal, timeoutSignal]) : init.signal)
    : timeoutSignal;
  return globalThis.fetch(input, { ...init, signal });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedServiceClient: SupabaseClient<any, 'public', any> | null = null;
let cachedConfigKey = '';

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * Reuses a singleton instance per configuration to avoid allocating hundreds
 * of client objects during concurrent request bursts.
 */
export function createServiceClient() {
  if (typeof window !== 'undefined') {
    throw new Error('createServiceClient is server-only and cannot run in the browser.');
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing required server-side Supabase configuration.');
  }
  const configKey = `${supabaseUrl}::${serviceRoleKey}`;
  if (cachedServiceClient && cachedConfigKey === configKey) {
    return cachedServiceClient;
  }
  cachedServiceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchWithTimeout },
  });
  cachedConfigKey = configKey;
  return cachedServiceClient;
}
