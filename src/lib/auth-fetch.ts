/** Same-origin cookie auth. Never retries a business mutation or accepts a caller bearer. */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (typeof window === 'undefined' || new URL(input, window.location.origin).origin !== window.location.origin) {
    throw new Error('Authenticated requests must be same-origin');
  }
  const headers = new Headers(init.headers);
  if (headers.has('authorization')) throw new Error('Browser bearer authentication is disabled');
  headers.set('X-LingoPro-Request', '1');
  return fetch(input, { ...init, headers, credentials: 'same-origin', cache: 'no-store' });
}

/**
 * Idempotent read-only helper: retries transient 503 or network failures up to retryDelays.
 * Never permits mutating HTTP methods to be retried.
 */
export async function authFetchReadWithRetry(
  input: string,
  init: RequestInit = {},
  retryDelays: readonly number[] = [600, 1500],
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    throw new Error('authFetchReadWithRetry only supports GET and HEAD requests');
  }
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await authFetch(input, init);
      if (response.status !== 503 || attempt >= retryDelays.length || init.signal?.aborted) {
        return response;
      }
    } catch (error) {
      if (attempt >= retryDelays.length || init.signal?.aborted) {
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
  }
}
