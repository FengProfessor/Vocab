'use client';

import React, { useState, useEffect } from 'react';
import type { Components } from 'react-markdown';
import {
  Clock,
  BookOpen,
  CheckCircle2,
  Bookmark,
  ArrowLeft,
  ArrowRight,
  Layers,
  Sparkles,
  Volume2,
  Square,
  Check,
  Tag,
  BarChart,
  Headphones,
  FileText,
  Zap,
} from 'lucide-react';
import type {
  TheoryLesson,
  VisualGrammarFormula,
  RealWorldExample,
} from '@/data/toeic/theory/types';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';
import { LazyMarkdown } from '@/components/perf/LazyMarkdown';
import { GrammarFormula } from '@/components/grammar/GrammarFormula';
import { ToeicTipBox } from './ToeicTipBox';
import { ToeicTrapAlert } from './ToeicTrapAlert';
import { ToeicComparisonTable } from './ToeicComparisonTable';
import { ToeicQuickQuiz } from './ToeicQuickQuiz';
import { ToeicPracticeBridge } from './ToeicPracticeBridge';
import { ToeicAudioNarrator } from './ToeicAudioNarrator';
import { ToeicLessonFlashcards } from './ToeicLessonFlashcards';
import { ToeicLessonNotes } from './ToeicLessonNotes';
import { ToeicLessonCheatSheet } from './ToeicLessonCheatSheet';
import { ToeicAutoNextBanner } from './ToeicAutoNextBanner';

export interface ToeicLessonViewerProps {
  lesson: TheoryLesson;
  onCheckpointComplete?: (id: string, isCorrect: boolean) => void;
  prevLesson?: TheoryLesson;
  nextLesson?: TheoryLesson;
  onSelectLesson?: (lessonId: string) => void;
  className?: string;
}

export type ClassroomWorkspaceTab =
  | 'lecture'
  | 'audio'
  | 'flashcards'
  | 'notes'
  | 'cheatsheet';

function renderInteractiveChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string') {
      return (
        <ExamInteractiveText
          text={child}
          enabled={true}
          themeVariant="minimalist"
          inheritClassName
        />
      );
    }
    return child;
  });
}

const LESSON_MARKDOWN_COMPONENTS: Components = {
  p: ({ children, ...props }) => (
    <p className="leading-relaxed my-2.5" {...props}>
      {renderInteractiveChildren(children)}
    </p>
  ),
  strong: ({ children, ...props }) => (
    <strong className="font-semibold text-foreground" {...props}>
      {renderInteractiveChildren(children)}
    </strong>
  ),
  em: ({ children, ...props }) => (
    <em className="italic" {...props}>
      {renderInteractiveChildren(children)}
    </em>
  ),
  table: ({ ...props }) => (
    <div className="overflow-x-auto my-6 -mx-4 sm:mx-0 px-4 sm:px-0">
      <table className="w-full text-left text-sm border-collapse border-b border-border/60" {...props} />
    </div>
  ),
  thead: ({ ...props }) => (
    <thead className="border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold" {...props} />
  ),
  th: ({ children, ...props }) => (
    <th className="py-3 px-3.5 font-semibold text-foreground text-xs" {...props}>
      {renderInteractiveChildren(children)}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className="py-3 px-3.5 border-t border-border/30 text-sm text-foreground/90 font-normal" {...props}>
      {renderInteractiveChildren(children)}
    </td>
  ),
  tr: ({ ...props }) => (
    <tr className="hover:bg-muted/30 transition-colors" {...props} />
  ),
  code: ({
    inline,
    className,
    children,
    ...props
  }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean }) => {
    const codeText = String(children ?? '').replace(/\n$/, '');
    if (!inline && className === 'language-formula') {
      return <GrammarFormula code={codeText} />;
    }
    return (
      <code
        className="rounded-md bg-muted/60 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground font-medium"
        {...props}
      >
        {codeText ? (
          <ExamInteractiveText
            text={codeText}
            enabled={true}
            themeVariant="minimalist"
            inheritClassName
          />
        ) : (
          codeText
        )}
      </code>
    );
  },
  ul: ({ ...props }) => (
    <ul className="my-2.5 list-disc space-y-1 pl-5 text-foreground/90" {...props} />
  ),
  ol: ({ ...props }) => (
    <ol className="my-2.5 list-decimal space-y-1 pl-5 text-foreground/90" {...props} />
  ),
  li: ({ children, ...props }) => (
    <li className="leading-relaxed" {...props}>
      {renderInteractiveChildren(children)}
    </li>
  ),
};

function ExampleAudioPlayButton({ audioUrl }: { audioUrl: string }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const accentMatch = /[?&]accent=([A-Z]{2})/i.exec(audioUrl);
  const accentLabel = accentMatch ? accentMatch[1].toUpperCase() : 'US';

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [audioUrl]);

  const togglePlay = () => {
    if (playing && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
      return;
    }
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio(audioUrl);
      } else if (audioRef.current.src !== new URL(audioUrl, window.location.origin).href) {
        audioRef.current.pause();
        audioRef.current = new Audio(audioUrl);
      }
      const el = audioRef.current;
      el.onended = () => setPlaying(false);
      el.onerror = () => setPlaying(false);
      setPlaying(true);
      const p = el.play();
      if (p) p.catch(() => setPlaying(false));
    } catch {
      setPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={playing ? 'Dừng nghe câu mẫu' : `Nghe câu mẫu giọng ${accentLabel}`}
      className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-xs border px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
        playing
          ? 'border-blue-600 bg-blue-600 text-white'
          : 'border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
      }`}
    >
      {playing ? (
        <Square className="h-3 w-3 fill-current" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" />
      )}
      <span>{playing ? 'Đang phát...' : `Nghe mẫu (${accentLabel})`}</span>
    </button>
  );
}

export function ToeicLessonViewer({
  lesson,
  onCheckpointComplete,
  prevLesson,
  nextLesson,
  onSelectLesson,
  className = '',
}: ToeicLessonViewerProps) {
  const [activeTab, setActiveTab] = useState<ClassroomWorkspaceTab>('lecture');
  const [showAutoNext, setShowAutoNext] = useState<boolean>(false);

  // Reset tab and auto-next banner when changing lesson
  useEffect(() => {
    setActiveTab('lecture');
    setShowAutoNext(false);
  }, [lesson.id]);

  // Difficulty label helper
  const difficultyBadge = (
    {
      foundation: {
        text: 'Nhập Môn 0–350 (Foundation)',
        className:
          'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border-teal-300 dark:border-teal-800',
      },
      starter: {
        text: 'Mục Tiêu 450–550 (Starter)',
        className:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
      },
      intermediate: {
        text: 'Mục Tiêu 600–750 (Intermediate)',
        className:
          'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      },
      advanced: {
        text: 'Mục Tiêu 800+ (Mastery)',
        className:
          'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border-purple-300 dark:border-purple-800',
      },
      elite_990: {
        text: 'Mục Tiêu 900–990 (Elite Master)',
        className:
          'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border-amber-400 dark:border-amber-700',
      },
    } as Record<string, { text: string; className: string }>
  )[lesson.difficulty] || {
    text: 'Chuẩn ETS',
    className:
      'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  };

  // Module Category name
  const moduleLabel =
    lesson.moduleId === 'grammar-foundation'
      ? 'FOUNDATION GRAMMAR · PART 5 & 6'
      : lesson.moduleId === 'listening-tactics'
      ? 'LISTENING TACTICS · PART 1 - 4'
      : 'READING MASTERY · PART 7';

  // Handle all checkpoints completed
  const handleAllCheckpointsCompleted = () => {
    setShowAutoNext(true);
  };

  const codePrefix =
    lesson.moduleId === 'grammar-foundation'
      ? 'G'
      : lesson.moduleId === 'listening-tactics'
      ? 'L'
      : 'R';
  const idNumMatch = lesson.id.match(/-(\d{2})(?:-|$)/);
  const lessonCode = `${codePrefix}${idNumMatch ? idNumMatch[1] : String(lesson.order).padStart(2, '0')}`;

  return (
    <article
      aria-label={lesson.title}
      className={`min-w-0 max-w-4xl mx-auto space-y-6 pb-16 ${className}`}
    >
      {/* ── 1. LESSON HEADER ── */}
      <header className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-xs space-y-4">
        {/* Module Super-title */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Bookmark className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>{moduleLabel}</span>
          </div>

          <span
            className={`font-mono text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-xs border ${difficultyBadge.className}`}
          >
            {difficultyBadge.text}
          </span>
        </div>

        {/* Lesson Titles */}
        <div className="space-y-1">
          <div className="flex items-start sm:items-center gap-2">
            <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
              {lessonCode}
            </span>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
              {lesson.title}
            </h1>
          </div>
          <p className="font-mono text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            <ExamInteractiveText
              text={lesson.englishTitle}
              enabled={true}
              themeVariant="minimalist"
              inheritClassName
            />
          </p>
        </div>

        {/* Metadata Chips Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs font-mono text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-xs">
            <Layers className="h-3 w-3 text-slate-500" />
            Trọng tâm: Part {lesson.targetPart}
          </span>
          <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-xs">
            <Clock className="h-3 w-3 text-slate-500" />
            ~{lesson.estimatedMinutes} phút học
          </span>
          <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-xs">
            <BarChart className="h-3 w-3 text-slate-500" />
            {lesson.checkpoints.length} Checkpoints
          </span>
          {lesson.textbookSources && lesson.textbookSources.length > 0 && (
            <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-xs">
              <BookOpen className="h-3 w-3 text-slate-500" />
              Tài liệu: {lesson.textbookSources.join(', ')}
            </span>
          )}
        </div>

        {/* Learning Objectives */}
        {lesson.objectives && lesson.objectives.length > 0 && (
          <div className="rounded-xs border border-blue-200/80 bg-blue-50/50 dark:border-blue-900/60 dark:bg-blue-950/20 p-3 text-xs sm:text-sm space-y-1.5">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Mục tiêu đầu ra của bài học:</span>
            </div>
            <ul className="space-y-1 pl-1">
              {lesson.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                  <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      {/* ── 2. COURSERA-GRADE 5-TAB WORKSPACE SWITCHER ── */}
      <div className="sticky top-[4.5rem] z-20 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-xs py-1">
        <div
          role="tablist"
          aria-label="Không gian học tập chuyên sâu"
          className="flex p-1 rounded-sm bg-slate-200/90 dark:bg-slate-800/90 border border-slate-300/80 dark:border-slate-700 gap-1 text-xs font-mono overflow-x-auto shadow-2xs"
        >
          {/* Tab 1: Bài Giảng */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lecture'}
            onClick={() => setActiveTab('lecture')}
            className={`flex-1 min-w-[100px] py-2 px-2.5 rounded-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              activeTab === 'lecture'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span className="truncate">Bài Giảng</span>
          </button>

          {/* Tab 2: Audio Giảng Viên */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audio'}
            onClick={() => setActiveTab('audio')}
            className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              activeTab === 'audio'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Headphones className="h-3.5 w-3.5 shrink-0 text-blue-500" />
            <span className="truncate">Audio Bài Giảng</span>
          </button>

          {/* Tab 3: Thẻ Ghi Nhớ Flashcards */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'flashcards'}
            onClick={() => setActiveTab('flashcards')}
            className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              activeTab === 'flashcards'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span className="truncate">Thẻ Ghi Nhớ</span>
          </button>

          {/* Tab 4: Sổ Tay Ghi Chú */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`flex-1 min-w-[100px] py-2 px-2.5 rounded-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              activeTab === 'notes'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span className="truncate">Sổ Ghi Chú</span>
          </button>

          {/* Tab 5: Tóm Tắt 60s */}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cheatsheet'}
            onClick={() => setActiveTab('cheatsheet')}
            className={`flex-1 min-w-[105px] py-2 px-2.5 rounded-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
              activeTab === 'cheatsheet'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            <span className="truncate">Tóm Tắt 60s</span>
          </button>
        </div>
      </div>

      {/* ── 3. WORKSPACE TAB PANELS ── */}

      {/* TAB 2: AUDIO NARRATOR */}
      {activeTab === 'audio' && (
        <div className="animate-in fade-in duration-200">
          <ToeicAudioNarrator lesson={lesson} />
        </div>
      )}

      {/* TAB 3: FLASHCARDS */}
      {activeTab === 'flashcards' && (
        <div className="animate-in fade-in duration-200">
          <ToeicLessonFlashcards lessonId={lesson.id} />
        </div>
      )}

      {/* TAB 4: PERSONAL NOTES */}
      {activeTab === 'notes' && (
        <div className="animate-in fade-in duration-200">
          <ToeicLessonNotes lessonId={lesson.id} lessonTitle={lesson.title} />
        </div>
      )}

      {/* TAB 5: CHEAT SHEET */}
      {activeTab === 'cheatsheet' && (
        <div className="animate-in fade-in duration-200">
          <ToeicLessonCheatSheet lesson={lesson} />
        </div>
      )}

      {/* TAB 1: MAIN LECTURE BODY */}
      {activeTab === 'lecture' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Detailed Theory Sections */}
          <div className="space-y-8">
            {lesson.sections.map((section, sIdx) => (
              <section
                key={section.id || sIdx}
                className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-xs space-y-5"
              >
                {/* Section Header */}
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-mono text-[11px] font-bold">
                    {section.order || sIdx + 1}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    {section.title}
                  </h2>
                </div>

                {/* Visual Formula (if present) */}
                {section.formula && <VisualFormulaBlock formula={section.formula} />}

                {/* Markdown Body */}
                {section.contentMarkdown && (
                  <div className="prose prose-slate dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed">
                    <LazyMarkdown components={LESSON_MARKDOWN_COMPONENTS}>
                      {section.contentMarkdown}
                    </LazyMarkdown>
                  </div>
                )}

                {/* Embedded Tip Box */}
                {section.tipBox && <ToeicTipBox tip={section.tipBox} />}

                {/* Embedded Trap Alert */}
                {section.trapAlert && <ToeicTrapAlert trap={section.trapAlert} />}

                {/* Embedded Comparison Table */}
                {section.comparisonTable && (
                  <ToeicComparisonTable table={section.comparisonTable} />
                )}

                {/* Real-World Examples */}
                {section.examples && section.examples.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="font-mono text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-slate-500" />
                      <span>Trích Dẫn Ví Dụ Đề Thi Thật ETS:</span>
                    </div>

                    <div className="space-y-3">
                      {section.examples.map((example, eIdx) => (
                        <RealWorldExampleCard key={eIdx} example={example} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Key Takeaways */}
                {section.keyTakeaways && section.keyTakeaways.length > 0 && (
                  <div className="rounded-xs border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 text-xs sm:text-sm space-y-2">
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Điểm cốt lõi cần nhớ (Key Takeaways):</span>
                    </div>
                    <ul className="space-y-1 pl-1">
                      {section.keyTakeaways.map((takeaway, tIdx) => (
                        <li
                          key={tIdx}
                          className="flex items-start gap-2 text-emerald-950 dark:text-emerald-200 leading-normal"
                        >
                          <span className="text-emerald-600 font-bold">•</span>
                          <span>
                            <ExamInteractiveText
                              text={takeaway}
                              enabled={true}
                              themeVariant="minimalist"
                              inheritClassName
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* ── 4. IN-LESSON QUICK QUIZ (CHECKPOINTS) ── */}
          {lesson.checkpoints && lesson.checkpoints.length > 0 && (
            <div className="space-y-4">
              <ToeicQuickQuiz
                checkpoints={lesson.checkpoints}
                lessonId={lesson.id}
                onCheckpointAnswer={onCheckpointComplete}
                onAllCompleted={handleAllCheckpointsCompleted}
              />

              {/* Coursera-style Auto Next Countdown Banner */}
              {showAutoNext && nextLesson && (
                <ToeicAutoNextBanner
                  currentLesson={lesson}
                  nextLesson={nextLesson}
                  onAdvanceNext={() => onSelectLesson?.(nextLesson.id)}
                  onDismiss={() => setShowAutoNext(false)}
                />
              )}
            </div>
          )}

          {/* ── 5. BRIDGE TO REAL PRACTICE ── */}
          {lesson.bridgeToPractice && (
            <ToeicPracticeBridge bridge={lesson.bridgeToPractice} lessonId={lesson.id} />
          )}
        </div>
      )}

      {/* ── 6. PREV / NEXT NAVIGATION FOOTER ── */}
      <nav
        aria-label="Điều hướng giữa các bài học"
        className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-6 border-t border-slate-200 dark:border-slate-800"
      >
        {prevLesson ? (
          <button
            type="button"
            onClick={() => onSelectLesson?.(prevLesson.id)}
            className="flex-1 flex items-center gap-3 p-3 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600 transition-colors text-left cursor-pointer group shadow-xs"
          >
            <ArrowLeft className="h-4 w-4 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
            <div className="min-w-0">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                ← Bài trước
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate block">
                {prevLesson.title}
              </span>
            </div>
          </button>
        ) : (
          <div className="flex-1" />
        )}

        {nextLesson && (
          <button
            type="button"
            onClick={() => onSelectLesson?.(nextLesson.id)}
            className="flex-1 flex items-center justify-end gap-3 p-3 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600 transition-colors text-right cursor-pointer group shadow-xs"
          >
            <div className="min-w-0">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Bài kế tiếp →
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate block">
                {nextLesson.title}
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors shrink-0" />
          </button>
        )}
      </nav>
    </article>
  );
}

// ── SUB-COMPONENT: Visual Formula Block ──
function VisualFormulaBlock({ formula }: { formula: VisualGrammarFormula }) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-200 border-blue-300 dark:border-blue-800',
    emerald:
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
    amber:
      'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border-amber-300 dark:border-amber-800',
    purple:
      'bg-purple-100 text-purple-900 dark:bg-purple-950/70 dark:text-purple-200 border-purple-300 dark:border-purple-800',
  };

  return (
    <div className="rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3.5">
      {/* Pattern Banner */}
      <div className="rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-center shadow-xs">
        <span className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-wider">
          <ExamInteractiveText
            text={formula.pattern}
            enabled={true}
            themeVariant="minimalist"
            inheritClassName
          />
        </span>
      </div>

      {/* Elements Decomposition */}
      {formula.elements && formula.elements.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {formula.elements.map((el, idx) => {
            const colorClass = el.color ? colorMap[el.color] : colorMap.blue;
            return (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs"
              >
                <span
                  className={`font-mono font-bold px-1.5 py-0.5 rounded-xs border shrink-0 text-[11px] ${colorClass}`}
                >
                  {el.symbol}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">{el.label}</div>
                  <div className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
                    <ExamInteractiveText
                      text={el.explanation}
                      enabled={true}
                      themeVariant="minimalist"
                      inheritClassName
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Formula Notes */}
      {formula.notes && (
        <div className="font-mono text-xs text-slate-600 dark:text-slate-400 italic pt-1 border-t border-slate-200 dark:border-slate-800">
          * {formula.notes}
        </div>
      )}
    </div>
  );
}

// ── SUB-COMPONENT: Real-World Example Card ──
function RealWorldExampleCard({ example }: { example: RealWorldExample }) {
  return (
    <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2 text-xs sm:text-sm">
      {/* Context Tag Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800/60 pb-1.5">
        <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          Ngữ cảnh: {example.context}
        </span>

        {example.audioUrl && (
          <ExampleAudioPlayButton audioUrl={example.audioUrl} />
        )}
      </div>

      {/* English Sentence (100% interactive with ExamInteractiveText) */}
      <div className="font-semibold text-slate-900 dark:text-slate-100 leading-relaxed text-sm sm:text-base">
        <ExamInteractiveText text={example.english} enabled={true} themeVariant="minimalist" />
      </div>

      {/* Vietnamese Translation (plain text, never wrapped per IT-7.5) */}
      <div className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-normal italic">
        → {example.vietnamese}
      </div>

      {/* Grammatical Analysis */}
      {example.analysis && (
        <div className="font-mono text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xs border border-amber-200/60 dark:border-amber-900/40">
          💡 <strong>Phân tích ETS:</strong> {example.analysis}
        </div>
      )}
    </div>
  );
}
