'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import {
  Play,
  RotateCcw,
  Search,
  FileText,
  Clock,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  ListFilter,
  SlidersHorizontal,
  Lightbulb,
  Target,
  LayoutList,
  LayoutGrid,
  Flame,
  Star,
  CheckCircle2,
  Sparkles,
  Info,
  Bookmark,
  Headphones,
  BookOpen,
  ShieldCheck,
  AlertTriangle,
  Mic,
  PenTool,
  X,
} from 'lucide-react';
import catalogIndexRaw from '@/data/toeic/toeic-catalog-index.json';
import { toast } from 'sonner';
import { ExamLegalDisclaimer } from '@/components/exam/ExamLegalDisclaimer';
import {
  getPartProgressStats,
  resetPartProgress,
  getQuestionsForReview,
  TOEIC_HISTORY_UPDATED_EVENT,
  type PartProgressStats,
  TOEIC_PART_BANK_TOTALS,
} from '@/lib/toeic-question-history';
import { ToeicFlaggedReviewView } from '@/components/toeic/ToeicFlaggedReviewView';
import {
  ToeicDomainMatrixPanel,
  ToeicScoreBandRoadmapView,
  ToeicTopicMatrixPanel,
} from '@/components/toeic/ToeicRoadmapAndMatrixViews';
import {
  ETS_13_BUSINESS_DOMAINS,
  TOEIC_TOPIC_CATALOG,
  buildBankPracticeRoute,
  buildToeicExamRoute,
  buildToeicHubRoute,
  isValidEtsDomain,
  isValidTopicSlug,
  type ToeicScoreBandCode,
} from '@/lib/toeic-practice-types';
import type {
  ToeicCatalogIndex,
  ToeicCatalogTestItem,
} from '@/lib/toeic-test-loader';
import {
  readUnifiedToeicStudySummary,
  saveToeicTargetBandLocal,
  type ToeicPlacementSummary,
  type ToeicTargetBand,
} from '@/lib/use-toeic-encyclopedia';
import { ToeicScrollRoadmapShowcase } from '@/components/toeic/roadmap/ToeicScrollRoadmapShowcase';

const catalog = catalogIndexRaw as unknown as ToeicCatalogIndex;

interface PartMeta {
  part: number;
  name: string;
  vietnameseTitle: string;
  section: 'listening' | 'reading';
  setsCount: number;
  questionCount: number;
  timeEst: string;
  desc: string;
  defaultCount: number;
  standardCount: number;
  secondsPerQuestion: number;
}

function getCatalogPartStats(partNum: number, fallbackSets: number, fallbackQ: number) {
  const list = catalog?.practiceParts?.[String(partNum)];
  if (Array.isArray(list) && list.length > 0) {
    const qCount = list.reduce((s, x) => s + (x.questionCount || 0), 0);
    return { setsCount: list.length, questionCount: qCount };
  }
  return { setsCount: fallbackSets, questionCount: fallbackQ };
}

const PART_DEFINITIONS_RAW: Array<Omit<PartMeta, 'setsCount' | 'questionCount'> & { fallbackSets: number; fallbackQ: number }> = [
  {
    part: 1,
    name: 'Part 1: Photographs',
    vietnameseTitle: 'Mô tả hình ảnh',
    section: 'listening',
    fallbackSets: 35,
    fallbackQ: 210,
    timeEst: '~40s / câu',
    desc: 'Quan sát tranh ảnh thực tế và nghe 4 phương án mô tả (A, B, C, D). Luyện phản xạ nhận diện hành động, vị trí và bẫy bị động being + V3.',
    defaultCount: 6,
    standardCount: 6,
    secondsPerQuestion: 40,
  },
  {
    part: 2,
    name: 'Part 2: Question - Response',
    vietnameseTitle: 'Hỏi & Đáp phản xạ',
    section: 'listening',
    fallbackSets: 29,
    fallbackQ: 1543,
    timeEst: '~25s / câu',
    desc: 'Nghe 1 câu hỏi hoặc phát biểu và chọn 1 trong 3 phản hồi (A, B, C). Rèn phản xạ 4 giọng và xử lý 30% câu trả lời gián tiếp ngữ dụng.',
    defaultCount: 25,
    standardCount: 25,
    secondsPerQuestion: 25,
  },
  {
    part: 3,
    name: 'Part 3: Short Conversations',
    vietnameseTitle: 'Hội thoại ngắn',
    section: 'listening',
    fallbackSets: 22,
    fallbackQ: 858,
    timeEst: '~35s / câu',
    desc: 'Nghe hội thoại công sở 2–3 người (3 câu/đoạn). Bắt ý chính, hàm ý câu trích dẫn và đối chiếu biểu đồ trực quan.',
    defaultCount: 3,
    standardCount: 39,
    secondsPerQuestion: 35,
  },
  {
    part: 4,
    name: 'Part 4: Short Talks',
    vietnameseTitle: 'Bài nói độc thoại',
    section: 'listening',
    fallbackSets: 23,
    fallbackQ: 1407,
    timeEst: '~35s / câu',
    desc: 'Nghe thông báo, tin nhắn thoại, lịch trình sự kiện (3 câu/bài). Luyện quét trước câu hỏi và bắt từ khóa ngoại lệ.',
    defaultCount: 3,
    standardCount: 30,
    secondsPerQuestion: 35,
  },
  {
    part: 5,
    name: 'Part 5: Incomplete Sentences',
    vietnameseTitle: 'Hoàn thành câu',
    section: 'reading',
    fallbackSets: 24,
    fallbackQ: 720,
    timeEst: '~20s / câu',
    desc: 'Điền từ loại, chia thì, liên từ, đảo ngữ/giả định C1 và collocation điều hành. Đích tốc độ 990: <= 10 phút cho 30 câu.',
    defaultCount: 30,
    standardCount: 30,
    secondsPerQuestion: 20,
  },
  {
    part: 6,
    name: 'Part 6: Text Completion',
    vietnameseTitle: 'Hoàn thành đoạn văn',
    section: 'reading',
    fallbackSets: 24,
    fallbackQ: 384,
    timeEst: '~35s / câu',
    desc: 'Đọc 4 văn bản ngắn (4 chỗ trống/bài), khóa liên kết mạch văn liên câu và chọn câu chèn khớp ngữ cảnh 2 đầu.',
    defaultCount: 16,
    standardCount: 16,
    secondsPerQuestion: 35,
  },
  {
    part: 7,
    name: 'Part 7: Reading Comprehension',
    vietnameseTitle: 'Đọc hiểu đa văn bản',
    section: 'reading',
    fallbackSets: 74,
    fallbackQ: 2427,
    timeEst: '~60s / câu',
    desc: 'Đọc hiểu chuỗi chat đa người (Slack/Teams), chèn câu [1]–[4], email hợp đồng, đoạn kép và tam giác hóa 3 đoạn văn.',
    defaultCount: 20,
    standardCount: 54,
    secondsPerQuestion: 60,
  },
];

const PART_DEFINITIONS: PartMeta[] = PART_DEFINITIONS_RAW.map((raw) => {
  const stats = getCatalogPartStats(raw.part, raw.fallbackSets, raw.fallbackQ);
  return {
    part: raw.part,
    name: raw.name,
    vietnameseTitle: raw.vietnameseTitle,
    section: raw.section,
    setsCount: stats.setsCount,
    questionCount: stats.questionCount,
    timeEst: raw.timeEst,
    desc: raw.desc,
    defaultCount: raw.defaultCount,
    standardCount: raw.standardCount,
    secondsPerQuestion: raw.secondsPerQuestion,
  };
});

const PART_QUESTION_PRESETS: Record<number, number[]> = {
  1: [6, 12, 18, 30],
  2: [10, 25, 50, 100],
  3: [3, 6, 9, 15, 30, 39],
  4: [3, 6, 9, 15, 21, 30],
  5: [10, 20, 30, 50],
  6: [8, 16, 24, 32],
  7: [10, 20, 35, 54],
};

interface TestCatalogMeta {
  tier: 'tier_a_authentic' | 'tier_b_200q' | 'quarantine_partial';
  seriesLabel: string;
  badge?: {
    label: string;
    icon: 'flame' | 'star' | 'sparkles';
    color: string;
  };
}

const ETS_YEAR_LIST = ['2027', '2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019'] as const;
const ETS_SOURCE_SET = new Set<string>(ETS_YEAR_LIST.map((y) => `ets${y}`));
const HACKER_SOURCES = new Set<string>(['hacker3', 'hacker2']);
const TIER_A_INITIAL_LIMIT = 24;

function isTierAAuthenticTest(test: ToeicCatalogTestItem): boolean {
  const src = String(test.source);
  if (test.id === 'ets-990-01') return true;
  if (ETS_SOURCE_SET.has(src) || HACKER_SOURCES.has(src) || src === 'ets_pro') {
    return test.questionCount === 200;
  }
  return false;
}

function getTestMeta(test: ToeicCatalogTestItem): TestCatalogMeta {
  const src = String(test.source);
  if (test.id === 'ets-990-01') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'Chuyên biệt Reading C1 (75p)',
      badge: {
        label: '990 MASTER C1',
        icon: 'flame',
        color: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800',
      },
    };
  }
  if (src === 'ets2027') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'Chuẩn ETS 2027 · Đáp án & Transcript chuẩn',
      badge: {
        label: 'Mới nhất 2027',
        icon: 'sparkles',
        color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80',
      },
    };
  }
  if (src === 'ets2026') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'Chuẩn ETS 2026',
      badge: {
        label: 'Format 2026',
        icon: 'sparkles',
        color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80',
      },
    };
  }
  if (ETS_SOURCE_SET.has(src)) {
    const year = src.replace('ets', '');
    return {
      tier: 'tier_a_authentic',
      seriesLabel: `Chuẩn ETS ${year} · Đáp án & Transcript chuẩn`,
      badge: {
        label: `Bộ chuẩn ${year}`,
        icon: 'star',
        color: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/80',
      },
    };
  }
  if (src === 'hacker3') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'Hacker TOEIC 3 · Đáp án & Transcript chuẩn',
      badge: {
        label: 'Hacker 3',
        icon: 'flame',
        color: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/80',
      },
    };
  }
  if (src === 'hacker2') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'Hacker TOEIC 2 · Đáp án & Transcript chuẩn',
      badge: {
        label: 'Hacker 2',
        icon: 'flame',
        color: 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800/80',
      },
    };
  }
  if (src === 'ets_pro') {
    return {
      tier: 'tier_a_authentic',
      seriesLabel: 'ETS Pro · 100% Văn bản & Dịch song ngữ',
      badge: {
        label: 'Song ngữ 100%',
        icon: 'star',
        color: 'text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
      },
    };
  }
  if (test.questionCount < 200) {
    return {
      tier: 'quarantine_partial',
      seriesLabel: `Đề luyện rời (${test.questionCount}/200 câu · Không chấm 990)`,
    };
  }
  return {
    tier: 'tier_b_200q',
    seriesLabel: src === 'estudyme' ? 'Mô phỏng bổ trợ (Đủ 200 câu)' : 'Tổng hợp bổ trợ (Đủ 200 câu)',
  };
}

interface UserExamStatus {
  isCompleted?: boolean;
  score?: number;
  inProgress?: boolean;
  answeredCount?: number;
}

type PageSearchParams = Record<string, string | string[] | undefined>;
type HubTab = 'roadmap' | 'full_test' | 'practice_parts' | 'speaking_writing' | 'review_flagged';
type PracticeDimension = 'part' | 'topic' | 'domain';
type ListeningSeriesFilter =
  | 'all'
  | 'ets2027'
  | 'ets2026'
  | 'ets2025'
  | 'ets2024'
  | 'ets2023'
  | 'ets2022'
  | 'ets2021'
  | 'ets2020'
  | 'ets2019'
  | 'hacker3'
  | 'hacker2'
  | 'ets_pro_a'
  | 'ets_pro_b'
  | 'sim_core'
  | 'comp_200q';
type FullTestFilter =
  | 'all'
  | '200q'
  | 'ets2027'
  | 'ets2026'
  | 'ets2025'
  | 'ets2024'
  | 'ets2023'
  | 'ets2022'
  | 'ets2021'
  | 'ets2020'
  | 'ets2019'
  | 'hacker3'
  | 'hacker2'
  | 'ets_pro'
  | 'estudyme'
  | 'study4';

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function emptyPartProgress(part: number): PartProgressStats {
  const totalQuestions = TOEIC_PART_BANK_TOTALS[part] || 0;
  return {
    part,
    completedCount: 0,
    totalQuestions,
    percentage: 0,
    mistakeCount: 0,
    unseenCount: totalQuestions,
    totalAnswered: 0,
    totalMistakes: 0,
    totalCorrect: 0,
    totalInBank: totalQuestions,
    completionPercentage: 0,
    accuracyPercentage: 0,
  };
}

function resolveInitialTab(tabParam: string | null, pillarParam: string | null): HubTab {
  const raw = pillarParam || tabParam;
  if (raw === 'roadmap' || raw === 'diagnostic') return 'roadmap';
  if (raw === 'practice_parts' || raw === 'practice') return 'practice_parts';
  if (raw === 'speaking_writing' || raw === 'sw' || raw === 'speaking') return 'speaking_writing';
  if (raw === 'review_flagged' || raw === 'flagged' || raw === 'review') return 'review_flagged';
  return 'full_test';
}

function resolveInitialDimension(dimParam: string | null, topicParam: string | null, domainParam: string | null): PracticeDimension {
  if (dimParam === 'topic' || isValidTopicSlug(topicParam)) return 'topic';
  if (dimParam === 'domain' || isValidEtsDomain(domainParam)) return 'domain';
  return 'part';
}

function ToeicCatalogContent({
  tabParam,
  pillarParam,
  partParam,
  dimParam,
  bandParam,
  topicParam,
  domainParam,
}: {
  tabParam: string | null;
  pillarParam: string | null;
  partParam: string | null;
  dimParam: string | null;
  bandParam: string | null;
  topicParam: string | null;
  domainParam: string | null;
}) {
  const initialTab = resolveInitialTab(tabParam, pillarParam);
  const initialPart = parseInt(partParam || '1', 10);
  const validPart = initialPart >= 1 && initialPart <= 7 ? initialPart : 1;
  const initialBand: ToeicScoreBandCode =
    bandParam === '350' ||
    bandParam === '450' ||
    bandParam === '600' ||
    bandParam === '730' ||
    bandParam === '860' ||
    bandParam === '990'
      ? (bandParam as ToeicScoreBandCode)
      : '450';

  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [selectedBand, setSelectedBand] = useState<ToeicScoreBandCode>(initialBand);
  const [practiceDimension, setPracticeDimension] = useState<PracticeDimension>(() =>
    resolveInitialDimension(dimParam, topicParam, domainParam)
  );
  const [selectedPart, setSelectedPart] = useState<number>(validPart);
  const [selectedPartTopic, setSelectedPartTopic] = useState<string>(() =>
    isValidTopicSlug(topicParam) ? topicParam : ''
  );
  const [selectedPartDomain, setSelectedPartDomain] = useState<string>(() =>
    isValidEtsDomain(domainParam) ? domainParam : ''
  );
  const [selectedListeningSeries, setSelectedListeningSeries] = useState<ListeningSeriesFilter>('all');
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [encSummary, setEncSummary] = useState<{
    chapters: number;
    lessons: number;
    knownCards: number;
    speakingDays: number;
    nextCh: string;
    targetBand?: ToeicTargetBand;
    placement?: ToeicPlacementSummary;
  }>({ chapters: 0, lessons: 0, knownCards: 0, speakingDays: 0, nextCh: 'ch01' });

  useEffect(() => {
    try {
      const summary = readUnifiedToeicStudySummary();
      setEncSummary({
        chapters: summary.completedChaptersCount,
        lessons: summary.completedLessonsCount,
        knownCards: summary.knownCardsCount,
        speakingDays: summary.speakingDaysCount,
        nextCh: summary.nextCh,
        targetBand: summary.targetBand,
        placement: summary.placement,
      });
      if (!bandParam && summary.targetBand) {
        setSelectedBand(summary.targetBand as ToeicScoreBandCode);
      }
    } catch {
      // Ignore storage parse issues
    }
  }, [bandParam]);
  const [testFilter, setTestFilter] = useState<FullTestFilter>('all');
  const [showAllTierA, setShowAllTierA] = useState<boolean>(false);
  const [showTierBSupplemental, setShowTierBSupplemental] = useState<boolean>(false);
  const [showQuarantinedPartial, setShowQuarantinedPartial] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [displayLayout, setDisplayLayout] = useState<'list' | 'grid'>('list');
  const [userExamStatus, setUserExamStatus] = useState<Record<string, UserExamStatus>>({});
  const [roadmapCollapsePref, setRoadmapCollapsePref] = useState<'auto' | 'collapsed' | 'expanded'>('auto');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('lingo_toeic_outer_roadmap_collapsed_v1');
      if (saved === '1') {
        setRoadmapCollapsePref('collapsed');
      } else if (saved === '0') {
        setRoadmapCollapsePref('expanded');
      }
    } catch {}
  }, []);

  const isOuterRoadmapCollapsed =
    roadmapCollapsePref === 'collapsed' ||
    (roadmapCollapsePref === 'auto' && Object.keys(userExamStatus).length > 0);

  const setRoadmapCollapsedPersisted = useCallback((collapsed: boolean) => {
    setRoadmapCollapsePref(collapsed ? 'collapsed' : 'expanded');
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('lingo_toeic_outer_roadmap_collapsed_v1', collapsed ? '1' : '0');
      } catch {}
    }
  }, []);

  const handleSkipToCatalog = useCallback(() => {
    setActiveTab('full_test');
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        const el = document.getElementById('toeic-exam-catalog');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, []);

  useEffect(() => {
    setShowAllTierA(false);
  }, [testFilter, searchQuery]);

  const getTestsForListeningSeries = useCallback((series: ListeningSeriesFilter) => {
    const all = catalog.fullTests || [];
    if (ETS_SOURCE_SET.has(series) || HACKER_SOURCES.has(series)) {
      return all.filter((t) => String(t.source) === series && t.questionCount === 200);
    }
    if (series === 'ets_pro_a') return all.filter((t) => String(t.source) === 'ets_pro').slice(0, 10);
    if (series === 'ets_pro_b') return all.filter((t) => String(t.source) === 'ets_pro').slice(10, 20);
    if (series === 'sim_core') return all.filter((t) => t.source === 'estudyme').slice(0, 5);
    if (series === 'comp_200q') return all.filter((t) => t.source === 'study4' && t.questionCount === 200);
    return all.filter((t) => t.questionCount === 200);
  }, []);

  useEffect(() => {
    const updateReviewCount = () => {
      try {
        setReviewCount(getQuestionsForReview().length);
      } catch {}
    };
    updateReviewCount();
    if (typeof window !== 'undefined') {
      window.addEventListener(TOEIC_HISTORY_UPDATED_EVENT, updateReviewCount);
      return () => window.removeEventListener(TOEIC_HISTORY_UPDATED_EVENT, updateReviewCount);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedLayout = localStorage.getItem('lingo_toeic_catalog_layout');
      if (savedLayout === 'list' || savedLayout === 'grid') {
        setDisplayLayout(savedLayout);
      }

      const statuses: Record<string, UserExamStatus> = {};
      try {
        const historyRaw = localStorage.getItem('lingo_toeic_exam_history');
        if (historyRaw) {
          const historyList = JSON.parse(historyRaw);
          if (Array.isArray(historyList)) {
            for (const item of historyList) {
              const id = item?.examId || item?.testId;
              if (id && !item?.part && typeof item?.scaledTotal === 'number') {
                const prevScore = statuses[id]?.score ?? -1;
                statuses[id] = { isCompleted: true, score: Math.max(prevScore, item.scaledTotal) };
              }
            }
          }
        }
      } catch {}

      try {
        const pendingRaw = localStorage.getItem('lingo_pending_toeic_save');
        if (pendingRaw) {
          const pending = JSON.parse(pendingRaw);
          const pendingAnsweredCount =
            typeof pending?.answeredCount === 'number'
              ? pending.answeredCount
              : Object.keys(pending?.answers || {}).length;
          if (pending?.testId && pending?.scoreResult?.scaledTotal !== undefined && pendingAnsweredCount > 0) {
            const prevScore = statuses[pending.testId]?.score ?? -1;
            statuses[pending.testId] = {
              isCompleted: true,
              score: Math.max(prevScore, pending.scoreResult.scaledTotal),
            };
          }
        }
      } catch {}

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('lingo_toeic_session_')) {
          try {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            const session = JSON.parse(raw);
            const rawTestId = typeof session?.testId === 'string' ? session.testId : '';
            if (!rawTestId || rawTestId.includes('_part')) continue;
            const testId = rawTestId.replace(/_(real|practice|full_simulation)$/, '');
            if (testId && !statuses[testId]?.isCompleted) {
              const answeredCount = Object.keys(session?.answers || {}).length;
              const prevAnswered = statuses[testId]?.answeredCount || 0;
              if (
                answeredCount > prevAnswered &&
                (session?.examMode === 'practice' || (session?.timeRemainingSeconds ?? 1) > 0)
              ) {
                statuses[testId] = { inProgress: true, answeredCount };
              }
            }
          } catch {}
        }
      }

      setUserExamStatus(statuses);
    } catch {}
  }, []);

  const handleLayoutChange = (layout: 'list' | 'grid') => {
    setDisplayLayout(layout);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('lingo_toeic_catalog_layout', layout);
      } catch {}
    }
  };

  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedFilterMode, setSelectedFilterMode] = useState<'unseen' | 'mistakes' | 'all_random'>('unseen');
  const [selectedCount, setSelectedCount] = useState<number>(() => {
    return PART_DEFINITIONS.find((p) => p.part === validPart)?.defaultCount || (validPart === 3 || validPart === 4 ? 3 : 10);
  });
  const [customCountInput, setCustomCountInput] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<'practice' | 'real'>('practice');
  const [partProgress, setPartProgress] = useState<PartProgressStats>(() => emptyPartProgress(validPart));
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);

  useEffect(() => {
    setPartProgress(getPartProgressStats(selectedPart));
  }, [selectedPart]);

  useEffect(() => {
    const handleHistoryUpdate = () => {
      setPartProgress(getPartProgressStats(selectedPart));
    };
    window.addEventListener(TOEIC_HISTORY_UPDATED_EVENT, handleHistoryUpdate);
    window.addEventListener('storage', handleHistoryUpdate);
    return () => {
      window.removeEventListener(TOEIC_HISTORY_UPDATED_EVENT, handleHistoryUpdate);
      window.removeEventListener('storage', handleHistoryUpdate);
    };
  }, [selectedPart]);

  const handleResetConfirm = () => {
    resetPartProgress(selectedPart);
    setPartProgress(getPartProgressStats(selectedPart));
    setIsResetConfirmOpen(false);
    toast.success(`Đã đặt lại tiến độ Part ${selectedPart} về 0 câu.`);
  };

  useEffect(() => {
    if (!isResetConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsResetConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isResetConfirmOpen]);

  const partRailRef = useRef<HTMLDivElement | null>(null);
  const [railCanScrollLeft, setRailCanScrollLeft] = useState<boolean>(false);
  const [railCanScrollRight, setRailCanScrollRight] = useState<boolean>(true);

  const checkRailScroll = useCallback(() => {
    const el = partRailRef.current;
    if (!el) return;
    setRailCanScrollLeft(el.scrollLeft > 10);
    setRailCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, []);

  useEffect(() => {
    checkRailScroll();
    window.addEventListener('resize', checkRailScroll);
    return () => window.removeEventListener('resize', checkRailScroll);
  }, [checkRailScroll]);

  const scrollPartRail = (dir: 'left' | 'right') => {
    const el = partRailRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -150 : 150, behavior: 'smooth' });
    setTimeout(checkRailScroll, 300);
  };

  const handleSelectPart = (partNum: number) => {
    setSelectedPart(partNum);
    setSelectedPartTopic('');
    const def = PART_DEFINITIONS.find((p) => p.part === partNum)?.defaultCount || (partNum === 3 || partNum === 4 ? 3 : 10);
    setSelectedCount(def);
    setCustomCountInput('');
    if (partRailRef.current) {
      const btn = partRailRef.current.querySelector<HTMLButtonElement>(`[data-part="${partNum}"]`);
      if (btn) btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextUrl =
      activeTab === 'practice_parts'
        ? buildToeicHubRoute({
            tab: 'practice_parts',
            dim: practiceDimension !== 'part' ? practiceDimension : undefined,
            part: practiceDimension === 'part' ? selectedPart : undefined,
            topic: topicParam || undefined,
            domain: domainParam || undefined,
          })
        : activeTab === 'roadmap'
        ? buildToeicHubRoute({ tab: 'roadmap', band: selectedBand })
        : activeTab === 'speaking_writing'
        ? buildToeicHubRoute({ tab: 'speaking_writing' })
        : activeTab === 'review_flagged'
        ? buildToeicHubRoute({ tab: 'review_flagged' })
        : '/toeic';
    window.history.replaceState(null, '', nextUrl);
  }, [activeTab, practiceDimension, selectedPart, selectedBand, topicParam, domainParam]);

  const filteredTests = useMemo(() => {
    let list = catalog.fullTests || [];
    if (testFilter === '200q') list = list.filter((t) => t.questionCount === 200);
    else if (testFilter !== 'all') list = list.filter((t) => String(t.source) === testFilter);

    if (searchQuery.trim()) {
      const norm = (s: string) =>
        s
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[-_./()]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      const q = norm(searchQuery);
      const qCompact = q.replace(/\s+/g, '');
      list = list.filter((t) => {
        const meta = getTestMeta(t);
        const hay = norm(
          `${t.title} ${t.displayId} ${t.id} ${t.source || ''} ${meta.seriesLabel || ''}`
        );
        return hay.includes(q) || hay.replace(/\s+/g, '').includes(qCompact);
      });
    }
    return list;
  }, [testFilter, searchQuery]);

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of catalog.fullTests || []) {
      const key = String(t.source);
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, []);

  const tierATests = useMemo(() => filteredTests.filter((t) => getTestMeta(t).tier === 'tier_a_authentic'), [filteredTests]);
  const isTierACapped = testFilter === 'all' && !searchQuery.trim() && !showAllTierA && tierATests.length > TIER_A_INITIAL_LIMIT;
  const visibleTierATests = useMemo(
    () => (isTierACapped ? tierATests.slice(0, TIER_A_INITIAL_LIMIT) : tierATests),
    [isTierACapped, tierATests]
  );
  const tierB200Tests = useMemo(() => filteredTests.filter((t) => getTestMeta(t).tier === 'tier_b_200q'), [filteredTests]);
  const quarantinedPartialTests = useMemo(() => filteredTests.filter((t) => getTestMeta(t).tier === 'quarantine_partial'), [filteredTests]);
  const tierBAllCounts = useMemo(() => {
    const allTierB = (catalog.fullTests || []).filter((t) => getTestMeta(t).tier === 'tier_b_200q');
    const allQuarantined = (catalog.fullTests || []).filter((t) => getTestMeta(t).tier === 'quarantine_partial');
    const qCounts = allQuarantined.map((t) => t.questionCount).filter((n) => n > 0);
    return {
      total: allTierB.length,
      estudyme: allTierB.filter((t) => t.source === 'estudyme').length,
      study4: allTierB.filter((t) => t.source === 'study4').length,
      quarantined: allQuarantined.length,
      quarantineMin: qCounts.length ? Math.min(...qCounts) : 0,
      quarantineMax: qCounts.length ? Math.max(...qCounts) : 0,
    };
  }, []);

  const isExplicitSupplementalFilter =
    testFilter === 'estudyme' || testFilter === 'study4' || testFilter === '200q' || Boolean(searchQuery.trim());

  const currentPartMeta = useMemo(() => PART_DEFINITIONS.find((p) => p.part === selectedPart) || PART_DEFINITIONS[0], [selectedPart]);
  const topicsForSelectedPart = useMemo(() => TOEIC_TOPIC_CATALOG.filter((t) => t.targetPart === selectedPart), [selectedPart]);
  const presetsForCurrentPart = useMemo(() => PART_QUESTION_PRESETS[selectedPart] || [10, 20, 30], [selectedPart]);

  const isClusterPart = selectedPart === 3 || selectedPart === 4;
  const effectiveCount = isClusterPart ? Math.max(3, Math.round(selectedCount / 3) * 3) : Math.max(1, selectedCount);
  const estimatedTimeMinutes = Math.max(2, Math.ceil((effectiveCount * (currentPartMeta.secondsPerQuestion || 30)) / 60));

  const totalCatalogQuestions = catalog.totalQuestions || 39930;
  const totalQuestionsFormatted = totalCatalogQuestions.toLocaleString('vi-VN');
  const totalFullTestsCount = catalog.fullTests?.length || catalog.totalFullTests || 165;
  const full200Count = useMemo(() => (catalog.fullTests || []).filter((t) => t.questionCount === 200).length, []);
  const tierATotalCount = useMemo(() => (catalog.fullTests || []).filter((t) => isTierAAuthenticTest(t)).length, []);
  const totalPracticeQuestions = useMemo(() => PART_DEFINITIONS.reduce((acc, p) => acc + p.questionCount, 0), []);
  const totalPracticeQuestionsFormatted = totalPracticeQuestions.toLocaleString('vi-VN');
  const totalPracticeSetsCount = catalog.totalPracticeSets || 231;

  const partPracticeLaunchUrl = useMemo(() => {
    return buildBankPracticeRoute({
      part: selectedPart,
      limit: effectiveCount,
      mode: selectedMode,
      filterMode: selectedFilterMode,
      sourceId: selectedSource,
      topic: selectedSource === 'all' && selectedPartTopic ? selectedPartTopic : undefined,
      domain: selectedSource === 'all' && selectedPartDomain ? selectedPartDomain : undefined,
    });
  }, [selectedPart, effectiveCount, selectedMode, selectedFilterMode, selectedSource, selectedPartTopic, selectedPartDomain]);

  const renderTestRows = (tests: ToeicCatalogTestItem[], allowRealTimedExam: boolean) => {
    if (tests.length === 0) return null;

    if (displayLayout === 'grid') {
      return (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {tests.map((test) => {
            const meta = getTestMeta(test);
            const status = userExamStatus[test.id];
            const isCompleteExam = allowRealTimedExam && (test.questionCount === 200 || test.id === 'ets-990-01');
            return (
              <div
                key={test.id}
                className="flex flex-col justify-between rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition-colors hover:border-slate-400 dark:hover:border-slate-600 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        [{test.displayId}]
                      </span>
                      {meta.badge && !status?.isCompleted && (
                        <span className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider ${meta.badge.color}`}>
                          {meta.badge.icon === 'flame' && <Flame className="h-2.5 w-2.5 fill-current" />}
                          {meta.badge.icon === 'star' && <Star className="h-2.5 w-2.5 fill-current" />}
                          {meta.badge.icon === 'sparkles' && <Sparkles className="h-2.5 w-2.5" />}
                          {meta.badge.label}
                        </span>
                      )}
                    </div>
                    <span className="flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {test.durationMinutes} phút
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">{test.title}</h3>
                  <div className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {test.questionCount === 200 ? '200 câu (100 LC + 100 RC)' : `${test.questionCount} câu`} · {meta.seriesLabel}
                  </div>
                </div>
                <div className={`pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 grid gap-2 ${isCompleteExam ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <Link
                    href={buildToeicExamRoute(test.id, { mode: 'practice' })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 py-2 px-2 text-xs font-bold"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    <span>Luyện đề (Có giải thích)</span>
                  </Link>
                  {isCompleteExam && (
                    <Link
                      href={buildToeicExamRoute(test.id, { mode: 'real' })}
                      className="inline-flex items-center justify-center gap-1 rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 py-2 px-2 text-xs font-medium"
                    >
                      <Clock className="h-3 w-3" />
                      <span>Thi thử ({test.durationMinutes}p)</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs min-w-0 max-w-full">
        {tests.map((test) => {
          const meta = getTestMeta(test);
          const status = userExamStatus[test.id];
          const isCompleteExam = allowRealTimedExam && (test.questionCount === 200 || test.id === 'ets-990-01');
          return (
            <div
              key={test.id}
              className="p-3.5 sm:p-4 hover:bg-slate-50/90 dark:hover:bg-slate-850/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 min-w-0 max-w-full overflow-hidden"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                    [{test.displayId}]
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight break-words min-w-0">
                    {test.title}
                  </h3>
                  {status?.isCompleted && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      ĐÃ THI · {status.score}/990
                    </span>
                  )}
                  {!status?.isCompleted && status?.inProgress && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                      <Clock className="h-3 w-3" />
                      ĐANG LÀM DỞ · {status.answeredCount}/{test.questionCount}
                    </span>
                  )}
                  {meta.badge && !status?.isCompleted && (
                    <span className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider shrink-0 ${meta.badge.color}`}>
                      {meta.badge.icon === 'flame' && <Flame className="h-3 w-3 fill-current" />}
                      {meta.badge.icon === 'star' && <Star className="h-3 w-3 fill-current" />}
                      {meta.badge.icon === 'sparkles' && <Sparkles className="h-3 w-3" />}
                      {meta.badge.label}
                    </span>
                  )}
                  {!isCompleteExam && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 shrink-0">
                      Thiếu câu ({test.questionCount}/200) · Chỉ luyện rời
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums min-w-0">
                  <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {test.durationMinutes} phút
                  </span>
                  <span className="hidden sm:inline">•</span>
                  <span>{test.questionCount === 200 ? '200 câu (100 LC + 100 RC)' : `${test.questionCount} câu`}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="text-slate-600 dark:text-slate-400">{meta.seriesLabel}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:items-center gap-2 shrink-0 pt-2.5 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800 w-full md:w-auto">
                <Link
                  href={buildToeicExamRoute(test.id, { mode: 'practice' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 py-2 sm:py-1.5 px-3 text-xs font-bold transition-colors text-center"
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>Luyện đề (Có giải thích)</span>
                </Link>
                {isCompleteExam && (
                  <Link
                    href={buildToeicExamRoute(test.id, { mode: 'real' })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 py-2 sm:py-1.5 px-3 text-xs font-medium transition-colors text-center"
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Thi thử ({test.durationMinutes}p)</span>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-[100svh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased font-sans">
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 space-y-3">
          {/* Calm Editorial Command Strip: 1 Primary CTA + 1 Quiet Secondary CTA */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Trạm Điều Hành Hôm Nay · Chu Trình 4 Kỹ Năng Khép Kín
              </div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.42]">
                Khảo Thí &amp; Tự Học TOEIC Quốc Tế (L&amp;R 990 · S&amp;W 200)
              </h1>
              <p className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                Tiến độ cá nhân: <strong className="text-slate-900 dark:text-white">{encSummary.chapters}/47</strong> chương sách ·{' '}
                <strong className="text-slate-900 dark:text-white">{encSummary.lessons}</strong> bài giảng ·{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">{encSummary.knownCards}/1.294</strong> thẻ FSRS ·{' '}
                <strong className="text-slate-900 dark:text-white">{encSummary.speakingDays}/30</strong> ngày nói ·{' '}
                <strong className="text-rose-700 dark:text-rose-400">{reviewCount}</strong> câu cần vá
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
              {!encSummary.placement && encSummary.chapters === 0 && encSummary.lessons === 0 ? (
                <>
                  <Link
                    href="/toeic/placement"
                    className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-white dark:text-slate-950 transition"
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    <span>Làm Test Đầu Vào (15p · Miễn phí)</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href="/toeic/learn?view=syllabus"
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2.5 min-h-[42px] font-mono text-xs font-bold text-slate-800 dark:text-slate-200 transition"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>Mở Chặng 0 Mất Gốc (G00 · L00)</span>
                  </Link>
                </>
              ) : (encSummary.placement && encSummary.placement.estimatedTotal < 450) ||
                encSummary.targetBand === '350' ? (
                <>
                  <Link
                    href="/toeic/learn?view=syllabus"
                    className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-white dark:text-slate-950 transition"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Học Chặng 0 (G00 · L00)
                      {encSummary.placement ? ` · Đã test ~${encSummary.placement.estimatedTotal}` : ''}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href="/toeic/placement"
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2.5 min-h-[42px] font-mono text-xs font-bold text-slate-800 dark:text-slate-200 transition"
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    <span>Test lại đầu vào</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href={`/toeic/learn?view=encyclopedia&ch=${encSummary.nextCh}`}
                    className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-white dark:text-slate-950 transition"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>Học tiếp {encSummary.nextCh.toUpperCase()} (12p hôm nay)</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <Link
                    href="/toeic/placement"
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2.5 min-h-[42px] font-mono text-xs font-bold text-slate-800 dark:text-slate-200 transition"
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {encSummary.placement
                        ? `Đầu vào: ~${encSummary.placement.estimatedTotal} (${encSummary.placement.cefr})`
                        : 'Test đầu vào 15p'}
                    </span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {Object.keys(userExamStatus).length === 0 && (
            <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 dark:text-slate-300 shrink-0">
                <strong className="text-slate-900 dark:text-white">Mới bắt đầu?</strong> Chọn mục tiêu trước khi thi thử 200 câu:
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden font-mono">
                <button
                  type="button"
                  onClick={() => {
                    saveToeicTargetBandLocal('350');
                    setEncSummary((prev) => ({ ...prev, targetBand: '350' }));
                    setSelectedBand('350' as ToeicScoreBandCode);
                    setActiveTab('roadmap');
                  }}
                  className="px-2.5 py-1 min-h-[30px] rounded-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200 hover:border-slate-900 dark:hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  0–350 Mất gốc
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveToeicTargetBandLocal('450');
                    setEncSummary((prev) => ({ ...prev, targetBand: '450' }));
                    setSelectedBand('450');
                    setActiveTab('roadmap');
                  }}
                  className="px-2.5 py-1 min-h-[30px] rounded-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200 hover:border-slate-900 dark:hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  450–650 Ra trường
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveToeicTargetBandLocal('730');
                    setEncSummary((prev) => ({ ...prev, targetBand: '730' }));
                    setSelectedBand('730');
                    setActiveTab('roadmap');
                  }}
                  className="px-2.5 py-1 min-h-[30px] rounded-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200 hover:border-slate-900 dark:hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  730+ Đi làm
                </button>
                <Link
                  href="/toeic/placement"
                  className="px-2.5 py-1 min-h-[30px] inline-flex items-center rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-bold whitespace-nowrap shrink-0"
                >
                  Test đầu vào 15p →
                </Link>
              </div>
            </div>
          )}

          {/* Slim 1-Line Spec Ledger (replaces 4 tall inventory cards) */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Ngân hàng: <strong className="text-slate-800 dark:text-slate-200">{totalQuestionsFormatted} câu</strong>
              </span>
              <span className="hidden sm:inline">·</span>
              <span>
                Đề chuẩn 200Q: <strong className="text-emerald-700 dark:text-emerald-400">{full200Count} đề</strong> ({totalFullTestsCount} tổng)
              </span>
              <span className="hidden sm:inline">·</span>
              <span>
                Ma trận: <strong className="text-slate-800 dark:text-slate-200">26 chuyên đề × 13 lĩnh vực ETS</strong>
              </span>
              <span className="hidden sm:inline">·</span>
              <span>
                Quy đổi: <strong className="text-slate-800 dark:text-slate-200">CEFR A2–C1 (10–990 &amp; 0–200)</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link
                href="/toeic/lo-trinh"
                className="font-bold text-slate-800 dark:text-slate-200 hover:underline"
              >
                Lộ trình trực quan 0–990 →
              </Link>
              <Link
                href="/toeic/learn?view=syllabus"
                className="font-bold text-amber-700 dark:text-amber-400 hover:underline"
              >
                Bản đồ 4 chặng &amp; Khiên 3 Phút →
              </Link>
            </div>
          </div>
        </div>

        {/* Clean 5-Tab Hub Workspace Switcher (max-w-7xl, zero stale labels) */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 py-1.5">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
            <div
              role="tablist"
              aria-label="Không gian luyện tập và khảo thí TOEIC"
              className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {(
                [
                  {
                    id: 'practice_parts' as HubTab,
                    label: 'Luyện Part 1–7 & 26 Chuyên Đề',
                    icon: Layers,
                  },
                  {
                    id: 'full_test' as HubTab,
                    label: `Phòng Thi Đề Chuẩn (${tierATotalCount})`,
                    icon: FileText,
                  },
                  {
                    id: 'speaking_writing' as HubTab,
                    label: 'Thi Nói & Viết S&W (200/200)',
                    icon: Mic,
                  },
                  {
                    id: 'roadmap' as HubTab,
                    label: 'Định Vị Băng Điểm & 3-Try',
                    icon: Target,
                  },
                  {
                    id: 'review_flagged' as HubTab,
                    label: `Sổ Câu Sai (${reviewCount})`,
                    icon: Bookmark,
                  },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(id);
                      setSearchQuery('');
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xs font-mono text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {isOuterRoadmapCollapsed ? (
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-slate-700 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">Lộ trình TOEIC 0 → 990</strong> · Lướt nhanh từng chặng &amp; tiêu chí chuyển chặng
            </span>
            <div className="flex items-center gap-2 font-mono">
              <button
                type="button"
                onClick={() => setRoadmapCollapsedPersisted(false)}
                className="px-2.5 py-1 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-800 dark:text-slate-200 hover:border-slate-900 cursor-pointer"
              >
                Mở xem lộ trình
              </button>
              <Link
                href="/toeic/lo-trinh"
                className="font-bold text-amber-700 dark:text-amber-400 hover:underline"
              >
                Toàn màn hình →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <ToeicScrollRoadmapShowcase
          variant="embedded-toeic"
          theme="technical"
          onSkipToCatalog={handleSkipToCatalog}
        />
      )}

      <main className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 min-w-0 overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
        {activeTab === 'roadmap' && (
          <ToeicScoreBandRoadmapView selectedBand={selectedBand} onSelectBand={setSelectedBand} />
        )}

        {activeTab === 'full_test' && (
          <div className="space-y-5 min-w-0 max-w-full">
            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shadow-2xs">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong>Định hướng khép kín:</strong> Chưa rõ mình hụt điểm do thiếu tốc độ WPM hay hổng ngữ pháp/từ vựng? Hãy định vị băng điểm trước khi cày đề 120 phút.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('roadmap')}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1.5 font-mono text-xs font-bold cursor-pointer"
                >
                  <Target className="h-3.5 w-3.5" />
                  <span>Chẩn Đoán 3-Try &amp; Băng Điểm</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('practice_parts'); setPracticeDimension('topic'); }}
                  className="inline-flex items-center gap-1 rounded-xs border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <span>Luyện 26 chuyên đề</span>
                </button>
              </div>
            </div>

            <div
              id="toeic-exam-catalog"
              className="scroll-mt-16 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-3 min-w-0"
            >
              <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0">
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
                  <ListFilter className="h-3.5 w-3.5" />
                  Bộ lọc:
                </span>
                {([
                  ['all', `Phân tầng chuẩn (${totalFullTestsCount})`],
                  ['200q', `Đủ 200 câu (${full200Count})`],
                  ...ETS_YEAR_LIST.filter((y) => (sourceCounts[`ets${y}`] || 0) > 0).map(
                    (y) => [`ets${y}` as FullTestFilter, `ETS ${y} (${sourceCounts[`ets${y}`]})`] as const
                  ),
                  ...((sourceCounts.hacker3 || 0) > 0 ? [['hacker3', `Hacker 3 (${sourceCounts.hacker3})`] as const] : []),
                  ...((sourceCounts.hacker2 || 0) > 0 ? [['hacker2', `Hacker 2 (${sourceCounts.hacker2})`] as const] : []),
                  ['ets_pro', `ETS Pro (${sourceCounts.ets_pro || 0})`],
                  ['estudyme', `Mô phỏng (${sourceCounts.estudyme || 0})`],
                  ['study4', `Tổng hợp (${sourceCounts.study4 || 0})`],
                ] as ReadonlyArray<readonly [FullTestFilter, string]>).map(([fKey, fLabel]) => (
                  <button
                    key={fKey}
                    type="button"
                    onClick={() => setTestFilter(fKey)}
                    className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-sm px-2.5 py-1.5 text-xs font-mono font-medium transition-colors cursor-pointer ${
                      testFilter === fKey
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                        : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {fLabel}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 w-full lg:w-auto">
                <div className="relative flex-1 lg:w-56 min-w-0">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Tìm tên hoặc mã đề (vd: ETS 2027)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Tìm tên hoặc mã đề TOEIC"
                    className="w-full min-h-[38px] rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-9 py-1.5 text-base sm:text-xs text-slate-900 dark:text-white"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                      title="Xóa từ khóa"
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-xs text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center rounded-sm border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-900 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLayoutChange('list')}
                    aria-label="Hiển thị dạng danh sách"
                    title="Danh sách"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xs text-xs cursor-pointer ${displayLayout === 'list' ? 'bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white' : 'text-slate-500'}`}
                  >
                    <LayoutList className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLayoutChange('grid')}
                    aria-label="Hiển thị dạng lưới"
                    title="Lưới 2 cột"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xs text-xs cursor-pointer ${displayLayout === 'grid' ? 'bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white' : 'text-slate-500'}`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {tierATests.length === 0 && tierB200Tests.length === 0 && quarantinedPartialTests.length === 0 && (
              <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
                <div className="mx-auto w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                  <Search className="h-5 w-5" />
                </div>
                <h3 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  Không tìm thấy bộ đề nào khớp với &ldquo;{searchQuery.trim() || testFilter}&rdquo;
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Thử gõ từ khóa ngắn hơn như &ldquo;ETS 2027&rdquo;, &ldquo;Hacker 3&rdquo;, &ldquo;990&rdquo;, hoặc đặt lại toàn bộ bộ lọc.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTestFilter('all');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xs bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 font-mono text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 cursor-pointer"
                >
                  Đặt lại bộ lọc &amp; từ khóa
                </button>
              </div>
            )}

            {tierATests.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h2 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Tầng A — Bộ Đề Chuẩn Khảo Thí &amp; Chiến Đấu 990 ({tierATests.length} đề)
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    Khuyên dùng để bấm giờ 120 phút &amp; quy đổi điểm 10–990 chính xác
                  </span>
                </div>
                {renderTestRows(visibleTierATests, true)}
                {isTierACapped && (
                  <button
                    type="button"
                    onClick={() => setShowAllTierA(true)}
                    className="w-full rounded-sm border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 py-2.5 px-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 transition cursor-pointer"
                  >
                    Hiển thị tất cả {tierATests.length} đề Tầng A (còn {tierATests.length - TIER_A_INITIAL_LIMIT} đề)
                  </button>
                )}
              </section>
            )}

            {testFilter === 'all' && !searchQuery.trim() && (
              <section className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="font-mono text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Khi nào thi Tầng A (ETS 2019–2027 · Hacker 2 &amp; 3 · ETS Pro · Battle 990)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Dùng khi cần chốt mốc điểm quy đổi chuẩn 10–990 mỗi tuần, ép tốc độ 75 phút Reading hoặc đối chiếu bản dịch song ngữ 100% trong 20 đề ETS Pro.
                  </p>
                </div>
                <div className="p-3.5 sm:p-4 space-y-1">
                  <div className="font-mono text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    Khi nào mở Tầng B Mô Phỏng &amp; Kho Cách Ly {tierBAllCounts.quarantined} Đề Thiếu Câu
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tierBAllCounts.total} đề Mô phỏng &amp; Tổng hợp đủ 200 câu dùng để rèn thêm sức bền. Riêng {tierBAllCounts.quarantined} bộ đề thiếu câu ({tierBAllCounts.quarantineMin}–{tierBAllCounts.quarantineMax} câu) đã khóa nút Thi thử 990 để tránh sai lệch điểm quy đổi.
                  </p>
                </div>
              </section>
            )}

            {tierB200Tests.length > 0 && (
              <section className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowTierBSupplemental((prev) => !prev)}
                  className="w-full rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div>
                    <div className="font-mono text-xs sm:text-sm font-bold uppercase text-slate-800 dark:text-slate-200">
                      Tầng B — Kho Đề Mô Phỏng &amp; Tổng Hợp Bổ Trợ Đủ 200 Câu ({tierB200Tests.length} đề)
                    </div>
                    <div className="text-xs text-slate-500">
                      Gồm {tierBAllCounts.estudyme} đề Mô phỏng hoàn chỉnh và {tierBAllCounts.study4} đề Tổng hợp đủ 200 câu
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                    <span>{showTierBSupplemental || isExplicitSupplementalFilter ? 'Thu gọn' : 'Mở danh sách'}</span>
                    {showTierBSupplemental || isExplicitSupplementalFilter ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>
                {(showTierBSupplemental || isExplicitSupplementalFilter) && renderTestRows(tierB200Tests, true)}
              </section>
            )}

            {quarantinedPartialTests.length > 0 && (
              <section className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowQuarantinedPartial((prev) => !prev)}
                  className="w-full rounded-sm border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-mono text-xs font-bold uppercase text-amber-900 dark:text-amber-300">
                        Kho Cách Ly Mềm — {quarantinedPartialTests.length} Bộ Đề Luyện Rời Thiếu Câu ({tierBAllCounts.quarantineMin}–{tierBAllCounts.quarantineMax} Câu)
                      </div>
                      <div className="text-xs text-amber-800/90 dark:text-amber-300/80">
                        Chỉ mở chế độ Luyện tập có giải thích; đã khóa chế độ Thi thử chấm điểm 990.
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-900 dark:text-amber-300 shrink-0">
                    <span>{showQuarantinedPartial || testFilter === 'study4' ? 'Ẩn' : 'Xem đề lẻ'}</span>
                    {showQuarantinedPartial || testFilter === 'study4' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>
                {(showQuarantinedPartial || testFilter === 'study4') && renderTestRows(quarantinedPartialTests, false)}
              </section>
            )}
          </div>
        )}

        {activeTab === 'practice_parts' && (
          <div className="space-y-4 pb-16 sm:pb-0">
            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Trụ cột 03 · Luyện Chuyên Sâu 3 Chiều ({totalPracticeQuestionsFormatted} câu · {totalPracticeSetsCount} bộ + 5.382 câu gắn nhãn)
                </span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  Chọn 1 Trục Luyện Tập Trọng Tâm Theo Điểm Yếu Hiện Tại
                </h2>
              </div>

              <div className="flex p-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1 font-mono text-xs shrink-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setPracticeDimension('part')}
                  className={`px-3 py-1.5 rounded-xs font-semibold cursor-pointer whitespace-nowrap ${practiceDimension === 'part' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold' : 'text-slate-600 dark:text-slate-400'}`}
                >
                  Theo 7 Part (1–7)
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeDimension('topic')}
                  className={`px-3 py-1.5 rounded-xs font-semibold cursor-pointer whitespace-nowrap ${practiceDimension === 'topic' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold' : 'text-slate-600 dark:text-slate-400'}`}
                >
                  26 Chuyên Đề Quốc Tế
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeDimension('domain')}
                  className={`px-3 py-1.5 rounded-xs font-semibold cursor-pointer whitespace-nowrap ${practiceDimension === 'domain' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold' : 'text-slate-600 dark:text-slate-400'}`}
                >
                  13 Lĩnh Vực ETS
                </button>
              </div>
            </div>

            {practiceDimension === 'topic' && <ToeicTopicMatrixPanel />}
            {practiceDimension === 'domain' && <ToeicDomainMatrixPanel />}

            {practiceDimension === 'part' && (
              <div className="space-y-3.5 sm:space-y-4">
                <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 sm:p-2.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 px-1 flex flex-wrap items-center justify-between gap-1">
                    <span className="font-mono text-xs uppercase tracking-wider font-bold text-slate-800 dark:text-slate-200">
                      CHỌN PHẦN THI (PART 1 – 7):
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500">
                      {totalPracticeQuestionsFormatted} câu luyện tập ({totalPracticeSetsCount} bộ)
                    </span>
                  </div>

                  <div className="relative sm:hidden">
                    {railCanScrollLeft && (
                      <button
                        type="button"
                        onClick={() => scrollPartRail('left')}
                        aria-label="Cuộn sang trái"
                        className="absolute left-0 top-0 bottom-1.5 z-10 w-7 flex items-center justify-start pl-0.5 bg-white/95 dark:bg-slate-900/95 text-slate-600 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    )}
                    <div
                      ref={partRailRef}
                      onScroll={checkRailScroll}
                      className="sm:hidden flex overflow-x-auto gap-2 pb-1.5 scrollbar-none snap-x snap-mandatory -mx-1 px-1 scroll-smooth"
                    >
                      {PART_DEFINITIONS.map((p) => {
                        const isSelected = p.part === selectedPart;
                        return (
                          <button
                            key={p.part}
                            data-part={p.part}
                            type="button"
                            onClick={() => handleSelectPart(p.part)}
                            className={`snap-start shrink-0 w-[140px] flex flex-col items-start p-2.5 rounded-sm border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="font-mono text-xs font-extrabold uppercase">Part {p.part}</span>
                              <span className="font-mono text-[10px] px-1 rounded-xs uppercase">{p.section === 'listening' ? 'LC' : 'RC'}</span>
                            </div>
                            <span className="text-xs mt-1 truncate w-full font-medium">{p.vietnameseTitle}</span>
                            <span className="font-mono text-[11px] mt-0.5 tabular-nums opacity-80">{p.questionCount.toLocaleString('vi-VN')} câu</span>
                          </button>
                        );
                      })}
                    </div>
                    {railCanScrollRight && (
                      <button
                        type="button"
                        onClick={() => scrollPartRail('right')}
                        aria-label="Cuộn sang phải"
                        className="absolute right-0 top-0 bottom-1.5 z-10 w-7 flex items-center justify-end pr-0.5 bg-white/95 dark:bg-slate-900/95 text-slate-600 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="hidden sm:grid sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                    {PART_DEFINITIONS.map((p) => {
                      const isSelected = p.part === selectedPart;
                      return (
                        <button
                          key={p.part}
                          type="button"
                          onClick={() => handleSelectPart(p.part)}
                          className={`flex flex-col items-start p-2 rounded-sm border text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-mono text-xs font-extrabold uppercase">Part {p.part}</span>
                            <span className="font-mono text-[9px] px-1 rounded-2xs uppercase">{p.section === 'listening' ? 'LC' : 'RC'}</span>
                          </div>
                          <span className="text-[11px] mt-0.5 truncate w-full">{p.vietnameseTitle}</span>
                          <span className="font-mono text-[10px] mt-0.5 tabular-nums opacity-80">{p.questionCount.toLocaleString('vi-VN')} câu</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold uppercase tabular-nums">
                        Part {currentPartMeta.part} ({currentPartMeta.section === 'listening' ? 'LC' : 'RC'})
                      </span>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {currentPartMeta.name} — {currentPartMeta.vietnameseTitle}
                      </h2>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">(~{currentPartMeta.secondsPerQuestion}s/câu)</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Info className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-[11px]">{currentPartMeta.timeEst}</span>
                    </div>
                  </div>

                  <div className="w-full rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 sm:p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        TIẾN ĐỘ HOÀN THÀNH PART {selectedPart} ({partProgress.percentage}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsResetConfirmOpen(true)}
                        className="flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Đặt lại</span>
                      </button>
                    </div>

                    <div className="h-1.5 w-full rounded-xs bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                      <div
                        className="bg-slate-900 dark:bg-white transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, partProgress.percentage))}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-1.5 px-1 text-center shadow-2xs">
                      <div className="px-1 min-w-0">
                        <span className="text-[10px] text-slate-500 block uppercase font-medium">Đã làm</span>
                        <span className="text-[11px] sm:text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white truncate block">
                          {partProgress.completedCount.toLocaleString('vi-VN')}/{partProgress.totalQuestions.toLocaleString('vi-VN')} ({partProgress.percentage}%)
                        </span>
                      </div>
                      <div className="px-1 min-w-0">
                        <span className="text-[10px] text-slate-500 block uppercase font-medium">Cần ôn</span>
                        <span className="text-[11px] sm:text-xs font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 truncate block">
                          {partProgress.mistakeCount} câu sai
                        </span>
                      </div>
                      <div className="px-1 min-w-0">
                        <span className="text-[10px] text-slate-500 block uppercase font-medium">Còn lại</span>
                        <span className="text-[11px] sm:text-xs font-mono tabular-nums font-bold text-slate-600 dark:text-slate-400 truncate block">
                          {partProgress.unseenCount.toLocaleString('vi-VN')} câu mới
                        </span>
                      </div>
                    </div>
                  </div>

                  {isResetConfirmOpen && (
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={`Xác nhận đặt lại tiến độ Part ${selectedPart}`}
                      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
                      onClick={() => setIsResetConfirmOpen(false)}
                    >
                      <div
                        className="w-full max-w-md rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-lg space-y-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Xác nhận đặt lại tiến độ Part {selectedPart}?
                        </h3>
                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button type="button" onClick={() => setIsResetConfirmOpen(false)} className="px-3 py-1.5 rounded-sm border border-slate-200 text-xs cursor-pointer">Hủy</button>
                          <button type="button" onClick={handleResetConfirm} className="px-3 py-1.5 rounded-sm bg-rose-600 text-white text-xs font-bold cursor-pointer">Xác nhận đặt lại</button>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentPartMeta.section === 'listening' && (
                    <div className="space-y-2.5 rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                      <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-slate-900 dark:text-white">
                        <Headphones className="h-3.5 w-3.5 text-sky-600" />
                        <span>Bộ Sưu Tập Nghe Chuẩn Xác Thực (ETS 2019–2027 · Hacker 2 &amp; 3 · ETS Pro):</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {([
                          ['all', 'Toàn kho Nghe'],
                          ...ETS_YEAR_LIST.filter((y) => (sourceCounts[`ets${y}`] || 0) > 0).map(
                            (y) => [`ets${y}` as ListeningSeriesFilter, `ETS ${y} (${catalog.fullTests.filter((t) => String(t.source) === `ets${y}` && t.questionCount === 200).length})`] as const
                          ),
                          ...((sourceCounts.hacker3 || 0) > 0 ? [['hacker3', `Hacker 3 (${sourceCounts.hacker3})`] as const] : []),
                          ...((sourceCounts.hacker2 || 0) > 0 ? [['hacker2', `Hacker 2 (${sourceCounts.hacker2})`] as const] : []),
                          ['ets_pro_a', 'ETS Pro 01–10'],
                          ['ets_pro_b', 'ETS Pro 11–20'],
                          ['sim_core', 'Mô phỏng 01–05'],
                          ['comp_200q', `Tổng hợp 200Q (${tierBAllCounts.study4})`],
                        ] as ReadonlyArray<readonly [ListeningSeriesFilter, string]>).map(([seriesKey, label]) => (
                          <button
                            key={seriesKey}
                            type="button"
                            onClick={() => {
                              setSelectedListeningSeries(seriesKey);
                              if (seriesKey !== 'all') {
                                const seriesTests = getTestsForListeningSeries(seriesKey);
                                if (seriesTests.length > 0) setSelectedSource(seriesTests[0].id);
                              } else {
                                setSelectedSource('all');
                              }
                            }}
                            className={`px-2.5 py-1 rounded-xs font-mono text-xs font-semibold cursor-pointer ${
                              selectedListeningSeries === seriesKey
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white block">
                      1. Nguồn đề thi:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSource('all')}
                        className={`flex items-center justify-between p-2.5 rounded-sm border text-left cursor-pointer ${
                          selectedSource === 'all'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="text-xs font-bold truncate">Toàn bộ ngân hàng ({currentPartMeta.questionCount.toLocaleString('vi-VN')} câu)</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-xs font-bold bg-emerald-500/20">Khuyên dùng</span>
                      </button>

                      <div className="flex items-center gap-2 p-1.5 sm:px-3 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">Đề cụ thể:</span>
                        <select
                          value={selectedSource === 'all' ? '' : selectedSource}
                          onChange={(e) => { if (e.target.value) setSelectedSource(e.target.value); }}
                          className="w-full rounded-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 sm:py-1 text-base sm:text-xs font-mono truncate"
                        >
                          <option value="" disabled>-- Chọn đề thi cụ thể --</option>
                          {ETS_YEAR_LIST.map((yr) => {
                            const yearTests = catalog.fullTests.filter((t) => String(t.source) === `ets${yr}` && t.questionCount === 200);
                            if (yearTests.length === 0) return null;
                            return (
                              <optgroup key={yr} label={`Bộ Đề ETS ${yr} (${yearTests.length} đề)`}>
                                {yearTests.map((t) => (
                                  <option key={t.id} value={t.id}>[{t.displayId}] {t.title}</option>
                                ))}
                              </optgroup>
                            );
                          })}
                          {catalog.fullTests.some((t) => String(t.source) === 'hacker3') && (
                            <optgroup label={`Hacker TOEIC 3 (${sourceCounts.hacker3 || 0} đề)`}>
                              {catalog.fullTests.filter((t) => String(t.source) === 'hacker3').map((t) => (
                                <option key={t.id} value={t.id}>[{t.displayId}] {t.title}</option>
                              ))}
                            </optgroup>
                          )}
                          {catalog.fullTests.some((t) => String(t.source) === 'hacker2') && (
                            <optgroup label={`Hacker TOEIC 2 (${sourceCounts.hacker2 || 0} đề)`}>
                              {catalog.fullTests.filter((t) => String(t.source) === 'hacker2').map((t) => (
                                <option key={t.id} value={t.id}>[{t.displayId}] {t.title}</option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Bộ Đề Thực Chiến ETS Pro (20 đề)">
                            {catalog.fullTests.filter((t) => String(t.source) === 'ets_pro').map((t) => (
                              <option key={t.id} value={t.id}>[{t.displayId}] {t.title}</option>
                            ))}
                          </optgroup>
                          <optgroup label="Bộ Đề Mô Phỏng (21 đề)">
                            {catalog.fullTests.filter((t) => t.source === 'estudyme').map((t) => (
                              <option key={t.id} value={t.id}>[{t.displayId}] {t.title}</option>
                            ))}
                          </optgroup>
                          <optgroup label="Bộ Đề Tổng Hợp (20 đề)">
                            {catalog.fullTests.filter((t) => t.source === 'study4').map((t) => (
                              <option key={t.id} value={t.id}>[{t.displayId}] {t.title} ({t.questionCount} câu)</option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    </div>

                    {selectedSource === 'all' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <select
                          value={selectedPartTopic}
                          onChange={(e) => setSelectedPartTopic(e.target.value)}
                          aria-label="Lọc chuyên đề trong Part"
                          className="w-full rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-base sm:text-xs font-mono"
                        >
                          <option value="">Chuyên đề Part {selectedPart}: Tất cả dạng câu hỏi</option>
                          {topicsForSelectedPart.map((tp) => (
                            <option key={tp.slug} value={tp.slug}>[{tp.shortCode}] {tp.labelVi}</option>
                          ))}
                        </select>
                        <select
                          value={selectedPartDomain}
                          onChange={(e) => setSelectedPartDomain(e.target.value)}
                          aria-label="Lọc lĩnh vực ETS"
                          className="w-full rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-base sm:text-xs font-mono"
                        >
                          <option value="">Lĩnh vực ETS: Tất cả 13 ngành thương mại</option>
                          {ETS_13_BUSINESS_DOMAINS.map((dom) => (
                            <option key={dom.slug} value={dom.slug}>{dom.labelVi} ({dom.labelEn})</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white block">
                      2. Bộ lọc câu hỏi (Chống trùng):
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFilterMode('unseen')}
                        className={`flex items-center justify-between p-2.5 rounded-sm border text-left cursor-pointer ${
                          selectedFilterMode === 'unseen'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <span className="text-xs font-bold truncate">Chỉ câu mới chưa làm</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-xs font-bold bg-emerald-500/20">Mặc định</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedFilterMode('mistakes')}
                        className={`flex items-center justify-between p-2.5 rounded-sm border text-left cursor-pointer ${
                          selectedFilterMode === 'mistakes'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <span className="text-xs font-bold truncate">Ôn câu từng làm sai</span>
                        <span className="text-[10px] font-mono tabular-nums font-bold">{partProgress.mistakeCount} câu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedFilterMode('all_random')}
                        className={`flex items-center justify-between p-2.5 rounded-sm border text-left cursor-pointer ${
                          selectedFilterMode === 'all_random'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <span className="text-xs font-bold truncate">Xáo trộn ngẫu nhiên</span>
                        <span className="text-[10px] font-mono tabular-nums">Kho {partProgress.totalQuestions.toLocaleString('vi-VN')}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        3. Số lượng câu hỏi:
                      </label>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {selectedMode === 'practice' ? '(Không giới hạn giờ)' : `(~${estimatedTimeMinutes} phút)`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {presetsForCurrentPart.map((cnt) => {
                        const isSelected = selectedCount === cnt && !customCountInput;
                        return (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => { setSelectedCount(cnt); setCustomCountInput(''); }}
                            className={`px-3 py-1.5 rounded-sm border text-xs font-mono font-bold cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950'
                            }`}
                          >
                            {cnt} câu
                          </button>
                        );
                      })}
                      <input
                        type="number"
                        min={isClusterPart ? 3 : 1}
                        max={isClusterPart ? (selectedPart === 3 ? 39 : 30) : 100}
                        step={isClusterPart ? 3 : 1}
                        placeholder={isClusterPart ? 'Bội số 3...' : 'Tự nhập...'}
                        value={customCountInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomCountInput(val);
                          const n = parseInt(val, 10);
                          if (!isNaN(n) && n > 0) {
                            const maxAllowed = isClusterPart ? (selectedPart === 3 ? 39 : 30) : 100;
                            setSelectedCount(Math.min(maxAllowed, Math.max(isClusterPart ? 3 : 1, n)));
                          }
                        }}
                        className="w-28 sm:w-24 rounded-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 sm:py-1 text-base sm:text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white block">
                      4. Hình thức làm bài:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMode('practice')}
                        className={`flex items-center justify-between p-2.5 sm:px-3.5 rounded-sm border text-left cursor-pointer ${
                          selectedMode === 'practice'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <span className="text-xs font-bold">Luyện tập (Có giải thích)</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-xs font-bold bg-emerald-500/20">Khuyên dùng</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMode('real')}
                        className={`flex items-center justify-between p-2.5 sm:px-3.5 rounded-sm border text-left cursor-pointer ${
                          selectedMode === 'real'
                            ? 'border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <span className="text-xs font-bold">Mô phỏng áp lực thi thật</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      Part {currentPartMeta.part} · {effectiveCount} câu
                      {selectedPartTopic ? ` · ${selectedPartTopic}` : ''}
                      {selectedPartDomain ? ` · ${selectedPartDomain}` : ''}
                    </div>
                    <Link
                      href={partPracticeLaunchUrl}
                      className="inline-flex items-center justify-center gap-2 rounded-sm bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-xs sm:text-sm font-bold shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Bắt đầu luyện Part {currentPartMeta.part} ({effectiveCount} câu)</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] shadow-md flex items-center justify-between gap-2.5">
                  <div className="font-mono text-xs font-bold truncate">
                    Part {currentPartMeta.part} · {effectiveCount} câu
                  </div>
                  <Link
                    href={partPracticeLaunchUrl}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-3.5 py-2 text-xs font-bold shrink-0"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Bắt đầu luyện Part {currentPartMeta.part}</span>
                  </Link>
                </div>
              </div>
            )}

            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <span className="text-slate-600 dark:text-slate-400">
                Cần xem lại lý thuyết có nút nghe từng câu, sơ đồ SVG hoặc ôn 1.294 thẻ Họ Từ FSRS trước khi làm đề?
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/toeic/learn?view=encyclopedia" className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white hover:underline">
                  <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                  <span>Đại Bách Khoa 47 Chương →</span>
                </Link>
                <Link href="/toeic/learn?view=speaking-writing" className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-amber-400 hover:underline">
                  <Mic className="h-3.5 w-3.5" />
                  <span>Nói 30 Ngày &amp; Writing →</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'speaking_writing' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <article className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200">
                    <Mic className="h-3.5 w-3.5" />
                    <span>PHÒNG THI MÔ PHỎNG ETS · 11 CÂU · THANG 0–200</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-[1.42]">
                    Thi Thử TOEIC Speaking 11 Câu Chuẩn Đồng Hồ IIG
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Đủ 5 phần thi hiện hành: Q1–Q2 Read Aloud (45s/45s), Q3–Q4 Tả 2 Tranh (45s/30s), Q5–Q7 Phản xạ nhanh (3s chuẩn bị), Q8–Q10 Bảng biểu lịch trình và Q11 Lập luận 60 giây kèm bài mẫu đối chiếu Level 6 (140đ) vs Level 8 (200đ).
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">3 bộ đề doanh nghiệp · Bấm giờ tự động</span>
                  <Link
                    href="/toeic/speaking"
                    className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-white"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Vào Phòng Thi 11 Câu →</span>
                  </Link>
                </div>
              </article>

              <article className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900 dark:text-amber-300">
                    <PenTool className="h-3.5 w-3.5" />
                    <span>STUDIO HẰNG NGÀY · AUTO-WPM · 24 ẢNH THẬT WEBP</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-[1.42]">
                    Luyện Nói 30 Ngày (4/3/2), Tả Tranh 5 Vùng &amp; Writing Q1–Q8
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Tự động đo tốc độ WPM &amp; số nhịp khựng &gt; 0,8s trực tiếp từ đỉnh âm tiết micro (không cần nhập số từ), phủ lưới 5 vùng không gian lên ảnh thật cho Q3–Q4, và rèn viết câu theo ảnh Q1–Q5, Email Q6–Q7 cùng khung 4 ô bài luận Q8 320+ từ.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    Đã hoàn thành: {encSummary.speakingDays}/30 ngày
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/toeic/learn?view=speaking-writing&swTab=writing"
                      className="inline-flex items-center gap-1.5 rounded-xs border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                    >
                      <span>Luyện Writing Q1–Q8 →</span>
                    </Link>
                    <Link
                      href="/toeic/learn?view=speaking-writing"
                      className="inline-flex items-center gap-1.5 rounded-xs border border-slate-900 dark:border-amber-400 bg-white dark:bg-amber-500 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-slate-900 dark:text-slate-950 hover:bg-slate-50"
                    >
                      <span>Mở Studio Nói &amp; Writing →</span>
                    </Link>
                  </div>
                </div>
              </article>
            </div>

            <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Muốn học bài bản lý thuyết Tập 9 (Speaking 200), Tập 10 (Writing 200) và Tập 11 (160 cụm diễn ngôn Nói–Viết C1)?
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/toeic/learn?view=encyclopedia&ch=ch36" className="px-3 py-1.5 rounded-xs border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800">
                  Tập 9: Ch36–39 (Speaking) →
                </Link>
                <Link href="/toeic/learn?view=encyclopedia&ch=ch40" className="px-3 py-1.5 rounded-xs border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800">
                  Tập 10: Ch40–43 (Writing) →
                </Link>
                <Link href="/toeic/learn?view=encyclopedia&ch=ch46" className="px-3 py-1.5 rounded-xs border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800">
                  Tập 11: 160 Cụm C1 →
                </Link>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'review_flagged' && (
          <ToeicFlaggedReviewView
            onSwitchToPractice={(p) => {
              setSelectedPart(p || 1);
              setPracticeDimension('part');
              setActiveTab('practice_parts');
            }}
          />
        )}
      </main>

      <ExamLegalDisclaimer examType="toeic" className="mt-12" />
    </div>
  );
}

export default function ToeicHubPage({ searchParams }: { searchParams: Promise<PageSearchParams> }) {
  const params = use(searchParams);
  const tabParam = firstParam(params.tab);
  const pillarParam = firstParam(params.pillar);
  const partParam = firstParam(params.part);
  const dimParam = firstParam(params.dim);
  const bandParam = firstParam(params.band);
  const topicParam = firstParam(params.topic);
  const domainParam = firstParam(params.domain);
  return (
    <ToeicCatalogContent
      tabParam={tabParam}
      pillarParam={pillarParam}
      partParam={partParam}
      dimParam={dimParam}
      bandParam={bandParam}
      topicParam={topicParam}
      domainParam={domainParam}
    />
  );
}
