/**
 * Canonical product feature catalogue & lightweight client telemetry helper.
 * Sends first-party events to POST /api/analytics/event (with keepalive + 15s view dedup)
 * and optionally mirrors to PostHog when NEXT_PUBLIC_POSTHOG_KEY is configured.
 */

export type FeatureCategory = 'core' | 'practice' | 'exam' | 'vault';

export interface CanonicalFeatureDef {
  key: FeatureKey;
  label: string;
  emoji: string;
  category: FeatureCategory;
}

export const CANONICAL_FEATURES = [
  { key: 'dashboard', label: 'Dashboard Học sinh', emoji: '🏠', category: 'core' },
  { key: 'review', label: 'Ôn tập FSRS', emoji: '🔄', category: 'core' },
  { key: 'flashcard_learn', label: 'Học Từ Mới (Flashcard)', emoji: '📖', category: 'core' },
  { key: 'flashcard_free', label: 'Flashcard Tự Do', emoji: '🃏', category: 'practice' },
  { key: 'verb_drill', label: 'Quiz Nhớ Nhanh A·B·C·D', emoji: '⚡', category: 'practice' },
  { key: 'games', label: 'Sân Chơi & Mini Games', emoji: '🎮', category: 'practice' },
  { key: 'vocab_station', label: '100 Động Từ Cốt Lõi', emoji: '🌟', category: 'practice' },
  { key: 'codemix', label: 'Đặt Câu CodeMix', emoji: '✨', category: 'practice' },
  { key: 'reading_library', label: 'Thư Viện 619 Bài Đọc', emoji: '📚', category: 'practice' },
  { key: 'daily_reading', label: 'Bài Đọc Hàng Ngày (AI)', emoji: '📰', category: 'practice' },
  { key: 'listening', label: 'Luyện Nghe Video', emoji: '🎧', category: 'practice' },
  { key: 'speaking', label: 'Luyện Nói Phản Xạ AI', emoji: '🎙️', category: 'practice' },
  { key: 'grammar', label: 'Lộ Trình & Bài Tập Ngữ Pháp', emoji: '📐', category: 'core' },
  { key: 'toeic', label: 'Thi Thử & Luyện Part TOEIC', emoji: '🎯', category: 'exam' },
  { key: 'toeic_learn', label: 'Học Lý Thuyết TOEIC', emoji: '📘', category: 'exam' },
  { key: 'vstep', label: 'Thi Thử VSTEP', emoji: '🏅', category: 'exam' },
  { key: 'vnu_bac_3', label: 'Thi Thử VNU Bậc 3', emoji: '🎓', category: 'exam' },
  { key: 'journey', label: 'Lộ Trình Học Tổng Hợp', emoji: '🗺️', category: 'core' },
  { key: 'library', label: 'Thư Viện Chủ Đề Từ Vựng', emoji: '🗂️', category: 'vault' },
  { key: 'dictionary', label: 'Tra Từ Điển', emoji: '🔍', category: 'vault' },
  { key: 'import', label: 'Tự Nạp Từ / OCR', emoji: '📥', category: 'vault' },
  { key: 'vault', label: 'Kho Từ Vựng Cá Nhân', emoji: '📦', category: 'vault' },
  { key: 'leaderboard', label: 'Bảng Xếp Hạng', emoji: '🏆', category: 'core' },
  { key: 'popup_action', label: 'Bấm Thẻ Trong Pop-up', emoji: '🎛️', category: 'core' },
] as const;

export type FeatureKey = (typeof CANONICAL_FEATURES)[number]['key'];

export const FEATURE_KEY_SET = new Set<string>(CANONICAL_FEATURES.map((f) => f.key));

export const VALID_EVENT_TYPES = ['view', 'click', 'start', 'complete'] as const;
export type FeatureEventType = (typeof VALID_EVENT_TYPES)[number];
export const EVENT_TYPE_SET = new Set<string>(VALID_EVENT_TYPES);

const ANALYTICS_SID_KEY = 'lp:analytics_sid';
const VIEW_DEDUP_MS = 15_000;
const recentEvents = new Map<string, number>();

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = sessionStorage.getItem(ANALYTICS_SID_KEY);
    if (existing && existing.length >= 6 && existing.length <= 64) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(ANALYTICS_SID_KEY, generated);
    return generated;
  } catch {
    return `mem-${Date.now().toString(36)}`;
  }
}

export function resolveFeatureFromPath(
  pathname: string,
  search = '',
): { feature: FeatureKey; mode?: string } | null {
  const path = pathname.split('?')[0];
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  if (path === '/student') return { feature: 'dashboard' };
  if (path === '/student/leaderboard') return { feature: 'leaderboard' };
  if (path === '/student/vault') return { feature: 'vault' };
  if (path.startsWith('/student/speaking')) return { feature: 'speaking' };
  if (path === '/review/session') {
    const mode = params.get('mode')?.trim();
    return { feature: 'review', ...(mode ? { mode: mode.slice(0, 64) } : {}) };
  }
  if (path === '/flashcard') {
    const mode = params.get('mode')?.trim();
    if (mode === 'learn') return { feature: 'flashcard_learn' };
    if (mode === 'free' || params.get('free') === '1') {
      return { feature: 'flashcard_free', mode: 'flashcard_free' };
    }
    return { feature: 'review', mode: 'flashcard' };
  }
  if (path === '/practice/verb-drill') {
    const mode = params.get('mode')?.trim();
    return { feature: 'verb_drill', ...(mode ? { mode: mode.slice(0, 64) } : {}) };
  }
  if (path === '/practice/games') return { feature: 'games' };
  if (path === '/practice/vocab-station') return { feature: 'vocab_station' };
  if (path === '/practice/codemix') return { feature: 'codemix' };
  if (path === '/practice/reading-library' || path === '/practice/pack-reading') {
    return { feature: 'reading_library' };
  }
  if (path === '/practice/daily-reading') return { feature: 'daily_reading' };
  if (path.startsWith('/practice/listening')) {
    const mode = path !== '/practice/listening' ? 'video' : undefined;
    return { feature: 'listening', ...(mode ? { mode } : {}) };
  }
  if (path.startsWith('/grammar')) return { feature: 'grammar' };
  if (path.startsWith('/toeic/learn')) return { feature: 'toeic_learn' };
  if (path.startsWith('/toeic/speaking')) return { feature: 'toeic', mode: 'speaking' };
  if (path.startsWith('/toeic/exam/')) {
    const mode = params.get('mode')?.trim() === 'practice' ? 'practice' : 'exam';
    return { feature: 'toeic', mode };
  }
  if (path.startsWith('/toeic/')) {
    return { feature: 'toeic', mode: 'part_practice' };
  }
  if (path.startsWith('/toeic')) {
    const tab = params.get('tab')?.trim();
    return { feature: 'toeic', ...(tab ? { mode: tab.slice(0, 64) } : {}) };
  }
  if (path.startsWith('/vstep/exam/')) {
    const mode = params.get('mode')?.trim() === 'practice' ? 'practice' : 'exam';
    return { feature: 'vstep', mode };
  }
  if (path.startsWith('/vstep')) return { feature: 'vstep', mode: 'catalog' };
  if (path.startsWith('/vnu-bac-3/practice/')) return { feature: 'vnu_bac_3', mode: 'practice' };
  if (path.startsWith('/vnu-bac-3/exam/')) return { feature: 'vnu_bac_3', mode: 'exam' };
  if (path.startsWith('/vnu-bac-3')) return { feature: 'vnu_bac_3', mode: 'catalog' };
  if (path.startsWith('/journey')) return { feature: 'journey' };
  if (path.startsWith('/library')) return { feature: 'library' };
  if (path.startsWith('/dictionary')) return { feature: 'dictionary' };
  if (path.startsWith('/import')) return { feature: 'import' };
  return null;
}

export interface TrackFeatureEventInput {
  feature: FeatureKey;
  eventType: FeatureEventType;
  mode?: string;
  path?: string;
  meta?: Record<string, unknown>;
}

/** Ghi nhận 1 sự kiện sử dụng tính năng; nuốt mọi lỗi mạng/storage để không ảnh hưởng UX. */
export function trackFeatureEvent(input: TrackFeatureEventInput): void {
  if (typeof window === 'undefined') return;
  if (!FEATURE_KEY_SET.has(input.feature) || !EVENT_TYPE_SET.has(input.eventType)) return;

  const path = (input.path ?? window.location.pathname).slice(0, 120);
  const mode = input.mode ? input.mode.replace(/[^a-zA-Z0-9_:,.-]/g, '').slice(0, 64) : undefined;

  if (input.eventType === 'view') {
    const dedupKey = `${input.feature}:${input.eventType}:${mode ?? ''}:${path}`;
    const now = Date.now();
    const prev = recentEvents.get(dedupKey);
    if (prev && now - prev < VIEW_DEDUP_MS) return;
    recentEvents.set(dedupKey, now);
    if (recentEvents.size > 100) {
      const oldestKey = recentEvents.keys().next().value;
      if (oldestKey) recentEvents.delete(oldestKey);
    }
  }

  const payload: Record<string, unknown> = {
    sessionId: getOrCreateSessionId(),
    feature: input.feature,
    eventType: input.eventType,
    path,
  };
  if (mode) payload.mode = mode;
  if (input.meta && typeof input.meta === 'object') payload.meta = input.meta;

  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-LingoPro-Request': '1',
      },
      body: JSON.stringify(payload),
      ...(input.eventType !== 'view' ? { keepalive: true } : {}),
    }).catch(() => {});
  } catch {
    /* ignore */
  }

  if (process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    void import('posthog-js')
      .then(({ default: posthog }) => {
        try {
          posthog.capture('feature_usage', {
            feature: input.feature,
            event_type: input.eventType,
            mode,
            path,
          });
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
  }
}
