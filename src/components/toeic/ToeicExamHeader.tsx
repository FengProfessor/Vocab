'use client';

import React from 'react';
import {
  ArrowLeft,
  Clock,
  AlertTriangle,
  Pause,
  Send,
  Headphones,
  BookOpen,
  Flag,
  Grid,
  Lightbulb,
} from 'lucide-react';
import type { ToeicSection, ToeicPart, ToeicExamMode } from '@/types/toeic';

export interface ToeicExamHeaderProps {
  title: string;
  section?: ToeicSection;
  currentPart?: ToeicPart;
  formattedTime: string;
  isTimeWarning?: boolean;
  timeRemainingSeconds?: number;
  answeredCount: number;
  totalQuestions: number;
  flaggedCount?: number;
  mode?: ToeicExamMode;
  onToggleMode?: () => void;
  onPause: () => void;
  onSubmit: () => void;
  onOpenPalette?: () => void;
  onExit?: () => void;
  exitLabel?: string;
  isPaused?: boolean;
  allowPause?: boolean;
  className?: string;
}

export function ToeicExamHeader({
  title,
  section,
  currentPart,
  formattedTime,
  isTimeWarning = false,
  answeredCount,
  totalQuestions,
  flaggedCount = 0,
  mode = 'real',
  onToggleMode,
  onPause,
  onSubmit,
  onOpenPalette,
  onExit,
  exitLabel = 'Thoát về Kho Đề',
  isPaused = false,
  allowPause = true,
  className = '',
}: ToeicExamHeaderProps) {
  const isListening = section === 'listening' || (currentPart && currentPart <= 4);
  const showReadingClockMilestones = !isListening && totalQuestions >= 100;

  return (
    <header
      className={`sticky top-0 z-30 flex h-12 w-full items-center justify-between border-b border-slate-200 bg-white px-2.5 sm:px-4 shadow-none dark:border-slate-800 dark:bg-slate-950 ${className}`}
    >
      {/* Left: Safe Exit + Title & Section / Part Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            aria-label={exitLabel}
            title={exitLabel}
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-w-0 sm:min-h-[34px] items-center justify-center gap-1 rounded-sm border border-slate-200 bg-slate-50 px-2 sm:px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">Kho đề</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <h1 className="hidden sm:block truncate py-[0.15em] -my-[0.15em] leading-[1.42] text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 max-w-xs md:max-w-md">
            {title}
          </h1>

          {/* Section badge */}
          <span className="hidden sm:inline-flex items-center gap-1 rounded-sm border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
            {isListening ? (
              <>
                <Headphones className="h-3 w-3" />
                <span>Listening</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3 w-3" />
                <span>Reading</span>
              </>
            )}
          </span>

          {/* Part indicator (< 420px uses compact Pn so 44x44 controls never overflow 390px) */}
          {currentPart && (
            <span className="inline-flex rounded-sm border border-slate-200 bg-slate-100 px-1.5 min-[420px]:px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0">
              <span className="min-[420px]:hidden">P{currentPart}</span>
              <span className="hidden min-[420px]:inline">Part {currentPart}</span>
            </span>
          )}
        </div>

        {/* Question progress */}
        <div className="hidden md:flex items-center gap-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          <span>
            [{String(answeredCount).padStart(3, '0')}/{totalQuestions}]
          </span>
          {flaggedCount > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
              <Flag className="h-3 w-3 fill-amber-500" />
              {flaggedCount}
            </span>
          )}
        </div>
      </div>

      {/* Center: Digital Timer (Untimed Count-up for Practice, Countdown for Real Exam) */}
      <div className="flex items-center">
        {mode === 'practice' ? (
          <div
            className="flex items-center gap-1 sm:gap-1.5 rounded-sm px-2 sm:px-3 py-1 font-mono text-xs sm:text-sm font-semibold border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 select-none"
            title="Chế độ Luyện tập: Tự do làm bài, không giới hạn thời gian"
          >
            <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="tabular-nums">{formattedTime}</span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold hidden sm:inline">
              (Tự do)
            </span>
            {showReadingClockMilestones && (
              <span
                className="hidden lg:inline text-[10px] text-slate-500 dark:text-slate-400 border-l border-slate-300 dark:border-slate-700 pl-2 ml-1 tabular-nums"
                title="Kỷ luật đồng hồ 75 phút Reading (Chương 28): Q131 còn 65:00 · Q147 còn 57:00 · Q176 còn 31:00 · Q186 còn 20:00 · Rà soát còn 02:00"
              >
                Mốc 75p: Q131(65p) · Q147(57p) · Q176(31p) · Q186(20p) · Rà(02p)
              </span>
            )}
          </div>
        ) : (
          <div
            className={`flex items-center gap-1 sm:gap-1.5 rounded-sm px-2 sm:px-3 py-1 font-mono text-xs sm:text-sm font-bold tabular-nums tracking-wider border transition-colors ${
              isTimeWarning
                ? 'border-rose-500 bg-rose-50 text-rose-600 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                : 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
            }`}
            title={isTimeWarning ? 'Thời gian còn dưới 5 phút!' : 'Thời gian làm bài còn lại'}
          >
            {isTimeWarning ? (
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            )}
            <span>{formattedTime}</span>
          </div>
        )}
      </div>

      {/* Right: Mode Toggle, Palette, Pause & Submit Actions */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {onToggleMode && (
          <button
            type="button"
            onClick={onToggleMode}
            aria-label={
              mode === 'practice'
                ? 'Tắt giải thích ngay (chuyển sang Thi thử)'
                : 'Bật giải thích chi tiết ngay'
            }
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm p-1.5 sm:px-2.5 sm:py-1 text-xs font-mono font-bold transition-colors cursor-pointer border ${
              mode === 'practice'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
            title={
              mode === 'practice'
                ? 'Đang bật giải thích ngay sau khi chọn đáp án. Bấm để chuyển sang Thi thử.'
                : 'Đang ở chế độ Thi thử (ẩn đáp án). Bấm để BẬT giải thích chi tiết ngay.'
            }
          >
            <Lightbulb
              className={`h-3.5 w-3.5 ${
                mode === 'practice'
                  ? 'fill-emerald-500 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-300'
                  : 'text-slate-400'
              }`}
            />
            <span className="hidden sm:inline">
              {mode === 'practice' ? 'Giải thích: BẬT' : 'Giải thích: TẮT'}
            </span>
          </button>
        )}

        {onOpenPalette && (
          <button
            type="button"
            onClick={onOpenPalette}
            className="hidden sm:flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono font-medium text-slate-700 shadow-none transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="Mở bảng điều hướng câu hỏi"
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Bảng câu hỏi</span>
          </button>
        )}

        {allowPause && (
          <button
            type="button"
            onClick={onPause}
            aria-label={isPaused ? 'Tiếp tục làm bài' : 'Tạm dừng làm bài'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm border border-slate-300 bg-white p-1.5 sm:px-2.5 sm:py-1 text-xs font-medium text-slate-700 shadow-none transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="Tạm dừng làm bài"
          >
            <Pause className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isPaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSubmit}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 sm:gap-1.5 rounded-sm bg-slate-900 px-2 min-[420px]:px-2.5 sm:px-3.5 py-1 text-xs font-bold text-white shadow-none transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer"
        >
          <Send className="h-3 w-3 shrink-0" />
          <span className="min-[420px]:hidden">Nộp</span>
          <span className="hidden min-[420px]:inline">Nộp bài</span>
        </button>
      </div>
    </header>
  );
}
