/**
 * Cache ngắn (sessionStorage + localStorage) cho newCount / reviewDueCount.
 * Stale-while-revalidate: paint số cũ ngay → fetch background → ghi đè.
 * Bảo toàn cô lập tài khoản: tuyệt đối không quét wildcard sang key của user khác khi thiếu lp:last_user_id.
 */

export type WordSummaryCache = {
  total: number;
  newCount: number;
  reviewDueCount: number;
  dueCount?: number;
  levelCounts?: number[];
  classroomId?: string | null;
  ts: number;
};

const TTL_MS = 60_000;
const LAST_USER_ID_KEY = 'lp:last_user_id';
const keyFor = (userId: string) => `lp:word-summary:${userId}`;

export function readWordSummaryCache(userId: string): WordSummaryCache | null {
  if (typeof window === 'undefined' || !userId) return null;
  try {
    const raw = sessionStorage.getItem(keyFor(userId)) || localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WordSummaryCache;
    if (!parsed || typeof parsed.ts !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Đọc cache của đúng user đăng nhập gần nhất ngay tại Frame 0.
 * Không fallback quét wildcard lp:word-summary:* để chống lộ dữ liệu chéo tài khoản.
 */
export function readLastWordSummaryCache(): WordSummaryCache | null {
  if (typeof window === 'undefined') return null;
  try {
    const lastUserId =
      localStorage.getItem(LAST_USER_ID_KEY) || sessionStorage.getItem(LAST_USER_ID_KEY);
    if (!lastUserId) return null;
    return readWordSummaryCache(lastUserId);
  } catch {
    return null;
  }
}

export function isWordSummaryCacheFresh(cache: WordSummaryCache | null): boolean {
  if (!cache) return false;
  return Date.now() - cache.ts < TTL_MS;
}

export function writeWordSummaryCache(
  userId: string,
  data: Omit<WordSummaryCache, 'ts'>,
): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const existing = readWordSummaryCache(userId);
    const hasNonZeroLevels =
      Array.isArray(data.levelCounts) && data.levelCounts.some((n) => Number(n) > 0);
    const resolvedLevels = hasNonZeroLevels
      ? data.levelCounts
      : data.total === 0
        ? [0, 0, 0, 0, 0, 0]
        : existing?.levelCounts ?? data.levelCounts;
    const payload: WordSummaryCache = {
      ...data,
      ...(resolvedLevels ? { levelCounts: resolvedLevels } : {}),
      ts: Date.now(),
    };
    const serialized = JSON.stringify(payload);
    sessionStorage.setItem(keyFor(userId), serialized);
    localStorage.setItem(keyFor(userId), serialized);
    sessionStorage.setItem(LAST_USER_ID_KEY, userId);
    localStorage.setItem(LAST_USER_ID_KEY, userId);
  } catch {
    // quota / private mode — silent
  }
}

export function invalidateWordSummaryCache(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      sessionStorage.removeItem(keyFor(userId));
      localStorage.removeItem(keyFor(userId));
      return;
    }
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k?.startsWith('lp:word-summary:')) keys.push(k);
    }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('lp:word-summary:') && !keys.includes(k)) keys.push(k);
    }
    keys.forEach((k) => {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    sessionStorage.removeItem(LAST_USER_ID_KEY);
    localStorage.removeItem(LAST_USER_ID_KEY);
  } catch {
    // silent
  }
}

export const WORD_SUMMARY_EVENTS = {
  SAVED: 'lp:word_saved_optimistic',
  SAVE_ROLLBACK: 'lp:word_save_rollback',
  REVIEWED: 'lp:word_reviewed_optimistic',
} as const;

export function notifyWordSavedOptimistic(userId?: string | null): void {
  const cached = userId ? readWordSummaryCache(userId) : readLastWordSummaryCache();
  if (cached) {
    const nextLevels =
      Array.isArray(cached.levelCounts) && cached.levelCounts.length >= 6
        ? [cached.levelCounts[0] + 1, ...cached.levelCounts.slice(1)]
        : cached.levelCounts;
    const updated: WordSummaryCache = {
      ...cached,
      total: cached.total + 1,
      newCount: cached.newCount + 1,
      dueCount: (cached.dueCount ?? cached.reviewDueCount + cached.newCount) + 1,
      ...(nextLevels ? { levelCounts: nextLevels } : {}),
      ts: Date.now(),
    };
    if (userId) writeWordSummaryCache(userId, updated);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORD_SUMMARY_EVENTS.SAVED));
  }
}

export function notifyWordSaveRollback(userId?: string | null): void {
  const cached = userId ? readWordSummaryCache(userId) : readLastWordSummaryCache();
  if (cached) {
    const nextLevels =
      Array.isArray(cached.levelCounts) && cached.levelCounts.length >= 6
        ? [Math.max(0, cached.levelCounts[0] - 1), ...cached.levelCounts.slice(1)]
        : cached.levelCounts;
    const updated: WordSummaryCache = {
      ...cached,
      total: Math.max(0, cached.total - 1),
      newCount: Math.max(0, cached.newCount - 1),
      dueCount: Math.max(0, (cached.dueCount ?? 1) - 1),
      ...(nextLevels ? { levelCounts: nextLevels } : {}),
      ts: Date.now(),
    };
    if (userId) writeWordSummaryCache(userId, updated);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORD_SUMMARY_EVENTS.SAVE_ROLLBACK));
  }
}

export function notifyWordReviewedOptimistic(userId?: string | null): void {
  const cached = userId ? readWordSummaryCache(userId) : readLastWordSummaryCache();
  if (cached) {
    const updated: WordSummaryCache = {
      ...cached,
      reviewDueCount: Math.max(0, cached.reviewDueCount - 1),
      dueCount: Math.max(0, (cached.dueCount ?? 1) - 1),
      ts: Date.now(),
    };
    if (userId) writeWordSummaryCache(userId, updated);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORD_SUMMARY_EVENTS.REVIEWED));
  }
}
