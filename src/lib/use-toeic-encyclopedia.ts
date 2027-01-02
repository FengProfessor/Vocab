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

  vocabInFlight = fetch('/api/toeic/encyclopedia?mode=vocab&v=3')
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
          preloadAudioEl.src = `/api/tts?q=${encodeURIComponent(chunks[idx + 1])}&accent=${encodeURIComponent(accent)}`;
        }

        sharedAudioEl.pause();
        sharedAudioEl.playbackRate = Math.max(0.75, Math.min(1.25, rate));
        sharedAudioEl.src = `/api/tts?q=${encodeURIComponent(chunk)}&accent=${encodeURIComponent(accent)}`;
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

export const TOEIC_ENCYCLOPEDIA_PROGRESS_KEY = 'lingo_toeic_encyclopedia_v35_progress';
export const LEGACY_TOEIC_ENCYCLOPEDIA_PROGRESS_KEY = 'lingo_toeic_encyclopedia_v1';
export const TOEIC_COMPLETED_LESSONS_KEY = 'lingo_toeic_completed_lessons';

const LOCAL_PROGRESS_KEY = TOEIC_ENCYCLOPEDIA_PROGRESS_KEY;

export type ToeicLearningTrack = 'lr_only' | 'four_skills';
export type ToeicTargetBand = '350' | '450' | '600' | '730' | '860' | '990';

export interface ToeicPlacementSummary {
  takenAt: string;
  mode: 'lr' | 'reading_only';
  estimatedTotal: number;
  rangeMin: number;
  rangeMax: number;
  estimatedListening: number;
  estimatedReading: number;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  route: 'foundation' | 'intermediate' | 'advanced';
  recommendedBand: ToeicTargetBand;
  weakAreas: string[];
  dailyMinutes: number;
  questionsCount: number;
  skippedCount: number;
  recentQuestionIds?: string[];
}

export interface EncyclopediaProgressState {
  updatedAt?: string;
  completedChapters: string[];
  answers: Record<string, string>;
  vocabSrs: Record<string, 'known' | 'review'>;
  vocabStars: string[];
  speakingCompletedDays?: number[];
  vocabDueAt?: Record<string, number>;
  vocabStage?: Record<string, number>;
  completedLessons?: string[];
  passedCheckpoints?: string[];
  learningTrack?: ToeicLearningTrack;
  targetBand?: ToeicTargetBand;
  placement?: ToeicPlacementSummary;
}

const VALID_TARGET_BANDS = new Set<string>(['350', '450', '600', '730', '860', '990']);
const VALID_CEFR = new Set<string>(['A1', 'A2', 'B1', 'B2', 'C1']);
const VALID_ROUTES = new Set<string>(['foundation', 'intermediate', 'advanced']);

function normalizePlacement(raw: unknown): ToeicPlacementSummary | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const p = raw as Partial<ToeicPlacementSummary>;
  if (typeof p.takenAt !== 'string' || Number.isNaN(Date.parse(p.takenAt))) return undefined;
  if (p.mode !== 'lr' && p.mode !== 'reading_only') return undefined;
  if (typeof p.estimatedTotal !== 'number' || !Number.isFinite(p.estimatedTotal)) return undefined;
  if (typeof p.cefr !== 'string' || !VALID_CEFR.has(p.cefr)) return undefined;
  if (typeof p.route !== 'string' || !VALID_ROUTES.has(p.route)) return undefined;
  if (typeof p.recommendedBand !== 'string' || !VALID_TARGET_BANDS.has(p.recommendedBand)) {
    return undefined;
  }
  const clamp = (n: unknown, min: number, max: number, fb: number) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fb;
  const total = clamp(p.estimatedTotal, 10, 990, 350);
  return {
    takenAt: new Date(Date.parse(p.takenAt)).toISOString(),
    mode: p.mode,
    estimatedTotal: total,
    rangeMin: clamp(p.rangeMin, 10, 990, Math.max(10, total - 40)),
    rangeMax: clamp(p.rangeMax, 10, 990, Math.min(990, total + 40)),
    estimatedListening: clamp(p.estimatedListening, 0, 495, 0),
    estimatedReading: clamp(p.estimatedReading, 5, 495, 175),
    cefr: p.cefr as ToeicPlacementSummary['cefr'],
    route: p.route as ToeicPlacementSummary['route'],
    recommendedBand: p.recommendedBand as ToeicTargetBand,
    weakAreas: Array.isArray(p.weakAreas)
      ? p.weakAreas.filter((x): x is string => typeof x === 'string' && x.length <= 40).slice(0, 5)
      : [],
    dailyMinutes: p.dailyMinutes === 15 || p.dailyMinutes === 30 || p.dailyMinutes === 45 ? p.dailyMinutes : 30,
    questionsCount: clamp(p.questionsCount, 1, 60, 26),
    skippedCount: clamp(p.skippedCount, 0, 60, 0),
    ...(Array.isArray(p.recentQuestionIds)
      ? {
          recentQuestionIds: p.recentQuestionIds
            .filter((x): x is string => typeof x === 'string' && x.length <= 80)
            .slice(-60),
        }
      : {}),
  };
}

const EMPTY_PROGRESS: EncyclopediaProgressState = {
  completedChapters: [],
  answers: {},
  vocabSrs: {},
  vocabStars: [],
  speakingCompletedDays: [],
  vocabDueAt: {},
  vocabStage: {},
  completedLessons: [],
  passedCheckpoints: [],
};

function normalizeProgressObject(raw: unknown): EncyclopediaProgressState {
  if (!raw || typeof raw !== 'object') return EMPTY_PROGRESS;
  const parsed = raw as Partial<EncyclopediaProgressState>;
  const learningTrack: ToeicLearningTrack | undefined =
    parsed.learningTrack === 'lr_only' || parsed.learningTrack === 'four_skills'
      ? parsed.learningTrack
      : undefined;
  const targetBand: ToeicTargetBand | undefined =
    typeof parsed.targetBand === 'string' && VALID_TARGET_BANDS.has(parsed.targetBand)
      ? (parsed.targetBand as ToeicTargetBand)
      : undefined;
  const placement = normalizePlacement(parsed.placement);
  return {
    updatedAt:
      typeof parsed.updatedAt === 'string' && !Number.isNaN(Date.parse(parsed.updatedAt))
        ? parsed.updatedAt
        : undefined,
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
    completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
    passedCheckpoints: Array.isArray(parsed.passedCheckpoints) ? parsed.passedCheckpoints : [],
    ...(learningTrack ? { learningTrack } : {}),
    ...(targetBand ? { targetBand } : {}),
    ...(placement ? { placement } : {}),
  };
}

function readLocalCompletedLessons(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw =
      localStorage.getItem(TOEIC_COMPLETED_LESSONS_KEY) ||
      localStorage.getItem('toeic_learn_completed_lessons_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function readLocalProgress(): EncyclopediaProgressState {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;
  try {
    let raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) {
      // One-way migrate from legacy key if present
      const legacyRaw = localStorage.getItem(LEGACY_TOEIC_ENCYCLOPEDIA_PROGRESS_KEY);
      if (legacyRaw) {
        try {
          const migrated = normalizeProgressObject(JSON.parse(legacyRaw));
          localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(migrated));
          raw = JSON.stringify(migrated);
        } catch {
          // Ignore corrupted legacy payload
        }
      }
    }
    const base = raw ? normalizeProgressObject(JSON.parse(raw)) : { ...EMPTY_PROGRESS };
    const localLessons = readLocalCompletedLessons();
    if (localLessons.length > 0) {
      base.completedLessons = Array.from(
        new Set([...(base.completedLessons || []), ...localLessons])
      );
    }
    return base;
  } catch {
    return EMPTY_PROGRESS;
  }
}

function writeLocalProgress(next: EncyclopediaProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(next));
    if (Array.isArray(next.completedLessons)) {
      localStorage.setItem(TOEIC_COMPLETED_LESSONS_KEY, JSON.stringify(next.completedLessons));
    }
  } catch {
    // Quota guard
  }
}

export interface UnifiedToeicStudySummary {
  completedChaptersCount: number;
  completedLessonsCount: number;
  totalStudyUnitsDone: number;
  knownCardsCount: number;
  speakingDaysCount: number;
  nextCh: string;
  targetBand?: ToeicTargetBand;
  learningTrack?: ToeicLearningTrack;
  placement?: ToeicPlacementSummary;
}

export function saveToeicTargetBandLocal(band: ToeicTargetBand): void {
  if (typeof window === 'undefined' || !VALID_TARGET_BANDS.has(band)) return;
  try {
    const current = readLocalProgress();
    writeLocalProgress({
      ...current,
      targetBand: band,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Quota guard
  }
}

export function readUnifiedToeicStudySummary(): UnifiedToeicStudySummary {
  const progress = readLocalProgress();
  const doneCh = progress.completedChapters || [];
  const doneLessons = progress.completedLessons || [];
  const knownCardsCount = Object.values(progress.vocabSrs || {}).filter((v) => v === 'known').length;
  const speakingDaysCount = progress.speakingCompletedDays?.length || 0;

  let nextCh = 'ch01';
  for (let i = 1; i <= 47; i += 1) {
    const candidate = `ch${String(i).padStart(2, '0')}`;
    if (!doneCh.includes(candidate)) {
      nextCh = candidate;
      break;
    }
  }

  return {
    completedChaptersCount: doneCh.length,
    completedLessonsCount: doneLessons.length,
    totalStudyUnitsDone: doneCh.length + doneLessons.length,
    knownCardsCount,
    speakingDaysCount,
    nextCh,
    targetBand: progress.targetBand,
    learningTrack: progress.learningTrack,
    placement: progress.placement,
  };
}

function parseTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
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
          const json = (await res.json()) as { synced?: boolean; updatedAt?: string };
          if (json.updatedAt) {
            const stamped: EncyclopediaProgressState = { ...snapshot, updatedAt: json.updatedAt };
            writeLocalProgress(stamped);
          }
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
          const remote = normalizeProgressObject(json.data);
          const remoteTs = parseTimestamp(remote.updatedAt);
          const localTs = parseTimestamp(local.updatedAt);
          const localIsNewer = localTs > remoteTs;

          // Newer side wins for scalar/object fields so a blank new device never wipes cloud progress
          const olderAnswers = localIsNewer ? remote.answers : local.answers;
          const newerAnswers = localIsNewer ? local.answers : remote.answers;
          const olderSrs = localIsNewer ? remote.vocabSrs : local.vocabSrs;
          const newerSrs = localIsNewer ? local.vocabSrs : remote.vocabSrs;
          const olderDueAt = localIsNewer ? remote.vocabDueAt || {} : local.vocabDueAt || {};
          const newerDueAt = localIsNewer ? local.vocabDueAt || {} : remote.vocabDueAt || {};
          const olderStage = localIsNewer ? remote.vocabStage || {} : local.vocabStage || {};
          const newerStage = localIsNewer ? local.vocabStage || {} : remote.vocabStage || {};

          const learningTrack = localIsNewer
            ? local.learningTrack ?? remote.learningTrack
            : remote.learningTrack ?? local.learningTrack;
          const targetBand = localIsNewer
            ? local.targetBand ?? remote.targetBand
            : remote.targetBand ?? local.targetBand;
          const localPlacedTs = parseTimestamp(local.placement?.takenAt);
          const remotePlacedTs = parseTimestamp(remote.placement?.takenAt);
          const placement =
            localPlacedTs >= remotePlacedTs
              ? local.placement ?? remote.placement
              : remote.placement ?? local.placement;

          const merged: EncyclopediaProgressState = {
            updatedAt: new Date(Math.max(remoteTs, localTs, Date.now())).toISOString(),
            completedChapters: Array.from(
              new Set([...remote.completedChapters, ...local.completedChapters])
            ),
            answers: { ...olderAnswers, ...newerAnswers },
            vocabSrs: { ...olderSrs, ...newerSrs },
            vocabStars: Array.from(new Set([...remote.vocabStars, ...local.vocabStars])),
            speakingCompletedDays: Array.from(
              new Set([
                ...(remote.speakingCompletedDays || []),
                ...(local.speakingCompletedDays || []),
              ])
            ).sort((a, b) => a - b),
            vocabDueAt: { ...olderDueAt, ...newerDueAt },
            vocabStage: { ...olderStage, ...newerStage },
            completedLessons:
              local.updatedAt && localIsNewer && Array.isArray(local.completedLessons)
                ? Array.from(new Set(local.completedLessons))
                : Array.isArray(remote.completedLessons) && (!local.updatedAt || remoteTs > localTs)
                  ? Array.from(
                      new Set([
                        ...remote.completedLessons,
                        ...(local.updatedAt ? [] : local.completedLessons || []),
                      ])
                    )
                  : Array.from(
                      new Set([...(remote.completedLessons || []), ...(local.completedLessons || [])])
                    ),
            passedCheckpoints: Array.from(
              new Set([...(remote.passedCheckpoints || []), ...(local.passedCheckpoints || [])])
            ),
            ...(learningTrack ? { learningTrack } : {}),
            ...(targetBand ? { targetBand } : {}),
            ...(placement ? { placement } : {}),
          };

          setProgress(merged);
          writeLocalProgress(merged);
          setSyncBadge(json.synced ? 'synced' : 'local');

          const localHasExtra =
            localIsNewer ||
            Object.keys(merged.vocabSrs).length > Object.keys(remote.vocabSrs).length ||
            Object.keys(merged.answers).length > Object.keys(remote.answers).length ||
            merged.completedChapters.length > remote.completedChapters.length ||
            (merged.speakingCompletedDays?.length || 0) >
              (remote.speakingCompletedDays?.length || 0) ||
            (merged.completedLessons?.length || 0) > (remote.completedLessons?.length || 0) ||
            (merged.passedCheckpoints?.length || 0) > (remote.passedCheckpoints?.length || 0) ||
            (merged.learningTrack && merged.learningTrack !== remote.learningTrack) ||
            (merged.targetBand && merged.targetBand !== remote.targetBand) ||
            (merged.placement?.takenAt && merged.placement.takenAt !== remote.placement?.takenAt);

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
            (local.speakingCompletedDays?.length || 0) > 0 ||
            (local.completedLessons?.length || 0) > 0 ||
            (local.passedCheckpoints?.length || 0) > 0 ||
            Boolean(local.learningTrack) ||
            Boolean(local.targetBand);
          if (hasAnyLocal) {
            scheduleCloudPush({ ...local, updatedAt: local.updatedAt || new Date().toISOString() });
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
        const next: EncyclopediaProgressState = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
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

  const syncCompletedLessons = useCallback(
    (lessonIds: string[]) => {
      mutateProgress((prev) => ({
        ...prev,
        completedLessons: Array.from(new Set(lessonIds)),
      }));
    },
    [mutateProgress]
  );

  const syncPassedCheckpoints = useCallback(
    (checkpointIds: string[]) => {
      mutateProgress((prev) => ({
        ...prev,
        passedCheckpoints: Array.from(new Set(checkpointIds)),
      }));
    },
    [mutateProgress]
  );

  const setLearningTrack = useCallback(
    (track: ToeicLearningTrack) => {
      mutateProgress((prev) => ({
        ...prev,
        learningTrack: track,
      }));
    },
    [mutateProgress]
  );

  const setTargetBand = useCallback(
    (band: ToeicTargetBand) => {
      mutateProgress((prev) => ({
        ...prev,
        targetBand: band,
      }));
    },
    [mutateProgress]
  );

  const setPlacement = useCallback(
    (placement: ToeicPlacementSummary, extra?: { targetBand?: ToeicTargetBand; learningTrack?: ToeicLearningTrack }) => {
      mutateProgress((prev) => ({
        ...prev,
        placement,
        ...(extra?.targetBand ? { targetBand: extra.targetBand } : {}),
        ...(extra?.learningTrack ? { learningTrack: extra.learningTrack } : {}),
      }));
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
    syncCompletedLessons,
    syncPassedCheckpoints,
    setLearningTrack,
    setTargetBand,
    setPlacement,
  };
}
