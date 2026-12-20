import type { LookupAddress, LookupOptions } from 'node:dns';
import type { LookupFunction } from 'node:net';

const GLOBAL_PATCH_KEY = '__lingoproUpstreamKeepAliveInstalled';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' && typeof process.env.NEXT_RUNTIME !== 'undefined') {
    return;
  }
  const g = globalThis as Record<string, unknown>;
  if (g[GLOBAL_PATCH_KEY]) return;
  g[GLOBAL_PATCH_KEY] = true;

  const dns = await import('node:dns');
  const net = await import('node:net');
  const https = await import('node:https');
  const tls = await import('node:tls');
  const zlib = await import('node:zlib');

  try {
    dns.setDefaultResultOrder('ipv4first');
    if (typeof net.setDefaultAutoSelectFamily === 'function') {
      net.setDefaultAutoSelectFamily(true);
    }
    if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
      net.setDefaultAutoSelectFamilyAttemptTimeout(1500);
    }
  } catch {
    // Ignore in restricted environments
  }

  interface HealthyIpEntry {
    ip: string;
    expiresAt: number;
  }

  const healthyIpCache = new Map<string, HealthyIpEntry>();
  const inFlightProbes = new Map<string, Promise<string | null>>();

  const probeTlsIpv4 = (hostname: string, ip: string, timeoutMs = 2800): Promise<string> =>
    new Promise((resolve, reject) => {
      const socket = tls.connect({
        host: ip,
        port: 443,
        servername: hostname,
        rejectUnauthorized: true,
      });
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(new Error(`TLS probe timeout for ${ip}`));
      }, timeoutMs);
      timer.unref?.();

      socket.once('secureConnect', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.end();
        resolve(ip);
      });
      socket.once('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        reject(err);
      });
    });

  const refreshFastestIpv4 = async (hostname: string): Promise<string | null> => {
    const existing = inFlightProbes.get(hostname);
    if (existing) return existing;

    const task = (async () => {
      try {
        let ips: string[] = [];
        try {
          ips = await dns.promises.resolve4(hostname);
        } catch {
          const lookedUp = await dns.promises.lookup(hostname, { family: 4, all: true });
          ips = lookedUp.map((entry) => entry.address);
        }
        const uniqueIps = [...new Set(ips.filter(Boolean))];
        if (uniqueIps.length === 0) return null;
        if (uniqueIps.length === 1) {
          healthyIpCache.set(hostname, { ip: uniqueIps[0], expiresAt: Date.now() + 90_000 });
          return uniqueIps[0];
        }
        const winner = await Promise.any(uniqueIps.map((ip) => probeTlsIpv4(hostname, ip)));
        healthyIpCache.set(hostname, { ip: winner, expiresAt: Date.now() + 90_000 });
        return winner;
      } catch {
        return null;
      } finally {
        inFlightProbes.delete(hostname);
      }
    })();

    inFlightProbes.set(hostname, task);
    return task;
  };

  type LookupCallback = (
    err: NodeJS.ErrnoException | null,
    address: string | LookupAddress[],
    family?: number,
  ) => void;

  const smartIpv4Lookup: LookupFunction = (
    hostname: string,
    options: LookupOptions,
    callback: LookupCallback,
  ): void => {
    const cached = healthyIpCache.get(hostname);
    if (cached && cached.expiresAt > Date.now()) {
      if (options?.all) {
        callback(null, [{ address: cached.ip, family: 4 }]);
      } else {
        callback(null, cached.ip, 4);
      }
      return;
    }
    void refreshFastestIpv4(hostname);
    if (options?.all) {
      dns.lookup(hostname, { all: true, family: 4 }, (err, addresses) => {
        if (err) {
          dns.lookup(hostname, { all: true }, (err2, addresses2) => callback(err2, addresses2));
          return;
        }
        callback(null, addresses);
      });
    } else {
      dns.lookup(hostname, { family: 4 }, (err, address, family) => {
        if (err) {
          dns.lookup(hostname, (err2, address2, family2) => callback(err2, address2, family2));
          return;
        }
        callback(null, address, family);
      });
    }
  };

  const upstreamAgent = new https.Agent({
    keepAlive: true,
    keepAliveMsecs: 15_000,
    maxSockets: 64,
    maxFreeSockets: 16,
    timeout: 65_000,
    scheduling: 'lifo',
    lookup: smartIpv4Lookup,
  });

  const isManagedUpstreamHost = (hostname: string): boolean =>
    hostname.endsWith('.supabase.co') || hostname.endsWith('.upstash.io');

  const decompressBody = (buf: Buffer, encoding: string | undefined): Buffer => {
    if (!encoding || buf.length === 0) return buf;
    const norm = encoding.trim().toLowerCase();
    if (norm === 'gzip' || norm === 'x-gzip') return zlib.gunzipSync(buf);
    if (norm === 'br') return zlib.brotliDecompressSync(buf);
    if (norm === 'deflate') return zlib.inflateSync(buf);
    return buf;
  };

  const executeHttpsRequest = (
    url: URL,
    method: string,
    outHeaders: Record<string, string>,
    bodyBuf: Buffer | null,
    signal: AbortSignal | null | undefined,
    allowReusedRetry: boolean,
  ): Promise<Response> =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
        return;
      }

      let settled = false;
      const req = https.request(
        {
          protocol: 'https:',
          hostname: url.hostname,
          port: url.port ? Number(url.port) : 443,
          path: `${url.pathname}${url.search}`,
          method,
          headers: outHeaders,
          servername: url.hostname,
          agent: upstreamAgent,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          res.on('end', () => {
            if (settled) return;
            settled = true;
            cleanup();
            try {
              const status = res.statusCode ?? 502;
              const rawBuf = Buffer.concat(chunks);
              const contentEncoding =
                typeof res.headers['content-encoding'] === 'string'
                  ? res.headers['content-encoding']
                  : undefined;
              const decoded = decompressBody(rawBuf, contentEncoding);

              const respHeaders = new Headers();
              for (const [key, val] of Object.entries(res.headers)) {
                if (val === undefined) continue;
                const lower = key.toLowerCase();
                if (
                  contentEncoding &&
                  (lower === 'content-encoding' ||
                    lower === 'content-length' ||
                    lower === 'transfer-encoding')
                ) {
                  continue;
                }
                if (Array.isArray(val)) {
                  for (const item of val) respHeaders.append(key, item);
                } else {
                  respHeaders.set(key, val);
                }
              }

              const isNullBody =
                status === 101 ||
                status === 204 ||
                status === 205 ||
                status === 304 ||
                method === 'HEAD';
              resolve(
                new Response(isNullBody ? null : new Uint8Array(decoded), {
                  status,
                  statusText: res.statusMessage || '',
                  headers: respHeaders,
                }),
              );
            } catch (err) {
              reject(err);
            }
          });
          res.on('error', (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
          });
        },
      );

      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const reason = signal?.reason ?? new DOMException('The operation was aborted.', 'AbortError');
        healthyIpCache.delete(url.hostname);
        void refreshFastestIpv4(url.hostname);
        req.destroy();
        reject(reason);
      };

      const cleanup = () => {
        if (signal) signal.removeEventListener('abort', onAbort);
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      req.on('error', (err: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        cleanup();

        if (allowReusedRetry && req.reusedSocket && !signal?.aborted) {
          executeHttpsRequest(url, method, outHeaders, bodyBuf, signal, false).then(resolve, reject);
          return;
        }

        healthyIpCache.delete(url.hostname);
        void refreshFastestIpv4(url.hostname);
        reject(err);
      });

      if (bodyBuf && bodyBuf.byteLength > 0) {
        req.write(bodyBuf);
      }
      req.end();
    });

  const originalFetch = globalThis.fetch;

  const managedFetch: typeof fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let targetUrlStr: string;
    if (typeof input === 'string') {
      targetUrlStr = input;
    } else if (input instanceof URL) {
      targetUrlStr = input.toString();
    } else {
      targetUrlStr = input.url;
    }

    let parsedUrl: URL | null = null;
    if (targetUrlStr.startsWith('https://')) {
      try {
        parsedUrl = new URL(targetUrlStr);
      } catch {
        parsedUrl = null;
      }
    }

    if (!parsedUrl || !isManagedUpstreamHost(parsedUrl.hostname)) {
      return originalFetch(input, init);
    }

    const reqObj = input instanceof Request && !init ? input : new Request(input, init);
    const method = reqObj.method.toUpperCase();
    const signal = init?.signal ?? reqObj.signal;

    const outHeaders: Record<string, string> = {};
    reqObj.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'connection') return;
      outHeaders[key] = value;
    });
    if (!('accept-encoding' in outHeaders) && !('Accept-Encoding' in outHeaders)) {
      outHeaders['accept-encoding'] = 'gzip, deflate, br';
    }

    let bodyBuf: Buffer | null = null;
    if (method !== 'GET' && method !== 'HEAD' && reqObj.body !== null) {
      const ab = await reqObj.arrayBuffer();
      if (ab.byteLength > 0) {
        bodyBuf = Buffer.from(ab);
        outHeaders['content-length'] = String(bodyBuf.byteLength);
      } else {
        outHeaders['content-length'] = '0';
      }
    }

    return executeHttpsRequest(parsedUrl, method, outHeaders, bodyBuf, signal, true);
  };

  globalThis.fetch = managedFetch;

  // Pre-warm and keep TLS socket pools hot 24/7 with zero DB queries and zero Redis commands
  let warmupInFlight = false;
  const warmUpstreamPools = async () => {
    if (warmupInFlight) return;
    warmupInFlight = true;
    try {
      const supaUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
      const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
      const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');

      const tasks: Promise<unknown>[] = [];
      if (supaUrl.startsWith('https://')) {
        try {
          const host = new URL(supaUrl).hostname;
          tasks.push(
            refreshFastestIpv4(host).then(() =>
              managedFetch(`${supaUrl}/auth/v1/health`, {
                method: 'GET',
                headers: supaAnon ? { apikey: supaAnon } : undefined,
                signal: AbortSignal.timeout(8_000),
              }).then((r) => r.arrayBuffer()),
            ),
          );
        } catch {
          // Ignore background warmup errors
        }
      }
      if (upstashUrl.startsWith('https://')) {
        try {
          const host = new URL(upstashUrl).hostname;
          tasks.push(
            refreshFastestIpv4(host).then(() =>
              managedFetch(upstashUrl, {
                method: 'HEAD',
                signal: AbortSignal.timeout(6_000),
              }).then((r) => r.arrayBuffer()),
            ),
          );
        } catch {
          // Ignore background warmup errors
        }
      }
      await Promise.allSettled(tasks);
    } finally {
      warmupInFlight = false;
    }
  };

  void warmUpstreamPools();
  const warmTimer = setInterval(() => {
    void warmUpstreamPools();
  }, 45_000);
  warmTimer.unref?.();
}
