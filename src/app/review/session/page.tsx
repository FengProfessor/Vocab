'use client';

/**
 * Unified review session: mixed | cloze | listen
 * Load due words → pick item mode → chấm → POST /api/words/srs
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight, ChevronLeft, Loader2, SlidersHorizontal, Snail, Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase, type WordFamilyEntry } from '@/lib/supabase';
import { authFetch, authFetchReadWithRetry } from '@/lib/auth-fetch';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StudentShell } from '@/components/student/StudentShell';
import { useStudentContext } from '@/components/student/StudentProvider';
import {
  speak, canAutoFocus, parseIpa, type Verdict,
} from '@/lib/study';
import { stopWordAudio } from '@/lib/audio';
import { trackFeatureEvent } from '@/lib/feature-analytics';
import { ExampleWithSub } from '@/components/study/ExampleWithSub';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';
import { InteractiveClozeText, useOptionalVocabLookup } from '@/components/vocab';
import {
  type ItemMode,
  type ReviewSessionMode,
  type ReviewWordLike,
  buildWordChoices,
  itemModeLabel,
  makeCloze,
  parseCustomItemModes,
  parseReviewSessionMode,
  pickItemMode,
  resultToQuality,
  sessionModeLabel,
  shuffle,
  verdictAndQuality,
} from '@/lib/review-modes';
import { stabilityToLevel } from '@/lib/srs';
import { invalidateWordSummaryCache } from '@/lib/word-summary-cache';
import { saveSrsReview } from '@/lib/save-srs-review';
import { getOfflineStudyQueue } from '@/lib/offline/study-queue';
import { readLastProfileCache } from '@/lib/dashboard-snapshot-cache';

interface WordItem extends ReviewWordLike {
  ipa?: string;
  pos?: string;
  image_url?: string;
  familyWords?: WordFamilyEntry[];
  teacherNote?: string;
  srsLevel: number;
  reviewCount: number;
  isDue: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const NEXT_OK_MS = 950;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const NEXT_BAD_MS = 2500;
/** Chặn ghost-click / double-tap vào «Tiếp theo» ngay sau khi chạm đáp án (100ms mượt mà, tức thì nhưng chống nảy phím). */
const FEEDBACK_LOCK_MS = 100;
const SESSION_CAP = 25;

/** Deduplicate words by normalized word text (trimmed, lowercased), preferring entries with higher reviewCount / srsLevel */
export function deduplicateWords<T extends { word: string }>(words: T[]): T[] {
  if (!Array.isArray(words) || words.length === 0) return [];
  const map = new Map<string, T>();
  for (const w of words) {
    const key = typeof w?.word === 'string' ? w.word.trim().toLowerCase() : '';
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, w);
      continue;
    }
    const existingCount = Number((existing as { reviewCount?: number }).reviewCount ?? 0);
    const wCount = Number((w as { reviewCount?: number }).reviewCount ?? 0);
    const existingLevel = Number((existing as { srsLevel?: number }).srsLevel ?? 0);
    const wLevel = Number((w as { srsLevel?: number }).srsLevel ?? 0);
    if (wCount > existingCount || (wCount === existingCount && wLevel > existingLevel)) {
      map.set(key, w);
    }
  }
  return Array.from(map.values());
}

/** Lọc an toàn các từ có trạng thái dịch chưa hoàn tất, đang phân tích hoặc lỗi */
export function isCardReady(w: ReviewWordLike | WordItem | null | undefined): boolean {
  if (!w || !w.word || typeof w.word !== 'string' || !w.word.trim()) return false;
  if (!w.translation || typeof w.translation !== 'string' || !w.translation.trim()) return false;
  const t = w.translation.trim();
  const lower = t.toLowerCase();
  if (lower.includes('failed') || lower.includes('analyzing') || t.includes('⏳')) {
    return false;
  }
  return true;
}

/** Định dạng mốc thời gian từ kế tiếp sẽ đến hạn */
export function formatNextDue(isoString: string, now: Date = new Date()): string {
  try {
    if (!isoString || typeof isoString !== 'string') return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const diffMs = date.getTime() - now.getTime();
    if (diffMs <= 0) return 'sắp đến hạn ngay bây giờ';
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));
    const timeStr = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const dateStr = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

    if (diffHours < 1) {
      const diffMins = Math.max(1, Math.round(diffMs / (1000 * 60)));
      return `lúc ${timeStr} hôm nay (sau khoảng ${diffMins} phút)`;
    }
    if (diffHours < 24 && date.getDate() === now.getDate()) {
      return `lúc ${timeStr} hôm nay (sau khoảng ${diffHours} giờ)`;
    }
    return `lúc ${timeStr}, ngày ${dateStr}`;
  } catch {
    return '';
  }
}

function SessionContent() {
  const router = useRouter();
  const studentCtx = useStudentContext();
  const searchParams = useSearchParams();
  const sessionMode = parseReviewSessionMode(searchParams.get('mode'));
  const itemsParam = searchParams.get('items');
  const customModes = useMemo(() => parseCustomItemModes(itemsParam), [itemsParam]);
  const customModesKey = customModes.join(',');
  const isClozeOnly =
    sessionMode === 'cloze' ||
    (sessionMode === 'custom' &&
      customModes.length > 0 &&
      customModes.every((m) => m === 'cloze_mcq' || m === 'cloze_type'));
  const classParam = searchParams.get('class');
  const freeParam = searchParams.get('free');

  const [userId, setUserId] = useState<string | null>(() => readLastProfileCache()?.id ?? null);
  const [classroomId, setClassroomId] = useState<string | null>(classParam);
  const classroomIdRef = useRef<string | null>(classParam);
  const [isFreeReview, setIsFreeReview] = useState(freeParam === '1');
  const [nextDueTime, setNextDueTime] = useState<string | null>(null);
  const [isLoadingFree, setIsLoadingFree] = useState(false);
  const [pool, setPool] = useState<WordItem[]>([]);
  const queueRef = useRef<WordItem[]>([]);
  const lastModeRef = useRef<ItemMode | null>(null);
  const initializedRef = useRef(false);
  const initKeyRef = useRef<string>('');
  const [current, setCurrent] = useState<WordItem | null>(null);
  const [itemMode, setItemMode] = useState<ItemMode>('type_vi_en');
  const [choices, setChoices] = useState<string[]>([]);
  const [clozeStem, setClozeStem] = useState<string>('');
  const [answer, setAnswer] = useState('');
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ correct: 0, close: 0, wrong: 0 });
  const [shakingIdx, setShakingIdx] = useState<number | null>(null);
  /** Sau chấm: true khi đã hết lock — cho bấm Next / Enter skip. */
  const [canSkip, setCanSkip] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const startedAt = useRef<number>(0);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceFn = useRef<(() => void) | null>(null);
  /** Timeout auto-play listen — phải clear khi sang thẻ mới, không để speak từ cũ trễ. */
  const listenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackLockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Guard cứng (tránh stale verdict / double-tap) — không phụ thuộc render. */
  const answeredRef = useRef(false);
  const lastSubmitAtRef = useRef<number>(0);
  /** Buffer phím Enter/Space bấm trong lúc feedback lock (180ms) để không bị trôi/bỏ qua */
  const pendingSkipRef = useRef(false);
  const ratedWordIdsRef = useRef<Set<string>>(new Set());
  const vocabLookup = useOptionalVocabLookup();
  const vocabLookupRef = useRef(vocabLookup);
  useEffect(() => {
    vocabLookupRef.current = vocabLookup;
  }, [vocabLookup]);

  const modeMeta = useMemo(() => itemModeLabel(itemMode), [itemMode]);

  const setupCard = useCallback((
    word: WordItem,
    all: WordItem[],
    mode: ReviewSessionMode,
    custom?: readonly ItemMode[],
  ) => {
    // Hủy auto-play + audio từ thẻ trước (lookup freeDict có thể còn treo)
    if (listenTimer.current) {
      clearTimeout(listenTimer.current);
      listenTimer.current = null;
    }
    if (feedbackLockTimer.current) {
      clearTimeout(feedbackLockTimer.current);
      feedbackLockTimer.current = null;
    }
    stopWordAudio();

    const hasEx = all.some((w) => {
      const c = makeCloze(w.example, w.word);
      return Boolean(c && c.stem.includes('___') && c.stem !== '___' && c.full !== c.answer);
    });
    const im = pickItemMode(word, mode, hasEx, lastModeRef.current ?? undefined, custom);
    lastModeRef.current = im;
    setItemMode(im);
    setInput('');
    setSelected(null);
    setVerdict(null);
    setCanSkip(false);
    pendingSkipRef.current = false;
    setShakingIdx(null);
    answeredRef.current = false;
    startedAt.current = Date.now();

    if (im === 'cloze_mcq' || im === 'cloze_type') {
      const cloze = makeCloze(word.example, word.word);
      setClozeStem(cloze?.stem ?? '___');
      const clozeAns = (cloze?.answer ?? word.word).trim();
      setAnswer(clozeAns);
      if (im === 'cloze_mcq') {
        const clozeAnsLower = clozeAns.toLowerCase();
        const wordLower = word.word.trim().toLowerCase();
        // Collect distinct distractors from all candidates that match neither clozeAns nor word.word
        const candidateWords = all
          .map((w) => w.word?.trim())
          .filter((w): w is string => Boolean(w));
        const distinctDistractors: string[] = [];
        const seen = new Set<string>([clozeAnsLower, wordLower]);
        for (const cand of shuffle(candidateWords)) {
          const candLower = cand.toLowerCase();
          if (!seen.has(candLower)) {
            seen.add(candLower);
            distinctDistractors.push(cand);
            if (distinctDistractors.length >= 3) break;
          }
        }
        let padIdx = 1;
        while (distinctDistractors.length < 3) {
          distinctDistractors.push(`(option ${padIdx++})`);
        }
        setChoices(shuffle([clozeAns, ...distinctDistractors]));
      } else {
        setChoices([]);
      }
    } else if (im === 'mcq_vi_en') {
      setClozeStem('');
      setAnswer(word.word);
      setChoices(buildWordChoices(word, all, 'word'));
    } else if (im === 'mcq_en_vi') {
      setClozeStem('');
      setAnswer(word.translation);
      setChoices(buildWordChoices(word, all, 'translation'));
    } else if (im === 'listen_mcq') {
      setClozeStem('');
      setAnswer(word.word);
      setChoices(buildWordChoices(word, all, 'word'));
      listenTimer.current = setTimeout(() => speak(word.word, 1.0), 200);
    } else if (im === 'listen_type') {
      setClozeStem('');
      setAnswer(word.word);
      setChoices([]);
      listenTimer.current = setTimeout(() => speak(word.word, 1.0), 200);
    } else {
      // type_vi_en
      setClozeStem('');
      setAnswer(word.word);
      setChoices([]);
    }

    setTimeout(() => {
      if (im.includes('type') || im === 'type_vi_en') {
        inputRef.current?.focus();
      }
    }, 80);
  }, []);

  const startFreeReview = useCallback(async () => {
    setIsLoadingFree(true);
    lastModeRef.current = null;
    try {
      let sessionRes = await supabase.auth.getSession();
      if (!sessionRes.data.session && sessionRes.error) {
        await new Promise((r) => setTimeout(r, 800));
        sessionRes = await supabase.auth.getSession();
      }
      const { data: { session }, error } = sessionRes;
      if (error) {
        toast.error('Không thể kết nối xác thực, vui lòng thử lại.');
        setIsLoadingFree(false);
        return;
      }
      if (!session?.user) {
        router.replace('/auth');
        return;
      }
      const user = session.user;


      setUserId(user.id);

      let freeWords: WordItem[] = [];
      let wordsFetchFailed = false;
      let fallbackFailed = false;
      const cid = classroomIdRef.current ?? classroomId;
      const base = cid
        ? `/api/words?classroomId=${encodeURIComponent(cid)}`
        : `/api/words`;

      try {
        const res = await authFetchReadWithRetry(`${base}${base.includes('?') ? '&' : '?'}limit=40&noCount=1`, {});
        const json = await res.json().catch(() => ({ success: false }));
        if (!res.ok || !json.success) {
          wordsFetchFailed = true;
        } else if (Array.isArray(json.data) && json.data.length > 0) {
          freeWords = (json.data as WordItem[]).filter(isCardReady);
        }
      } catch {
        wordsFetchFailed = true;
      }

      // Fallback cross-classroom nếu API trả về rỗng (ví dụ: personal class rỗng nhưng có từ ở các lớp đã tham gia)
      if (freeWords.length === 0) {
        try {
          const { data: srsRows, error: srsErr } = await supabase
            .from('srs_progress')
            .select('word_id, stability, review_count, words(id, word, translation, ipa, pos, example, example_vi, image_url, classroom_id)')
            .eq('user_id', user.id)
            .gt('review_count', 0)
            .limit(60);
          if (srsErr) {
            fallbackFailed = true;
          } else if (srsRows && srsRows.length > 0) {
            const mapped: WordItem[] = [];
            for (const row of srsRows) {
              const rawW = row.words;
              const w = (Array.isArray(rawW) ? rawW[0] : rawW) as unknown as (WordItem & { id: string }) | null;
              if (w && isCardReady(w)) {
                const stability = Number((row as { stability?: number }).stability) || 0;
                const srsLevel = stabilityToLevel(stability);
                const reviewCount = Number((row as { review_count?: number }).review_count) || 1;
                mapped.push({
                  ...w,
                  srsLevel: typeof w.srsLevel === 'number' && w.srsLevel > 0 ? w.srsLevel : (srsLevel || 1),
                  reviewCount: typeof w.reviewCount === 'number' && w.reviewCount > 0 ? w.reviewCount : reviewCount,
                  isDue: false,
                });
              }
            }
            freeWords = mapped;
          }
        } catch {
          fallbackFailed = true;
        }
      }

      // Deduplicate words so a word is not reviewed twice in the same session
      freeWords = deduplicateWords(freeWords);

      if (isClozeOnly) {
        const withEx = freeWords.filter((w) => {
          const c = makeCloze(w.example, w.word);
          return Boolean(w.example?.trim() && c && c.stem.includes('___') && c.stem !== '___');
        });
        if (withEx.length >= 2) freeWords = withEx;
      }

      if (freeWords.length === 0) {
        if (wordsFetchFailed || fallbackFailed) {
          toast.error('Không tải được từ vựng lúc này, vui lòng thử lại.');
        } else {
          toast.info('Chưa có từ nào trong kho từ để ôn tập tự do.');
        }
        setIsLoadingFree(false);
        return;
      }

      const shuffled = shuffle(freeWords).slice(0, SESSION_CAP);
      setIsFreeReview(true);
      setPool(shuffled);
      queueRef.current = [...shuffled];
      setTotal(shuffled.length);
      setProgress(0);
      setStats({ correct: 0, close: 0, wrong: 0 });
      setDone(false);
      setCurrent(shuffled[0]);
      setupCard(shuffled[0], shuffled, sessionMode, customModes);
      trackFeatureEvent({
        feature: 'review',
        eventType: 'start',
        mode: sessionMode === 'custom' ? `custom:${customModes.join(',')}` : sessionMode,
        meta: { count: shuffled.length, free: true },
      });
      toast.success(`Đã nạp ${shuffled.length} từ đã học để ôn tập tự do!`);
    } catch (err: unknown) {
      console.error('[ReviewSession] free review error:', err);
      toast.error('Không tải được danh sách từ tự do.');
    } finally {
      setIsLoadingFree(false);
    }
  }, [classroomId, customModes, isClozeOnly, router, sessionMode, setupCard]);

  useEffect(() => {
    const isFree = freeParam === '1';
    const currentKey = `${classParam ?? ''}:${sessionMode}:${customModesKey}:${isFree ? '1' : '0'}`;
    if (initializedRef.current && initKeyRef.current === currentKey) {
      return;
    }
    initializedRef.current = true;
    initKeyRef.current = currentKey;
    let cancelled = false;

    const init = async () => {
      ratedWordIdsRef.current.clear();
      setIsFreeReview(isFree);
      setClassroomId(classParam);
      classroomIdRef.current = classParam;
      setDone(false);
      setProgress(0);
      setStats({ correct: 0, close: 0, wrong: 0 });
      setIsLoading(true);
      let hasCached = false;
      const isPersonalScope = !classParam || classParam === '__personal__';
      const hydrateFromIndexedDB = async (uid: string) => {
        if (isFree || !isPersonalScope) return;
        try {
          const cachedWords = await getOfflineStudyQueue(uid, 'review');
          if (cancelled) return;
          if (cachedWords.length > 0) {
            const mapped: WordItem[] = cachedWords.map((cw) => ({
              id: cw.id,
              word: cw.word,
              translation: cw.translation,
              ipa: cw.ipa,
              pos: cw.pos,
              example: cw.example,
              example_vi: cw.example_vi ?? undefined,
              image_url: cw.image_url ?? undefined,
              familyWords: cw.familyWords,
              teacherNote: cw.teacherNote,
              srsLevel: cw.srsLevel,
              reviewCount: cw.reviewCount,
              isDue: cw.isDue,
            }));
            const readyCached = mapped.filter(isCardReady);
            let dueCached = readyCached.filter((w) => w.isDue !== false);
            if (isClozeOnly) {
              const withEx = dueCached.filter((w) => {
                const c = makeCloze(w.example, w.word);
                return Boolean(w.example?.trim() && c && c.stem.includes('___') && c.stem !== '___');
              });
              if (withEx.length >= 2) dueCached = withEx;
            }
            const finalDueCached = deduplicateWords(dueCached).slice(0, SESSION_CAP);

            if (finalDueCached.length > 0) {
              setPool(readyCached);
              queueRef.current = [...finalDueCached];
              setTotal(finalDueCached.length);
              setCurrent(finalDueCached[0]);
              setupCard(finalDueCached[0], readyCached.length >= 2 ? readyCached : finalDueCached, sessionMode, customModes);
              setIsLoading(false);
              hasCached = true;
              void import('@/lib/offline/audio-cache')
                .then((m) => m.prefetchAudioWindow(finalDueCached, 0, 4))
                .catch(() => {});
            }
          }
        } catch (dbErr) {
          console.debug('[ReviewSession] IndexedDB pre-read error:', dbErr);
        }
      };

      try {
        lastModeRef.current = null;
        // 1. Instant hydration from IndexedDB (<5ms) in parallel with auth session check
        const cachedUserId = readLastProfileCache()?.id ?? null;
        const getSessionWithRetry = async () => {
          const retryDelays = [1200, 2500];
          for (let attempt = 0; ; attempt++) {
            const res = await supabase.auth.getSession();
            if (cancelled || res.data.session || !res.error || attempt >= retryDelays.length) return res;
            await new Promise((r) => setTimeout(r, retryDelays[attempt]));
          }
        };
        const [sessionRes] = await Promise.all([
          getSessionWithRetry(),
          cachedUserId ? hydrateFromIndexedDB(cachedUserId) : Promise.resolve(),
        ]);
        if (cancelled) return;
        const { data: { session }, error } = sessionRes;
        if (error) {
          if (!hasCached) {
            toast.error('Không thể kết nối xác thực, vui lòng thử lại.');
            setIsLoading(false);
          }
          return;
        }
        if (!session?.user) {
          router.replace('/auth');
          return;
        }
        const user = session.user;

        setUserId(user.id);

        if (isFree) {
          if (cancelled) return;
          await startFreeReview();
          return;
        }

        if (!hasCached && user.id !== cachedUserId) {
          await hydrateFromIndexedDB(user.id);
          if (cancelled) return;
        }

        const cid = classroomIdRef.current ?? classroomId;
        const base = cid
          ? `/api/words?classroomId=${encodeURIComponent(cid)}`
          : `/api/words`;
        // Ưu tiên nạp danh sách đến hạn ôn (RPC get_due_words_list, siêu nhẹ ~120ms)
        const dueRes = await authFetchReadWithRetry(`${base}${base.includes('?') ? '&' : '?'}filter=review&limit=${SESSION_CAP}`, {});
        if (cancelled) return;
        const dueJson = await dueRes.json().catch(() => ({ success: false }));
        if (cancelled) return;

        if (!dueRes.ok || !dueJson.success) {
          if (!hasCached) {
            toast.error('Không tải được từ vựng lúc này, vui lòng thử lại.');
            setIsLoading(false);
          }
          return;
        }
        const classroomIdFromRes = dueJson.classroomId;
        if (classParam && !classroomId && classroomIdFromRes) {
          classroomIdRef.current = classroomIdFromRes;
          setClassroomId(classroomIdFromRes);
        }

        const rawDueWords = (dueJson.success && Array.isArray(dueJson.data)) ? (dueJson.data as WordItem[]) : [];
        const dueWords = deduplicateWords(rawDueWords).filter((w) => !ratedWordIdsRef.current.has(w.id));

        // Đồng bộ lại IndexedDB cho personal scope (kể cả khi server trả [] để xoá sạch từ cũ đã ôn trên thiết bị khác)
        if (isPersonalScope) {
          void import('@/lib/offline/db')
            .then((dbMod) => {
              const now = Date.now();
              return dbMod.replaceStudyWordsByQueue(
                user.id,
                'review',
                dueWords.map((w) => ({
                  id: w.id,
                  userId: user.id,
                  word: w.word,
                  translation: w.translation || '',
                  ipa: w.ipa || '',
                  pos: w.pos || '',
                  example: w.example || '',
                  example_vi: w.example_vi ?? null,
                  image_url: w.image_url ?? null,
                  familyWords: w.familyWords,
                  teacherNote: w.teacherNote,
                  synonyms: [],
                  antonyms: [],
                  srsLevel: w.srsLevel ?? 1,
                  reviewCount: w.reviewCount ?? 1,
                  isDue: true,
                  srs: null,
                  queueType: 'review' as const,
                  audioCached: false,
                  cachedAt: now,
                })),
              );
            })
            .catch(() => {});
        }

        // Nếu queue ôn ít hơn 4 từ (không đủ 4 đáp án MCQ), nạp thêm pool distractor phụ (30 từ)
        let allWords: WordItem[] = [];
        if (dueWords.length > 0 && dueWords.length < 4) {
          try {
            const allRes = await authFetch(`${base}${base.includes('?') ? '&' : '?'}limit=30&noCount=1`, {});
            if (cancelled) return;
            const allJson = await allRes.json().catch(() => ({ success: false }));
            if (cancelled) return;
            if (allJson.success && Array.isArray(allJson.data)) {
              allWords = allJson.data as WordItem[];
            }
          } catch {
            // Không chặn phiên ôn nếu distractor phụ lỗi
          }
        }

        // Pool cho distractor MCQ: kết hợp allWords + dueWords để không bị thiếu phương án
        const combinedPool = deduplicateWords([...dueWords, ...allWords]);

        // Lọc sạch các từ có trạng thái dịch lỗi / đang phân tích / rỗng
        const ready = combinedPool.filter(isCardReady);
        setPool(ready);

        let due = dueWords.filter(isCardReady);
        if (due.length === 0) {
          due = ready.filter((w) => w.isDue && !ratedWordIdsRef.current.has(w.id));
        }

        // Cloze session: ưu tiên từ có example chứa target word
        if (isClozeOnly) {
          const withEx = due.filter((w) => {
            const c = makeCloze(w.example, w.word);
            return Boolean(w.example?.trim() && c && c.stem.includes('___') && c.stem !== '___');
          });
          if (withEx.length >= 2) due = withEx;
        }

        // Không fallback random — ôn khi chưa due sẽ phá lịch FSRS
        due = deduplicateWords(due).slice(0, SESSION_CAP);

        if (due.length === 0) {
          if (hasCached && (answeredRef.current || ratedWordIdsRef.current.size > 0)) {
            return;
          }
          queueRef.current = [];
          setCurrent(null);
          setTotal(0);
          // Khi không có từ đến hạn, tìm mốc thời gian từ kế tiếp sẽ đến hạn
          try {
            const { data: nextDueData } = await supabase
              .from('srs_progress')
              .select('next_review_date')
              .eq('user_id', user.id)
              .gt('review_count', 0)
              .gt('next_review_date', new Date().toISOString())
              .order('next_review_date', { ascending: true })
              .limit(1)
              .maybeSingle();
            if (cancelled) return;
            if (nextDueData?.next_review_date) {
              setNextDueTime(nextDueData.next_review_date);
            }
          } catch {
            // silent
          }
          if (!cancelled) setIsLoading(false);
          return;
        }

        // Nếu đã hiển thị thẻ từ IndexedDB ở Frame 0, giữ nguyên thẻ đang học ở vị trí 0 để tránh giật màn hình
        const activeCard = queueRef.current[0];
        if (hasCached && activeCard && !ratedWordIdsRef.current.has(activeCard.id)) {
          const rest = due.filter((w) => w.id !== activeCard.id);
          const mergedDue = [activeCard, ...rest].slice(0, SESSION_CAP);
          queueRef.current = mergedDue;
          setTotal(ratedWordIdsRef.current.size + mergedDue.length);
          void import('@/lib/offline/audio-cache')
            .then((m) => m.prefetchAudioWindow(mergedDue, 0, 4))
            .catch(() => {});
          return;
        }

        queueRef.current = [...due];
        setTotal(ratedWordIdsRef.current.size + due.length);
        setCurrent(due[0]);
        setupCard(due[0], ready.length >= 2 ? ready : due, sessionMode, customModes);
        trackFeatureEvent({
          feature: 'review',
          eventType: 'start',
          mode: sessionMode === 'custom' ? `custom:${customModes.join(',')}` : sessionMode,
          meta: { count: due.length, free: false },
        });
        void import('@/lib/offline/audio-cache')
          .then((m) => m.prefetchAudioWindow(due, 0, 4))
          .catch(() => {});
      } catch (err: unknown) {
        if (!cancelled && !hasCached) {
          const msg = err instanceof Error ? err.message : 'Unknown';
          console.error('[ReviewSession] load:', msg);
          toast.error('Lỗi tải phiên ôn.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classParam, sessionMode, customModesKey, freeParam]);

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (listenTimer.current) clearTimeout(listenTimer.current);
    if (feedbackLockTimer.current) clearTimeout(feedbackLockTimer.current);
    stopWordAudio();
  }, []);

  const goNext = useCallback((wasWrong: boolean) => {
    vocabLookupRef.current?.closeLookup();
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    advanceFn.current = null;
    // Chặn tiếng từ cũ lướt theo sau khi UI đã sang từ mới
    if (listenTimer.current) {
      clearTimeout(listenTimer.current);
      listenTimer.current = null;
    }
    if (feedbackLockTimer.current) {
      clearTimeout(feedbackLockTimer.current);
      feedbackLockTimer.current = null;
    }
    pendingSkipRef.current = false;
    stopWordAudio();

    const head = queueRef.current[0];
    const rest = queueRef.current.slice(1);
    if (wasWrong && head) rest.push(head);
    queueRef.current = rest;

    if (!wasWrong) setProgress((p) => Math.min(p + 1, total));

    if (rest.length === 0) {
      setDone(true);
      setCurrent(null);
      trackFeatureEvent({
        feature: 'review',
        eventType: 'complete',
        mode: sessionMode === 'custom' ? `custom:${customModes.join(',')}` : sessionMode,
        meta: { free: isFreeReview },
      });
      if (!isFreeReview) {
        invalidateWordSummaryCache();
      }
      return;
    }

    const next = rest[0];
    setCurrent(next);
    setupCard(next, pool.length >= 2 ? pool : rest, sessionMode, customModes);
    void import('@/lib/offline/audio-cache')
      .then((m) => m.prefetchAudioWindow(rest, 0, 4))
      .catch(() => {});
  }, [customModes, isFreeReview, pool, sessionMode, setupCard, total]);

  const finalize = useCallback(
    (isCorrect: boolean, isClose: boolean, quality: 0 | 3 | 4 | 5) => {
      // Guard ref — không dùng verdict state (stale closure / double-tap)
      if (!current || !userId || answeredRef.current) return;
      answeredRef.current = true;
      lastSubmitAtRef.current = Date.now();
      if (isCorrect || isClose) {
        ratedWordIdsRef.current.add(current.id);
      }

      // Phản hồi đúng/sai phải hiện ngay; lưu SRS chạy nền để độ trễ mạng
      // không làm chậm nhịp học hoặc giữ giao diện ở trạng thái chưa chấm.
      // Chỉ lưu FSRS khi KHÔNG ở chế độ Ôn tập tự do (Free Review) để bảo toàn thuật toán FSRS.
      if (!isFreeReview) {
        void saveSrsReview(current.id, quality, crypto.randomUUID(), userId ?? undefined).catch((error: unknown) => {
          const message = error instanceof Error ? error.message : 'Không lưu được lịch ôn';
          toast.error(message);
        });
      }

      const v: Verdict = isCorrect ? 'correct' : isClose ? 'close' : 'wrong';
      setVerdict(v);
      setCanSkip(false);
      setStats((s) => ({
        correct: s.correct + (isCorrect ? 1 : 0),
        close: s.close + (isClose && !isCorrect ? 1 : 0),
        wrong: s.wrong + (!isCorrect && !isClose ? 1 : 0),
      }));

      const advance = () => {
        if (advanceFn.current !== advance) return;
        goNext(!isCorrect && !isClose);
      };
      advanceFn.current = advance;

      // Mở skip sau lock — nếu user đã bấm Enter/Space trước đó thì advance ngay
      if (feedbackLockTimer.current) clearTimeout(feedbackLockTimer.current);
      feedbackLockTimer.current = setTimeout(() => {
        setCanSkip(true);
        feedbackLockTimer.current = null;
        if (pendingSkipRef.current) {
          pendingSkipRef.current = false;
          advanceFn.current?.();
        }
      }, FEEDBACK_LOCK_MS);

      // INCORRECT / ALMOST CORRECT:
      // Phát âm củng cố từ (cả đúng, gần đúng lẫn sai).
      // Bỏ hoàn toàn auto-next: dừng lại để người dùng xem lại kết quả và chủ động next bằng Enter/Space hoặc bấm nút "Tiếp theo".
      speak(current.word, 1.0);
      if (advanceTimer.current) {
        clearTimeout(advanceTimer.current);
        advanceTimer.current = null;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, userId, goNext],
  );

  const handleMcq = (choice: string, idx: number) => {
    if (answeredRef.current || !current) return;
    setSelected(choice);
    const cLower = choice.trim().toLowerCase();
    const ansLower = answer.trim().toLowerCase();
    const wordLower = current.word.trim().toLowerCase();
    const ok = cLower === ansLower || (itemMode === 'cloze_mcq' && cLower === wordLower);
    if (!ok) {
      setShakingIdx(idx);
      setTimeout(() => setShakingIdx(null), 500);
    }
    const quality = resultToQuality({
      correct: ok,
      itemMode,
      elapsedMs: Date.now() - startedAt.current,
    });
    finalize(ok, false, quality);
  };

  const handleTypeSubmit = () => {
    if (answeredRef.current || !current) return;
    const guess = input.trim();
    if (!guess) return;
    let { verdict: v, quality } = verdictAndQuality(
      guess,
      answer,
      itemMode,
      Date.now() - startedAt.current,
    );
    if (v !== 'correct' && itemMode === 'cloze_type' && current.word) {
      const alt = verdictAndQuality(
        guess,
        current.word,
        itemMode,
        Date.now() - startedAt.current,
      );
      if (alt.verdict === 'correct') {
        v = 'correct';
        quality = alt.quality;
      } else if (v === 'wrong' && alt.verdict === 'close') {
        v = 'close';
        quality = alt.quality;
      }
    }
    finalize(v === 'correct', v === 'close', quality);
  };

  const skipWait = () => {
    if (!answeredRef.current) return;
    // Khóa 350ms sau khi bấm kiểm tra để chống ăn phím Enter gửi bài làm next luôn
    if (Date.now() - lastSubmitAtRef.current < 220) return;
    if (!canSkip) {
      pendingSkipRef.current = true;
      return;
    }
    advanceFn.current?.();
  };

  const replayAudio = (rate = 1.0) => {
    if (current) speak(current.word, rate);
  };

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || isLoading || !current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('.exam-lookup-trigger, .exam-lookup-card')) return;
      if (answeredRef.current && !vocabLookupRef.current?.isOpen && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        skipWait();
        return;
      }
      if (answeredRef.current) return;

      if (['1', '2', '3', '4'].includes(e.key) && choices.length > 0) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < choices.length) handleMcq(choices[idx], idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, isLoading, current, choices, verdict, selected, canSkip]);

  const homeHref = classroomId ? `/student?class=${encodeURIComponent(classroomId)}` : '/student';
  const handleOpenModePopup = () => {
    if (studentCtx) {
      studentCtx.openReviewModal({ classroomId });
      return;
    }
    router.push(classroomId ? `/student?openReview=1&class=${encodeURIComponent(classroomId)}` : '/student?openReview=1');
  };
  const sessionTitle = sessionModeLabel(sessionMode, customModes);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-br from-indigo-50 via-white to-violet-50">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
        <p className="font-bold text-indigo-400">Đang chuẩn bị phiên {sessionTitle}…</p>
      </div>
    );
  }

  if (!current && !done) {
    return (
      <StudentShell
        title={sessionTitle}
        immersive
        hideMobileNav
        contentClassName="flex min-h-dvh items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-4"
      >
        <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl border border-slate-100 bg-white px-6 py-10 text-center shadow-xl">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 text-4xl shadow-sm border border-emerald-100">
            🎯
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900">Tất cả từ đã ôn tập đúng hạn!</h1>
            <p className="text-sm font-medium text-slate-600 leading-relaxed">
              Hiện tại bạn chưa có từ nào đến hạn cần ôn. Thuật toán FSRS tối ưu khoảng cách ghi nhớ bằng cách giãn thời gian — ôn tập trước hạn không bắt buộc theo FSRS và bạn đã hoàn thành tốt lịch trình hôm nay.
            </p>
          </div>

          {nextDueTime && formatNextDue(nextDueTime) ? (
            <div className="w-full rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs font-semibold text-indigo-900 flex items-center justify-center gap-2">
              <span>⏳</span>
              <span>Từ tiếp theo đến hạn: <strong>{formatNextDue(nextDueTime)}</strong></span>
            </div>
          ) : null}

          <div className="flex w-full flex-col gap-2.5 pt-2">
            <Button
              onClick={startFreeReview}
              disabled={isLoadingFree}
              className="h-12 w-full rounded-2xl bg-indigo-600 font-bold text-white shadow-md hover:bg-indigo-700 flex items-center justify-center gap-2 transition active:scale-[0.99]"
            >
              {isLoadingFree ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Đang nạp từ ôn tự do…</span>
                </>
              ) : (
                <>
                  <span>🔄 Ôn tập tự do (tất cả từ đã học)</span>
                </>
              )}
            </Button>
            <p className="text-[11px] font-medium text-slate-400">
              Ôn tự do giúp củng cố trí nhớ ngay mà không làm thay đổi lịch trình FSRS.
            </p>

            <div className="pt-2 flex flex-col gap-2 w-full">
              <Link href={homeHref} className="w-full">
                <Button variant="outline" className="h-11 w-full rounded-2xl font-bold border-slate-200 hover:bg-slate-50">
                  🏠 Về trang chủ
                </Button>
              </Link>
              <Button
                type="button"
                variant="ghost"
                onClick={handleOpenModePopup}
                className="h-10 w-full rounded-2xl font-semibold text-slate-500 hover:text-slate-800"
              >
                🎛️ Chọn dạng ôn khác
              </Button>
            </div>
          </div>
        </div>
      </StudentShell>
    );
  }

  if (done) {
    const answered = stats.correct + stats.close + stats.wrong;
    const acc = answered > 0 ? Math.round((stats.correct / answered) * 100) : 0;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-6 font-sans">
        <div className="text-7xl">{acc >= 80 ? '🦁' : acc >= 60 ? '🦊' : '🐼'}</div>
        <h1 className="text-3xl font-black text-slate-900">
          {isFreeReview ? 'Xong lượt ôn tự do!' : `Xong phiên ${sessionTitle}!`}
        </h1>
        <Card className="w-full max-w-sm rounded-3xl border border-slate-200 p-6 shadow-lg">
          <div className="mb-4 flex justify-between">
            <div>
              <div className="text-3xl font-black text-indigo-600">{acc}%</div>
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Accuracy</div>
            </div>
            <div className="text-right text-sm font-bold text-slate-600">
              <div className="text-emerald-600">✓ {stats.correct}</div>
              <div className="text-amber-600">≈ {stats.close}</div>
              <div className="text-rose-500">✗ {stats.wrong}</div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Button
              className="h-12 rounded-2xl bg-indigo-600 font-bold"
              onClick={() => {
                if (isFreeReview) {
                  void startFreeReview();
                } else {
                  window.location.reload();
                }
              }}
            >
              <ArrowRight className="mr-2 h-4 w-4" /> {isFreeReview ? 'Ôn tiếp lượt khác' : 'Ôn tiếp'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenModePopup}
              className="h-12 w-full rounded-2xl font-bold"
            >
              <SlidersHorizontal className="mr-2 h-4 w-4" /> Đổi dạng ôn
            </Button>
            <Link href={homeHref}>
              <Button variant="ghost" className="h-11 w-full rounded-2xl font-semibold text-slate-600">
                🏠 Về trang chủ
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const isListen = itemMode === 'listen_mcq' || itemMode === 'listen_type';
  const isType =
    itemMode === 'cloze_type' || itemMode === 'listen_type' || itemMode === 'type_vi_en';
  const isMcq = !isType;
  const showWordFront = itemMode === 'mcq_en_vi';
  const showTranslationFront = itemMode === 'mcq_vi_en' || itemMode === 'type_vi_en';

  return (
    <div className="flex h-[calc(100dvh-var(--safe-top,0px))] flex-col bg-gradient-to-br from-indigo-50 via-white to-violet-50 font-sans">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 px-3 pb-1 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          href={homeHref}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm"
          aria-label="Về trang chủ"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="rounded-full border-none bg-indigo-100 px-2 py-0 text-[10px] font-black text-indigo-700">
              {modeMeta.emoji} {modeMeta.vi}
            </Badge>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              {sessionTitle}
            </span>
            {isFreeReview && (
              <Badge variant="outline" className="rounded-full border-amber-300 bg-amber-50 px-2 py-0 text-[10px] font-black text-amber-700">
                🔄 Ôn tự do
              </Badge>
            )}
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${total > 0 ? (progress / total) * 100 : 0}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleOpenModePopup}
          className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-600 shadow-2xs hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
          title="Đổi dạng ôn tập"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Đổi dạng</span>
        </button>
        <span className="shrink-0 text-xs font-black text-slate-500">
          {progress}/{total}
        </span>
      </div>

      {/* Card */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-3 py-2">
        <Card className="flex w-full max-w-md min-h-0 max-h-full flex-col overflow-hidden rounded-3xl border border-slate-200 shadow-xl">
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5">
            {/* Prompt area */}
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              {isListen && (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-xs font-black uppercase tracking-widest text-indigo-500">
                    Nghe và {itemMode === 'listen_type' ? 'gõ' : 'chọn'} từ
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => replayAudio(1.0)}
                      className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 transition active:scale-95"
                      aria-label="Phát lại"
                    >
                      <Volume2 className="h-8 w-8" />
                    </button>
                    <button
                      type="button"
                      onClick={() => replayAudio(0.6)}
                      className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-200 bg-amber-50 text-amber-700 transition active:scale-95"
                      aria-label="Chậm"
                    >
                      <Snail className="h-7 w-7" />
                    </button>
                  </div>
                  {verdict !== null && current && (
                    <div className="mt-1 w-full max-w-xs space-y-2 text-center">
                      {/* Sau chọn đáp án: nghĩa EN + VI — không lộ trước khi trả lời */}
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                          EN
                        </p>
                        <p className="text-2xl font-black text-slate-900">
                          <ExamInteractiveText text={current.word} enabled as="span" inheritClassName />
                        </p>
                        {current.ipa && (
                          <p className="font-mono text-sm text-slate-400">{parseIpa(current.ipa)}</p>
                        )}
                      </div>
                      <div className="space-y-0.5 border-t border-slate-100 pt-2">
                        <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                          VI
                        </p>
                        <p className="text-base font-bold leading-snug text-slate-700">
                          {current.translation}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(itemMode === 'cloze_mcq' || itemMode === 'cloze_type') && (
                <div className="w-full space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-violet-500">
                    Điền vào chỗ trống
                  </p>
                  <InteractiveClozeText
                    text={clozeStem}
                    enabled
                    as="p"
                    className="text-lg font-bold leading-relaxed text-slate-800 sm:text-xl"
                    renderBlank={() => (
                      <span
                        className={`mx-0.5 inline-block min-w-[3rem] rounded-lg border-b-2 px-1 text-center ${
                          verdict === 'correct'
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                            : verdict === 'close'
                              ? 'border-amber-400 bg-amber-50 text-amber-700'
                              : verdict === 'wrong'
                                ? 'border-rose-400 bg-rose-50 text-rose-600'
                                : 'border-indigo-300 bg-indigo-50 text-indigo-400 select-none'
                        }`}
                      >
                        {verdict !== null ? (
                          <ExamInteractiveText text={answer} enabled as="span" inheritClassName />
                        ) : (
                          '___'
                        )}
                      </span>
                    )}
                  />
                  {/* Cloze: không hiện gợi ý/VI — lộ đáp án */}
                </div>
              )}

              {showTranslationFront && (
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                    Nghĩa → {isType ? 'gõ' : 'chọn'} từ tiếng Anh
                  </p>
                  <p className="text-2xl font-black text-slate-900 sm:text-3xl">
                    {current?.translation}
                  </p>
                  {current?.pos && (
                    <Badge variant="outline" className="text-[10px] font-bold uppercase">
                      {current.pos}
                    </Badge>
                  )}
                </div>
              )}

              {showWordFront && (
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                    Từ → chọn nghĩa
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <p className="text-3xl font-black text-slate-900">
                      <ExamInteractiveText
                        text={current?.word}
                        enabled={verdict !== null}
                        as="span"
                        inheritClassName
                      />
                    </p>
                    <button
                      type="button"
                      onClick={() => current && speak(current.word, 1.0)}
                      className="rounded-lg bg-indigo-100 p-2 text-indigo-600"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  {current?.ipa && (
                    <p className="font-mono text-sm text-slate-400">{parseIpa(current.ipa)}</p>
                  )}
                </div>
              )}
            </div>

            {/* Feedback banner */}
            {verdict !== null && (
              <div
                className={`flex flex-col items-center gap-1.5 rounded-2xl px-3 py-2.5 text-center text-sm font-bold border transition-all ${
                  verdict === 'correct'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : verdict === 'close'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <span className="text-base font-black">
                    {verdict === 'correct' && '✓ Chính xác!'}
                    {verdict === 'close' && `≈ Gần đúng — đáp án: ${answer}`}
                    {verdict === 'wrong' && `✗ Sai — đáp án: ${answer}`}
                  </span>
                  {current && (
                    <button
                      type="button"
                      onClick={() => speak(current.word, 1.0)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-current shadow-xs transition hover:scale-105 active:scale-95"
                      title="Phát âm từ đúng"
                    >
                      <Volume2 className="h-4 w-4 text-emerald-600" />
                    </button>
                  )}
                </div>

                {/* Từ vựng + IPA + Nghĩa Tiếng Việt của từ */}
                {current && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs sm:text-sm">
                    <ExamInteractiveText
                      text={current.word}
                      enabled
                      as="span"
                      inheritClassName
                      className="font-black text-slate-900"
                    />
                    {current.pos && (
                      <span className="rounded bg-slate-200/60 px-1 py-0.2 text-[10px] font-bold text-slate-600">
                        {current.pos}
                      </span>
                    )}
                    {current.ipa && (
                      <span className="font-mono text-xs text-slate-500">{parseIpa(current.ipa)}</span>
                    )}
                    <span className="text-slate-300">•</span>
                    <span className="font-bold text-indigo-700">{current.translation}</span>
                  </div>
                )}

                {/* Câu ví dụ ngữ cảnh + Audio + Sub + Chạm tra từ */}
                {current?.example && (
                  <div className="mt-2 w-full border-t border-slate-200/60 pt-2 text-left">
                    <ExampleWithSub
                      example={current.example}
                      exampleVi={current.example_vi}
                      defaultShowVi
                      autoTranslateIfMissing
                      showSlowAudio
                      enClassName="text-xs font-medium italic text-slate-700 dark:text-slate-300 leading-snug sm:text-sm"
                      viClassName="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400 not-italic leading-snug"
                    />
                  </div>
                )}

                {((current?.familyWords && current.familyWords.length > 0) || current?.teacherNote) && (
                  <div className="mt-1.5 w-full rounded-xl border border-sky-200/80 bg-white/80 p-2 text-left">
                    <p className="mb-1 text-[9px] font-black uppercase tracking-wider text-sky-700">
                      Họ từ tham khảo (không kiểm tra)
                    </p>
                    {current.familyWords && current.familyWords.length > 0 && (
                      <div className="space-y-0.5 text-[11px] leading-snug text-slate-700">
                        {current.familyWords.slice(0, 3).map((fw, idx) => (
                          <div key={idx}>
                            <strong className="font-bold text-sky-900">
                              <ExamInteractiveText text={fw.word} enabled as="span" inheritClassName />
                            </strong>
                            {fw.pos && <span className="ml-1 italic text-slate-500">({fw.pos})</span>}
                            {fw.meaning && <span className="text-slate-600">: {fw.meaning}</span>}
                          </div>
                        ))}
                        {current.familyWords.length > 3 && (
                          <p className="text-[10px] text-sky-700">
                            +{current.familyWords.length - 3} họ từ khác
                          </p>
                        )}
                      </div>
                    )}
                    {current.teacherNote && (
                      <p className="mt-1 border-t border-sky-200/70 pt-1 text-[11px] font-medium leading-snug text-slate-600 whitespace-pre-line">
                        {current.teacherNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* MCQ choices */}
            {isMcq && choices.length > 0 && (
              <div className="grid shrink-0 gap-2">
                {choices.map((c, idx) => {
                  const isSel = selected === c;
                  const cLower = c.trim().toLowerCase();
                  const ansLower = answer.trim().toLowerCase();
                  const wordLower = current?.word.trim().toLowerCase();
                  const isAns = cLower === ansLower || (itemMode === 'cloze_mcq' && wordLower ? cLower === wordLower : false);
                  let cls =
                    'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50 text-slate-800';
                  if (verdict !== null) {
                    if (isAns) cls = 'border-emerald-400 bg-emerald-50 text-emerald-800';
                    else if (isSel) cls = 'border-rose-300 bg-rose-50 text-rose-700';
                    else cls = 'border-slate-100 bg-slate-50 text-slate-400';
                  } else if (isSel) {
                    cls = 'border-indigo-400 bg-indigo-50 text-indigo-800';
                  }
                  const isEnglishChoices = itemMode !== 'mcq_en_vi';
                  const canLookupChoice =
                    verdict !== null && isEnglishChoices && !/^\(option \d+\)$/i.test(c.trim());

                  return (
                    <div
                      key={`${c}-${idx}`}
                      role="button"
                      tabIndex={verdict !== null ? -1 : 0}
                      aria-disabled={verdict !== null}
                      onClick={(e) => {
                        if (verdict !== null) return;
                        if ((e.target as HTMLElement)?.closest?.('.exam-lookup-trigger, .exam-lookup-card')) {
                          return;
                        }
                        handleMcq(c, idx);
                      }}
                      onKeyDown={(e) => {
                        if (verdict !== null) return;
                        if ((e.target as HTMLElement)?.closest?.('.exam-lookup-trigger, .exam-lookup-card')) {
                          return;
                        }
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleMcq(c, idx);
                        }
                      }}
                      className={`flex h-12 items-center gap-2 rounded-xl border-2 px-3 text-left text-sm font-bold transition sm:h-14 sm:text-base ${
                        verdict === null ? 'cursor-pointer active:scale-[0.99] select-none' : 'select-text'
                      } ${cls} ${shakingIdx === idx ? 'animate-shake' : ''}`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-black text-slate-500">
                        {idx + 1}
                      </span>
                      <span className="line-clamp-2">
                        {isEnglishChoices ? (
                          <ExamInteractiveText
                            text={c}
                            enabled={canLookupChoice}
                            as="span"
                            inheritClassName
                          />
                        ) : (
                          c
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Type input */}
            {isType && (
              <div className="shrink-0 space-y-2">
                <input
                  ref={inputRef}
                  type="text"
                  autoFocus={canAutoFocus()}
                  value={input}
                  readOnly={verdict !== null}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (answeredRef.current && vocabLookupRef.current?.isOpen) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (answeredRef.current) {
                        skipWait();
                      } else {
                        handleTypeSubmit();
                      }
                    }
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  placeholder={isListen ? 'Gõ từ bạn nghe…' : 'Gõ từ tiếng Anh…'}
                  className={`h-12 w-full rounded-xl border-2 px-3 text-center text-lg font-bold focus:outline-none sm:h-14 ${
                    verdict === 'correct'
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                      : verdict === 'close'
                        ? 'border-amber-400 bg-amber-50 text-amber-700'
                        : verdict === 'wrong'
                          ? 'border-rose-400 bg-rose-50 text-rose-600'
                          : 'border-slate-200 bg-slate-50 focus:border-indigo-500'
                  }`}
                />
                {verdict === null ? (
                  <Button
                    onClick={handleTypeSubmit}
                    className="h-11 w-full rounded-xl bg-indigo-600 text-sm font-bold hover:bg-indigo-700"
                  >
                    Kiểm tra
                  </Button>
                ) : (
                  <Button
                    onClick={skipWait}
                    variant="outline"
                    className="h-11 w-full rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <span>Tiếp theo</span>
                    <span className="text-xs font-normal text-muted-foreground">(Enter ↵)</span>
                    <span>→</span>
                  </Button>
                )}
              </div>
            )}

            {isMcq && verdict !== null && (
              <Button
                onClick={skipWait}
                variant="outline"
                className="h-11 w-full shrink-0 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
              >
                <span>Tiếp theo</span>
                <span className="text-xs font-normal text-muted-foreground">(Enter ↵)</span>
                <span>→</span>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ReviewSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      }
    >
      <SessionContent />
    </Suspense>
  );
}
