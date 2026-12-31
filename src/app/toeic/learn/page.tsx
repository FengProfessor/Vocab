'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BookOpen,
  FileText,
  Layers,
  Sparkles,
  Menu,
  Play,
  CheckCircle2,
  Award,
  ListOrdered,
  MonitorPlay,
  Library,
  Mic,
  Flame,
  ChevronDown,
  X,
} from 'lucide-react';
import {
  getAllModules,
  getAllLessons,
  getLessonById,
  getLessonBySlug,
  getAdjacentLessons,
  getCurriculumStats,
} from '@/data/toeic/theory';
import type { TheoryLesson } from '@/data/toeic/theory/types';
import {
  ToeicCurriculumNavigator,
  ToeicLessonViewer,
  ToeicCourseSyllabus,
  ToeicCertificateModal,
  ToeicEncyclopediaReader,
  ToeicWordFamilyStudio,
  ToeicDailySpeakingWritingStudio,
  ToeicFourSkillsExpeditionRoadmap,
} from '@/components/toeic/learn';
import {
  buildBankPracticeRoute,
  buildToeicHubRoute,
  buildTopicTargetedPracticeUrl,
  getLessonTopicConfig,
} from '@/lib/toeic-practice-types';
import {
  ENCYCLOPEDIA_CHAPTERS_META,
  getEncyclopediaChapterMeta,
} from '@/lib/toeic-encyclopedia-meta';
import { useEncyclopediaProgress } from '@/lib/use-toeic-encyclopedia';

type ViewMode = 'encyclopedia' | 'word-family' | 'speaking-writing' | 'classroom' | 'syllabus';

function resolveViewModeFromParams(
  vParam: string | null,
  lessonParam: string | null,
  slugParam: string | null
): ViewMode {
  if (vParam === 'word-family') return 'word-family';
  if (vParam === 'speaking-writing') return 'speaking-writing';
  if (vParam === 'syllabus') return 'syllabus';
  if (vParam === 'classroom' || Boolean(lessonParam) || Boolean(slugParam)) return 'classroom';
  return 'encyclopedia';
}

function ToeicLearnContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const modules = useMemo(() => getAllModules(), []);
  const allLessons = useMemo(() => getAllLessons(), []);
  const stats = useMemo(() => getCurriculumStats(), []);

  const {
    progress: encProgress,
    syncBadge: encSyncBadge,
    toggleChapterCompleted,
    recordQuestionPick,
    resetChapterAnswers,
    setVocabCardSrs,
    batchMarkVocabReview,
    toggleVocabStar,
    toggleSpeakingDayCompleted,
  } = useEncyclopediaProgress();

  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    resolveViewModeFromParams(
      searchParams.get('view'),
      searchParams.get('lesson'),
      searchParams.get('slug')
    )
  );

  const [activeChapterId, setActiveChapterId] = useState<string>(() => {
    const chParam = searchParams.get('ch');
    return (chParam && getEncyclopediaChapterMeta(chParam)?.id) || 'ch01';
  });

  const initialLesson = useMemo(() => {
    const lessonParam = searchParams.get('lesson');
    const slugParam = searchParams.get('slug');

    if (lessonParam) {
      const found = getLessonById(lessonParam);
      if (found) return found;
    }
    if (slugParam) {
      const found = getLessonBySlug(slugParam);
      if (found) return found;
    }
    return allLessons[0] || null;
  }, [searchParams, allLessons]);

  const [activeLessonId, setActiveLessonId] = useState<string>(
    initialLesson?.id || allLessons[0]?.id || ''
  );
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [isCertModalOpen, setIsCertModalOpen] = useState<boolean>(false);
  const [isMissionExpanded, setIsMissionExpanded] = useState<boolean>(false);
  const [isMissionDismissed, setIsMissionDismissed] = useState<boolean>(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('lingo_toeic_mission_dismissed_v1') === '1') {
        setIsMissionDismissed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleDismissMission = (dismiss: boolean) => {
    setIsMissionDismissed(dismiss);
    setIsMissionExpanded(false);
    try {
      if (dismiss) localStorage.setItem('lingo_toeic_mission_dismissed_v1', '1');
      else localStorage.removeItem('lingo_toeic_mission_dismissed_v1');
    } catch {
      // Ignore storage write errors
    }
  };
  const [syllabusSubMode, setSyllabusSubMode] = useState<'4skills' | '32lessons'>('4skills');

  useEffect(() => {
    setIsHydrated(true);
    try {
      const saved = localStorage.getItem('lingo_toeic_completed_lessons');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCompletedLessonIds(new Set(parsed));
        }
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const lastSyncedQueryRef = useRef<string>(searchParams.toString());

  useEffect(() => {
    const queryStr = searchParams.toString();
    if (queryStr === lastSyncedQueryRef.current) return;
    lastSyncedQueryRef.current = queryStr;

    const vParam = searchParams.get('view');
    const lessonParam = searchParams.get('lesson');
    const slugParam = searchParams.get('slug');
    const chParam = searchParams.get('ch');

    setViewMode(resolveViewModeFromParams(vParam, lessonParam, slugParam));

    if (chParam) {
      const chMeta = getEncyclopediaChapterMeta(chParam);
      if (chMeta) {
        setActiveChapterId(chMeta.id);
      }
    }

    if (lessonParam) {
      const found = getLessonById(lessonParam);
      if (found) {
        setActiveLessonId(found.id);
      }
    } else if (slugParam) {
      const found = getLessonBySlug(slugParam);
      if (found) {
        setActiveLessonId(found.id);
      }
    }
  }, [searchParams]);

  const currentLesson: TheoryLesson | undefined = useMemo(() => {
    return getLessonById(activeLessonId) || allLessons[0];
  }, [activeLessonId, allLessons]);

  const { prevLesson, nextLesson } = useMemo(() => {
    return currentLesson
      ? getAdjacentLessons(currentLesson.id)
      : { prevLesson: undefined, nextLesson: undefined };
  }, [currentLesson]);

  // Zero-decision Daily 12-Minute Mission recommendations (next unfinished chapter + next speaking day)
  const nextRecommendedChapter = useMemo(() => {
    const done = new Set(encProgress.completedChapters);
    return ENCYCLOPEDIA_CHAPTERS_META.find((c) => !done.has(c.id)) || ENCYCLOPEDIA_CHAPTERS_META[0];
  }, [encProgress.completedChapters]);

  const nextRecommendedSpeakingDay = useMemo(() => {
    const done = new Set(encProgress.speakingCompletedDays || []);
    for (let d = 1; d <= 30; d += 1) {
      if (!done.has(d)) return d;
    }
    return 1;
  }, [encProgress.speakingCompletedDays]);

  const handleSelectEncyclopediaChapter = (chId: string) => {
    const chMeta = getEncyclopediaChapterMeta(chId) || ENCYCLOPEDIA_CHAPTERS_META[0];
    setActiveChapterId(chMeta.id);
    setViewMode('encyclopedia');

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'encyclopedia');
      url.searchParams.set('ch', chMeta.id);
      url.searchParams.delete('lesson');
      url.searchParams.delete('slug');
      lastSyncedQueryRef.current = url.searchParams.toString();
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
      document.title = `${chMeta.badge}: ${chMeta.shortTitle} — Đại Bách Khoa TOEIC 4 Kỹ Năng | LingoPro`;
    }
  };

  const handleSelectLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setViewMode('classroom');
    setIsMobileDrawerOpen(false);

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const lesson = getLessonById(lessonId);
    if (lesson && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'classroom');
      url.searchParams.set('lesson', lesson.id);
      url.searchParams.delete('slug');
      url.searchParams.delete('ch');
      lastSyncedQueryRef.current = url.searchParams.toString();
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
      document.title = `${lesson.title} — Cẩm Nang Lý Thuyết & Chiến Thuật TOEIC | LingoPro`;
    }
  };

  const handleSwitchViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const url = new URL(window.location.href);
      url.searchParams.delete('slug');

      if (mode === 'encyclopedia') {
        url.searchParams.set('view', 'encyclopedia');
        url.searchParams.set('ch', activeChapterId);
        url.searchParams.delete('lesson');
      } else if (mode === 'word-family') {
        url.searchParams.set('view', 'word-family');
        url.searchParams.delete('lesson');
        url.searchParams.delete('ch');
      } else if (mode === 'speaking-writing') {
        url.searchParams.set('view', 'speaking-writing');
        url.searchParams.delete('lesson');
        url.searchParams.delete('ch');
      } else if (mode === 'syllabus') {
        url.searchParams.set('view', 'syllabus');
        url.searchParams.delete('ch');
      } else {
        url.searchParams.set('view', 'classroom');
        url.searchParams.delete('ch');
        if (currentLesson) {
          url.searchParams.set('lesson', currentLesson.id);
        }
      }

      lastSyncedQueryRef.current = url.searchParams.toString();
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
    }
  };

  const handleCheckpointComplete = () => {
    if (!currentLesson) return;
    try {
      const quizStorage = localStorage.getItem(`lingo_toeic_theory_quiz_${currentLesson.id}`);
      if (quizStorage) {
        const answers = JSON.parse(quizStorage);
        if (
          typeof answers === 'object' &&
          answers !== null &&
          Object.keys(answers).length >= currentLesson.checkpoints.length
        ) {
          setCompletedLessonIds((prev) => {
            const next = new Set(prev);
            next.add(currentLesson.id);
            try {
              localStorage.setItem(
                'lingo_toeic_completed_lessons',
                JSON.stringify(Array.from(next))
              );
            } catch {
              // Ignore write error
            }
            return next;
          });
        }
      }
    } catch {
      // Ignore json parse error
    }
  };

  const handleToggleCompleteLesson = () => {
    if (!currentLesson) return;
    setCompletedLessonIds((prev) => {
      const next = new Set(prev);
      if (next.has(currentLesson.id)) {
        next.delete(currentLesson.id);
      } else {
        next.add(currentLesson.id);
      }
      try {
        localStorage.setItem('lingo_toeic_completed_lessons', JSON.stringify(Array.from(next)));
      } catch {
        // Ignore write error
      }
      return next;
    });
  };

  useEffect(() => {
    if (viewMode === 'encyclopedia') {
      const chMeta = getEncyclopediaChapterMeta(activeChapterId) || ENCYCLOPEDIA_CHAPTERS_META[0];
      document.title = `${chMeta.badge}: ${chMeta.shortTitle} — Đại Bách Khoa TOEIC 4 Kỹ Năng | LingoPro`;
    } else if (viewMode === 'word-family') {
      document.title = `Phòng Học Họ Từ & Cụm Nói–Viết C1 (FSRS + Audio Cloze) — TOEIC 990 | LingoPro`;
    } else if (viewMode === 'speaking-writing') {
      document.title = `Luyện Nói 30 Ngày, Tả Tranh 30s & Chấm Writing ETS — TOEIC S&W 200 | LingoPro`;
    } else if (viewMode === 'syllabus') {
      document.title = `Giáo Trình & Tiến Độ TOEIC — Khóa Học Toàn Diện | LingoPro`;
    } else if (currentLesson) {
      document.title = `${currentLesson.title} — Cẩm Nang Lý Thuyết & Chiến Thuật TOEIC | LingoPro`;
    }
  }, [activeChapterId, currentLesson, viewMode]);

  if (!currentLesson) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-center font-mono text-sm text-slate-500">
        Đang tải chương trình học lý thuyết TOEIC...
      </div>
    );
  }

  const isCurrentLessonCompleted = isHydrated && completedLessonIds.has(currentLesson.id);
  const completedCount = completedLessonIds.size;
  const encCompletedCount = encProgress.completedChapters.length;
  const spkDaysCount = encProgress.speakingCompletedDays?.length || 0;
  const knownCardsCount = Object.values(encProgress.vocabSrs).filter((v) => v === 'known').length;
  const isCourseMastered =
    completedCount >= stats.totalLessons || encCompletedCount >= ENCYCLOPEDIA_CHAPTERS_META.length;

  return (
    <div className="min-h-[100svh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased font-sans flex flex-col justify-between overflow-x-clip">
      {/* ── 1. SLIM CONTEXTUAL WORKSPACE BAR (Top global nav lives in ToeicEcosystemTopBar) ── */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { id: 'encyclopedia' as ViewMode, label: 'Sách & Audio (47 Ch)', icon: Library, active: viewMode === 'encyclopedia' },
                { id: 'word-family' as ViewMode, label: 'Ôn Từ FSRS (1.294)', icon: Layers, active: viewMode === 'word-family' },
                { id: 'speaking-writing' as ViewMode, label: 'Studio Nói & Writing', icon: Mic, active: viewMode === 'speaking-writing' },
                { id: 'syllabus' as ViewMode, label: 'Bản Đồ 4 Chặng', icon: ListOrdered, active: viewMode === 'syllabus' || viewMode === 'classroom' },
              ] as const
            ).map(({ id, label, icon: Icon, active }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSwitchViewMode(id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-xs font-mono text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 font-mono text-xs">
            <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              {encCompletedCount}/47 ch · {knownCardsCount} thẻ · {spkDaysCount}/30 nói
            </span>

            {isMissionDismissed && viewMode === 'encyclopedia' && (
              <button
                type="button"
                onClick={() => handleDismissMission(false)}
                className="inline-flex min-h-[36px] items-center gap-1 px-2.5 py-1 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 font-bold cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Gợi ý 12p</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSwitchViewMode('classroom')}
              className={`inline-flex min-h-[36px] items-center gap-1 px-2.5 py-1 rounded-xs border font-semibold cursor-pointer ${
                viewMode === 'classroom'
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900 font-bold'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
              title="32 Bản Tóm Tắt Bỏ Túi (Ôn Nhanh 5 Phút Trước Giờ Thi)"
            >
              <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">32 Bản Bỏ Túi</span>
            </button>

            {viewMode === 'classroom' && (
              <button
                type="button"
                onClick={handleToggleCompleteLesson}
                className={`inline-flex min-h-[36px] items-center gap-1 px-2.5 py-1 rounded-xs border font-semibold cursor-pointer ${
                  isCurrentLessonCompleted
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isCurrentLessonCompleted ? 'Đã xong' : 'Hoàn thành'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCertModalOpen(true)}
              aria-label="Mở chứng chỉ TOEIC"
              title="Xem chứng chỉ hoàn thành lộ trình TOEIC"
              className={`inline-flex min-h-[36px] items-center gap-1 px-2.5 py-1 rounded-xs border font-semibold cursor-pointer ${
                isCourseMastered
                  ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span className="hidden sm:inline">Chứng Chỉ</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── 2. MAIN BODY: SLIM 1-LINE MISSION BAR + 5 WORKSPACES ── */}
      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8 flex-1 w-full space-y-4">
        {/* Slim 1-Line Collapsible "12 Phút Hôm Nay" Pill Bar (Shown only on encyclopedia unless dismissed) */}
        {viewMode === 'encyclopedia' && !isMissionDismissed && (
          <section
            aria-label="Nhiệm vụ 12 phút năng suất hôm nay"
            className="rounded-xs border border-amber-300/90 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/25"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 min-h-[40px]">
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden font-mono text-xs">
                <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300 shrink-0 mr-1">
                  <Flame className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span>Nhịp 12p hôm nay:</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectEncyclopediaChapter(nextRecommendedChapter.id)}
                  className="px-2.5 py-1 min-h-[32px] rounded-xs bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  1. {nextRecommendedChapter.id.toUpperCase()} (4p) →
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchViewMode('word-family')}
                  className="px-2.5 py-1 min-h-[32px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  2. 10 thẻ FSRS (4p) →
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchViewMode('speaking-writing')}
                  className="px-2.5 py-1 min-h-[32px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  3. Nói Ngày {nextRecommendedSpeakingDay} (4p) →
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMissionExpanded((v) => !v)}
                  aria-expanded={isMissionExpanded}
                  aria-label="Xem giải thích nhịp 12 phút"
                  className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                >
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isMissionExpanded ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDismissMission(true)}
                  aria-label="Ẩn thanh gợi ý 12 phút"
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className={`grid transition-[grid-template-rows] duration-200 ${isMissionExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <p className="px-3 pb-2.5 pt-2 border-t border-amber-200/70 dark:border-amber-900/60 text-xs text-slate-700 dark:text-slate-300">
                  Chia nhỏ phiên học thành 3 chặng ngắn có âm thanh &amp; ảnh thật: 4 phút đọc 1 chặng sách, 4 phút nghe điền 10 thẻ Họ Từ FSRS, và 4 phút thu âm tự đo WPM. Ngày quá bận hãy mở Bản Đồ 4 Chặng và bật Khiên Cứu Hộ 3 Phút.
                </p>
              </div>
            </div>
          </section>
        )}

        {viewMode === 'encyclopedia' ? (
          <ToeicEncyclopediaReader
            activeChapterId={activeChapterId}
            onSelectChapter={handleSelectEncyclopediaChapter}
            onOpenWordFamilyStudio={() => handleSwitchViewMode('word-family')}
            onOpenSpeakingWritingStudio={() => handleSwitchViewMode('speaking-writing')}
            progress={encProgress}
            syncBadge={encSyncBadge}
            onToggleChapterCompleted={toggleChapterCompleted}
            onRecordQuestionPick={recordQuestionPick}
            onResetChapterAnswers={resetChapterAnswers}
          />
        ) : viewMode === 'speaking-writing' ? (
          <ToeicDailySpeakingWritingStudio
            completedDays={encProgress.speakingCompletedDays || []}
            onToggleDay={toggleSpeakingDayCompleted}
            onJumpToChapter={handleSelectEncyclopediaChapter}
          />
        ) : viewMode === 'word-family' ? (
          <ToeicWordFamilyStudio
            progress={encProgress}
            syncBadge={encSyncBadge}
            onSetCardSrs={setVocabCardSrs}
            onBatchMarkReview={batchMarkVocabReview}
            onToggleStar={toggleVocabStar}
            onOpenChapter={handleSelectEncyclopediaChapter}
          />
        ) : viewMode === 'syllabus' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xs border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => setSyllabusSubMode('4skills')}
                  className={`px-3 py-1.5 rounded-xs font-bold cursor-pointer ${
                    syllabusSubMode === '4skills'
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Bản Đồ Leo Đỉnh 4 Kỹ Năng (47 Chương · 8 Tuần)
                </button>
                <button
                  type="button"
                  onClick={() => setSyllabusSubMode('32lessons')}
                  className={`px-3 py-1.5 rounded-xs font-bold cursor-pointer ${
                    syllabusSubMode === '32lessons'
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  32 Bản Tóm Tắt Bỏ Túi (Ôn Nhanh 5 Phút Trước Giờ Thi)
                </button>
              </div>
            </div>
            {syllabusSubMode === '4skills' ? (
              <ToeicFourSkillsExpeditionRoadmap
                progress={encProgress}
                onOpenChapter={handleSelectEncyclopediaChapter}
                onOpenWordFamilyStudio={() => handleSwitchViewMode('word-family')}
                onOpenSpeakingWritingStudio={() => handleSwitchViewMode('speaking-writing')}
                onOpenCertificate={() => setIsCertModalOpen(true)}
              />
            ) : (
              <ToeicCourseSyllabus
                modules={modules}
                completedLessonIds={completedLessonIds}
                activeLessonId={currentLesson.id}
                onSelectLesson={handleSelectLesson}
                onOpenCertificate={() => setIsCertModalOpen(true)}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                <strong>32 Bản Tóm Tắt Bỏ Túi (Cheat-Sheets 5 Phút):</strong> Dùng để tra cứu nhanh công thức trước giờ thi.
              </span>
              <button
                type="button"
                onClick={() => handleSwitchViewMode('syllabus')}
                className="font-bold text-slate-900 dark:text-amber-400 hover:underline cursor-pointer"
              >
                ← Quay về Bản Đồ Chính Thức 4 Chặng (47 Chương)
              </button>
            </div>
            <div className="flex items-start gap-6">
            <aside className="hidden lg:block w-72 xl:w-80 shrink-0 sticky top-16 max-h-[calc(100svh-5rem)]">
              <ToeicCurriculumNavigator
                modules={modules}
                activeLessonId={currentLesson.id}
                onSelectLesson={handleSelectLesson}
                completedLessonIds={completedLessonIds}
                className="h-[calc(100svh-7.5rem)]"
              />
            </aside>

            <div className="flex-1 min-w-0">
              <ToeicLessonViewer
                lesson={currentLesson}
                onCheckpointComplete={handleCheckpointComplete}
                prevLesson={prevLesson}
                nextLesson={nextLesson}
                onSelectLesson={handleSelectLesson}
              />
            </div>
            </div>
          </div>
        )}
      </main>

      {/* ── 3. MOBILE STICKY BOTTOM CONTROL BAR (In Compact Classroom Mode) ── */}
      {viewMode === 'classroom' && (
        <div className="lg:hidden sticky bottom-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 max-w-md mx-auto">
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              <span>Mục Lục ({stats.totalLessons})</span>
            </button>

            <Link
              href={buildTopicTargetedPracticeUrl(
                currentLesson.bridgeToPractice?.practiceUrl ||
                  buildBankPracticeRoute({
                    part: currentLesson.targetPart,
                    limit: currentLesson.bridgeToPractice?.recommendedQuestionCount || 15,
                    mode: 'practice',
                    filterMode: 'unseen',
                  }),
                getLessonTopicConfig(currentLesson.id)?.canonicalTopic
              )}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-mono text-xs font-bold shadow-xs"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span className="truncate">
                {currentLesson.bridgeToPractice?.ctaText || `Luyện Part ${currentLesson.targetPart}`}
              </span>
            </Link>
          </div>
        </div>
      )}

      {viewMode === 'classroom' && (
        <ToeicCurriculumNavigator
          modules={modules}
          activeLessonId={currentLesson.id}
          onSelectLesson={handleSelectLesson}
          completedLessonIds={completedLessonIds}
          isMobileOpen={isMobileDrawerOpen}
          setIsMobileOpen={setIsMobileDrawerOpen}
        />
      )}

      <ToeicCertificateModal
        isOpen={isCertModalOpen}
        onClose={() => setIsCertModalOpen(false)}
        totalLessonsCompleted={Math.max(completedCount, encCompletedCount)}
        totalCheckpointsPassed={stats.totalCheckpoints}
      />
    </div>
  );
}

function ToeicLearnLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8 flex items-center justify-center">
      <div className="max-w-md w-full p-6 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3 shadow-xs">
        <div className="flex justify-center">
          <BookOpen className="h-8 w-8 text-amber-600 animate-pulse" />
        </div>
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Đang tải Đại Bách Khoa 4 Kỹ Năng Sinh Động...
        </div>
        <div className="text-xs text-slate-500">
          Khởi tạo 47 chương có nút nghe trực tiếp, ảnh đề thi thật &amp; lộ trình 12 phút hôm nay
        </div>
      </div>
    </div>
  );
}

export default function ToeicLearnPage() {
  return (
    <Suspense fallback={<ToeicLearnLoadingSkeleton />}>
      <ToeicLearnContent />
    </Suspense>
  );
}
