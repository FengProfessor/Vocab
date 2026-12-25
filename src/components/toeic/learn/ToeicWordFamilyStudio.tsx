'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
  RotateCw,
  Search,
  Shuffle,
  Star,
  Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ENCYCLOPEDIA_TOTAL_VOCAB_CARDS,
  VOCAB_CATEGORY_OPTIONS,
  type EncyclopediaVocabCard,
  type VocabCategorySlug,
} from '@/lib/toeic-encyclopedia-meta';
import {
  fetchEncyclopediaVocabDeck,
  playToeicWordAudio,
  type CloudSyncBadgeState,
  type EncyclopediaProgressState,
} from '@/lib/use-toeic-encyclopedia';

export interface ToeicWordFamilyStudioProps {
  progress: EncyclopediaProgressState;
  syncBadge: CloudSyncBadgeState;
  onSetCardSrs: (cardId: string, status: 'known' | 'review' | null) => void;
  onBatchMarkReview: (cardIds: string[]) => void;
  onToggleStar: (cardId: string) => void;
  onOpenChapter: (chId: string) => void;
}

type StudioSubMode = 'list' | 'flashcard' | 'quiz';
type SrsStatusFilter = 'all' | 'unlearned' | 'review' | 'known' | 'starred';
type QuizModeType = 'cloze' | 'meaning';

interface GeneratedQuizQuestion {
  qid: string;
  itemId: string;
  badge: string;
  stem: string;
  answer: string;
  options: Array<{ key: string; text: string }>;
  target: EncyclopediaVocabCard;
}

function makeClozeSentence(item: EncyclopediaVocabCard): string {
  const en = item.exampleEn || '';
  const hw = item.speak || '';
  if (!en || !hw || hw.length < 3) return en;
  const stem = hw.length > 5 ? hw.slice(0, hw.length - 2) : hw;
  const esc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`\\b${esc}[a-zA-Z-]*\\b`, 'i');
  if (rx.test(en)) {
    return en.replace(rx, '_______');
  }
  return `${en} (Từ khóa: _______)`;
}

function buildPageNumbers(current: number, total: number): number[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const set = new Set<number>([1, total, current, current - 1, current + 1]);
  if (current <= 3) {
    set.add(2);
    set.add(3);
    set.add(4);
  }
  if (current >= total - 2) {
    set.add(total - 1);
    set.add(total - 2);
    set.add(total - 3);
  }
  return Array.from(set)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
}

export function ToeicWordFamilyStudio({
  progress,
  syncBadge,
  onSetCardSrs,
  onBatchMarkReview,
  onToggleStar,
  onOpenChapter,
}: ToeicWordFamilyStudioProps) {
  const [deck, setDeck] = useState<EncyclopediaVocabCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [subMode, setSubMode] = useState<StudioSubMode>('list');
  const [catFilter, setCatFilter] = useState<VocabCategorySlug>('all');
  const [statusFilter, setStatusFilter] = useState<SrsStatusFilter>('all');
  const [query, setQuery] = useState<string>('');
  const [maskVi, setMaskVi] = useState<boolean>(false);
  const [revealedCardIds, setRevealedCardIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState<number>(1);

  // Flashcard state
  const [fcIdx, setFcIdx] = useState<number>(0);
  const [fcFlipped, setFcFlipped] = useState<boolean>(false);

  // Self-quiz state
  const [quizType, setQuizType] = useState<QuizModeType>('cloze');
  const [quizSize, setQuizSize] = useState<number>(10);
  const [quizQuestions, setQuizQuestions] = useState<GeneratedQuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEncyclopediaVocabDeck()
      .then((cards) => {
        if (!active) return;
        setDeck(cards);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('Không tải được kho Họ từ & Từ vựng. Vui lòng thử tải lại.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const starSet = useMemo(() => new Set(progress.vocabStars), [progress.vocabStars]);

  const globalCounts = useMemo(() => {
    let known = 0;
    let review = 0;
    for (const c of deck) {
      const st = progress.vocabSrs[c.id];
      if (st === 'known') known += 1;
      else if (st === 'review') review += 1;
    }
    const total = deck.length || ENCYCLOPEDIA_TOTAL_VOCAB_CARDS;
    const pct = total > 0 ? Math.round((known * 100) / total) : 0;
    return { known, review, starred: starSet.size, total, pct };
  }, [deck, progress.vocabSrs, starSet]);

  const filteredCards = useMemo(() => {
    const qLow = query.trim().toLowerCase();
    return deck.filter((it) => {
      if (catFilter !== 'all' && it.cat !== catFilter) return false;
      const srs = progress.vocabSrs[it.id];
      if (statusFilter === 'known' && srs !== 'known') return false;
      if (statusFilter === 'review' && srs !== 'review') return false;
      if (statusFilter === 'unlearned' && srs === 'known') return false;
      if (statusFilter === 'starred' && !starSet.has(it.id)) return false;
      if (qLow) {
        const hay = `${it.term} ${it.family} ${it.meaning} ${it.extra} ${it.exampleEn} ${it.exampleVi}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });
  }, [deck, catFilter, statusFilter, query, progress.vocabSrs, starSet]);

  const buildQuiz = useCallback(
    (count: number, onlyWeak: boolean, modeOverride?: QuizModeType) => {
      if (deck.length < 4) return;
      const activeMode = modeOverride || quizType;
      let pool = onlyWeak
        ? deck.filter((it) => progress.vocabSrs[it.id] !== 'known')
        : filteredCards;
      if (pool.length < 4) pool = deck;

      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      const picked = shuffled.slice(0, Math.min(count, shuffled.length));
      const keys = ['A', 'B', 'C', 'D'];

      const items: GeneratedQuizQuestion[] = picked.map((target, idx) => {
        let sameCat = deck.filter((x) => x.cat === target.cat && x.id !== target.id);
        if (sameCat.length < 3) {
          sameCat = deck.filter((x) => x.id !== target.id);
        }
        const distractors = [...sameCat].sort(() => Math.random() - 0.5).slice(0, 3);
        const rawOpts = [target, ...distractors].sort(() => Math.random() - 0.5);
        let ansKey = 'A';
        const options = rawOpts.map((o, oIdx) => {
          const k = keys[oIdx];
          if (o.id === target.id) ansKey = k;
          return {
            key: k,
            text: activeMode === 'cloze' ? o.speak || o.term : o.meaning,
          };
        });

        const stem =
          activeMode === 'cloze'
            ? `${makeClozeSentence(target)}${
                target.exampleVi
                  ? ` — [${target.exampleVi}]`
                  : ` — [Nghĩa gốc: ${target.meaning}]`
              }`
            : `Chọn nghĩa tiếng Việt & sắc thái chuẩn nhất của "${target.term}" (${target.family})`;

        return {
          qid: `vsq-${idx}-${target.id}`,
          itemId: target.id,
          badge: `${target.catLabel} · ${target.chBadge}`,
          stem,
          answer: ansKey,
          options,
          target,
        };
      });

      setQuizSize(count);
      setQuizQuestions(items);
      setQuizAnswers({});
    },
    [deck, filteredCards, progress.vocabSrs, quizType]
  );

  // Auto-seed initial quiz once deck loads so Quiz tab opens ready to play at 0 clicks
  useEffect(() => {
    if (deck.length >= 4 && quizQuestions.length === 0) {
      buildQuiz(10, false);
    }
  }, [deck.length, quizQuestions.length, buildQuiz]);

  // Keyboard shortcuts in Flashcard SRS mode
  useEffect(() => {
    if (subMode !== 'flashcard' || filteredCards.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toUpperCase() || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const safeIdx = ((fcIdx % filteredCards.length) + filteredCards.length) % filteredCards.length;
      const currentCard = filteredCards[safeIdx];
      if (!currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFcFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFcIdx((i) => (i + 1) % filteredCards.length);
        setFcFlipped(false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFcIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
        setFcFlipped(false);
      } else if (e.key === '1') {
        onSetCardSrs(currentCard.id, 'review');
        setFcIdx((i) => (i + 1) % filteredCards.length);
        setFcFlipped(false);
      } else if (e.key === '2') {
        onSetCardSrs(currentCard.id, 'known');
        setFcIdx((i) => (i + 1) % filteredCards.length);
        setFcFlipped(false);
      } else if (e.key === 's' || e.key === 'S') {
        onToggleStar(currentCard.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subMode, filteredCards, fcIdx, onSetCardSrs, onToggleStar]);

  const handleExport = (fmt: 'tsv' | 'csv') => {
    if (filteredCards.length === 0) {
      toast.error('Danh sách lọc hiện đang trống');
      return;
    }
    const nl = '\n';
    let content = '';
    let filename = '';
    let mime = '';

    if (fmt === 'tsv') {
      const lines = filteredCards.map((it) => {
        const front = it.term.replace(/\t/g, ' ');
        const back = `${it.meaning} | ${it.family} | ${it.extra} | Ví dụ: ${it.exampleEn}${
          it.exampleVi ? ` (${it.exampleVi})` : ''
        }`.replace(/\t/g, ' ');
        const tag = it.catLabel.replace(/\s+/g, '_');
        return `${front}\t${back}\t${tag}`;
      });
      content = lines.join(nl);
      filename = `LINGOPRO_ANKI_TOEIC_990_WORD_FAMILY_${filteredCards.length}_THE.tsv`;
      mime = 'text/tab-separated-values;charset=utf-8';
    } else {
      const q = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
      const rows = [
        [
          'Tu_Vung_IPA',
          'Ho_Tu_Word_Family',
          'Nghia_De_Hieu',
          'Cum_Di_Kem_Paraphrase',
          'Vi_Du_Tieng_Anh',
          'Dich_Nghia',
          'Nhom',
          'Chuong',
          'Trang_Thai_SRS',
        ].join(','),
      ];
      for (const it of filteredCards) {
        rows.push(
          [
            q(it.term),
            q(it.family),
            q(it.meaning),
            q(it.extra),
            q(it.exampleEn),
            q(it.exampleVi),
            q(it.catLabel),
            q(it.chBadge),
            q(progress.vocabSrs[it.id] || 'unlearned'),
          ].join(',')
        );
      }
      content = '\uFEFF' + rows.join(nl);
      filename = `LINGOPRO_TU_VUNG_HO_TU_TOEIC_990_${filteredCards.length}_MUC.csv`;
      mime = 'text/csv;charset=utf-8';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`Đã tải xuống ${filename}`);
  };

  if (loading) {
    return (
      <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
          Đang nạp kho 1.294 Thẻ Họ Từ &amp; Cụm Nói–Viết C1...
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Dữ liệu được truyền nén từ RAM cache của máy chủ LingoPro, không làm nặng trình duyệt.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-sm border border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-red-800 dark:text-red-300">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 text-xs font-mono font-bold bg-slate-900 text-white rounded-xs cursor-pointer"
        >
          Tải lại trang
        </button>
      </div>
    );
  }

  // Pagination for List Mode
  const perPage = 24;
  const totalPages = Math.max(1, Math.ceil(filteredCards.length / perPage));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const startIdx = (safePage - 1) * perPage;
  const visibleSlice = filteredCards.slice(startIdx, startIdx + perPage);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  // Flashcard safe card
  const safeFcIdx =
    filteredCards.length > 0
      ? ((fcIdx % filteredCards.length) + filteredCards.length) % filteredCards.length
      : 0;
  const activeFcCard = filteredCards[safeFcIdx] || null;

  // Quiz summary
  let quizAnsweredCount = 0;
  let quizRightCount = 0;
  const quizWrongItemIds: string[] = [];
  for (const qq of quizQuestions) {
    const p = quizAnswers[qq.qid];
    if (p) {
      quizAnsweredCount += 1;
      if (p === qq.answer) quizRightCount += 1;
      else quizWrongItemIds.push(qq.itemId);
    }
  }

  return (
    <div className="space-y-5">
      {/* ── HEADER & EXPORT BAR ── */}
      <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Tập 8 &amp; Tập 2 Tương Tác · Word Family, Neural Audio &amp; SRS
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[11px] font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <Cloud className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {syncBadge === 'synced'
                  ? 'Đã đồng bộ đám mây'
                  : syncBadge === 'syncing'
                    ? 'Đang lưu...'
                    : 'Lưu tức thì trên thiết bị'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
              Phòng Học Từ Vựng, Cây Họ Từ (Word Family) &amp; Tự Tạo Đề Kiểm Tra
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
              Nắm trọn 180 gia đình từ A–Z (~760 từ đơn đủ N-việc / N-người / V / Adj / Adv), 20 cặp tính từ cùng gốc khác nghĩa, 460 từ đơn phân hóa C1, 200 cụm 8 kịch bản công sở và 120 cụm Kin no Phrase — kèm phát âm Neural TTS trên cả điện thoại lẫn máy tính.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleExport('tsv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xs cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất Anki (.TSV)</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-mono font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 rounded-xs cursor-pointer transition-opacity"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất Excel (.CSV)</span>
            </button>
          </div>
        </div>

        {/* ── 4-METRIC SRS LEDGER ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3.5 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Đang lọc hiển thị
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {filteredCards.length}{' '}
              <span className="text-xs font-normal text-slate-500">/ {globalCounts.total}</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xs border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30">
            <div className="text-[11px] font-bold uppercase text-emerald-800 dark:text-emerald-400">
              Đã thuộc vững ({globalCounts.pct}%)
            </div>
            <div className="text-xl font-black text-emerald-900 dark:text-emerald-300 mt-0.5">
              {globalCounts.known} <span className="text-xs font-normal">mục</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xs border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30">
            <div className="text-[11px] font-bold uppercase text-rose-800 dark:text-rose-400">
              Đang đánh dấu cần ôn
            </div>
            <div className="text-xl font-black text-rose-900 dark:text-rose-300 mt-0.5">
              {globalCounts.review} <span className="text-xs font-normal">mục</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xs border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30">
            <div className="text-[11px] font-bold uppercase text-amber-800 dark:text-amber-400">
              Từ khóa gắn sao (*)
            </div>
            <div className="text-xl font-black text-amber-900 dark:text-amber-300 mt-0.5">
              {globalCounts.starred} <span className="text-xs font-normal">mục</span>
            </div>
          </div>
        </div>

        {/* ── MODE SWITCHER, SEARCH & MULTI-DIMENSIONAL FILTERS ── */}
        <div className="p-4 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSubMode('list')}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-mono font-bold rounded-xs border cursor-pointer transition-colors ${
                  subMode === 'list'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                1. Bảng Tra Cứu &amp; Họ Từ
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubMode('flashcard');
                  setFcFlipped(false);
                }}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-mono font-bold rounded-xs border cursor-pointer transition-colors ${
                  subMode === 'flashcard'
                    ? 'bg-amber-700 text-white border-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                2. Thẻ Lật Flashcard SRS
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubMode('quiz');
                  if (quizQuestions.length === 0) buildQuiz(10, false);
                }}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-mono font-bold rounded-xs border cursor-pointer transition-colors ${
                  subMode === 'quiz'
                    ? 'bg-sky-900 text-white border-sky-900 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                3. Tự Tạo Đề Kiểm Tra Quiz
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
              <div className="relative flex-1 sm:flex-initial sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                    setFcIdx(0);
                  }}
                  placeholder="Tìm từ, nhánh applicant, nghĩa Việt..."
                  aria-label="Tìm kiếm họ từ và nghĩa tiếng Việt"
                  className="w-full pl-9 pr-3 py-2 text-base sm:text-sm rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-amber-400"
                />
              </div>

              {subMode === 'list' && (
                <button
                  type="button"
                  onClick={() => {
                    setMaskVi((m) => !m);
                    setRevealedCardIds({});
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-mono font-bold rounded-xs border cursor-pointer transition-colors ${
                    maskVi
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {maskVi ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{maskVi ? 'Đang che nghĩa Việt' : 'Che nghĩa tự nhẩm'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            {VOCAB_CATEGORY_OPTIONS.map((cat) => {
              const active = catFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCatFilter(cat.id);
                    setPage(1);
                    setFcIdx(0);
                    setFcFlipped(false);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-xs border cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Progress Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono font-bold uppercase text-slate-500 mr-1">
              Tiến độ:
            </span>
            {(
              [
                { id: 'all', label: 'Mọi trạng thái' },
                { id: 'unlearned', label: 'Chưa thuộc' },
                { id: 'review', label: 'Đang cần ôn' },
                { id: 'known', label: 'Đã thuộc vững' },
                { id: 'starred', label: 'Gắn sao (*)' },
              ] as const
            ).map((st) => {
              const active = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.id);
                    setPage(1);
                    setFcIdx(0);
                    setFcFlipped(false);
                  }}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-xs border cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── MODE 1: WORD-FAMILY & EXAMPLE REFERENCE CARDS ── */}
      {subMode === 'list' && (
        <section className="space-y-3">
          {visibleSlice.length === 0 ? (
            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              Không có mục từ nào khớp bộ lọc hiện tại. Hãy chọn nhóm khác hoặc xóa từ khóa tìm kiếm.
            </div>
          ) : (
            visibleSlice.map((it) => {
              const srs = progress.vocabSrs[it.id];
              const isStar = starSet.has(it.id);
              const isMasked = maskVi && !revealedCardIds[it.id];
              const cardBorder =
                srs === 'known'
                  ? 'border-emerald-400 dark:border-emerald-800 bg-white dark:bg-slate-900'
                  : srs === 'review'
                    ? 'border-rose-400 dark:border-rose-800 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';

              return (
                <article
                  key={it.id}
                  className={`rounded-sm border p-4 sm:p-5 transition-colors ${cardBorder}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xs">
                        {it.catLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenChapter(it.chId)}
                        className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-sky-800 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{it.chBadge} →</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playToeicWordAudio(it.speak, 'US')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] text-xs font-mono font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xs cursor-pointer"
                        title="Nghe phát âm giọng Mỹ (Neural TTS)"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                        <span>US</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => playToeicWordAudio(it.speak, 'UK')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] text-xs font-mono font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xs cursor-pointer"
                        title="Nghe phát âm giọng Anh"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                        <span>UK</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStar(it.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] text-xs font-mono font-bold border rounded-xs cursor-pointer ${
                          isStar
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${isStar ? 'fill-current' : ''}`} />
                        <span>{isStar ? 'Đã sao' : 'Sao'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-5 space-y-2">
                      <div className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                        {it.term}
                      </div>
                      <div className="p-3 rounded-xs bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                        <span className="font-mono font-bold uppercase text-[10px] tracking-wider text-sky-800 dark:text-sky-400 block mb-0.5">
                          Họ Từ Phái Sinh (Word Family)
                        </span>
                        {it.family}
                      </div>
                    </div>

                    <div className="lg:col-span-7 space-y-2">
                      <div
                        onClick={() => {
                          if (maskVi) {
                            setRevealedCardIds((prev) => ({ ...prev, [it.id]: !prev[it.id] }));
                          }
                        }}
                        className={`text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed ${
                          isMasked ? 'blur-xs select-none cursor-pointer' : ''
                        }`}
                        title={isMasked ? 'Nhấp để mở nghĩa tiếng Việt' : undefined}
                      >
                        <span className="font-mono text-xs font-bold uppercase text-amber-700 dark:text-amber-400 mr-1.5">
                          Nghĩa dễ hiểu:
                        </span>
                        {it.meaning}
                      </div>

                      <div className="text-xs font-medium text-sky-800 dark:text-sky-300">
                        {it.extra}
                      </div>

                      <div className="p-3 rounded-xs bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 text-xs leading-relaxed space-y-1">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          Ví dụ: {it.exampleEn}
                        </div>
                        {it.exampleVi && (
                          <div
                            onClick={() => {
                              if (maskVi) {
                                setRevealedCardIds((prev) => ({ ...prev, [it.id]: !prev[it.id] }));
                              }
                            }}
                            className={`text-slate-600 dark:text-slate-400 ${
                              isMasked ? 'blur-xs select-none cursor-pointer' : ''
                            }`}
                          >
                            Dịch: {it.exampleVi}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onSetCardSrs(it.id, srs === 'review' ? null : 'review')}
                          className={`px-3 py-1.5 min-h-[36px] text-xs font-mono font-bold border rounded-xs cursor-pointer transition-colors ${
                            srs === 'review'
                              ? 'bg-rose-700 text-white border-rose-700'
                              : 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                          }`}
                        >
                          Cần ôn lại
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetCardSrs(it.id, srs === 'known' ? null : 'known')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-mono font-bold border rounded-xs cursor-pointer transition-colors ${
                            srs === 'known'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {srs === 'known' && <Check className="h-3.5 w-3.5" />}
                          <span>Đã thuộc vững</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}

          {/* Numbered Pagination 1, 2, 3... */}
          {filteredCards.length > perPage && (
            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Mục {startIdx + 1}–{Math.min(filteredCards.length, startIdx + perPage)} /{' '}
                {filteredCards.length}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 min-h-[36px] border border-slate-300 dark:border-slate-700 rounded-xs disabled:opacity-40 cursor-pointer"
                >
                  ← Trước
                </button>
                {pageNumbers.map((num, idx) => {
                  const prev = pageNumbers[idx - 1];
                  const showGap = prev !== undefined && num - prev > 1;
                  return (
                    <React.Fragment key={num}>
                      {showGap && <span className="px-1 text-slate-400">…</span>}
                      <button
                        type="button"
                        onClick={() => setPage(num)}
                        className={`px-2.5 py-1.5 min-h-[36px] min-w-[36px] border rounded-xs font-bold cursor-pointer ${
                          num === safePage
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {num}
                      </button>
                    </React.Fragment>
                  );
                })}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1.5 min-h-[36px] border border-slate-300 dark:border-slate-700 rounded-xs disabled:opacity-40 cursor-pointer"
                >
                  Sau →
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── MODE 2: INTERACTIVE SRS FLASHCARD STUDIO ── */}
      {subMode === 'flashcard' && (
        <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-4">
          {!activeFcCard ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Danh sách lọc hiện đang trống. Hãy chọn nhóm từ khác để lật thẻ Flashcard.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  Thẻ {safeFcIdx + 1} / {filteredCards.length} · {activeFcCard.catLabel} (
                  {activeFcCard.chBadge})
                </span>
                <span className="hidden sm:inline">
                  Phím tắt: Space lật · ←/→ chuyển · 1 Cần ôn · 2 Đã thuộc · S Sao
                </span>
              </div>

              <div
                onClick={() => setFcFlipped((f) => !f)}
                className="cursor-pointer rounded-sm border-2 border-slate-900 dark:border-slate-600 bg-slate-50 dark:bg-slate-950 p-6 sm:p-9 min-h-[300px] flex flex-col justify-between transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 text-[11px] font-mono font-bold uppercase bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-xs">
                    {fcFlipped
                      ? 'Mặt sau · Cây Họ Từ, Nghĩa & Ví dụ'
                      : 'Mặt trước · Chạm vào thẻ để lật'}
                  </span>

                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => playToeicWordAudio(activeFcCard.speak, 'US')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] text-xs font-mono font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xs cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                      <span>Phát âm US</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playToeicWordAudio(activeFcCard.speak, 'UK')}
                      className="px-2.5 py-1.5 min-h-[38px] text-xs font-mono font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xs cursor-pointer"
                    >
                      UK
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStar(activeFcCard.id)}
                      className={`px-3 py-1.5 min-h-[38px] text-xs font-mono font-bold border rounded-xs cursor-pointer ${
                        starSet.has(activeFcCard.id)
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {starSet.has(activeFcCard.id) ? 'Đã sao *' : 'Gắn sao'}
                    </button>
                  </div>
                </div>

                {!fcFlipped ? (
                  <div className="my-7 text-center space-y-3">
                    <div className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                      {activeFcCard.term}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
                      Gợi ý ngữ cảnh:{' '}
                      <span className="italic text-sky-800 dark:text-sky-300 font-medium">
                        {makeClozeSentence(activeFcCard)}
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="my-5 space-y-3">
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                      {activeFcCard.term}{' '}
                      <span className="text-base font-bold text-amber-700 dark:text-amber-400">
                        — {activeFcCard.meaning}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xs bg-white dark:bg-slate-900 border border-sky-800/40 dark:border-sky-500/40 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                      <strong className="block font-mono text-xs uppercase tracking-wider text-sky-800 dark:text-sky-400 mb-1">
                        Cây Họ Từ Phái Sinh (Word Family):
                      </strong>
                      {activeFcCard.family}
                    </div>
                    <div className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                      {activeFcCard.extra}
                    </div>
                    <div className="p-3.5 rounded-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        Ví dụ: {activeFcCard.exampleEn}
                      </div>
                      {activeFcCard.exampleVi && (
                        <div className="text-slate-600 dark:text-slate-400">
                          Dịch nghĩa: {activeFcCard.exampleVi}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500">
                  <span>
                    Trạng thái:{' '}
                    <strong>
                      {progress.vocabSrs[activeFcCard.id] === 'known'
                        ? 'Đã thuộc vững'
                        : progress.vocabSrs[activeFcCard.id] === 'review'
                          ? 'Đang cần ôn'
                          : 'Chưa chấm'}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Chạm để lật thẻ</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFcIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
                      setFcFlipped(false);
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 rounded-xs cursor-pointer"
                  >
                    ← Thẻ trước
                  </button>
                  <button
                    type="button"
                    onClick={() => setFcFlipped((f) => !f)}
                    className="px-3.5 py-2.5 min-h-[44px] text-xs font-mono font-bold border border-slate-900 dark:border-slate-400 rounded-xs cursor-pointer"
                  >
                    Lật thẻ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFcIdx((i) => (i + 1) % filteredCards.length);
                      setFcFlipped(false);
                    }}
                    className="px-3.5 py-2.5 min-h-[44px] text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 rounded-xs cursor-pointer"
                  >
                    Thẻ tiếp →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (filteredCards.length > 1) {
                        setFcIdx(Math.floor(Math.random() * filteredCards.length));
                        setFcFlipped(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2.5 min-h-[44px] text-xs font-mono font-semibold border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xs cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Ngẫu nhiên</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSetCardSrs(activeFcCard.id, 'review');
                      setFcIdx((i) => (i + 1) % filteredCards.length);
                      setFcFlipped(false);
                    }}
                    className="px-4 py-2.5 min-h-[44px] text-xs font-mono font-bold bg-rose-700 text-white hover:bg-rose-800 rounded-xs cursor-pointer"
                  >
                    Chưa thuộc · Ôn lại (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetCardSrs(activeFcCard.id, 'known');
                      setFcIdx((i) => (i + 1) % filteredCards.length);
                      setFcFlipped(false);
                    }}
                    className="px-4 py-2.5 min-h-[44px] text-xs font-mono font-bold bg-emerald-700 text-white hover:bg-emerald-800 rounded-xs cursor-pointer"
                  >
                    Đã thuộc vững (2)
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* ── MODE 3: DYNAMIC SELF-QUIZ GENERATOR ── */}
      {subMode === 'quiz' && (
        <section className="space-y-4">
          <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono font-bold uppercase text-amber-700 dark:text-amber-400">
                Máy Sinh Đề Trắc Nghiệm Trực Tiếp Từ Nhóm Đang Lọc
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                Tiến độ đề này: Đã làm {quizAnsweredCount}/{quizQuestions.length} · Đúng{' '}
                {quizRightCount}/{quizQuestions.length} câu
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizType('cloze');
                  buildQuiz(quizSize, false, 'cloze');
                }}
                className={`px-3 py-2 min-h-[38px] text-xs font-mono font-bold border rounded-xs cursor-pointer ${
                  quizType === 'cloze'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                }`}
              >
                Kiểu Điền Từ Ngữ Cảnh
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizType('meaning');
                  buildQuiz(quizSize, false, 'meaning');
                }}
                className={`px-3 py-2 min-h-[38px] text-xs font-mono font-bold border rounded-xs cursor-pointer ${
                  quizType === 'meaning'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                }`}
              >
                Kiểu Phản Xạ Nghĩa
              </button>
              <button
                type="button"
                onClick={() => {
                  buildQuiz(10, false);
                  toast.success('Đã sinh đề mới 10 câu từ nhóm đang lọc');
                }}
                className="px-3 py-2 min-h-[38px] text-xs font-mono font-bold bg-sky-900 text-white rounded-xs cursor-pointer"
              >
                Đề mới 10 câu
              </button>
              <button
                type="button"
                onClick={() => {
                  buildQuiz(20, false);
                  toast.success('Đã sinh đề mới 20 câu');
                }}
                className="px-3 py-2 min-h-[38px] text-xs font-mono font-bold border border-sky-800 text-sky-900 dark:text-sky-300 rounded-xs cursor-pointer"
              >
                Đề 20 câu
              </button>
              <button
                type="button"
                onClick={() => {
                  buildQuiz(10, true);
                  toast.success('Đã sinh đề 10 câu từ các mục Chưa thuộc');
                }}
                className="px-3 py-2 min-h-[38px] text-xs font-mono font-bold bg-amber-700 text-white rounded-xs cursor-pointer"
              >
                10 câu Chưa thuộc
              </button>
              {quizWrongItemIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onBatchMarkReview(quizWrongItemIds);
                    toast.success(
                      `Đã chuyển ${quizWrongItemIds.length} mục làm sai vào danh sách Cần ôn lại`
                    );
                  }}
                  className="px-3 py-2 min-h-[38px] text-xs font-mono font-bold border border-rose-600 text-rose-700 dark:text-rose-400 rounded-xs cursor-pointer"
                >
                  Đưa {quizWrongItemIds.length} câu sai vào Cần ôn
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {quizQuestions.map((qq, idx) => {
              const pick = quizAnswers[qq.qid] || null;
              return (
                <div
                  key={qq.qid}
                  className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400">
                      Câu {idx + 1} · {qq.badge}
                    </span>
                    {pick ? (
                      <span
                        className={`text-xs font-mono font-bold ${
                          pick === qq.answer
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {pick === qq.answer ? 'Chính xác' : 'Sai — Xem cây Họ từ bên dưới'}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Chọn phương án</span>
                    )}
                  </div>

                  <p className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed mb-3">
                    {qq.stem}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {qq.options.map((opt) => {
                      let cls =
                        'bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100';
                      if (pick) {
                        if (opt.key === qq.answer) {
                          cls =
                            'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-950 dark:text-emerald-200 font-bold';
                        } else if (opt.key === pick) {
                          cls =
                            'bg-rose-50 dark:bg-rose-950/50 border-rose-600 text-rose-900 dark:text-rose-200';
                        } else {
                          cls =
                            'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [qq.qid]: opt.key }))
                          }
                          className={`w-full text-left px-3.5 py-2.5 min-h-[44px] border rounded-xs text-sm transition-colors flex items-start gap-2 cursor-pointer ${cls}`}
                        >
                          <span className="font-mono font-bold shrink-0">({opt.key})</span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  {pick && (
                    <div className="mt-3 p-3.5 rounded-xs bg-slate-50 dark:bg-slate-950 border-l-4 border-l-sky-800 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                      <div className="font-bold text-sky-900 dark:text-sky-300 flex items-center justify-between">
                        <span>
                          Đáp án ({qq.answer}): {qq.target.term} — {qq.target.meaning}
                        </span>
                        <button
                          type="button"
                          onClick={() => playToeicWordAudio(qq.target.speak, 'US')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 border border-slate-300 dark:border-slate-700 rounded-xs font-mono cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>Nghe</span>
                        </button>
                      </div>
                      <div className="text-slate-800 dark:text-slate-200">
                        <strong>Họ từ (Word Family):</strong> {qq.target.family}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        <strong>Ví dụ gốc:</strong> {qq.target.exampleEn}
                        {qq.target.exampleVi ? ` (${qq.target.exampleVi})` : ''}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
