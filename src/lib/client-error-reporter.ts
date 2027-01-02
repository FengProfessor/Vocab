/**
 * Lightweight client error telemetry for LingoPro Health Watchdog.
 * - Tracks the last clicked button label with a 6s TTL (skips password inputs & redacted controls)
 * - Dedupes identical errors for 60s in memory
 * - Filters browser/extension/bot noise
 * - Sends non-blocking keepalive POST to /api/watchdog/ingest
 */

export type WatchdogClientErrorKind =
  | 'ui_crash'
  | 'chunk_load'
  | 'audio_error'
  | 'network_timeout'
  | 'server_500'
  | 'client_error';

export interface WatchdogClientReportInput {
  kind: WatchdogClientErrorKind;
  endpoint?: string;
  method?: string;
  statusCode?: number;
  errorCode?: string;
  rawMessage?: string;
  stack?: string;
}

const DEDUPE_TTL_MS = 60_000;
export const ACTION_LABEL_TTL_MS = 6_000;
const recentReportMap = new Map<string, number>();

const CLIENT_NOISE_RE =
  /ResizeObserver loop|Script error\.?$|AbortError|extension:|zaloJSV2|WeixinJSBridge|__gCrWeb|__crWeb|webkit\.messageHandlers|instantSearchSDKJSBridge|Java object is gone|safari-web-extension:\/\/|messaging\/unsupported-browser|doesn't support the API'?s required to use the Firebase SDK|messaging\/permission-blocked|NotAllowedError.*play\(\)/i;
const CLIENT_STACK_NOISE_RE =
  /chrome-extension:\/\/|moz-extension:\/\/|safari-extension:\/\/|safari-web-extension:\/\/|zaloJSV2/i;
const LINGOPRO_API_HINT_RE =
  /\/api\/(vnu-bac-3|toeic|vstep|analytics|roadmap|words|srs|grammar|admin|auth|reading|listening|speaking|arena)/i;
const NETWORK_CANCEL_RE = /\b(?:Load failed|cancelled)\b/i;

let lastActionLabel = '';
let lastActionAtMs = 0;
let initialized = false;

function sanitizeActionText(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/(?:\+84[\s.-]?|0)[35789]\d(?:[\s.-]?\d){7,8}\b/g, '[SĐT]')
    .replace(/\b0\d{8,10}\b/g, '[SĐT]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function isClientErrorNoise(rawMessage: string, rawStack = '', endpoint = ''): boolean {
  const msg = String(rawMessage || '');
  const stk = String(rawStack || '');
  const combined = `${msg}\n${stk}\n${endpoint}`;
  if (LINGOPRO_API_HINT_RE.test(combined) && NETWORK_CANCEL_RE.test(msg)) {
    return false;
  }
  if (CLIENT_NOISE_RE.test(msg) || CLIENT_STACK_NOISE_RE.test(stk)) {
    return true;
  }
  if (NETWORK_CANCEL_RE.test(msg) && !LINGOPRO_API_HINT_RE.test(combined)) {
    return true;
  }
  return false;
}

export function getActiveActionLabel(nowMs = Date.now()): string {
  if (!lastActionLabel || lastActionAtMs <= 0) return '';
  if (nowMs - lastActionAtMs > ACTION_LABEL_TTL_MS) return '';
  return lastActionLabel;
}

function getActiveScreenPath(): string {
  if (typeof window === 'undefined') return '/';
  return String(window.location?.pathname || '/').split('?')[0] || '/';
}

function isChunkLoadMessage(input: unknown): boolean {
  const text =
    input instanceof Error
      ? `${input.name}: ${input.message}`
      : String(input || '');
  return /ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    text,
  );
}

export function reportClientError(input: WatchdogClientReportInput): void {
  try {
    if (typeof window === 'undefined') return;
    if (process.env.NODE_ENV === 'test') return;

    const screenPath = getActiveScreenPath();
    const endpoint = String(input.endpoint || '').slice(0, 200);
    if (
      endpoint.includes('/api/watchdog') ||
      endpoint.includes('/api/admin/health-watchdog') ||
      screenPath.startsWith('/admin/health') ||
      screenPath.startsWith('/suc-khoe-web')
    ) {
      return;
    }

    const rawMessage = String(input.rawMessage || '').slice(0, 400);
    const rawStack = String(input.stack || '').slice(0, 800);
    if (isClientErrorNoise(rawMessage, rawStack, endpoint)) {
      return;
    }

    const now = Date.now();
    const dedupeKey = `${input.kind}|${screenPath}|${endpoint}|${input.statusCode || 0}|${rawMessage.slice(0, 80)}`;
    const prevTs = recentReportMap.get(dedupeKey) || 0;
    if (now - prevTs < DEDUPE_TTL_MS) return;
    if (recentReportMap.size > 80) recentReportMap.clear();
    recentReportMap.set(dedupeKey, now);

    void fetch('/api/watchdog/ingest', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        'X-LingoPro-Request': '1',
      },
      body: JSON.stringify({
        kind: input.kind,
        screenPath,
        endpoint,
        method: input.method || '',
        statusCode: input.statusCode || 0,
        errorCode: input.errorCode || '',
        lastActionLabel: getActiveActionLabel(now),
        rawMessage,
        stack: rawStack,
      }),
    }).catch(() => {
      /* silent telemetry must never disrupt UX */
    });
  } catch {
    /* ignore */
  }
}

export function reportClientUiCrash(error: unknown, componentStack?: string | null): void {
  const msg = error instanceof Error ? error.message : String(error || 'React ErrorBoundary');
  const stk =
    error instanceof Error && error.stack
      ? `${error.stack}\n${componentStack || ''}`
      : componentStack || '';
  const isChunk = isChunkLoadMessage(error);
  reportClientError({
    kind: isChunk ? 'chunk_load' : 'ui_crash',
    errorCode: isChunk ? 'CHUNK_LOAD_ERROR' : 'UI_CRASH',
    rawMessage: msg,
    stack: stk,
  });
}

export function reportClientApiError(opts: {
  path: string;
  method?: string;
  status?: number;
  code?: string;
  message?: string;
  isNetworkError?: boolean;
}): void {
  const path = String(opts.path || '');
  if (path.includes('/api/watchdog') || path.includes('/api/admin/health-watchdog')) return;
  const method = String(opts.method || 'GET').toUpperCase();
  const status = Number(opts.status || 0);

  if (status >= 500) {
    reportClientError({
      kind: 'server_500',
      endpoint: path,
      method,
      statusCode: status,
      errorCode: opts.code || `HTTP_${status}`,
      rawMessage: opts.message,
    });
    return;
  }

  const isWrite = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  if (opts.isNetworkError && isWrite) {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    reportClientError({
      kind: 'network_timeout',
      endpoint: path,
      method,
      statusCode: 0,
      errorCode: opts.code || 'NETWORK_ERROR',
      rawMessage: opts.message,
    });
  }
}

export function initClientErrorReporter(): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  if (typeof document !== 'undefined') {
    document.addEventListener(
      'click',
      (ev) => {
        try {
          const target = ev.target as HTMLElement | null;
          if (!target || typeof target.closest !== 'function') return;
          const actionable = target.closest('button, a, [role="button"]');
          if (!actionable) return;
          if ((actionable as HTMLInputElement).type === 'password') return;
          if (actionable.getAttribute('data-watchdog-ignore-action') === '1') return;
          const label = actionable.getAttribute('aria-label') || actionable.textContent || '';
          const clean = sanitizeActionText(label);
          if (clean) {
            lastActionLabel = clean;
            lastActionAtMs = Date.now();
          }
        } catch {
          /* ignore */
        }
      },
      { capture: true, passive: true },
    );
  }

  window.addEventListener('error', (ev) => {
    const err = ev?.error;
    const msg = ev?.message || (err instanceof Error ? err.message : '');
    if (!msg) return;
    const isChunk = isChunkLoadMessage(err || msg);
    reportClientError({
      kind: isChunk ? 'chunk_load' : 'client_error',
      errorCode: isChunk ? 'CHUNK_LOAD_ERROR' : 'WINDOW_ERROR',
      rawMessage: msg,
      stack: err instanceof Error ? err.stack : `${ev?.filename || ''}:${ev?.lineno || 0}`,
    });
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev?.reason;
    const reasonObj =
      reason && typeof reason === 'object' ? (reason as Record<string, unknown>) : null;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reasonObj?.message === 'string'
          ? reasonObj.message
          : String(reason || '');
    if (!msg) return;
    const stack =
      reason instanceof Error
        ? reason.stack || ''
        : typeof reasonObj?.stack === 'string'
          ? reasonObj.stack
          : '';
    const isChunk = isChunkLoadMessage(reason || msg);
    reportClientError({
      kind: isChunk ? 'chunk_load' : 'client_error',
      errorCode: isChunk ? 'CHUNK_LOAD_ERROR' : 'UNHANDLED_REJECTION',
      rawMessage: msg,
      stack,
    });
  });
}
