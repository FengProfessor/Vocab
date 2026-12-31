'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '@/lib/auth-fetch';
import type {
  EncyclopediaAudioAccent,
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

  const req = fetch(`/api/toeic/encyclopedia?mode=chapter&id=${encodeURIComponent(chId)}&v=3`)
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

// ── 2. Neural TTS + Chunked Sentence/Dialogue Audio Engine (<= 165 chars/chunk) ─

let sharedAudioEl: HTMLAudioElement | null = null;
let preloadAudioEl: HTMLAudioElement | null = null;
let activePlaybackToken = 0;
let pendingRepeatTimer: ReturnType<typeof setTimeout> | null = null;

const ACCENT_LANG_MAP: Record<EncyclopediaAudioAccent, { lang: string; regex: RegExp }> = {
  US: { lang: 'en-US', regex: /en[-_]US/i },
  UK: { lang: 'en-GB', regex: /en[-_]GB/i },
  AU: { lang: 'en-AU', regex: /en[-_]AU/i },
  CA: { lang: 'en-CA', regex: /en[-_]CA/i },
};

export function stopToeicAudio(): void {
  activePlaybackToken += 1;
  if (pendingRepeatTimer) {
    clearTimeout(pendingRepeatTimer);
    pendingRepeatTimer = null;
  }
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
    } catch {
      // Ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function sanitizeForTtsApi(raw: string): string {
  return String(raw || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/[<>]/g, ' ')
    .replace(/\.{2,}/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoTtsChunks(text: string, maxLen = 165): string[] {
  const clean = sanitizeForTtsApi(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.split(/(?<=[.?!;:])\s+/);
  const chunks: string[] = [];
  let current = '';

  const pushWords = (fragment: string) => {
    const words = fragment.split(/\s+/);
    let buf = '';
    for (const w of words) {
      if (!w) continue;
      if (!buf) {
        buf = w.slice(0, maxLen);
      } else if (buf.length + 1 + w.length <= maxLen) {
        buf = `${buf} ${w}`;
      } else {
        chunks.push(buf);
        buf = w.slice(0, maxLen);
      }
    }
    if (buf) {
      current = buf;
    }
  };

  for (const s of sentences) {
    const part = s.trim();
    if (!part) continue;
    if (!current) {
      if (part.length <= maxLen) {
        current = part;
      } else {
        pushWords(part);
      }
    } else if (current.length + 1 + part.length <= maxLen) {
      current = `${current} ${part}`;
    } else {
      chunks.push(current);
      current = '';
      if (part.length <= maxLen) {
        current = part;
      } else {
        pushWords(part);
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function tryRegionalWebSpeech(
  clean: string,
  accent: EncyclopediaAudioAccent,
  rate: number,
  onDone?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    const cfg = ACCENT_LANG_MAP[accent] || ACCENT_LANG_MAP.US;
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) => cfg.regex.test(v.lang));
    if (!matchedVoice) return false;

    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.voice = matchedVoice;
    u.lang = cfg.lang;
    u.rate = rate;
    if (onDone) {
      u.onend = () => onDone();
      u.onerror = () => onDone();
    }
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

function fallbackBrowserSpeech(
  clean: string,
  accent: EncyclopediaAudioAccent = 'US',
  rate = 0.94,
  onDone?: () => void
): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const cfg = ACCENT_LANG_MAP[accent] || ACCENT_LANG_MAP.US;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = cfg.lang;
      u.rate = rate;
      if (onDone) {
        u.onend = () => onDone();
        u.onerror = () => onDone();
      }
      window.speechSynthesis.speak(u);
      return;
    }
  } catch {
    // Ignore audio restriction
  }
  onDone?.();
}

export interface SentenceAudioOptions {
  accent?: EncyclopediaAudioAccent;
  rate?: number;
  repeatCount?: number;
  onEnded?: () => void;
}

export function playToeicSentenceAudio(
  rawText: string,
  options?: SentenceAudioOptions
): void {
  if (typeof window === 'undefined') return;
  const accent: EncyclopediaAudioAccent = options?.accent || 'US';
  const rate = options?.rate ?? 0.95;
  const repeatCount = Math.max(1, Math.min(2, options?.repeatCount ?? 1));

  const clean = sanitizeForTtsApi(rawText);
  const hasUniqueViChar =
    /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳýỷỹỵ]/.test(clean);
  const accentedMatches = clean.match(/[àáãèéêìíòóõùúý]/gi);
  if (!clean || hasUniqueViChar || (accentedMatches !== null && accentedMatches.length >= 2)) {
    options?.onEnded?.();
    return;
  }

  stopToeicAudio();
  const myToken = activePlaybackToken;

  const playOnePass = (passIdx: number) => {
    if (myToken !== activePlaybackToken) return;

    const handlePassFinished = () => {
      if (myToken !== activePlaybackToken) return;
      if (passIdx + 1 < repeatCount) {
        pendingRepeatTimer = setTimeout(() => {
          playOnePass(passIdx + 1);
        }, 780);
      } else {
        options?.onEnded?.();
      }
    };

    // Prefer authentic regional Web Speech voice for UK / AU / CA when installed
    if (accent !== 'US' && tryRegionalWebSpeech(clean, accent, rate, handlePassFinished)) {
      return;
    }

    const chunks = splitIntoTtsChunks(clean, 165);
    if (chunks.length === 0) {
      handlePassFinished();
      return;
    }

    const playChunkAt = (idx: number) => {
      if (myToken !== activePlaybackToken) return;
      if (idx >= chunks.length) {
        handlePassFinished();
        return;
      }

      const chunk = chunks[idx];
      try {
        if (!sharedAudioEl) sharedAudioEl = new Audio();
        if (!preloadAudioEl) preloadAudioEl = new Audio();

        // Warm next chunk in Cloudflare/Browser cache so dialogue transitions have 0ms gap
        if (idx + 1 < chunks.length) {
          preloadAudioEl.preload = 'auto';
          preloadAudioEl.src = `/api/tts?q=${encodeURIComponent(chunks[idx + 1])}`;
        }

        sharedAudioEl.pause();
        sharedAudioEl.playbackRate = Math.max(0.75, Math.min(1.25, rate));
        sharedAudioEl.src = `/api/tts?q=${encodeURIComponent(chunk)}`;
        sharedAudioEl.onended = () => {
          playChunkAt(idx + 1);
        };
        sharedAudioEl.onerror = () => {
          fallbackBrowserSpeech(chunks.slice(idx).join(' '), accent, rate, handlePassFinished);
        };

        const p = sharedAudioEl.play();
        if (p) {
          p.catch(() => {
            fallbackBrowserSpeech(chunks.slice(idx).join(' '), accent, rate, handlePassFinished);
          });
        }
      } catch {
        fallbackBrowserSpeech(chunks.slice(idx).join(' '), accent, rate, handlePassFinished);
      }
    };

    playChunkAt(0);
  };

  playOnePass(0);
}

export function playToeicWordAudio(
  rawWord: string,
  accent: EncyclopediaAudioAccent = 'US'
): void {
  if (typeof window === 'undefined') return;
  const trimmed = String(rawWord || '').trim();
  if (!trimmed) return;

  // If rawWord is a multi-word sentence (> 4 words or ends with sentence punctuation), route to full sentence player
  if (trimmed.split(/\s+/).length > 5 || /[.?!]$/.test(trimmed)) {
    playToeicSentenceAudio(trimmed, { accent });
    return;
  }

  const clean = trimmed
    .replace(/^\d+\.\s*/, '')
    .replace(/\/[^/]+\//g, '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\([^)]*\)/g, '')
    .split(' vs ')[0]
    .split(' / ')[0]
    .trim();
  if (!clean) return;

  playToeicSentenceAudio(clean, { accent, rate: 0.94 });
}

// ── 3. FSRS-Lite Interval Ladder (1d → 3d → 7d → 21d → 45d) ──────────────────

export const FSRS_STAGE_DAYS: readonly number[] = [0, 1, 3, 7, 21, 45];

export function formatFsrsNextInterval(stage: number): string {
  const safe = Math.max(0, Math.min(FSRS_STAGE_DAYS.length - 1, stage));
  const days = FSRS_STAGE_DAYS[safe];
  return days <= 0 ? 'Hôm nay' : `${days} ngày`;
}

export function isVocabCardDueToday(
  cardId: string,
  progress: EncyclopediaProgressState,
  nowTs = Date.now()
): boolean {
  const status = progress.vocabSrs[cardId];
  if (status === 'review') return true;
  const dueAt = progress.vocabDueAt?.[cardId];
  if (typeof dueAt === 'number' && dueAt <= nowTs) return true;
  return false;
}

// ── 4. Offline-First + Debounced Cloud-Synced Progress Hook ──────────────────

const LOCAL_PROGRESS_KEY = 'lingo_toeic_encyclopedia_v35_progress';

export interface EncyclopediaProgressState {
  completedChapters: string[];
  answers: Record<string, string>;
  vocabSrs: Record<string, 'known' | 'review'>;
  vocabStars: string[];
  speakingCompletedDays?: number[];
  vocabDueAt?: Record<string, number>;
  vocabStage?: Record<string, number>;
}

const EMPTY_PROGRESS: EncyclopediaProgressState = {
  completedChapters: [],
  answers: {},
  vocabSrs: {},
  vocabStars: [],
  speakingCompletedDays: [],
  vocabDueAt: {},
  vocabStage: {},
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
      vocabDueAt:
        parsed.vocabDueAt && typeof parsed.vocabDueAt === 'object' ? parsed.vocabDueAt : {},
      vocabStage:
        parsed.vocabStage && typeof parsed.vocabStage === 'object' ? parsed.vocabStage : {},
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
            vocabDueAt: { ...(remote.vocabDueAt || {}), ...(local.vocabDueAt || {}) },
            vocabStage: { ...(remote.vocabStage || {}), ...(local.vocabStage || {}) },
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
        if (
          chId &&
          totalInCh &&
          chQuestionUids &&
          chQuestionUids.every((id) => Boolean(nextAnswers[id]))
        ) {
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
        const nextDueAt = { ...(prev.vocabDueAt || {}) };
        const nextStage = { ...(prev.vocabStage || {}) };

        if (status === null) {
          delete nextSrs[cardId];
          delete nextDueAt[cardId];
          delete nextStage[cardId];
        } else if (status === 'known') {
          nextSrs[cardId] = 'known';
          const stage = Math.min(
            FSRS_STAGE_DAYS.length - 1,
            Math.max(1, (nextStage[cardId] || 0) + 1)
          );
          nextStage[cardId] = stage;
          nextDueAt[cardId] = Date.now() + FSRS_STAGE_DAYS[stage] * 86_400_000;
        } else {
          nextSrs[cardId] = 'review';
          nextStage[cardId] = 0;
          nextDueAt[cardId] = Date.now();
        }

        return {
          ...prev,
          vocabSrs: nextSrs,
          vocabDueAt: nextDueAt,
          vocabStage: nextStage,
        };
      });
    },
    [mutateProgress]
  );

  const batchMarkVocabReview = useCallback(
    (cardIds: string[]) => {
      if (!cardIds.length) return;
      mutateProgress((prev) => {
        const nextSrs = { ...prev.vocabSrs };
        const nextDueAt = { ...(prev.vocabDueAt || {}) };
        const nextStage = { ...(prev.vocabStage || {}) };
        const now = Date.now();
        for (const id of cardIds) {
          nextSrs[id] = 'review';
          nextStage[id] = 0;
          nextDueAt[id] = now;
        }
        return {
          ...prev,
          vocabSrs: nextSrs,
          vocabDueAt: nextDueAt,
          vocabStage: nextStage,
        };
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
