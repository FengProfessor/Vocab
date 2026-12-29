'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Volume2,
  CheckCircle2,
  Play,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { authFetch } from '@/lib/auth-fetch';
import { playWordAudio, stopWordAudio } from '@/lib/audio';
import { isWordSavedLocally, saveVocabFromLookup } from '@/lib/exam-dict-cache';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';
import { ExampleWithSub } from '@/components/study/ExampleWithSub';
import {
  getFoundationVerbPacks,
  type FoundationVerbItem,
  type FoundationVerbPack,
} from '@/lib/roadmap';
import {
  getVocabTopicsByStage,
  getVocabTopicMeta,
  loadVocabTopic,
  type VocabTopicMeta,
  type VocabStageTopic,
  type VocabStageItem,
} from '@/lib/vocab-topics';

const emptySubscribe = () => () => {};

interface VocabRoadmapSectionProps {
  onSelectPack?: (packId: string) => void;
}

const TIER_META: Record<
  number,
  {
    name: string;
    badge: string;
    color: string;
    desc: string;
  }
> = {
  1: {
    name: 'Tầng 1 · Sinh Tồn & Nhu Cầu Cốt Lõi',
    badge: 'Căn bản nhất',
    color: 'text-emerald-700 dark:text-emerald-300',
    desc: '20 động từ sống còn để xác định danh tính, sự tồn tại, nhu cầu và chuyển động không gian.',
  },
  2: {
    name: 'Tầng 2 · Sinh Hoạt Hằng Ngày & Giao Tiếp',
    badge: 'Đời sống thực tế',
    color: 'text-sky-700 dark:text-sky-300',
    desc: '20 động từ diễn đạt các hành động thể chất thường nhật, ăn uống và hội thoại giao tiếp.',
  },
  3: {
    name: 'Tầng 3 · Tương Tác Xã Hội, Trao Nhận & Rèn Luyện',
    badge: 'Kết nối & Công việc',
    color: 'text-amber-700 dark:text-amber-300',
    desc: '20 động từ mô tả sự tương tác hai chiều (cho - nhận, giúp đỡ) và hoạt động học tập, làm việc.',
  },
  4: {
    name: 'Tầng 4 · Mua Sắm, Giao Dịch & Cảm Xúc',
    badge: 'Ý nghĩ & Cảm xúc',
    color: 'text-violet-700 dark:text-violet-300',
    desc: '20 động từ chi tiêu, quyết định, thỏa thuận và bộc lộ thế giới cảm xúc, niềm tin nội tâm.',
  },
  5: {
    name: 'Tầng 5 · Tác Động Vật Lý & Biến Đổi Trạng Thái',
    badge: 'Nâng cao A1-A2',
    color: 'text-rose-700 dark:text-rose-300',
    desc: '20 động từ tác động trực tiếp lên sự vật, duy trì trạng thái và diễn tiến kết quả.',
  },
};

const PACK_ICONS = ['🌱', '🏃', '☕', '🗣️', '🎁', '📚', '🛒', '💖', '⚡', '🚀'];

const STAGE_CONFIGS: Record<
  1 | 2 | 3,
  {
    title: string;
    titleVi: string;
    level: string;
    icon: string;
    badge: string;
    tagline: string;
  }
> = {
  1: {
    title: 'Stage 1 · Foundation Recovery',
    titleVi: 'Chặng 1 · Căn Bản Lấy Gốc',
    level: 'A0 - A1',
    icon: '🌱',
    badge: '1.000 Từ Thiết Yếu',
    tagline: '100 Động Từ Cốt Lõi + 12 Chủ Đề Đời Sống',
  },
  2: {
    title: 'Stage 2 · Conversational Expansion',
    titleVi: 'Chặng 2 · Giao Tiếp Mở Rộng',
    level: 'A2 - B1',
    icon: '🚀',
    badge: '1.000 Từ Giao Tiếp',
    tagline: '12 Chủ Đề Công Việc & Xã Hội',
  },
  3: {
    title: 'Stage 3 · Confident Mastery',
    titleVi: 'Chặng 3 · Làm Chủ Tự Tin',
    level: 'B1 - B2',
    icon: '👑',
    badge: '1.000 Từ Chuyên Sâu',
    tagline: '12 Chủ Đề Học Thuật & Kinh Doanh',
  },
};

function parseStorageSet(key: string): Set<string> {
  try {
    if (typeof window === 'undefined') return new Set();
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(
        parsed
          .map((item) => String(item).toLowerCase().trim())
          .filter(Boolean)
      );
    }
    if (parsed && typeof parsed === 'object') {
      return new Set(
        Object.keys(parsed)
          .map((k) => k.toLowerCase().trim())
          .filter(Boolean)
      );
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function getInitialStage(): 1 | 2 | 3 {
  if (typeof window === 'undefined') return 1;
  try {
    const sp = new URLSearchParams(window.location.search);
    const topicParam = sp.get('topic');
    if (topicParam) {
      const found = getVocabTopicMeta(topicParam);
      if (found) return found.stage;
    }
    const stageParam = sp.get('stage');
    if (stageParam === '1' || stageParam === '2' || stageParam === '3') {
      return Number(stageParam) as 1 | 2 | 3;
    }
  } catch {
    /* ignore */
  }
  return 1;
}

function getInitialBedrock(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    const b = sp.get('bedrock');
    const p = sp.get('pack');
    return b === 'true' || b === '1' || Boolean(p);
  } catch {
    return false;
  }
}

function getInitialTopicId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const sp = new URLSearchParams(window.location.search);
    const topicParam = sp.get('topic');
    if (topicParam) {
      const found = getVocabTopicMeta(topicParam);
      if (found) return found.id;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function VocabRoadmapSection({ onSelectPack }: VocabRoadmapSectionProps) {
  const [selectedStage, setSelectedStage] = useState<1 | 2 | 3>(getInitialStage);
  const [isBedrockExpanded, setIsBedrockExpanded] = useState<boolean>(getInitialBedrock);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(getInitialTopicId);
  const [playingWord, setPlayingWord] = useState<string | null>(null);

  // Load lightweight index (~14KB) synchronously; fetch expanded topic words on demand
  const verbPacks = useMemo(() => getFoundationVerbPacks(), []);
  const currentStageTopics = useMemo(() => getVocabTopicsByStage(selectedStage), [selectedStage]);
  const [loadedTopicsMap, setLoadedTopicsMap] = useState<Record<string, VocabStageTopic>>({});

  useEffect(() => {
    if (!expandedTopicId || loadedTopicsMap[expandedTopicId]) return;
    let cancelled = false;
    void loadVocabTopic(expandedTopicId).then((full) => {
      if (!cancelled && full) {
        setLoadedTopicsMap((prev) => ({ ...prev, [expandedTopicId]: full }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [expandedTopicId, loadedTopicsMap]);

  // Track progress from localStorage with dynamic sync
  const [completedPacks, setCompletedPacks] = useState<Set<string>>(() =>
    parseStorageSet('vocab_station_completed_packs')
  );
  const [completedTopics, setCompletedTopics] = useState<Set<string>>(() =>
    parseStorageSet('vocab_station_completed_topics')
  );
  const [masteredWords, setMasteredWords] = useState<Set<string>>(() =>
    parseStorageSet('vocab_station_mastered_words')
  );

  const router = useRouter();
  const [loadingPackId, setLoadingPackId] = useState<string | null>(null);
  const hasMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [savingVerb, setSavingVerb] = useState<string | null>(null);
  const [savedVerbs, setSavedVerbs] = useState<Set<string>>(new Set());
  const [selectedVerbByPack, setSelectedVerbByPack] = useState<Record<string, FoundationVerbItem | null>>({});

  const isVerbSaved = useCallback(
    (word: string) => {
      const key = word.trim().toLowerCase();
      return Boolean(key && (savedVerbs.has(key) || (hasMounted && isWordSavedLocally(key))));
    },
    [savedVerbs, hasMounted]
  );

  const handleSaveVerb = useCallback(
    async (v: FoundationVerbItem) => {
      const cleanWord = v.lemma.trim();
      const key = cleanWord.toLowerCase();
      if (!cleanWord || savingVerb === key) return;
      if (isVerbSaved(cleanWord)) {
        toast.info(`"${cleanWord}" đã có trong Sổ từ của bạn.`);
        return;
      }
      setSavingVerb(key);
      try {
        const result = await saveVocabFromLookup({
          word: cleanWord,
          translation: v.meaningVi,
          ipa: v.ipa,
          pos: 'verb',
          example: v.example,
          exampleVi: v.exampleVi,
          skipAI: true,
        });
        if (!result.ok) {
          if (result.status === 'limit_reached') {
            toast.error(result.message || 'Bạn đã đạt giới hạn lưu từ của gói Free.');
          } else {
            toast.error(result.message || 'Không lưu được từ.');
          }
          return;
        }
        setSavedVerbs((prev) => new Set(prev).add(key));
        toast.success(
          result.status === 'already_exists'
            ? `"${cleanWord}" đã có trong Sổ từ của bạn.`
            : `Đã lưu "${cleanWord}" vào Sổ từ!`
        );
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Lỗi khi lưu từ vào Sổ từ.');
      } finally {
        setSavingVerb(null);
      }
    },
    [isVerbSaved, savingVerb]
  );

  const handleStartPack = async (packId: string) => {
    if (loadingPackId) return;
    setLoadingPackId(packId);
    toast.loading('Đang mở gói học Flashcard...', { id: 'vocab-launch' });
    try {
      const res = await authFetch('/api/import/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        classroomId?: string;
        wordIds?: string[];
        error?: string;
      };
      if (!res.ok || !data.success || !data.classroomId || !data.wordIds?.length) {
        throw new Error(data.error || 'Không mở được gói từ.');
      }
      try {
        await authFetch('/api/words/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ classroomId: data.classroomId, wordIds: data.wordIds }),
        });
      } catch {
        /* fallback */
      }
      toast.dismiss('vocab-launch');
      const ids = data.wordIds.map((id) => encodeURIComponent(id)).join(',');
      router.push(
        `/flashcard?class=${encodeURIComponent(data.classroomId)}&mode=learn&ids=${ids}&roadmapStep=${encodeURIComponent(packId)}`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Có lỗi khi tải gói từ', {
        id: 'vocab-launch',
      });
      setLoadingPackId(null);
    }
  };

  const audioReqIdRef = useRef<number>(0);

  const syncProgressFromStorage = useCallback(() => {
    setCompletedPacks(parseStorageSet('vocab_station_completed_packs'));
    setCompletedTopics(parseStorageSet('vocab_station_completed_topics'));
    setMasteredWords(parseStorageSet('vocab_station_mastered_words'));
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('vocab_station_')) {
        syncProgressFromStorage();
      }
    };
    const handleFocus = () => {
      syncProgressFromStorage();
    };
    const handleWordSaved = (e: Event) => {
      const detail = (e as CustomEvent<{ word?: string }>).detail;
      const key = detail?.word?.trim().toLowerCase();
      if (!key) return;
      setSavedVerbs((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
    };
    const handleWordRollback = (e: Event) => {
      const detail = (e as CustomEvent<{ word?: string }>).detail;
      const key = detail?.word?.trim().toLowerCase();
      if (!key) return;
      setSavedVerbs((prev) => {
        if (!prev.has(key) || isWordSavedLocally(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('lingo_word_saved', handleWordSaved);
    window.addEventListener('lingo_word_save_rollback', handleWordRollback);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('lingo_word_saved', handleWordSaved);
      window.removeEventListener('lingo_word_save_rollback', handleWordRollback);
    };
  }, [syncProgressFromStorage]);

  // Cleanup audio on unmount to prevent memory leaks and orphan audio
  useEffect(() => {
    const audioRef = audioReqIdRef;
    return () => {
      audioRef.current++;
      stopWordAudio();
    };
  }, []);

  const handlePlayAudio = async (
    e: React.MouseEvent | React.KeyboardEvent,
    word: string
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const reqId = ++audioReqIdRef.current;
    setPlayingWord(word);
    try {
      await playWordAudio(word, null, 1.0);
    } catch {
      // Ignore audio playback errors
    } finally {
      if (audioReqIdRef.current === reqId) {
        setPlayingWord(null);
      }
    }
  };

  // Group verb packs by tier for Stage 1 bedrock view
  const tierGroups = useMemo(() => {
    const groups: Record<number, FoundationVerbPack[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    verbPacks.forEach((p) => {
      if (groups[p.tier]) {
        groups[p.tier].push(p);
      }
    });
    return groups;
  }, [verbPacks]);

  const nextVerbPack = useMemo(
    () =>
      verbPacks.find(
        (p) =>
          !completedPacks.has(p.id) &&
          !p.verbs.every((v) => masteredWords.has(v.lemma.toLowerCase()))
      ) || verbPacks[0],
    [verbPacks, completedPacks, masteredWords]
  );

  // Bedrock verbs stats for Stage 1
  const bedrockLemmas = useMemo(
    () => verbPacks.flatMap((p) => p.verbs.map((v) => v.lemma.toLowerCase())),
    [verbPacks]
  );
  const bedrockMasteredCount = useMemo(
    () => bedrockLemmas.filter((w) => masteredWords.has(w)).length,
    [bedrockLemmas, masteredWords]
  );
  const bedrockProgressPct =
    bedrockLemmas.length > 0
      ? Math.min(100, Math.round((bedrockMasteredCount / bedrockLemmas.length) * 100))
      : 0;

  // Calculate progress for current stage without loading 2.7MB word bank upfront
  const stageStats = useMemo(() => {
    const topicsTotalWords = currentStageTopics.reduce((acc, t) => acc + (t.wordCount || 0), 0);
    const targetWords = (selectedStage === 1 ? bedrockLemmas.length : 0) + topicsTotalWords || 1000;

    let masteredInStage = selectedStage === 1 ? bedrockMasteredCount : 0;
    for (const meta of currentStageTopics) {
      const full = loadedTopicsMap[meta.id];
      if (full) {
        masteredInStage += full.words.filter((w) => masteredWords.has(w.word.toLowerCase())).length;
      } else if (completedTopics.has(meta.id)) {
        masteredInStage += meta.wordCount;
      }
    }

    const pct = Math.min(100, Math.round((masteredInStage / targetWords) * 100));
    return {
      masteredCount: masteredInStage,
      totalCount: targetWords,
      progressPct: pct,
    };
  }, [selectedStage, bedrockLemmas.length, bedrockMasteredCount, currentStageTopics, loadedTopicsMap, masteredWords, completedTopics]);

  const handleStageSelect = (sNum: 1 | 2 | 3) => {
    setSelectedStage(sNum);
    setExpandedTopicId(null);
    setIsBedrockExpanded(false);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent,
    currentStageNum: 1 | 2 | 3
  ) => {
    const stages: (1 | 2 | 3)[] = [1, 2, 3];
    const currentIndex = stages.indexOf(currentStageNum);
    let nextStage: 1 | 2 | 3 | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextStage = stages[(currentIndex + 1) % stages.length];
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextStage = stages[(currentIndex - 1 + stages.length) % stages.length];
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextStage = stages[0];
    } else if (e.key === 'End') {
      e.preventDefault();
      nextStage = stages[stages.length - 1];
    }
    if (nextStage !== null) {
      handleStageSelect(nextStage);
      const tabEl = document.getElementById(`stage-tab-${nextStage}`);
      tabEl?.focus();
    }
  };

  return (
    <div className="space-y-2.5 pb-12 sm:pb-6" data-testid="vocab-roadmap-section">
      {/* ── R1. STAGE SWITCHER & MICRO PROGRESS ── */}
      <div className="rounded-md border border-border/80 bg-card/70 p-2 sm:p-2.5 shadow-2xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {/* Stage Tabs */}
          <div
            role="tablist"
            aria-label="Chọn chặng lộ trình từ vựng"
            className="flex items-center gap-1 p-0.5 rounded bg-muted/50 border border-border/50 overflow-x-auto no-scrollbar w-full sm:w-auto"
          >
            {([1, 2, 3] as const).map((sNum) => {
              const sc = STAGE_CONFIGS[sNum];
              const isCurrent = selectedStage === sNum;
              return (
                <button
                  key={`stage-pill-${sNum}`}
                  id={`stage-tab-${sNum}`}
                  type="button"
                  role="tab"
                  tabIndex={isCurrent ? 0 : -1}
                  aria-selected={isCurrent}
                  aria-controls="stage-tabpanel"
                  onClick={() => handleStageSelect(sNum)}
                  onKeyDown={(e) => handleTabKeyDown(e, sNum)}
                  className={cn(
                    'min-h-[44px] flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded px-2.5 sm:px-3 py-1 text-xs font-semibold transition-all shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation',
                    isCurrent
                      ? 'bg-background text-foreground shadow-2xs border border-border/80 font-bold'
                      : 'text-muted-foreground hover:text-foreground hover:bg-background/40'
                  )}
                >
                  <span className="text-sm">{sc.icon}</span>
                  <span className="whitespace-nowrap">Chặng {sNum}</span>
                  <span className="text-[10px] opacity-75 font-semibold whitespace-nowrap hidden sm:inline">
                    · {sc.level}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Corner Progress Stats */}
          <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs text-muted-foreground shrink-0">
            <span className="text-[11px] sm:text-xs">
              Đã thuộc: <strong className="font-bold text-foreground">{stageStats.masteredCount}</strong>/{stageStats.totalCount} từ
            </span>
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm tabular-nums">
              {stageStats.progressPct}%
            </span>
          </div>
        </div>

        {/* Micro Horizontal Progress Bar */}
        <div className="mt-2">
          <div className="h-1 w-full overflow-hidden rounded-xs bg-muted/80">
            <div
              className="h-full rounded-xs bg-emerald-500 transition-all duration-300 ease-out"
              style={{ width: `${stageStats.progressPct}%` }}
            />
          </div>
        </div>

        {/* Stage Subtitle & Summary */}
        <div className="mt-1.5 pt-1.5 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="truncate">
            <strong className="text-foreground font-semibold">{STAGE_CONFIGS[selectedStage].titleVi}</strong>: {STAGE_CONFIGS[selectedStage].tagline}
          </span>
          <span className="font-mono text-[10px] font-bold text-muted-foreground/80 shrink-0 ml-2 hidden sm:inline">
            {STAGE_CONFIGS[selectedStage].level}
          </span>
        </div>
      </div>

      {/* ── R2 PART 1. 100 BEDROCK VERBS ACCORDION (STAGE 1 ONLY) ── */}
      {selectedStage === 1 && (
        <div className="rounded-md border border-amber-300/70 bg-card dark:border-amber-900/40 overflow-hidden shadow-2xs">
          {/* Collapsed Compact Row */}
          <button
            id="bedrock-accordion-toggle"
            type="button"
            onClick={() => {
              setIsBedrockExpanded((prev) => {
                const next = !prev;
                if (next) setExpandedTopicId(null);
                return next;
              });
            }}
            className="w-full min-h-[48px] p-2 sm:px-3 py-1.5 flex items-center justify-between gap-2.5 sm:gap-3 text-left hover:bg-amber-500/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400 focus-visible:ring-inset touch-manipulation"
            data-testid="bedrock-accordion-toggle"
            aria-expanded={isBedrockExpanded}
            aria-controls="bedrock-accordion-content"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-amber-500/10 text-xs font-bold text-amber-700 dark:text-amber-300 border border-amber-500/20">
                ⭐
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span role="heading" aria-level={4} className="text-xs sm:text-sm font-bold text-foreground truncate block">
                    100 Động Từ Cốt Lõi
                    <span className="hidden sm:inline"> (Bedrock Verbs)</span>
                  </span>
                  <span className="hidden sm:inline-block rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                    5 Tầng S-V-O
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  Khung xương định hình câu · Lấy gốc sống còn
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground">
                {bedrockMasteredCount}/100 từ
              </span>

              {/* Mini progress bar on tablet/desktop */}
              <div className="w-12 h-1 rounded-xs bg-muted overflow-hidden hidden sm:block">
                <div
                  className="h-full rounded-xs bg-amber-500 transition-all duration-300"
                  style={{ width: `${Math.max(2, bedrockProgressPct)}%` }}
                />
              </div>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 w-7 sm:w-8 text-right hidden sm:inline-block tabular-nums">
                {bedrockProgressPct}%
              </span>

              <ChevronDown
                className={cn(
                  'h-4 w-4 text-muted-foreground transition-transform duration-200 shrink-0',
                  isBedrockExpanded && 'rotate-180 text-amber-600 dark:text-amber-400'
                )}
              />
            </div>
          </button>

          {/* Expanded Inline Content */}
          {isBedrockExpanded && (
            <div
              id="bedrock-accordion-content"
              role="region"
              aria-labelledby="bedrock-accordion-toggle"
              className="border-t border-amber-300/40 bg-amber-50/15 p-2.5 sm:p-3 dark:border-amber-900/30 dark:bg-card/40 space-y-2.5"
              data-testid="bedrock-accordion-content"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-amber-300/30">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  100 động từ chia làm 5 tầng (10 gói). Luyện tập nhanh theo từng gói hoặc làm chủ toàn bộ.
                </p>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={loadingPackId !== null}
                    onClick={() => {
                      const targetId = nextVerbPack?.id || 'starter-verb-01';
                      onSelectPack?.(targetId);
                      handleStartPack(targetId);
                    }}
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'sm' }),
                      'min-h-[44px] rounded text-xs font-semibold border-amber-400/80 text-amber-900 dark:border-amber-800 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-950/40 shrink-0 shadow-2xs touch-manipulation'
                    )}
                  >
                    {loadingPackId === (nextVerbPack?.id || 'starter-verb-01') ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1 text-amber-600" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current mr-1 text-amber-600" />
                    )}
                    Học Flashcard 100 Động Từ →
                  </button>
                  <Link
                    href={`/practice/vocab-station?pack=${encodeURIComponent(nextVerbPack?.id || 'starter-verb-01')}`}
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'sm' }),
                      'min-h-[44px] rounded text-xs font-semibold border-amber-300/80 bg-amber-50/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 hover:bg-amber-100/80 shrink-0 shadow-2xs touch-manipulation'
                    )}
                  >
                    Luyện 5 chế độ
                  </Link>
                </div>
              </div>

              {/* 5 Tiers - Minimalist High Density Layout */}
              <div className="space-y-2">
                {([1, 2, 3, 4, 5] as const).map((tierNum) => {
                  const tierMeta = TIER_META[tierNum];
                  const tierPacks = tierGroups[tierNum] || [];

                  return (
                    <div
                      key={`tier-${tierNum}`}
                      className="rounded border border-border/70 bg-background/90 p-2 sm:p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            TẦNG {tierNum}
                          </span>
                          <h5 className={`text-xs font-bold ${tierMeta.color}`}>
                            {tierMeta.name}
                          </h5>
                        </div>
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {tierMeta.badge}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2">
                        {tierPacks.map((packItem, pIdx) => {
                          const packIndexGlobal = (tierNum - 1) * 2 + pIdx;
                          const packIcon = PACK_ICONS[packIndexGlobal] || '✨';
                          const isDone =
                            completedPacks.has(packItem.id) ||
                            packItem.verbs.every((v) => masteredWords.has(v.lemma.toLowerCase()));
                          const cleanTitle = packItem.title.replace(/^Tầng \d+ ·\s*/i, '');

                          return (
                            <div
                              key={packItem.id}
                              className="flex flex-col justify-between rounded border border-border/70 bg-card p-2 shadow-2xs space-y-2"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-amber-500/10 text-xs font-medium border border-amber-500/20">
                                      {packIcon}
                                    </span>
                                    <div className="min-w-0">
                                      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block">
                                        Gói {packIndexGlobal + 1}/10 · 10 từ
                                      </span>
                                      <span className="text-xs font-bold text-foreground truncate block">
                                        {cleanTitle}
                                      </span>
                                    </div>
                                  </div>
                                  {isDone ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold shrink-0">
                                      <CheckCircle2 className="h-3 w-3" /> Đã xong
                                    </span>
                                  ) : (
                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
                                      10 từ
                                    </span>
                                  )}
                                </div>

                                {/* Word Chips */}
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {packItem.verbs.map((v) => {
                                    const isPlaying = playingWord === v.lemma;
                                    const isVerbLearned = masteredWords.has(v.lemma.toLowerCase());
                                    const isSelected = selectedVerbByPack[packItem.id]?.lemma === v.lemma;
                                    return (
                                      <button
                                        key={v.lemma}
                                        type="button"
                                        onClick={(e) => {
                                          void handlePlayAudio(e, v.lemma);
                                          setSelectedVerbByPack((prev) => ({
                                            ...prev,
                                            [packItem.id]: prev[packItem.id]?.lemma === v.lemma ? null : v,
                                          }));
                                        }}
                                        title={`${v.meaningVi} — ${v.pattern}`}
                                        aria-label={`Phát âm và xem nghĩa từ ${v.lemma}`}
                                        aria-busy={isPlaying}
                                        className={cn(
                                          'group/chip inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-all min-h-[28px] touch-manipulation focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500',
                                          isSelected || isPlaying
                                            ? 'border-amber-400 bg-amber-100/80 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                                            : isVerbLearned
                                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                                            : 'border-border/70 bg-background text-foreground hover:border-amber-400 hover:bg-amber-50/50 hover:text-amber-900 dark:hover:bg-amber-950/30 dark:hover:text-amber-200'
                                        )}
                                      >
                                        {isVerbLearned && (
                                          <Check className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        )}
                                        <span>{v.lemma}</span>
                                        <Volume2
                                          className={cn(
                                            'h-3 w-3 shrink-0 transition-all',
                                            isPlaying
                                              ? 'opacity-100 text-amber-600 dark:text-amber-400 animate-pulse scale-125'
                                              : 'opacity-40 group-hover/chip:opacity-100'
                                          )}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Inline Verb Preview Panel */}
                                {selectedVerbByPack[packItem.id] && (() => {
                                  const preview = selectedVerbByPack[packItem.id]!;
                                  const saved = isVerbSaved(preview.lemma);
                                  const saving = savingVerb === preview.lemma.toLowerCase();
                                  return (
                                    <div className="mt-2 rounded border border-amber-300/70 bg-amber-50/70 p-2 text-[11px] dark:border-amber-800/70 dark:bg-amber-950/30">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <span className="font-bold text-amber-950 dark:text-amber-200">
                                            <ExamInteractiveText
                                              text={preview.lemma}
                                              enabled
                                              as="span"
                                              inheritClassName
                                              contextSentence={preview.example}
                                              coreVocabulary={[
                                                {
                                                  word: preview.lemma,
                                                  ipa: preview.ipa,
                                                  pos: 'verb',
                                                  viDefinition: preview.meaningVi,
                                                  example: preview.example,
                                                  exampleVi: preview.exampleVi,
                                                },
                                              ]}
                                            />{' '}
                                            {preview.ipa} — {preview.meaningVi}
                                          </span>
                                          <p className="mt-0.5 font-mono text-[10px] text-amber-800/90 dark:text-amber-300/90">
                                            {preview.pattern}
                                          </p>
                                          {preview.example && (
                                            <ExampleWithSub
                                              example={preview.example}
                                              exampleVi={preview.exampleVi}
                                              defaultShowVi={true}
                                              interactiveWords={true}
                                              showSlowAudio={false}
                                              className="mt-1.5"
                                              enClassName="text-[11px] font-medium italic leading-snug text-amber-950/90 dark:text-amber-100/90"
                                              viClassName="mt-0.5 text-[10px] font-medium leading-snug text-amber-900/75 dark:text-amber-200/75 not-italic"
                                            />
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => void handleSaveVerb(preview)}
                                            className={cn(
                                              'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition',
                                              saved
                                                ? 'border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                : 'border-amber-400 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200'
                                            )}
                                          >
                                            {saving ? (
                                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                            ) : saved ? (
                                              <Check className="h-2.5 w-2.5" />
                                            ) : (
                                              <Plus className="h-2.5 w-2.5" />
                                            )}
                                            {saved ? 'Đã lưu' : 'Lưu từ'}
                                          </button>
                                          <button
                                            type="button"
                                            aria-label="Đóng xem nhanh"
                                            onClick={() =>
                                              setSelectedVerbByPack((prev) => ({
                                                ...prev,
                                                [packItem.id]: null,
                                              }))
                                            }
                                            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className="pt-1.5 border-t border-border/50">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={loadingPackId !== null}
                                    onClick={() => {
                                      onSelectPack?.(packItem.id);
                                      handleStartPack(packItem.id);
                                    }}
                                    className={cn(
                                      buttonVariants({ variant: 'outline', size: 'sm' }),
                                      'flex-1 min-h-[44px] text-xs font-medium rounded flex items-center justify-center gap-1.5 border border-border/80 hover:bg-accent shadow-2xs touch-manipulation'
                                    )}
                                  >
                                    {loadingPackId === packItem.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                                    ) : (
                                      <Play className="h-3.5 w-3.5 fill-current text-amber-600" />
                                    )}
                                    Học Flashcard Gói Này
                                  </button>
                                  <Link
                                    href={`/practice/vocab-station?pack=${encodeURIComponent(packItem.id)}`}
                                    className={cn(
                                      buttonVariants({ variant: 'outline', size: 'sm' }),
                                      'min-h-[44px] px-2.5 text-xs font-medium rounded border border-amber-300/80 text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950/30 shrink-0 shadow-2xs touch-manipulation'
                                    )}
                                  >
                                    5 chế độ
                                  </Link>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── R2 PART 2. 12 TOPICS COMPACT ACCORDION LIST ── */}
      <div
        id="stage-tabpanel"
        role="tabpanel"
        aria-labelledby={`stage-tab-${selectedStage}`}
        aria-label={`Danh sách chủ đề Chặng ${selectedStage}`}
        className="space-y-1.5"
      >
        <div className="flex items-center justify-between px-1 py-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              12 Chủ Đề Chặng {selectedStage}
            </span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {currentStageTopics.length} chủ đề
            </span>
          </div>
          {currentStageTopics.some((t) => t.id === expandedTopicId) && (
            <button
              type="button"
              onClick={() => setExpandedTopicId(null)}
              className="min-h-[44px] inline-flex items-center px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded touch-manipulation"
            >
              Thu gọn
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {currentStageTopics.map((topicMeta: VocabTopicMeta) => {
            const fullTopic = loadedTopicsMap[topicMeta.id];
            const topic = { ...topicMeta, words: fullTopic?.words ?? [] };
            const isExpanded = expandedTopicId === topic.id;
            const topicWordsInMastered = fullTopic
              ? fullTopic.words.filter((w) => masteredWords.has(w.word.toLowerCase())).length
              : completedTopics.has(topic.id)
                ? topic.wordCount
                : 0;
            const isTopicDone =
              completedTopics.has(topic.id) ||
              (topic.wordCount > 0 && topicWordsInMastered >= topic.wordCount);
            const topicProgressPct = Math.min(
              100,
              Math.round((topicWordsInMastered / topic.wordCount) * 100)
            );

            return (
              <div
                key={topic.id}
                className={cn(
                  'rounded-md border transition-all duration-150 overflow-hidden',
                  isExpanded
                    ? 'border-sky-400/80 bg-card shadow-2xs dark:border-sky-700/80'
                    : 'border-border/70 bg-card hover:border-border dark:hover:border-border'
                )}
                data-testid={`topic-row-${topic.id}`}
              >
                {/* Compact Row Header */}
                <button
                  id={`topic-toggle-${topic.id}`}
                  type="button"
                  onClick={() => {
                    setExpandedTopicId((prev) => {
                      const next = prev === topic.id ? null : topic.id;
                      if (next) setIsBedrockExpanded(false);
                      return next;
                    });
                  }}
                  className="w-full min-h-[48px] p-2 sm:px-3 py-1.5 flex items-center justify-between gap-2.5 sm:gap-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-inset touch-manipulation"
                  data-testid={`topic-toggle-${topic.id}`}
                  aria-expanded={isExpanded}
                  aria-controls={`topic-content-${topic.id}`}
                >
                  {/* Left: Icon & Title */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-muted/60 text-xs font-medium border border-border/40">
                      {topic.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-muted-foreground shrink-0">
                          {topic.index}.
                        </span>
                        <span role="heading" aria-level={4} className="text-xs sm:text-sm font-bold text-foreground truncate block">
                          {topic.title}
                        </span>
                        <span className="text-xs text-muted-foreground font-normal truncate hidden sm:inline">
                          · {topic.titleEn}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground block sm:hidden truncate">
                        {topic.titleEn}
                      </span>
                    </div>
                  </div>

                  {/* Right: Word count, Progress, Chevron */}
                  <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                    <span className="text-[11px] sm:text-xs text-muted-foreground font-medium shrink-0">
                      {topic.wordCount} từ
                    </span>

                    {isTopicDone ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold shrink-0">
                        <Check className="h-3 w-3" /> Xong
                      </span>
                    ) : (
                      <div className="flex items-center gap-1 sm:gap-2">
                        {/* Mini Progress Bar */}
                        <div className="w-10 sm:w-14 h-1 rounded-xs bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-xs bg-sky-500 transition-all duration-300"
                            style={{ width: `${Math.max(2, topicProgressPct)}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-muted-foreground w-6 sm:w-7 text-right hidden sm:inline-block tabular-nums">
                          {topicProgressPct}%
                        </span>
                      </div>
                    )}

                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-muted-foreground transition-transform duration-200 shrink-0',
                        isExpanded && 'rotate-180 text-sky-600 dark:text-sky-400'
                      )}
                    />
                  </div>
                </button>

                {/* Expanded Inline Content */}
                {isExpanded && (
                  <div
                    id={`topic-content-${topic.id}`}
                    role="region"
                    aria-labelledby={`topic-toggle-${topic.id}`}
                    className="border-t border-border/60 bg-muted/20 p-2.5 sm:p-3 space-y-2.5"
                    data-testid={`topic-content-${topic.id}`}
                  >
                    {/* Short description */}
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {topic.description}
                    </p>

                    {/* Sample word chips with audio */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5 text-[11px] font-semibold text-muted-foreground">
                        <span>Từ vựng tiêu biểu (chạm từ để tra nghĩa, bấm loa để nghe):</span>
                        <span>Đã thuộc: {topicWordsInMastered}/{topic.wordCount}</span>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {topic.words.slice(0, 8).map((w: VocabStageItem) => {
                          const isWordLearned = masteredWords.has(w.word.toLowerCase());
                          const isPlaying = playingWord === w.word;
                          return (
                            <div
                              key={w.id}
                              title={`${w.meaningVi} · ${w.ipa}`}
                              className={cn(
                                'group/chip inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium transition-all min-h-[30px] touch-manipulation',
                                isPlaying
                                  ? 'border-sky-400 bg-sky-100/80 text-sky-950 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200'
                                  : isWordLearned
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                                  : 'border-border/70 bg-background text-foreground hover:border-sky-400 hover:bg-sky-50/50 hover:text-sky-950 dark:hover:bg-sky-950/30 dark:hover:text-sky-200'
                              )}
                            >
                              <div className="flex items-center gap-1">
                                {isWordLearned && (
                                  <Check className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                )}
                                <ExamInteractiveText
                                  text={w.word}
                                  enabled
                                  as="span"
                                  inheritClassName
                                  className="font-semibold"
                                  contextSentence={w.example}
                                  coreVocabulary={[
                                    {
                                      word: w.word,
                                      ipa: w.ipa,
                                      pos: w.pos,
                                      viDefinition: w.meaningVi,
                                      example: w.example,
                                      exampleVi: w.exampleVi,
                                      ...(w.audioUrl ? { audioUs: w.audioUrl } : {}),
                                    },
                                  ]}
                                />
                              </div>
                              <span className="text-[10px] opacity-70">({w.meaningVi})</span>
                              <button
                                type="button"
                                onClick={(e) => handlePlayAudio(e, w.word)}
                                aria-label={`Phát âm từ ${w.word}`}
                                aria-busy={isPlaying}
                                className="p-0.5 rounded hover:bg-sky-200/50 dark:hover:bg-sky-900/50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-500"
                              >
                                <Volume2
                                  className={cn(
                                    'h-3 w-3 shrink-0 transition-all',
                                    isPlaying
                                      ? 'opacity-100 text-sky-600 dark:text-sky-400 animate-pulse scale-125'
                                      : 'opacity-40 group-hover/chip:opacity-100'
                                  )}
                                />
                              </button>
                            </div>
                          );
                        })}
                        {topic.wordCount > 8 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                            +{topic.wordCount - 8} từ trong các gói bên dưới
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Micro-packs (15 từ / gói) */}
                    <div className="pt-2 border-t border-border/50 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                        <span>Gói học Flashcard (15 từ/gói):</span>
                        <span className="text-[10px] text-muted-foreground/80 hidden sm:inline">Ví dụ chuẩn từ điển · Lưu Sổ từ FSRS</span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
                        {Array.from({ length: Math.ceil(topic.wordCount / 15) }).map((_, pIdx) => {
                          const packId = `${topic.id}-p${pIdx}`;
                          const isPackLoading = loadingPackId === packId;
                          const pStart = pIdx * 15;
                          const pWords = topic.words.slice(pStart, pStart + 15);
                          const isPackDone =
                            completedPacks.has(packId) ||
                            (pWords.length > 0 && pWords.every((w) => masteredWords.has(w.word.toLowerCase())));

                          return (
                            <button
                              key={packId}
                              type="button"
                              disabled={loadingPackId !== null}
                              onClick={() => {
                                onSelectPack?.(packId);
                                handleStartPack(packId);
                              }}
                              className={cn(
                                'flex items-center justify-between rounded border p-1.5 sm:p-2 text-left text-xs font-medium transition min-h-[44px] touch-manipulation',
                                isPackDone
                                  ? 'border-emerald-300 bg-emerald-50/60 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-border/70 bg-background text-foreground hover:border-sky-400 hover:bg-sky-50/40 dark:hover:border-sky-700/60 dark:hover:bg-sky-950/30'
                              )}
                            >
                              <div className="min-w-0">
                                <span className="block font-bold truncate">Gói {pIdx + 1}</span>
                                <span className="block text-[10px] opacity-75">{pWords.length} từ</span>
                              </div>
                              {isPackLoading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600 shrink-0" />
                              ) : isPackDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              ) : (
                                <Play className="h-3 w-3 text-muted-foreground/60 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Smart single CTA for the next uncompleted pack */}
                      {(() => {
                        const totalPacks = Math.ceil(topic.wordCount / 15);
                        let nextPIdx = 0;
                        for (let i = 0; i < totalPacks; i++) {
                          const pWords = topic.words.slice(i * 15, (i + 1) * 15);
                          const pId = `${topic.id}-p${i}`;
                          const isDone =
                            completedPacks.has(pId) ||
                            (pWords.length > 0 && pWords.every((w) => masteredWords.has(w.word.toLowerCase())));
                          if (!isDone) {
                            nextPIdx = i;
                            break;
                          }
                          if (i === totalPacks - 1) nextPIdx = 0;
                        }
                        const targetPackId = `${topic.id}-p${nextPIdx}`;
                        const allDone = topic.wordCount > 0 && topicWordsInMastered >= topic.wordCount;

                        return (
                          <button
                            type="button"
                            disabled={loadingPackId !== null}
                            onClick={() => {
                              onSelectPack?.(targetPackId);
                              handleStartPack(targetPackId);
                            }}
                            className={cn(
                              buttonVariants({ variant: 'default', size: 'sm' }),
                              'w-full min-h-[44px] rounded text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs touch-manipulation mt-1'
                            )}
                          >
                            {loadingPackId === targetPackId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current" />
                            )}
                            {allDone
                              ? `Ôn tập lại: Gói ${nextPIdx + 1} (15 từ đầu)`
                              : `Học tiếp: Gói ${nextPIdx + 1} (${topic.words.slice(nextPIdx * 15, (nextPIdx + 1) * 15).length} từ)`}
                            <ArrowRight className="h-3.5 w-3.5 ml-0.5" />
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
