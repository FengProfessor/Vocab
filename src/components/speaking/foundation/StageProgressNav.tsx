'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Home,
  CheckCircle2,
  Sparkles,
  Volume2,
  MessageSquare,
  Layers,
  Mic,
  Brain,
} from 'lucide-react';
import type { SpeakingStageId } from '@/types/speaking-foundation';

export interface StageNavInfo {
  id: SpeakingStageId;
  stageNumber: number;
  title: string;
  shortTitle: string;
  href: string;
  tag: string;
  icon: React.ElementType;
}

export const FOUNDATION_PROGRESS_STORAGE_KEY = 'lp:speaking-foundation:v1';

export const FOUNDATION_STAGES: StageNavInfo[] = [
  {
    id: 'stage-mindset',
    stageNumber: -1,
    title: 'Khởi động: Hệ điều hành Tư duy nói',
    shortTitle: 'Khởi động: Tư duy',
    href: '/student/speaking/foundation/stage-mindset',
    tag: 'Gỡ bỏ sợ sai',
    icon: Brain,
  },
  {
    id: 'stage-0',
    stageNumber: 0,
    title: 'Chặng 0: Khai thông cơ miệng & Ngữ âm',
    shortTitle: 'Chặng 0: Ngữ âm',
    href: '/student/speaking/foundation/stage-0',
    tag: 'Video & Cặp âm',
    icon: Volume2,
  },
  {
    id: 'stage-1',
    stageNumber: 1,
    title: 'Chặng 1: Khung câu phản xạ sống còn',
    shortTitle: 'Chặng 1: Khung câu',
    href: '/student/speaking/foundation/stage-1',
    tag: '28 Mẫu câu',
    icon: MessageSquare,
  },
  {
    id: 'stage-2',
    stageNumber: 2,
    title: 'Chặng 2: Thế khối Lego (Slot Substitution)',
    shortTitle: 'Chặng 2: Khối Lego',
    href: '/student/speaking/foundation/stage-2',
    tag: 'Phản xạ <1s',
    icon: Layers,
  },
  {
    id: 'stage-3',
    stageNumber: 3,
    title: 'Chặng 3: Nở câu 3 nhịp & Hội thoại vi mô',
    shortTitle: 'Chặng 3: Nở câu',
    href: '/student/speaking/foundation/stage-3',
    tag: 'Đàm thoại 3 nhịp',
    icon: Sparkles,
  },
];

export type StageProgressMap = Partial<
  Record<
    SpeakingStageId,
    {
      completed?: boolean;
      percent?: number;
      completedItems?: number;
      totalItems?: number;
    }
  >
>;

export interface StageProgressNavProps {
  currentStage?: SpeakingStageId;
  stageProgress?: StageProgressMap;
  className?: string;
  showBreadcrumbs?: boolean;
}

export const StageProgressNav: React.FC<StageProgressNavProps> = ({
  currentStage,
  stageProgress = {},
  className = '',
  showBreadcrumbs = true,
}) => {
  const [persistedProgress, setPersistedProgress] = useState<StageProgressMap>({});

  useEffect(() => {
    const syncStoredProgress = () => {
      try {
        const raw = localStorage.getItem(FOUNDATION_PROGRESS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { stages?: StageProgressMap };
        if (parsed?.stages && typeof parsed.stages === 'object') {
          setPersistedProgress(parsed.stages);
        }
      } catch {
        // ignore storage parse failures
      }
    };

    syncStoredProgress();
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('storage', syncStoredProgress);
    window.addEventListener('lp:foundation-progress', syncStoredProgress);
    return () => {
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('storage', syncStoredProgress);
        window.removeEventListener('lp:foundation-progress', syncStoredProgress);
      }
    };
  }, []);

  const currentStageInfo = FOUNDATION_STAGES.find((s) => s.id === currentStage);
  const mergedProgress: StageProgressMap = { ...persistedProgress, ...stageProgress };

  return (
    <div className={`w-full flex flex-col gap-3 ${className}`}>
      {showBreadcrumbs && (
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 overflow-x-auto py-1 whitespace-nowrap scrollbar-none"
        >
          <Link
            href="/student"
            className="inline-flex min-h-[36px] items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
          >
            <Home className="size-3.5" />
            <span>Học tập</span>
          </Link>

          <ChevronRight className="size-3 text-slate-400 dark:text-slate-600 shrink-0" />

          <Link
            href="/student/speaking/foundation"
            className={`inline-flex min-h-[36px] items-center gap-1 transition-colors hover:text-slate-900 dark:hover:text-slate-200 ${
              !currentStage
                ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Mic className="size-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Luyện nói Nền tảng</span>
          </Link>

          {currentStageInfo && (
            <>
              <ChevronRight className="size-3 text-slate-400 dark:text-slate-600 shrink-0" />
              <span className="text-slate-900 dark:text-white font-semibold truncate max-w-[200px] sm:max-w-none">
                {currentStageInfo.shortTitle}
              </span>
            </>
          )}
        </nav>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none snap-x">
        {FOUNDATION_STAGES.map((stage) => {
          const isActive = stage.id === currentStage;
          const progress = mergedProgress[stage.id];
          const isCompleted = Boolean(progress?.completed);
          const percent = progress?.percent ?? (isCompleted ? 100 : 0);
          const IconComponent = stage.icon;
          const stageLabel = stage.stageNumber < 0 ? 'Khởi động' : `Chặng ${stage.stageNumber}`;

          return (
            <Link
              key={stage.id}
              href={stage.href}
              className={`snap-start shrink-0 min-h-[52px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border transition-all duration-200 text-left ${
                isActive
                  ? 'bg-indigo-950 border-indigo-500 text-white shadow-sm ring-1 ring-indigo-500/30'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <div
                className={`size-8 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-inner'
                    : isCompleted
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/60'
                      : 'bg-slate-800 text-slate-300'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="size-4 text-emerald-400" />
                ) : (
                  <IconComponent className="size-4" />
                )}
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      isActive ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {stageLabel}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      isActive
                        ? 'bg-indigo-800/80 text-indigo-100 border border-indigo-600/60'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {stage.tag}
                  </span>
                </div>
                <span className="text-[11px] leading-snug text-slate-300 truncate max-w-[140px] sm:max-w-[180px]">
                  {stage.title.split(': ')[1] || stage.title}
                </span>

                {percent > 0 && (
                  <div className="w-full bg-slate-800 rounded-full h-1 mt-1 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted ? 'bg-emerald-400' : 'bg-indigo-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                    />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default StageProgressNav;
