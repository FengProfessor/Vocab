'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ClipboardCheck,
  Compass,
  Layers,
  Mic,
} from 'lucide-react';
import {
  getQuestionsForReview,
  TOEIC_HISTORY_UPDATED_EVENT,
} from '@/lib/toeic-question-history';

function isActiveExamRoomPath(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname.startsWith('/toeic/exam/')) return true;
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length >= 3 && segments[0] === 'toeic') {
    const sub = segments[1];
    return sub !== 'learn' && sub !== 'speaking';
  }
  return false;
}

export function ToeicEcosystemTopBar() {
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const [mistakeCount, setMistakeCount] = useState<number>(0);

  useEffect(() => {
    const syncCount = () => {
      try {
        setMistakeCount(getQuestionsForReview({ filter: 'all' }).length);
      } catch {
        setMistakeCount(0);
      }
    };
    syncCount();
    window.addEventListener(TOEIC_HISTORY_UPDATED_EVENT, syncCount);
    return () => window.removeEventListener(TOEIC_HISTORY_UPDATED_EVENT, syncCount);
  }, [pathname]);

  if (isActiveExamRoomPath(pathname)) {
    return null;
  }

  const tab = searchParams.get('tab');
  const view = searchParams.get('view');

  const isLearn = pathname === '/toeic/learn';
  const isHub = pathname === '/toeic';
  const isSpeakingSim = pathname === '/toeic/speaking';

  const navItems = [
    {
      id: 'roadmap',
      label: '1. Lộ Trình 4 Kỹ Năng',
      href: '/toeic/learn?view=syllabus',
      icon: Compass,
      active:
        (isLearn && (view === 'syllabus' || view === 'classroom')) ||
        (isHub && tab === 'roadmap'),
    },
    {
      id: 'book',
      label: '2. Sách & Audio (47 Ch)',
      href: '/toeic/learn?view=encyclopedia',
      icon: BookOpen,
      active: isLearn && (!view || view === 'encyclopedia'),
    },
    {
      id: 'fsrs',
      label: '3. Từ Vựng FSRS (1.294)',
      href: '/toeic/learn?view=word-family',
      icon: Layers,
      active: isLearn && view === 'word-family',
    },
    {
      id: 'sw',
      label: '4. Nói & Viết S&W',
      href: '/toeic/learn?view=speaking-writing',
      icon: Mic,
      active:
        isSpeakingSim ||
        (isLearn && view === 'speaking-writing') ||
        (isHub && (tab === 'speaking_writing' || tab === 'sw')),
    },
    {
      id: 'practice',
      label: '5. Luyện Part & Đề 200Q',
      href: '/toeic?tab=practice_parts',
      icon: ClipboardCheck,
      active:
        isHub &&
        (!tab || tab === 'practice_parts' || tab === 'full_test'),
    },
  ];

  const isMistakesActive = isHub && tab === 'review_flagged';

  return (
    <header className="sticky top-0 z-40 h-14 w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            href="/student"
            aria-label="Về Bàn học chính LingoPro"
            className="inline-flex min-h-[38px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-xs px-2 py-1.5 font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            title="Về Bàn học chính LingoPro"
          >
            <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">LingoPro</span>
          </Link>

          <span className="hidden sm:inline text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
            |
          </span>

          <div className="relative flex flex-1 min-w-0 items-center">
            <nav
              aria-label="Điều hướng hợp nhất TOEIC 4 kỹ năng"
              className="flex flex-1 items-center gap-1 overflow-x-auto py-1 pr-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {navItems.map(({ id, label, href, icon: Icon, active }) => (
                <Link
                  key={id}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs px-2.5 sm:px-3 py-1.5 font-mono text-xs font-bold leading-[1.42] transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 h-full w-6 bg-gradient-to-l from-white dark:from-slate-900 to-transparent md:hidden"
            />
          </div>
        </div>

        <Link
          href="/toeic?tab=review_flagged"
          aria-current={isMistakesActive ? 'page' : undefined}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs border px-2.5 sm:px-3 py-1.5 font-mono text-xs font-bold tabular-nums transition-colors ${
            isMistakesActive
              ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span className="hidden md:inline">Sổ Câu Sai</span>
          <span className="md:hidden">Câu Sai</span>
          {mistakeCount > 0 && (
            <span
              className={`rounded-xs px-1.5 py-0.5 text-[10px] leading-none font-extrabold tabular-nums ${
                isMistakesActive
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {mistakeCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
