import type { LookupAddress, LookupOptions } from 'node:dns';
import type { LookupFunction } from 'node:net';

const GLOBAL_PATCH_KEY = '__lingoproUndiciPoolConfigured';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' && typeof process.env.NEXT_RUNTIME !== 'undefined') {
    return;
  }
  const g = globalThis as Record<string | symbol, unknown>;
  if (g[GLOBAL_PATCH_KEY]) return;
  g[GLOBAL_PATCH_KEY] = true;

  const dns = await import('node:dns');
  const net = await import('node:net');
  const https = await import('node:https');

  try {
    dns.setDefaultResultOrder('ipv4first');
    if (typeof net.setDefaultAutoSelectFamily === 'function') {
      net.setDefaultAutoSelectFamily(true);
    }
    if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
      net.setDefaultAutoSelectFamilyAttemptTimeout(1500);
    }
  } catch {
    // Ignore in restricted runtimes
  }

  interface RankedIpsEntry {
    orderedIps: string[];
    expiresAt: number;
  }

  const rankedIpCache = new Map<string, RankedIpsEntry>();
  const inFlightProbes = new Map<string, Promise<string[]>>();

  const probeHttpsL7 = (hostname: string, ip: string, pathStr: string, timeoutMs = 3000): Promise<string> =>
    new Promise((resolve, reject) => {
      let settled = false;
      const req = https.request(
        {
          host: ip,
          port: 443,
          path: pathStr,
          method: 'GET',
          servername: hostname,
          agent: false,
          headers: {
            Host: hostname,
            Connection: 'close',
          },
        },
        (res) => {
          res.resume();
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(ip);
          }
        },
      );
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          req.destroy();
          reject(new Error(`L7 probe timeout for ${ip}`));
        }
      }, timeoutMs);
      timer.unref?.();

      req.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          req.destroy();
          reject(err);
        }
      });
      req.end();
    });

  const rankHostIpv4s = async (hostname: string): Promise<string[]> => {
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
        if (uniqueIps.length <= 1) {
          if (uniqueIps.length === 1) {
            rankedIpCache.set(hostname, { orderedIps: uniqueIps, expiresAt: Date.now() + 90_000 });
          }
          return uniqueIps;
        }

        const probePath = hostname.endsWith('.supabase.co') ? '/auth/v1/health' : '/';
        const winner = await Promise.any(
          uniqueIps.map((ip) => probeHttpsL7(hostname, ip, probePath)),
        );
        const orderedIps = [winner, ...uniqueIps.filter((ip) => ip !== winner)];
        rankedIpCache.set(hostname, { orderedIps, expiresAt: Date.now() + 90_000 });
        return orderedIps;
      } catch {
        return [];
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
    const isManaged = hostname.endsWith('.supabase.co') || hostname.endsWith('.upstash.io');
    const cached = isManaged ? rankedIpCache.get(hostname) : undefined;
    if (cached && cached.expiresAt > Date.now() && cached.orderedIps.length > 0) {
      if (options?.all) {
        callback(
          null,
          cached.orderedIps.map((address) => ({ address, family: 4 })),
        );
      } else {
        callback(null, cached.orderedIps[0], 4);
      }
      return;
    }

    if (isManaged) {
      void rankHostIpv4s(hostname);
    }

    if (options?.all) {
      dns.lookup(hostname, { all: true }, (err, addresses) => callback(err, addresses));
    } else {
      dns.lookup(hostname, (err, address, family) => callback(err, address, family));
    }
  };

  // Trigger lazy undici initialization in Node 20/22/24 and upgrade global Agent keep-alive from 4s -> 55s
  try {
    void new Response('ok');
    const dispatcherSym = Object.getOwnPropertySymbols(globalThis).find((sym) =>
      String(sym).includes('undici.globalDispatcher'),
    );
    if (dispatcherSym) {
      const currentDispatcher = g[dispatcherSym] as { constructor?: new (opts: Record<string, unknown>) => unknown } | undefined;
      const AgentConstructor = currentDispatcher?.constructor;
      if (typeof AgentConstructor === 'function' && AgentConstructor.name === 'Agent') {
        g[dispatcherSym] = new AgentConstructor({
          keepAliveTimeout: 55_000,
          keepAliveMaxTimeout: 120_000,
          connections: 64,
          pipelining: 1,
          connect: {
            timeout: 12_000,
            autoSelectFamily: true,
            autoSelectFamilyAttemptTimeout: 1500,
            lookup: smartIpv4Lookup,
          },
        });
      }
    }
  } catch {
    // Fallback gracefully to default Node fetch dispatcher
  }

  // Keep Supabase TLS pool warm every 35s (well within 55s keepAliveTimeout) using native GET
  let warming = false;
  const warmSupabasePool = async () => {
    if (warming) return;
    warming = true;
    try {
      const supaUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
      const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
      const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');

      if (upstashUrl.startsWith('https://')) {
        await rankHostIpv4s(new URL(upstashUrl).hostname).catch(() => null);
      }
      if (supaUrl.startsWith('https://')) {
        await rankHostIpv4s(new URL(supaUrl).hostname).catch(() => null);
        const res = await fetch(`${supaUrl}/auth/v1/health`, {
          method: 'GET',
          headers: supaAnon ? { apikey: supaAnon } : undefined,
          signal: AbortSignal.timeout(8_000),
          cache: 'no-store',
        });
        await res.arrayBuffer();
      }
    } catch {
      // Ignore background warmup errors
    } finally {
      warming = false;
    }
  };

  void warmSupabasePool();
  const timer = setInterval(() => {
    void warmSupabasePool();
  }, 35_000);
  timer.unref?.();
}
