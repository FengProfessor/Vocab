export interface AdminUserStat {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  plan?: string;
  created_at: string;
  wordCount: number;
  wordsToday: number;
  quizCount: number;
  avgAccuracy: number;
  srsReviews?: number;
  lastActive: string | null;
}

export type AdminUserFilter = 'all' | 'active' | 'today' | 'no_words' | 'staff';
export type AdminUserSort =
  | 'last_active'
  | 'words_desc'
  | 'today_desc'
  | 'quizzes_desc'
  | 'accuracy_desc'
  | 'newest';

/**
 * Format currency safely for Vietnamese fonts (avoids missing `₫` glyphs).
 */
export function formatAdminVnd(amount: number | null | undefined): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')} VNĐ`;
}

/**
 * Format completion rate honestly: when completes > starts (e.g. multi-round FSRS
 * review loops inside one session), display `×N/phiên` instead of impossible `366.7%`.
 */
export function formatCompletionRatio(completes: number, starts: number): string {
  if (starts <= 0) return '—';
  if (completes > starts) {
    const ratio = completes / starts;
    const rounded = ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10;
    return `×${rounded.toLocaleString('vi-VN')}/phiên`;
  }
  const pct = Math.min(100, Math.round((completes / starts) * 1000) / 10);
  return `${pct.toLocaleString('vi-VN')}%`;
}

const POPUP_SCOPE_LABELS: Record<string, string> = {
  review: 'Ôn tập',
  toeic: 'TOEIC',
  vstep: 'VSTEP',
  vnu: 'VNU Bậc 3',
  reading: 'Bài đọc',
  listening: 'Nghe hiểu',
  grammar: 'Ngữ pháp',
  speaking: 'Luyện nói',
  vocab: 'Từ vựng',
  arena: 'Đấu trường',
  dictionary: 'Từ điển',
};

const POPUP_ACTION_LABELS: Record<string, string> = {
  mcq: 'Trắc nghiệm',
  mcq_en_vi: 'Trắc nghiệm Anh–Việt',
  mcq_vi_en: 'Trắc nghiệm Việt–Anh',
  type: 'Gõ từ',
  typing: 'Gõ từ',
  cloze: 'Điền từ',
  flashcard: 'Flashcard',
  mixed: 'Hỗn hợp',
  listen: 'Nghe viết',
  custom: 'Tùy chọn',
  'toeic-exam': 'Phòng thi',
  'toeic-drill': 'Luyện Part',
  'toeic-learn': 'Cẩm nang',
  exam: 'Thi thử',
  practice: 'Luyện tập',
  explain: 'Giải thích',
  writing_eval: 'Chấm Viết AI',
  save_word: 'Lưu từ',
  lookup: 'Tra từ',
};

export function humanizePopupAction(raw: string | null | undefined): string {
  const clean = (raw ?? '').trim();
  if (!clean) return 'Không rõ';
  if (POPUP_ACTION_LABELS[clean]) return POPUP_ACTION_LABELS[clean];

  if (clean.includes(':')) {
    const [scope, action] = clean.split(':', 2);
    const scopeLabel = POPUP_SCOPE_LABELS[scope] ?? scope;
    const actionLabel = POPUP_ACTION_LABELS[action] ?? action.replace(/[-_]+/g, ' ');
    return `${scopeLabel}: ${actionLabel}`;
  }

  return clean.replace(/[-_]+/g, ' ');
}

/**
 * Normalize legacy accuracy values to integer percentage in [0, 100].
 * Supports ratios in [0, 1] (and safely clamps legacy overflow like 1.14 to 100).
 */
export function normalizeAccuracyPct(raw: number | null | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
  const pct = raw <= 2 ? raw * 100 : raw;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function getAccuracyBadgeClass(pct: number): string {
  if (pct >= 80) return 'text-[#15803D] dark:text-[#4ADE80]';
  if (pct >= 60) return 'text-[#B45309] dark:text-[#FBBF24]';
  return 'text-[#B91C1C] dark:text-[#F87171]';
}

function toTimestamp(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function filterAndSortAdminUsers(
  users: readonly AdminUserStat[],
  options: {
    search?: string;
    filter?: AdminUserFilter;
    sortBy?: AdminUserSort;
  } = {},
): AdminUserStat[] {
  const q = (options.search ?? '').trim().toLowerCase();
  const filter: AdminUserFilter = options.filter ?? 'all';
  const sortBy: AdminUserSort = options.sortBy ?? 'last_active';

  const filtered = users.filter((u) => {
    if (filter === 'active' && u.wordCount <= 0 && u.quizCount <= 0 && (u.srsReviews ?? 0) <= 0) {
      return false;
    }
    if (filter === 'today' && u.wordsToday <= 0) return false;
    if (filter === 'no_words' && u.wordCount > 0) return false;
    if (filter === 'staff' && u.role !== 'admin' && u.role !== 'teacher') return false;

    if (!q) return true;
    const name = (u.full_name ?? '').toLowerCase();
    const email = (u.email ?? '').toLowerCase();
    return name.includes(q) || email.includes(q);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (sortBy) {
      case 'words_desc':
        return b.wordCount - a.wordCount || toTimestamp(b.lastActive) - toTimestamp(a.lastActive);
      case 'today_desc':
        return b.wordsToday - a.wordsToday || b.wordCount - a.wordCount;
      case 'quizzes_desc':
        return b.quizCount - a.quizCount || b.wordCount - a.wordCount;
      case 'accuracy_desc':
        return (
          normalizeAccuracyPct(b.avgAccuracy) - normalizeAccuracyPct(a.avgAccuracy) ||
          b.quizCount - a.quizCount
        );
      case 'newest':
        return toTimestamp(b.created_at) - toTimestamp(a.created_at);
      case 'last_active':
      default:
        return toTimestamp(b.lastActive) - toTimestamp(a.lastActive) || b.wordCount - a.wordCount;
    }
  });

  return sorted;
}

export function paginateAdminUsers<T>(
  items: readonly T[],
  page: number,
  pageSize = 25,
): {
  rows: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
} {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.max(1, Math.min(totalPages, Math.floor(page || 1)));
  const startOffset = (currentPage - 1) * safeSize;
  const rows = items.slice(startOffset, startOffset + safeSize);

  return {
    rows,
    currentPage,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: Math.min(totalItems, startOffset + rows.length),
  };
}
