'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '@/lib/auth-fetch';
import type {
  EncyclopediaChapterPayload,
  EncyclopediaSearchMatch,
  EncyclopediaVocabCard,
} from '@/lib/toeic-encyclopedia-meta';

// ── 1. In-Memory Single-Flight Client Caches (0ms Revisit Latency) ───────────

const chapterRamCache = new Map<string, EncyclopediaChapterPayload>();
const chapterInFlight = new Map<string, Promise<EncyclopediaChapterPayload>>();

let vocabRamCache: EncyclopediaVocabCard[] | null = null;
let vocabInFlight: Promise<EncyclopediaVocabCard[]> | null = null;

export async function fetchEncyclopediaChapter(
  chId: string
): Promise<EncyclopediaChapterPayload> {
  const cached = chapterRamCache.get(chId);
  if (cached) return cached;

  const existing = chapterInFlight.get(chId);
  if (existing) return existing;

  const req = fetch(`/api/toeic/encyclopedia?mode=chapter&id=${encodeURIComponent(chId)}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        success: boolean;
        chapter?: EncyclopediaChapterPayload;
      };
      if (!json.success || !json.chapter) {
        throw new Error('Dữ liệu chương không hợp lệ');
      }
      chapterRamCache.set(chId, json.chapter);
      return json.chapter;
    })
    .finally(() => {
      chapterInFlight.delete(chId);
    });

  chapterInFlight.set(chId, req);
  return req;
}

export function prefetchEncyclopediaChapterIdle(chId?: string): void {
  if (!chId || typeof window === 'undefined' || chapterRamCache.has(chId)) return;
  const run = () => {
    void fetchEncyclopediaChapter(chId).catch(() => {});
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 1800 });
  } else {
    setTimeout(run, 350);
  }
}

export async function fetchEncyclopediaVocabDeck(): Promise<EncyclopediaVocabCard[]> {
  if (vocabRamCache) return vocabRamCache;
  if (vocabInFlight) return vocabInFlight;

  vocabInFlight = fetch('/api/toeic/encyclopedia?mode=vocab')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        success: boolean;
        cards?: EncyclopediaVocabCard[];
      };
      const list = Array.isArray(json.cards) ? json.cards : [];
      vocabRamCache = list;
      return list;
    })
    .finally(() => {
      vocabInFlight = null;
    });

  return vocabInFlight;
}

export async function searchEncyclopediaFullText(
  query: string,
  signal?: AbortSignal
): Promise<EncyclopediaSearchMatch[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(
    `/api/toeic/encyclopedia?mode=search&q=${encodeURIComponent(q)}`,
    { signal }
  );
  if (!res.ok) return [];
  const json = (await res.json()) as { matches?: EncyclopediaSearchMatch[] };
  return Array.isArray(json.matches) ? json.matches : [];
}

// ── 2. Neural TTS + Web Speech Fallback Audio Engine (iOS/Android/Zalo Safe) ─

let sharedAudioEl: HTMLAudioElement | null = null;

export function playToeicWordAudio(rawWord: string, accent: 'US' | 'UK' = 'US'): void {
  if (typeof window === 'undefined') return;
  const clean = String(rawWord || '')
    .replace(/^\d+\.\s*/, '')
    .replace(/\/[^/]+\//g, '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\([^)]*\)/g, '')
    .split(' vs ')[0]
    .split(' / ')[0]
    .trim();
  if (!clean) return;

  if (accent === 'UK' && 'speechSynthesis' in window) {
    try {
      const voices = window.speechSynthesis.getVoices();
      const ukVoice = voices.find((v) => /en[-_]GB/i.test(v.lang));
      if (ukVoice) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.voice = ukVoice;
        u.lang = 'en-GB';
        u.rate = 0.94;
        window.speechSynthesis.speak(u);
        return;
      }
    } catch {
      // Fall through to neural /api/tts MP3
    }
  }

  try {
    if (!sharedAudioEl) {
      sharedAudioEl = new Audio();
    }
    sharedAudioEl.pause();
    sharedAudioEl.src = `/api/tts?q=${encodeURIComponent(clean)}`;
    const playPromise = sharedAudioEl.play();
    if (playPromise) {
      playPromise.catch(() => {
        fallbackBrowserSpeech(clean, accent);
      });
    }
  } catch {
    fallbackBrowserSpeech(clean, accent);
  }
}

function fallbackBrowserSpeech(clean: string, accent: 'US' | 'UK'): void {
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = accent === 'UK' ? 'en-GB' : 'en-US';
      u.rate = 0.94;
      window.speechSynthesis.speak(u);
    }
  } catch {
    // Ignore audio restriction
  }
}

// ── 3. Offline-First + Debounced Cloud-Synced Progress Hook ──────────────────

const LOCAL_PROGRESS_KEY = 'lingo_toeic_encyclopedia_v35_progress';

export interface EncyclopediaProgressState {
  completedChapters: string[];
  answers: Record<string, string>;
  vocabSrs: Record<string, 'known' | 'review'>;
  vocabStars: string[];
  speakingCompletedDays?: number[];
}

const EMPTY_PROGRESS: EncyclopediaProgressState = {
  completedChapters: [],
  answers: {},
  vocabSrs: {},
  vocabStars: [],
  speakingCompletedDays: [],
};

function readLocalProgress(): EncyclopediaProgressState {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<EncyclopediaProgressState>;
    return {
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      vocabSrs: parsed.vocabSrs && typeof parsed.vocabSrs === 'object' ? parsed.vocabSrs : {},
      vocabStars: Array.isArray(parsed.vocabStars) ? parsed.vocabStars : [],
      speakingCompletedDays: Array.isArray(parsed.speakingCompletedDays)
        ? parsed.speakingCompletedDays
        : [],
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function writeLocalProgress(next: EncyclopediaProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Quota guard
  }
}

export type CloudSyncBadgeState = 'local' | 'syncing' | 'synced';

export function useEncyclopediaProgress() {
  const [progress, setProgress] = useState<EncyclopediaProgressState>(EMPTY_PROGRESS);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [syncBadge, setSyncBadge] = useState<CloudSyncBadgeState>('local');
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAuthenticatedRef = useRef<boolean>(false);

  const scheduleCloudPush = useCallback((snapshot: EncyclopediaProgressState) => {
    if (!isAuthenticatedRef.current) return;
    setSyncBadge('syncing');
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(async () => {
      try {
        const res = await authFetch('/api/toeic/encyclopedia/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshot),
        });
        if (res.ok) {
          const json = (await res.json()) as { synced?: boolean };
          setSyncBadge(json.synced ? 'synced' : 'local');
        } else {
          setSyncBadge('local');
        }
      } catch {
        setSyncBadge('local');
      }
    }, 2800);
  }, []);

  useEffect(() => {
    const local = readLocalProgress();
    setProgress(local);
    setIsHydrated(true);

    let cancelled = false;
    (async () => {
      try {
        const res = await authFetch('/api/toeic/encyclopedia/progress', { method: 'GET' });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          guest?: boolean;
          synced?: boolean;
          data?: EncyclopediaProgressState | null;
        };
        if (cancelled || json.guest) return;
        isAuthenticatedRef.current = true;

        if (json.data) {
          const remote = json.data;
          const merged: EncyclopediaProgressState = {
            completedChapters: Array.from(
              new Set([...(remote.completedChapters || []), ...local.completedChapters])
            ),
            answers: { ...(remote.answers || {}), ...local.answers },
            vocabSrs: { ...(remote.vocabSrs || {}), ...local.vocabSrs },
            vocabStars: Array.from(new Set([...(remote.vocabStars || []), ...local.vocabStars])),
            speakingCompletedDays: Array.from(
              new Set([
                ...(remote.speakingCompletedDays || []),
                ...(local.speakingCompletedDays || []),
              ])
            ).sort((a, b) => a - b),
          };
          setProgress(merged);
          writeLocalProgress(merged);
          setSyncBadge(json.synced ? 'synced' : 'local');

          const localHasExtra =
            Object.keys(merged.vocabSrs).length > Object.keys(remote.vocabSrs || {}).length ||
            Object.keys(merged.answers).length > Object.keys(remote.answers || {}).length ||
            merged.completedChapters.length > (remote.completedChapters || []).length ||
            (merged.speakingCompletedDays?.length || 0) >
              (remote.speakingCompletedDays?.length || 0);
          if (localHasExtra) {
            scheduleCloudPush(merged);
          }
        } else {
          setSyncBadge(json.synced ? 'synced' : 'local');
          const hasAnyLocal =
            local.completedChapters.length > 0 ||
            Object.keys(local.answers).length > 0 ||
            Object.keys(local.vocabSrs).length > 0 ||
            local.vocabStars.length > 0 ||
            (local.speakingCompletedDays?.length || 0) > 0;
          if (hasAnyLocal) {
            scheduleCloudPush(local);
          }
        }
      } catch {
        // Offline / guest fallback
      }
    })();

    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [scheduleCloudPush]);

  const mutateProgress = useCallback(
    (updater: (prev: EncyclopediaProgressState) => EncyclopediaProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        writeLocalProgress(next);
        scheduleCloudPush(next);
        return next;
      });
    },
    [scheduleCloudPush]
  );

  const toggleChapterCompleted = useCallback(
    (chId: string) => {
      mutateProgress((prev) => {
        const set = new Set(prev.completedChapters);
        if (set.has(chId)) set.delete(chId);
        else set.add(chId);
        return { ...prev, completedChapters: Array.from(set) };
      });
    },
    [mutateProgress]
  );

  const recordQuestionPick = useCallback(
    (uid: string, optKey: string, chId?: string, totalInCh?: number, chQuestionUids?: string[]) => {
      mutateProgress((prev) => {
        const nextAnswers = { ...prev.answers, [uid]: optKey };
        let nextCompleted = prev.completedChapters;
        if (chId && totalInCh && chQuestionUids && chQuestionUids.every((id) => Boolean(nextAnswers[id]))) {
          if (!prev.completedChapters.includes(chId)) {
            nextCompleted = [...prev.completedChapters, chId];
          }
        }
        return {
          ...prev,
          answers: nextAnswers,
          completedChapters: nextCompleted,
        };
      });
    },
    [mutateProgress]
  );

  const resetChapterAnswers = useCallback(
    (questionUids: string[]) => {
      mutateProgress((prev) => {
        const nextAnswers = { ...prev.answers };
        for (const id of questionUids) delete nextAnswers[id];
        return { ...prev, answers: nextAnswers };
      });
    },
    [mutateProgress]
  );

  const setVocabCardSrs = useCallback(
    (cardId: string, status: 'known' | 'review' | null) => {
      mutateProgress((prev) => {
        const nextSrs = { ...prev.vocabSrs };
        if (status === null) delete nextSrs[cardId];
        else nextSrs[cardId] = status;
        return { ...prev, vocabSrs: nextSrs };
      });
    },
    [mutateProgress]
  );

  const batchMarkVocabReview = useCallback(
    (cardIds: string[]) => {
      if (!cardIds.length) return;
      mutateProgress((prev) => {
        const nextSrs = { ...prev.vocabSrs };
        for (const id of cardIds) nextSrs[id] = 'review';
        return { ...prev, vocabSrs: nextSrs };
      });
    },
    [mutateProgress]
  );

  const toggleVocabStar = useCallback(
    (cardId: string) => {
      mutateProgress((prev) => {
        const set = new Set(prev.vocabStars);
        if (set.has(cardId)) set.delete(cardId);
        else set.add(cardId);
        return { ...prev, vocabStars: Array.from(set) };
      });
    },
    [mutateProgress]
  );

  const toggleSpeakingDayCompleted = useCallback(
    (day: number) => {
      mutateProgress((prev) => {
        const set = new Set(prev.speakingCompletedDays || []);
        if (set.has(day)) set.delete(day);
        else set.add(day);
        return {
          ...prev,
          speakingCompletedDays: Array.from(set).sort((a, b) => a - b),
        };
      });
    },
    [mutateProgress]
  );

  return {
    progress,
    isHydrated,
    syncBadge,
    toggleChapterCompleted,
    recordQuestionPick,
    resetChapterAnswers,
    setVocabCardSrs,
    batchMarkVocabReview,
    toggleVocabStar,
    toggleSpeakingDayCompleted,
  };
}
