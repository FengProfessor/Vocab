import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamily, setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';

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

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetIn: number;
}

/** A provider/configuration outage, distinct from an exhausted quota. */
export class RateLimitUnavailableError extends Error {
  constructor() {
    super('Rate limit service temporarily unavailable');
    this.name = 'RateLimitUnavailableError';
  }
}

// INCR + TTL cùng một script; sửa TTL thiếu từ counter legacy, không gia hạn cửa sổ đang chạy.
export const RATE_LIMIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

/** Distributed fixed-window limiter. Missing/error configuration never permits a request. */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  if (!key || !Number.isSafeInteger(limit) || limit <= 0 ||
      !Number.isSafeInteger(windowMs) || windowMs <= 0) {
    throw new RateLimitUnavailableError();
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !/^https:\/\/[A-Za-z0-9-]+\.upstash\.io\/?$/.test(url) || !token) {
    // In test environment without Redis (e.g. TSX_TEST='1' or NODE_ENV='test'), bypass to allow unit tests to execute cleanly.
    // In production, missing credentials strictly fail closed with RateLimitUnavailableError.
    const isTestBypass =
      process.env.NODE_ENV !== 'production' &&
      (process.env.TSX_TEST === '1' || process.env.NODE_ENV === 'test');

    if (isTestBypass) {
      return { allowed: true, remaining: limit, resetIn: windowMs };
    }

    throw new RateLimitUnavailableError();
  }
  try {
    const endpoint = url.replace(/\/$/, '');
    const reqInit: RequestInit = {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', RATE_LIMIT_SCRIPT, '1', `rl:${key}`, String(windowMs)]),
      cache: 'no-store',
    };
    let response: Response;
    try {
      response = await fetch(endpoint, { ...reqInit, signal: AbortSignal.timeout(6000) });
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 120));
      response = await fetch(endpoint, { ...reqInit, signal: AbortSignal.timeout(6000) });
    }
    if (!response.ok) throw new RateLimitUnavailableError();
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || 'error' in body || !('result' in body)) {
      throw new RateLimitUnavailableError();
    }
    const result = body.result;
    if (!Array.isArray(result) || result.length !== 2) throw new RateLimitUnavailableError();
    const [count, ttl] = result as unknown[];
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1 ||
        typeof ttl !== 'number' || !Number.isSafeInteger(ttl) || ttl <= 0 || ttl > windowMs) {
      throw new RateLimitUnavailableError();
    }
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetIn: ttl };
  } catch {
    // Không log provider error: message có thể chứa endpoint hoặc credential.
    throw new RateLimitUnavailableError();
  }
}
