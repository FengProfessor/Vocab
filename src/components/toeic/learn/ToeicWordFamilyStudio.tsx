'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  EyeOff,
  Headphones,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  VOCAB_CATEGORY_OPTIONS,
  type EncyclopediaVocabCard,
  type VocabCategorySlug,
} from '@/lib/toeic-encyclopedia-meta';
import {
  FSRS_STAGE_DAYS,
  fetchEncyclopediaVocabDeck,
  formatFsrsNextInterval,
  isVocabCardDueToday,
  playToeicSentenceAudio,
  playToeicWordAudio,
  stopToeicAudio,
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

type StudioTab = 'sprint' | 'browser' | 'quiz';
type StatusFilter = 'all' | 'due' | 'starred' | 'review' | 'unseen' | 'known';

interface GeneratedQuizItem {
  card: EncyclopediaVocabCard;
  promptEnMasked: string;
  options: Array<{ id: string; label: string }>;
  correctId: string;
}

const PAGE_SIZE = 12;

function maskTargetInSentence(sentence: string, term: string): string {
  if (!sentence) return '';
  const cleanHead = term
    .replace(/^\d+\.\s*/, '')
    .replace(/\([^)]*\)/g, '')
    .split('/')[0]
    .trim();
  if (!cleanHead || cleanHead.length < 3) return sentence;
  const firstWord = cleanHead.split(/\s+/)[0].replace(/[^A-Za-z-]/g, '');
  if (firstWord.length < 3) return sentence;
  const stem = firstWord.slice(0, Math.max(3, firstWord.length - 2));
  const rx = new RegExp(`\\b${stem}[A-Za-z-]*\\b`, 'gi');
  const masked = sentence.replace(rx, '______');
  return masked === sentence ? `______ — ${sentence}` : masked;
}

export function ToeicWordFamilyStudio({
  progress,
  syncBadge,
  onSetCardSrs,
  onBatchMarkReview,
  onToggleStar,
  onOpenChapter,
}: ToeicWordFamilyStudioProps) {
  const [cards, setCards] = useState<EncyclopediaVocabCard[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [studioTab, setStudioTab] = useState<StudioTab>('sprint');
  const [selectedCat, setSelectedCat] = useState<VocabCategorySlug>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState<string>('');
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [committedQuery, setCommittedQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [maskMeanings, setMaskMeanings] = useState<boolean>(false);
  const [revealedCardIds, setRevealedCardIds] = useState<Record<string, boolean>>({});

  // FSRS-Lite 10-Card Daily Sprint + Audio Cloze state
  const [sprintIdx, setSprintIdx] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [audioClozeMode, setAudioClozeMode] = useState<boolean>(true);
  const [sprintSeed, setSprintSeed] = useState<number>(0);

  // 10-Question Active Quiz state
  const [quizItems, setQuizItems] = useState<GeneratedQuizItem[]>([]);
  const [quizPicks, setQuizPicks] = useState<Record<number, string>>({});

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    fetchEncyclopediaVocabDeck()
      .then((list) => {
        if (cancelled) return;
        setCards(list);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải bộ thẻ Họ Từ');
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
      stopToeicAudio();
    };
  }, []);

  useEffect(() => {
    if (!isComposing) {
      setCommittedQuery(query.trim().toLowerCase());
      setPage(1);
    }
  }, [query, isComposing]);

  const starSet = useMemo(() => new Set(progress.vocabStars), [progress.vocabStars]);

  const deckStats = useMemo(() => {
    const now = Date.now();
    let known = 0;
    let review = 0;
    let dueToday = 0;
    for (const c of cards) {
      const st = progress.vocabSrs[c.id];
      if (st === 'known') known += 1;
      if (st === 'review') review += 1;
      if (isVocabCardDueToday(c.id, progress, now)) dueToday += 1;
    }
    return { total: cards.length, known, review, dueToday, starred: starSet.size };
  }, [cards, progress, starSet.size]);

  const filteredCards = useMemo(() => {
    const now = Date.now();
    return cards.filter((c) => {
      if (selectedCat !== 'all' && c.cat !== selectedCat) return false;
      const st = progress.vocabSrs[c.id];
      if (statusFilter === 'due' && !isVocabCardDueToday(c.id, progress, now)) return false;
      if (statusFilter === 'starred' && !starSet.has(c.id)) return false;
      if (statusFilter === 'review' && st !== 'review') return false;
      if (statusFilter === 'known' && st !== 'known') return false;
      if (statusFilter === 'unseen' && Boolean(st)) return false;

      if (committedQuery) {
        const hay = `${c.term} ${c.family} ${c.meaning} ${c.extra} ${c.exampleEn}`.toLowerCase();
        if (!hay.includes(committedQuery)) return false;
      }
      return true;
    });
  }, [cards, committedQuery, progress, selectedCat, starSet, statusFilter]);

  // Build calm 10-card daily FSRS sprint queue: due cards first -> starred -> unseen in selected category
  const sprintDeck = useMemo(() => {
    if (cards.length === 0) return [];
    const now = Date.now();
    const pool = selectedCat === 'all' ? cards : cards.filter((c) => c.cat === selectedCat);
    const due = pool.filter((c) => isVocabCardDueToday(c.id, progress, now));
    const starred = pool.filter((c) => !due.includes(c) && starSet.has(c.id));
    const unseen = pool.filter((c) => !progress.vocabSrs[c.id] && !starSet.has(c.id));
    const offset = (sprintSeed * 10) % Math.max(1, unseen.length);
    const rotatedUnseen = [...unseen.slice(offset), ...unseen.slice(0, offset)];
    return [...due, ...starred, ...rotatedUnseen, ...pool].slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, selectedCat, sprintSeed]);

  const currentSprintCard = sprintDeck[Math.min(sprintIdx, Math.max(0, sprintDeck.length - 1))];

  const buildNewQuiz = useCallback(() => {
    const basePool = filteredCards.length >= 10 ? filteredCards : cards;
    if (basePool.length < 4) return;
    const shuffled = [...basePool].sort(() => Math.random() - 0.5).slice(0, 10);
    const built: GeneratedQuizItem[] = shuffled.map((card) => {
      const distractors = basePool
        .filter((x) => x.id !== card.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const opts = [card, ...distractors]
        .sort(() => Math.random() - 0.5)
        .map((item) => ({
          id: item.id,
          label: `${item.term} — ${item.meaning.slice(0, 58)}`,
        }));
      return {
        card,
        promptEnMasked: maskTargetInSentence(card.exampleEn || card.extra, card.speak || card.term),
        options: opts,
        correctId: card.id,
      };
    });
    setQuizItems(built);
    setQuizPicks({});
  }, [cards, filteredCards]);

  useEffect(() => {
    if (studioTab === 'quiz' && quizItems.length === 0 && cards.length >= 4) {
      buildNewQuiz();
    }
  }, [buildNewQuiz, cards.length, quizItems.length, studioTab]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCards = useMemo(
    () => filteredCards.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredCards, safePage]
  );

  const handleSprintGrade = (grade: 'known' | 'review') => {
    if (!currentSprintCard) return;
    onSetCardSrs(currentSprintCard.id, grade);
    setIsFlipped(false);
    if (sprintIdx + 1 < sprintDeck.length) {
      const nextCard = sprintDeck[sprintIdx + 1];
      setSprintIdx((i) => i + 1);
      if (audioClozeMode && nextCard?.exampleEn) {
        playToeicSentenceAudio(nextCard.exampleEn, { accent: 'US', rate: 0.96 });
      }
    } else {
      setSprintIdx(0);
      setSprintSeed((s) => s + 1);
    }
  };

  if (isLoading) {
    return (
      <div className="p-10 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center font-mono text-xs text-slate-500">
        Đang khởi tạo kho 1.294 thẻ Họ Từ &amp; 160 Cụm Nói–Viết C1...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-6 rounded-xs border border-rose-300 bg-rose-50 text-rose-900 text-sm">
        {loadError}
      </div>
    );
  }

  const currentStage = currentSprintCard ? progress.vocabStage?.[currentSprintCard.id] || 0 : 0;
  const nextKnownStage = Math.min(FSRS_STAGE_DAYS.length - 1, Math.max(1, currentStage + 1));

  return (
    <div className="space-y-5">
      {/* ── 1. CALM FSRS-LITE HEADER & MODE TABS ── */}
      <div className="p-4 sm:p-5 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="px-2 py-0.5 rounded-xs bg-amber-500 text-slate-950 font-extrabold">
              FSRS-LITE · 1d → 3d → 7d → 21d → 45d
            </span>
            <span className="text-slate-600 dark:text-slate-300 font-semibold tabular-nums">
              Đến hạn hôm nay: <strong className="text-rose-700 dark:text-rose-400">{deckStats.dueToday}</strong> thẻ · Đã thuộc:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">{deckStats.known}</strong> · Đánh dấu sao:{' '}
              <strong>{deckStats.starred}</strong>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Cloud className="h-3.5 w-3.5" />
              {syncBadge === 'synced' ? 'Đã lưu Cloud' : 'Lưu tức thì'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            Phòng Học Họ Từ A–Z, Từ Đơn Phân Hóa &amp; 160 Cụm Nói–Viết C1 (Audio Cloze)
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setStudioTab('sprint')}
            className={`px-3 py-2 min-h-[40px] rounded-xs border font-bold cursor-pointer ${
              studioTab === 'sprint'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            1. Lượt Ôn 10 Thẻ Hôm Nay
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('browser')}
            className={`px-3 py-2 min-h-[40px] rounded-xs border font-bold cursor-pointer ${
              studioTab === 'browser'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            2. Bàn Tra Cứu ({deckStats.total.toLocaleString('vi-VN')})
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioTab('quiz');
              if (quizItems.length === 0) buildNewQuiz();
            }}
            className={`px-3 py-2 min-h-[40px] rounded-xs border font-bold cursor-pointer ${
              studioTab === 'quiz'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            3. Quiz Nghe Điền Từ (10 Câu)
          </button>
        </div>
      </div>

      {/* Category Filter Strip (Shared across all 3 tabs) */}
      <div className="flex flex-wrap gap-1.5">
        {VOCAB_CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCat(cat.id);
              setSprintIdx(0);
              setIsFlipped(false);
              setPage(1);
            }}
            className={`px-2.5 py-1.5 rounded-xs border font-mono text-xs font-bold transition cursor-pointer tabular-nums ${
              selectedCat === cat.id
                ? 'border-amber-600 bg-amber-500 text-slate-950'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
            }`}
          >
            {cat.shortLabel} ({cat.countHint})
          </button>
        ))}
      </div>

      {/* ── MODE 1: 10-CARD DAILY FSRS SPRINT + AUDIO CLOZE ── */}
      {studioTab === 'sprint' && currentSprintCard && (
        <div className="p-5 sm:p-8 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 font-bold tabular-nums">
                Thẻ {sprintIdx + 1} / {sprintDeck.length}
              </span>
              <span className="text-amber-700 dark:text-amber-400 font-bold">
                {currentSprintCard.catLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAudioClozeMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs border font-mono text-xs font-bold cursor-pointer ${
                  audioClozeMode
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>{audioClozeMode ? 'Chế độ Nghe Điền Câu: BẬT' : 'Chế độ Thẻ Chuẩn'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleStar(currentSprintCard.id)}
                aria-label="Đánh dấu sao thẻ này"
                className="p-1.5 rounded-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <Star
                  className={`h-4 w-4 ${
                    starSet.has(currentSprintCard.id)
                      ? 'fill-amber-400 text-amber-500'
                      : 'text-slate-400'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Flashcard Front / Audio Cloze Stimulus */}
          <div className="py-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playToeicWordAudio(currentSprintCard.speak || currentSprintCard.term, 'US')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xs bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-mono text-xs font-bold cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>Nghe từ US</span>
              </button>
              <button
                type="button"
                onClick={() => playToeicWordAudio(currentSprintCard.speak || currentSprintCard.term, 'UK')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-bold cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>Giọng UK</span>
              </button>
              {currentSprintCard.exampleEn && (
                <button
                  type="button"
                  onClick={() =>
                    playToeicSentenceAudio(currentSprintCard.exampleEn, {
                      accent: 'US',
                      rate: 0.95,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xs border border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-mono text-xs font-bold cursor-pointer"
                >
                  <Headphones className="h-4 w-4" />
                  <span>Nghe cả câu ví dụ</span>
                </button>
              )}
            </div>

            {audioClozeMode && !isFlipped && currentSprintCard.exampleEn ? (
              <div className="p-4 rounded-xs border-l-4 border-amber-500 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="font-mono text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                  Nghe câu ngữ cảnh &amp; nhớ lại từ/cụm C1 còn khuyết:
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                  {maskTargetInSentence(
                    currentSprintCard.exampleEn,
                    currentSprintCard.speak || currentSprintCard.term
                  )}
                </p>
                {currentSprintCard.family && (
                  <p className="text-xs font-mono text-slate-500">
                    Gợi ý họ từ: {currentSprintCard.family}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {currentSprintCard.term}
                </h3>
                {currentSprintCard.family && (
                  <p className="mt-1.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                    Họ từ / Cấu trúc: {currentSprintCard.family}
                  </p>
                )}
              </div>
            )}

            {isFlipped ? (
              <div className="p-4 rounded-xs border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 space-y-2.5">
                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  {currentSprintCard.term} —{' '}
                  <span className="text-emerald-800 dark:text-emerald-300">
                    {currentSprintCard.meaning}
                  </span>
                </div>
                {currentSprintCard.extra && (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    <strong>Mẹo bẫy &amp; Ngữ cảnh ETS:</strong> {currentSprintCard.extra}
                  </p>
                )}
                {currentSprintCard.exampleEn && (
                  <div className="pt-1 border-t border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm space-y-0.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      &ldquo;{currentSprintCard.exampleEn}&rdquo;
                    </p>
                    {currentSprintCard.exampleVi && (
                      <p className="text-slate-600 dark:text-slate-400">
                        → {currentSprintCard.exampleVi}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                className="w-full py-4 rounded-xs border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Bấm để lật xem nghĩa, mẹo bẫy ETS &amp; câu ví dụ đầy đủ
              </button>
            )}
          </div>

          {/* FSRS Grading Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleSprintGrade('review')}
              className="min-h-[44px] px-4 py-2.5 rounded-xs border border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 font-mono text-xs font-extrabold cursor-pointer"
            >
              Chưa chắc · Ôn lại hôm nay
            </button>
            <button
              type="button"
              onClick={() => handleSprintGrade('known')}
              className="min-h-[44px] px-4 py-2.5 rounded-xs bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-xs font-extrabold cursor-pointer"
            >
              Đã thuộc · Nhắc sau {formatFsrsNextInterval(nextKnownStage)}
            </button>
            <button
              type="button"
              onClick={() => onOpenChapter(currentSprintCard.chId)}
              className="min-h-[44px] px-3 py-2.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Mở {currentSprintCard.chBadge} →
            </button>
          </div>
        </div>
      )}

      {/* ── MODE 2: FULL 1,294-CARD INTERACTIVE DICTIONARY BROWSER ── */}
      {studioTab === 'browser' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onCompositionStart={() => setIsComposing(true)}
                onCompositionEnd={(e) => {
                  setIsComposing(false);
                  setQuery(e.currentTarget.value);
                }}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm từ, họ từ, giới từ hoặc nghĩa tiếng Việt..."
                className="w-full pl-9 pr-8 py-2 text-base sm:text-xs rounded-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'due', label: `Đến hạn (${deckStats.dueToday})` },
                  { id: 'starred', label: `Sao (${deckStats.starred})` },
                  { id: 'review', label: `Cần ôn (${deckStats.review})` },
                  { id: 'unseen', label: 'Chưa học' },
                  { id: 'known', label: `Thuộc (${deckStats.known})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-xs border font-bold cursor-pointer ${
                    statusFilter === st.id
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMaskMeanings((v) => !v);
                  setRevealedCardIds({});
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xs border border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 font-bold cursor-pointer"
              >
                {maskMeanings ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{maskMeanings ? 'Hiện nghĩa' : 'Che nghĩa tự nhẩm'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pagedCards.map((c) => {
              const st = progress.vocabSrs[c.id];
              const stage = progress.vocabStage?.[c.id] || 0;
              const isMasked = maskMeanings && !revealedCardIds[c.id];

              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                          {c.catLabel} · {c.chBadge}
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {c.term}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => playToeicWordAudio(c.speak || c.term, 'US')}
                          title="Nghe phát âm US"
                          className="px-2 py-1 rounded-xs border border-slate-200 dark:border-slate-700 hover:bg-amber-50 font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-amber-600" />
                          <span>US</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => playToeicWordAudio(c.speak || c.term, 'UK')}
                          title="Nghe phát âm UK"
                          className="px-2 py-1 rounded-xs border border-slate-200 dark:border-slate-700 hover:bg-amber-50 font-mono text-[11px] font-bold cursor-pointer"
                        >
                          UK
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleStar(c.id)}
                          aria-label="Đánh dấu sao"
                          className="p-1.5 rounded-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              starSet.has(c.id) ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {c.family && (
                      <div className="font-mono text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 rounded-xs border border-slate-200/80 dark:border-slate-800">
                        {c.family}
                      </div>
                    )}

                    {isMasked ? (
                      <button
                        type="button"
                        onClick={() => setRevealedCardIds((p) => ({ ...p, [c.id]: true }))}
                        className="w-full py-2 px-3 rounded-xs border border-dashed border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-500 cursor-pointer text-left"
                      >
                        Đang che nghĩa Active Recall — bấm để kiểm tra
                      </button>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          {c.meaning}
                        </p>
                        {c.extra && (
                          <p className="text-xs text-slate-600 dark:text-slate-400">{c.extra}</p>
                        )}
                        {c.exampleEn && (
                          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2 text-xs">
                            <div className="space-y-0.5">
                              <p className="italic text-slate-800 dark:text-slate-200">
                                &ldquo;{c.exampleEn}&rdquo;
                              </p>
                              {c.exampleVi && (
                                <p className="text-slate-500 dark:text-slate-400">{c.exampleVi}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                playToeicSentenceAudio(c.exampleEn, { accent: 'US', rate: 0.95 })
                              }
                              title="Nghe đọc cả câu ví dụ"
                              className="p-1.5 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 shrink-0 cursor-pointer"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSetCardSrs(c.id, st === 'known' ? null : 'known')}
                        className={`px-2 py-1 rounded-xs border font-bold cursor-pointer ${
                          st === 'known'
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {st === 'known'
                          ? `✓ Thuộc (${formatFsrsNextInterval(stage)})`
                          : 'Đánh dấu Thuộc'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetCardSrs(c.id, st === 'review' ? null : 'review')}
                        className={`px-2 py-1 rounded-xs border font-bold cursor-pointer ${
                          st === 'review'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Cần ôn
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenChapter(c.chId)}
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-amber-400 underline cursor-pointer"
                    >
                      {c.chId.toUpperCase()} →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Numbered 12-Card Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 pt-2 font-mono text-xs tabular-nums">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trang trước</span>
              </button>
              <span>
                Trang <strong>{safePage}</strong> / {totalPages} ({filteredCards.length} thẻ)
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── MODE 3: 10-QUESTION AUDIO-CLOZE VOCABULARY QUIZ ── */}
      {studioTab === 'quiz' && (
        <div className="p-5 sm:p-6 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <span className="font-mono text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                Kiểm tra phản xạ điền từ &amp; nghe câu ngữ cảnh
              </span>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Đề 10 Câu Tự Sinh Từ Nhóm Đang Chọn (Câu sai tự động đẩy vào danh sách Cần Ôn FSRS)
              </h3>
            </div>
            <button
              type="button"
              onClick={buildNewQuiz}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xs bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-mono text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Sinh đề 10 câu mới</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {quizItems.map((item, idx) => {
              const pickedId = quizPicks[idx];
              const answered = Boolean(pickedId);
              return (
                <div key={`${item.card.id}-${idx}`} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 flex-1">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        Câu {idx + 1}/10 · {item.card.catLabel}
                      </span>
                      <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {item.promptEnMasked}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Nghĩa đích: {item.card.meaning}
                      </p>
                    </div>
                    {item.card.exampleEn && (
                      <button
                        type="button"
                        onClick={() =>
                          playToeicSentenceAudio(item.card.exampleEn, { accent: 'US', rate: 0.95 })
                        }
                        className="px-2.5 py-1.5 rounded-xs border border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-mono text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Nghe câu đầy đủ</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.options.map((opt) => {
                      const isCorrect = opt.id === item.correctId;
                      const isPicked = pickedId === opt.id;
                      let cls =
                        'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-500';
                      if (answered) {
                        if (isCorrect) {
                          cls =
                            'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200 font-bold';
                        } else if (isPicked) {
                          cls =
                            'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200';
                        }
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (answered) return;
                            setQuizPicks((p) => ({ ...p, [idx]: opt.id }));
                            if (opt.id === item.correctId) {
                              onSetCardSrs(item.card.id, 'known');
                            } else {
                              onBatchMarkReview([item.card.id]);
                            }
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xs border text-left text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                        >
                          <span className="line-clamp-2">{opt.label}</span>
                          {answered && isCorrect && (
                            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Kết quả:{' '}
                {
                  Object.entries(quizPicks).filter(
                    ([k, v]) => quizItems[Number(k)]?.correctId === v
                  ).length
                }
                /{quizItems.length} câu đúng
              </span>
            </span>
            <button
              type="button"
              onClick={() => setStudioTab('sprint')}
              className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400 underline cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Về Lượt Ôn 10 Thẻ FSRS</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
