'use client';

/**
 * Luyện đọc gói từ (kiểu codemix):
 * chọn từ theo mức nhớ (yếu / đang học / vững) → chủ đề → cấp độ → Gen AI.
 * URL: /practice/pack-reading
 */

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Crown,
  Library,
  Loader2,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { usePlan } from '@/hooks/usePlan';
import { FREE_PACK_READING_DAILY_LIMIT } from '@/lib/entitlement';
import { StudentShell } from '@/components/student/StudentShell';
import { useStudentContext } from '@/components/student/StudentProvider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';
import { InteractiveClozeText, InteractiveFormattedText } from '@/components/vocab';
import { PACK_THEMES, type PackTheme } from '@/lib/pack-themes';
import {
  PACK_READING_LEVELS,
  DEFAULT_PACK_READING_LEVEL_ID,
  type PackReadingLevel,
} from '@/lib/pack-levels';
import {
  PACK_PASSAGE_MAX_WORDS,
  PACK_PASSAGE_MIN_WORDS,
} from '@/lib/pack-passage-constants';

interface PoolWord {
  id?: string;
  word: string;
  translation: string;
  pos?: string;
  review_count: number;
  srsLevel: number;
  stability: number;
  isDue: boolean;
  mastery: number;
  bucket: MemoryBucket;
  /** Lần đúng quiz nhớ nhanh (localStorage, cùng key verb-drill) */
  quizHits?: number;
}

/** Mức ghi nhớ FSRS — không dùng ngày lưu */
type MemoryBucket = 'weak' | 'learning' | 'solid';

/** Cùng key với quiz / đặt câu */
const QUIZ_CORRECT_LS_KEY = 'verb-drill-correct-v1';
const MAX_LEARNED_POOL = 200;

function loadQuizHitsMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(QUIZ_CORRECT_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const n = typeof v === 'number' ? v : Number(v);
      if (k && Number.isFinite(n) && n > 0) out[k.toLowerCase()] = Math.floor(n);
    }
    return out;
  } catch {
    return {};
  }
}

function quizHitsLabel(n: number): string {
  if (n <= 0) return '';
  if (n > 3) return '>3';
  return String(n);
}

export const STARTER_WORD_PACKS = [
  {
    id: 'starter-work',
    name: 'Công sở & Đàm phán',
    icon: '💼',
    desc: 'Luyện đọc các tình huống dự án, họp hành và thương thảo',
    words: [
      { word: 'negotiate', translation: 'đàm phán, thương lượng' },
      { word: 'deadline', translation: 'hạn chót hoàn thành' },
      { word: 'collaborate', translation: 'hợp tác, phối hợp' },
      { word: 'proposal', translation: 'đề xuất, phương án' },
      { word: 'efficient', translation: 'hiệu quả, năng suất' },
      { word: 'feedback', translation: 'ý kiến phản hồi' },
      { word: 'presentation', translation: 'bài thuyết trình' },
      { word: 'schedule', translation: 'lịch trình, thời gian biểu' },
    ],
  },
  {
    id: 'starter-travel',
    name: 'Du lịch & Khám phá',
    icon: '✈️',
    desc: 'Hành trình trải nghiệm, văn hóa ẩm thực và điểm đến',
    words: [
      { word: 'destination', translation: 'điểm đến du lịch' },
      { word: 'itinerary', translation: 'lịch trình chuyến đi' },
      { word: 'hospitality', translation: 'lòng hiếu khách' },
      { word: 'scenery', translation: 'phong cảnh thiên nhiên' },
      { word: 'reservation', translation: 'đặt chỗ trước' },
      { word: 'adventure', translation: 'chuyến phiêu lưu' },
      { word: 'memorable', translation: 'đáng nhớ, ấn tượng' },
      { word: 'explore', translation: 'khám phá vùng đất mới' },
    ],
  },
  {
    id: 'starter-environment',
    name: 'Môi trường & Khoa học',
    icon: '🌍',
    desc: 'Các chủ đề sinh thái, biến đổi khí hậu và phát triển bền vững',
    words: [
      { word: 'ecosystem', translation: 'hệ sinh thái' },
      { word: 'sustainable', translation: 'bền vững, lâu dài' },
      { word: 'renewable', translation: 'có thể tái tạo' },
      { word: 'biodiversity', translation: 'đa dạng sinh học' },
      { word: 'pollution', translation: 'ô nhiễm môi trường' },
      { word: 'conservation', translation: 'sự bảo tồn thiên nhiên' },
      { word: 'carbon', translation: 'khí thải các-bon' },
      { word: 'climate', translation: 'khí hậu toàn cầu' },
    ],
  },
  {
    id: 'starter-daily',
    name: 'Đời sống & Giao tiếp',
    icon: '☕',
    desc: 'Các tình huống ứng xử, thói quen và tương tác thường nhật',
    words: [
      { word: 'appreciate', translation: 'trân trọng, đánh giá cao' },
      { word: 'convenient', translation: 'thuận tiện, tiện lợi' },
      { word: 'habit', translation: 'thói quen hàng ngày' },
      { word: 'routine', translation: 'nếp sinh hoạt thường nhật' },
      { word: 'polite', translation: 'lịch sự, nhã nhặn' },
      { word: 'encounter', translation: 'bắt gặp, tình cờ gặp' },
      { word: 'recommend', translation: 'khuyên dùng, giới thiệu' },
      { word: 'confidence', translation: 'sự tự tin' },
    ],
  },
];

interface PassageQuestion {
  q: string;
  options: string[];
  answer: string;
  explain: string;
}

interface PassageData {
  title: string;
  passage: string;
  passagePlain: string;
  level: string;
  themeId?: string;
  themeLabelVi?: string;
  readingLevelId?: string;
  readingLevelLabelVi?: string;
  wordCount: number;
  usedWords: string[];
  missingWords: string[];
  coverage: number;
  questions: PassageQuestion[];
  cloze: {
    text: string;
    blanks: { id: number; answer: string; options: string[] }[];
  };
  meta: { attempts: number; providerNote: string };
}

type Step = 1 | 2 | 3;
type ResultTab = 'passage' | 'cloze';

const BUCKET_META: Record<MemoryBucket, { label: string }> = {
  weak: { label: 'Yếu' },
  learning: { label: 'Đang nhớ' },
  solid: { label: 'Vững' },
};

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function wordKey(w: PoolWord): string {
  return w.id || normalize(w.word);
}

/**
 * Chỉ gọi cho từ đã học (review_count > 0).
 * weak: đến hạn | L1–2 | stability thấp · solid: L5–6 · learning: còn lại
 */
function bucketForMemory(w: {
  review_count: number;
  srsLevel: number;
  stability: number;
  isDue: boolean;
}): MemoryBucket {
  if (w.isDue || w.srsLevel <= 2 || w.stability < 1.5) {
    return 'weak';
  }
  if (w.srsLevel >= 5) return 'solid';
  return 'learning';
}

/** Parse JSON an toàn — server đôi khi trả plain text "An error occurred…" */
async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 180);
    throw new Error(
      snippet
        ? `Lỗi server (${res.status}): ${snippet}`
        : `Lỗi server HTTP ${res.status} (không có JSON)`,
    );
  }
}

function PackReadingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentCtx = useStudentContext();

  // Tự động chuyển hướng sang Thư viện bài đọc chuẩn hóa
  useEffect(() => {
    router.replace('/practice/reading-library');
  }, [router]);
  const paramPackId = searchParams.get('packId');
  const paramWords = searchParams.get('words');
  const paramTheme = searchParams.get('themeId');

  const { isPaid, plan: _plan, loading: planLoading } = usePlan();
  const [step, setStep] = useState<Step>(1);
  const [pool, setPool] = useState<PoolWord[]>([]);
  const [poolSource, setPoolSource] = useState<'mine' | 'empty'>('empty');
  const [poolLoading, setPoolLoading] = useState(true);
  const [bucket, setBucket] = useState<MemoryBucket>('weak');
  const [query, setQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const [themeId, setThemeId] = useState<string | null>(null);
  const [readingLevelId, setReadingLevelId] = useState<string>(DEFAULT_PACK_READING_LEVEL_ID);

  const [passage, setPassage] = useState<PassageData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<{
    remaining: number | null;
    limit: number | null;
    isPro: boolean;
    provider?: string;
  } | null>(null);

  const [resultTab, setResultTab] = useState<ResultTab>('passage');
  const [qAnswers, setQAnswers] = useState<Record<number, string>>({});
  const [qRevealed, setQRevealed] = useState(false);
  const [clozeAnswers, setClozeAnswers] = useState<Record<number, string>>({});
  const [clozeRevealed, setClozeRevealed] = useState(false);

  // Tự động nhận dạng từ vựng từ URL query (packId / words / themeId)
  useEffect(() => {
    let cancelled = false;
    const initWords = async () => {
      let wordList: string[] = [];
      if (paramWords) {
        wordList = paramWords.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (paramPackId) {
        try {
          const { resolvePack } = await import('@/lib/vocab-catalog');
          const resolved = resolvePack(paramPackId);
          if (resolved && resolved.words) {
            wordList = resolved.words;
          }
        } catch (e) {
          console.error('Failed to resolve pack:', e);
        }
      }

      if (cancelled || wordList.length === 0) return;

      const customPool: PoolWord[] = wordList.map((w, idx) => ({
        id: `custom-${idx}`,
        word: w,
        translation: w,
        review_count: 1,
        srsLevel: 1,
        stability: 1,
        isDue: false,
        mastery: 50,
        bucket: 'weak',
      }));

      setPool((prev) => {
        const existingKeys = new Set(prev.map((p) => normalize(p.word)));
        const newItems = customPool.filter((p) => !existingKeys.has(normalize(p.word)));
        return [...prev, ...newItems];
      });

      setSelectedKeys(new Set(wordList.map((w) => normalize(w))));
      setStep(2); // Tự động nhảy sang Bước 2 (Chọn chủ đề bài đọc)
      setPoolSource('mine');

      if (paramTheme) {
        setThemeId(paramTheme);
      }
    };

    void initWords();
    return () => { cancelled = true; };
  }, [paramPackId, paramWords, paramTheme]);

  const applyStarterPack = useCallback((pack: (typeof STARTER_WORD_PACKS)[0]) => {
    const customPool: PoolWord[] = pack.words.map((w, idx) => ({
      id: `starter-${pack.id}-${idx}`,
      word: w.word,
      translation: w.translation,
      review_count: 1,
      srsLevel: 1,
      stability: 1,
      isDue: false,
      mastery: 50,
      bucket: 'learning' as MemoryBucket,
    }));

    setPool(customPool);
    setPoolSource('mine');
    setSelectedKeys(new Set(pack.words.map((w) => normalize(w.word))));
    setBucket('learning');
    setStep(2);
    setError(null);
  }, []);

  // Load từ vựng của user (hỗ trợ cả từ có SRS và từ mới thêm) + lần đúng quiz
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, 6000); // 6s timeout max, never hang indefinitely

    (async () => {
      setPoolLoading(true);
      try {
        const quizMap = loadQuizHitsMap();
        const mapped: PoolWord[] = [];
        const seen = new Set<string>();

        // Query /api/words với noCount=1 để tránh count exact đè DB
        const res = await authFetch('/api/words?limit=50&offset=0&noCount=1', {
          signal: controller.signal,
        });

        let json: {
          success?: boolean;
          data?: Array<{
            id?: string;
            word?: string;
            translation?: string;
            pos?: string;
            isDue?: boolean;
            srsLevel?: number;
            mastery?: number;
            reviewCount?: number;
            srs?: {
              stability?: number;
              review_count?: number;
              last_reviewed_at?: string | null;
            } | null;
          }>;
        };

        try {
          json = (await readJsonSafe(res)) as typeof json;
        } catch {
          json = {};
        }

        if (json.success && Array.isArray(json.data)) {
          for (const w of json.data) {
            const word = (w.word || '').trim();
            if (!word || word.length > 50) continue;
            const key = normalize(word);
            if (seen.has(key)) continue;
            seen.add(key);
            const vi = (w.translation || '').trim();
            if (!vi || vi.includes('failed') || vi.includes('Analyzing') || vi.includes('⏳')) {
              continue;
            }
            const review_count = w.srs?.review_count ?? w.reviewCount ?? 0;
            const stability = Number(w.srs?.stability ?? 0);
            const srsLevel = Number(w.srsLevel ?? 1);
            const isDue = Boolean(w.isDue);
            const mastery = Number(w.mastery ?? 0);
            const mem = { review_count, srsLevel, stability, isDue };
            const quizHits = quizMap[key] ?? 0;
            // Cho phép cả từ review_count === 0 xếp vào 'learning'
            const b: MemoryBucket = review_count > 0 ? bucketForMemory(mem) : 'learning';
            mapped.push({
              id: w.id,
              word,
              translation: vi,
              pos: w.pos,
              review_count,
              srsLevel,
              stability,
              isDue,
              mastery: mastery > 0 ? mastery : 30,
              quizHits,
              bucket: b,
            });
            if (mapped.length >= MAX_LEARNED_POOL) break;
          }
        }

        if (cancelled) return;

        if (mapped.length > 0) {
          setPool(mapped);
          setPoolSource('mine');
          // Ưu tiên nhóm yếu hoặc đang học
          const order: MemoryBucket[] = ['weak', 'learning', 'solid'];
          let startBucket: MemoryBucket = 'weak';
          for (const b of order) {
            if (mapped.filter((w) => w.bucket === b).length >= PACK_PASSAGE_MIN_WORDS) {
              startBucket = b;
              break;
            }
            if (mapped.filter((w) => w.bucket === b).length > 0) startBucket = b;
          }
          setBucket(startBucket);
          setSelectedKeys(new Set());
        } else {
          setPool([]);
          setPoolSource('empty');
          setSelectedKeys(new Set());
        }
      } catch {
        if (!cancelled) {
          setPool([]);
          setPoolSource('empty');
        }
      } finally {
        clearTimeout(timer);
        setPoolLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  const countsByBucket = useMemo(() => {
    const c: Record<MemoryBucket, number> = { weak: 0, learning: 0, solid: 0 };
    for (const w of pool) c[w.bucket]++;
    return c;
  }, [pool]);

  const filteredPool = useMemo(() => {
    const q = normalize(query);
    return pool.filter((w) => {
      if (w.bucket !== bucket) return false;
      if (!q) return true;
      return (
        normalize(w.word).includes(q) ||
        normalize(w.translation).includes(q) ||
        (!!w.pos && normalize(w.pos).includes(q))
      );
    });
  }, [pool, bucket, query]);

  const selected = useMemo(() => {
    const map = new Map(pool.map((w) => [wordKey(w), w]));
    return [...selectedKeys]
      .map((k) => map.get(k))
      .filter((w): w is PoolWord => !!w);
  }, [pool, selectedKeys]);

  const selectedCount = selected.length;
  const wordsOk =
    selectedCount >= PACK_PASSAGE_MIN_WORDS && selectedCount <= PACK_PASSAGE_MAX_WORDS;

  const selectedTheme: PackTheme | null = useMemo(
    () => PACK_THEMES.find((t) => t.id === themeId) ?? null,
    [themeId],
  );

  const _selectedLevel: PackReadingLevel | null = useMemo(
    () => PACK_READING_LEVELS.find((l) => l.id === readingLevelId) ?? null,
    [readingLevelId],
  );

  const canGoTheme = wordsOk;
  const canGen = wordsOk && !!themeId && !!readingLevelId && !loading;

  const toggleWord = useCallback((w: PoolWord) => {
    const k = wordKey(w);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else {
        if (next.size >= PACK_PASSAGE_MAX_WORDS) return prev;
        next.add(k);
      }
      return next;
    });
    setPassage(null);
  }, []);

  /** Ngẫu nhiên n từ trong nhóm bucket hiện tại (giống đặt câu) */
  const pickRandom = useCallback(
    (n: number) => {
      const list = pool.filter((w) => w.bucket === bucket);
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      const take = Math.min(n, PACK_PASSAGE_MAX_WORDS, shuffled.length);
      setSelectedKeys(new Set(shuffled.slice(0, take).map(wordKey)));
      setQuery('');
      setPassage(null);
      setError(null);
    },
    [pool, bucket],
  );

  const clearSelection = useCallback(() => {
    setSelectedKeys(new Set());
    setPassage(null);
  }, []);

  const switchBucket = useCallback((b: MemoryBucket) => {
    setBucket(b);
    setQuery('');
    // Giữ selection xuyên bucket; không auto-fill nhóm mới
    setPassage(null);
  }, []);

  const genPassage = useCallback(async () => {
    if (!themeId) {
      setError('Chọn chủ đề trước khi Gen AI.');
      return;
    }
    if (!readingLevelId) {
      setError('Chọn cấp độ bài đọc trước khi Gen AI.');
      return;
    }
    if (!wordsOk) {
      setError(`Chọn ${PACK_PASSAGE_MIN_WORDS}–${PACK_PASSAGE_MAX_WORDS} từ.`);
      return;
    }
    setLoading(true);
    setError(null);
    setQuotaBlocked(false);
    setPassage(null);
    setQAnswers({});
    setQRevealed(false);
    setClozeAnswers({});
    setClozeRevealed(false);
    setResultTab('passage');
    try {
      const words = selected.map((w) => ({
        word: w.word,
        translation: w.translation,
        pos: w.pos,
      }));
      const res = await authFetch('/api/practice/pack-passage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeId,
          readingLevelId,
          words,
          title: selectedTheme?.labelEn ?? 'My pack',
        }),
      });
      const json = await readJsonSafe(res);
      const q = json.quota as
        | {
            remaining?: number | null;
            limit?: number | null;
            isPro?: boolean;
            provider?: string;
          }
        | undefined;
      if (q) {
        setQuotaInfo({
          remaining: q.remaining ?? null,
          limit: q.limit ?? null,
          isPro: Boolean(q.isPro),
          provider: q.provider,
        });
      }

      if (json.error === 'PACK_READING_DAILY_LIMIT' || res.status === 403) {
        setQuotaBlocked(true);
        throw new Error(
          typeof json.message === 'string'
            ? json.message
            : `Free hết ${FREE_PACK_READING_DAILY_LIMIT} lượt/ngày. Nâng Pro để Gen nhanh không giới hạn.`,
        );
      }
      if (!json.success || !json.data) {
        throw new Error(
          typeof json.error === 'string' ? json.error : 'Gen thất bại',
        );
      }
      setPassage(json.data as PassageData);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [themeId, readingLevelId, wordsOk, selected, selectedTheme]);

  const qScore = useMemo(() => {
    if (!passage || !qRevealed) return null;
    let ok = 0;
    passage.questions.forEach((q, i) => {
      if ((qAnswers[i] || '').trim() === q.answer.trim()) ok++;
    });
    return { ok, total: passage.questions.length };
  }, [passage, qAnswers, qRevealed]);

  const clozeScore = useMemo(() => {
    if (!passage || !clozeRevealed) return null;
    let ok = 0;
    passage.cloze.blanks.forEach((b) => {
      if ((clozeAnswers[b.id] || '').toLowerCase() === b.answer.toLowerCase()) ok++;
    });
    return { ok, total: passage.cloze.blanks.length };
  }, [passage, clozeAnswers, clozeRevealed]);

  return (
    <StudentShell title="Luyện đọc">
      <div className="mx-auto max-w-2xl space-y-2.5 px-3 py-3 pb-24 sm:px-4">
        {/* Header gọn */}
        <div className="flex items-center gap-2">
          <Link
            href="/practice"
            onClick={(e) => {
              if (studentCtx) {
                e.preventDefault();
                studentCtx.openActionModal('practice');
              }
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-white text-slate-600"
            aria-label="Về Sử dụng từ"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="text-base font-black text-slate-900">Luyện đọc</h1>
              {!planLoading && (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${
                    isPaid
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  {isPaid ? (
                    <>
                      <Zap className="h-2.5 w-2.5" /> Pro
                    </>
                  ) : (
                    <>
                      Free {FREE_PACK_READING_DAILY_LIMIT}/ngày
                      {quotaInfo?.remaining != null
                        ? ` · ${quotaInfo.remaining}`
                        : ''}
                    </>
                  )}
                </span>
              )}
              {!planLoading && !isPaid && (
                <Link
                  href="/upgrade?from=pack_reading"
                  className="inline-flex items-center gap-0.5 rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                >
                  <Crown className="h-2.5 w-2.5" /> Pro
                </Link>
              )}
            </div>
          </div>
          <BookOpen className="h-5 w-5 shrink-0 text-teal-600" />
        </div>

        {/* Sub-nav switcher: Pack Reading vs Reading Library */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-bold">
          <span className="flex-1 py-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-2xs flex items-center justify-center gap-1.5 text-center">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Luyện đọc theo từ (AI)</span>
          </span>
          <Link
            href="/practice/reading-library"
            className="flex-1 py-1.5 px-3 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 flex items-center justify-center gap-1.5 text-center transition-colors"
          >
            <Library className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Thư viện 588 bài đọc</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-extrabold">
              Mới
            </span>
          </Link>
        </div>

        {/* Reading Library highlight callout */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/40">
          <div className="space-y-0.5 min-w-0">
            <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Library className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Kho bài đọc đa dạng A1–C2 có sẵn</span>
            </div>
            <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
              588 bài đọc VSTEP, TOEIC, VOA & OpenStax kèm trắc nghiệm, đục lỗ, podcast & sơ đồ tư duy.
            </p>
          </div>
          <Link
            href="/practice/reading-library"
            className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition shadow-2xs"
          >
            <span>Khám phá ngay</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Stepper: bar + label 1 dòng */}
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 gap-1">
            {([1, 2, 3] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (s === 1) setStep(1);
                  if (s === 2 && canGoTheme) setStep(2);
                  if (s === 3 && passage) setStep(3);
                }}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  step >= s ? 'bg-teal-500' : 'bg-slate-200'
                }`}
                aria-label={`Bước ${s}`}
              />
            ))}
          </div>
          <span className="shrink-0 text-[10px] font-bold text-slate-500">
            {step === 1 && '1. Chọn từ'}
            {step === 2 && '2. Chủ đề'}
            {step === 3 && '3. Đọc'}
          </span>
        </div>

        {error && (
          <div className="space-y-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-800">
            <p className="font-semibold">{error}</p>
            {quotaBlocked && (
              <Link
                href="/upgrade?from=pack_reading"
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <Crown className="h-3 w-3" /> Nâng Pro
              </Link>
            )}
          </div>
        )}

        {/* ── Step 1: pick ── */}
        {step === 1 && (
          <div className="space-y-2.5 rounded-xl border border-teal-100 bg-white p-2.5 shadow-sm">
            {poolLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Đang tải…
              </div>
            ) : poolSource === 'empty' ? (
              <div className="space-y-3 p-1">
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-bold">Bạn chưa có từ vựng nào trong danh sách học.</p>
                  <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                    Hãy chọn một bộ từ gợi ý bên dưới để AI tạo bài đọc ngay, hoặc{' '}
                    <Link href="/practice/reading-library" className="font-bold underline text-emerald-700 dark:text-emerald-400">
                      khám phá Thư viện 588 bài đọc có sẵn
                    </Link>.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                      <span>Chọn nhanh gói từ theo chủ đề:</span>
                    </span>
                    <span className="text-[10px] text-slate-500 font-normal">Click để luyện ngay</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {STARTER_WORD_PACKS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => applyStarterPack(sp)}
                        className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-800 dark:hover:border-teal-600 dark:hover:bg-teal-950/20 bg-card transition space-y-1.5 group cursor-pointer shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground group-hover:text-teal-700 dark:group-hover:text-teal-400 flex items-center gap-1.5">
                            <span>{sp.icon}</span>
                            <span>{sp.name}</span>
                          </span>
                          <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400 font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                            8 từ <ArrowRight className="h-2.5 w-2.5" />
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">{sp.desc}</p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {sp.words.slice(0, 4).map((w) => (
                            <span key={w.word} className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono text-muted-foreground">
                              {w.word}
                            </span>
                          ))}
                          <span className="text-[10px] text-muted-foreground/60 self-center">+4 từ</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Đường dễ */}
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-2.5 py-2.5">
                  <p className="text-[12px] font-black text-teal-950">Bắt đầu nhanh</p>
                  <p className="mt-0.5 text-[11px] text-teal-800/80">
                    Chỉ từ đã học · gợi ý {Math.min(8, PACK_PASSAGE_MAX_WORDS)} từ yếu → chủ đề →
                    đọc.
                  </p>
                  <button
                    type="button"
                    className="mt-2 w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
                    onClick={() => {
                      const order: MemoryBucket[] = ['weak', 'learning', 'solid'];
                      let b: MemoryBucket = 'weak';
                      for (const x of order) {
                        if (countsByBucket[x] >= PACK_PASSAGE_MIN_WORDS) {
                          b = x;
                          break;
                        }
                      }
                      setBucket(b);
                      const list = pool.filter((w) => w.bucket === b);
                      const take = Math.min(8, PACK_PASSAGE_MAX_WORDS, list.length);
                      setSelectedKeys(new Set(list.slice(0, take).map(wordKey)));
                      setQuery('');
                      setError(null);
                      if (take >= PACK_PASSAGE_MIN_WORDS) setStep(2);
                    }}
                  >
                    Gợi ý {Math.min(8, PACK_PASSAGE_MAX_WORDS)} từ →
                  </button>
                </div>

                <details className="group rounded-xl border border-slate-200 bg-white open:shadow-sm">
                  <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-bold text-slate-600 marker:content-none [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex w-full items-center justify-between">
                      Tự chọn từ
                      <span className="text-[10px] font-semibold text-slate-400 group-open:hidden">
                        mở
                      </span>
                      <span className="hidden text-[10px] font-semibold text-slate-400 group-open:inline">
                        đóng
                      </span>
                    </span>
                  </summary>
                  <div className="space-y-2 border-t border-slate-100 px-2.5 pb-2.5 pt-2">
                    <div className="grid grid-cols-3 gap-1">
                      {(['weak', 'learning', 'solid'] as MemoryBucket[]).map((b) => {
                        const on = bucket === b;
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => switchBucket(b)}
                            className={`rounded-lg border px-1 py-1.5 text-center text-[11px] font-bold ${
                              on
                                ? b === 'weak'
                                  ? 'border-rose-400 bg-rose-50 text-rose-800'
                                  : b === 'learning'
                                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                                    : 'border-emerald-400 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 text-slate-500'
                            }`}
                          >
                            {BUCKET_META[b].label}{' '}
                            <span className="tabular-nums opacity-70">{countsByBucket[b]}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      {pool.length} từ đã học · số nhỏ trên chip = lần đúng quiz
                    </p>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold tabular-nums text-slate-500">
                        {selectedCount} đã chọn
                      </span>
                      <button
                        type="button"
                        onClick={() => pickRandom(8)}
                        disabled={countsByBucket[bucket] < PACK_PASSAGE_MIN_WORDS}
                        className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600 disabled:opacity-40"
                      >
                        Ngẫu nhiên 8
                      </button>
                      {selectedCount > 0 && (
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="text-[11px] text-slate-400"
                        >
                          Xóa
                        </button>
                      )}
                      <div className="relative ml-auto min-w-0 flex-1 max-w-[9rem]">
                        <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Tìm…"
                          className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-6 pr-2 text-[11px]"
                        />
                      </div>
                    </div>

                    <div className="flex max-h-[32vh] flex-wrap content-start gap-1.5 overflow-y-auto rounded-lg bg-slate-50/80 p-1.5">
                      {filteredPool.length === 0 ? (
                        <p className="w-full py-6 text-center text-xs text-slate-400">
                          Không có từ — thử nhóm khác
                        </p>
                      ) : (
                        filteredPool.map((w) => {
                          const k = wordKey(w);
                          const on = selectedKeys.has(k);
                          const full = !on && selectedCount >= PACK_PASSAGE_MAX_WORDS;
                          const qLabel = quizHitsLabel(w.quizHits ?? 0);
                          return (
                            <button
                              key={k}
                              type="button"
                              disabled={full}
                              onClick={() => toggleWord(w)}
                              className={`rounded-full border px-2 py-1 text-xs ${
                                on
                                  ? 'border-teal-500 bg-teal-600 font-semibold text-white'
                                  : full
                                    ? 'opacity-30'
                                    : 'border-slate-200 bg-white text-slate-800'
                              }`}
                            >
                              {on && <Check className="mr-0.5 inline h-2.5 w-2.5" />}
                              <span className="font-semibold">{w.word}</span>
                              {qLabel ? (
                                <span
                                  className={`ml-0.5 text-[9px] font-black tabular-nums ${
                                    on ? 'text-teal-100' : 'text-slate-400'
                                  }`}
                                  title={`Đúng quiz ${qLabel} lần`}
                                >
                                  ·{qLabel}
                                </span>
                              ) : null}
                            </button>
                          );
                        })
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canGoTheme}
                      onClick={() => {
                        setError(null);
                        setStep(2);
                      }}
                      className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                    >
                      {canGoTheme
                        ? `Tiếp · ${selectedCount} từ → chủ đề`
                        : selectedCount === 0
                          ? 'Chạm từ để chọn'
                          : `Cần ≥${PACK_PASSAGE_MIN_WORDS} từ`}
                    </button>
                  </div>
                </details>

                <details className="rounded-xl border border-slate-200 bg-slate-50/50">
                  <summary className="cursor-pointer list-none px-3 py-2 text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-teal-600" />
                      <span>Hoặc chọn nhanh bộ từ có sẵn (Công sở, Du lịch, Môi trường...)</span>
                    </span>
                    <span className="text-[10px] text-slate-400">mở</span>
                  </summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2 border-t border-slate-100">
                    {STARTER_WORD_PACKS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => applyStarterPack(sp)}
                        className="text-left p-2 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 bg-white transition space-y-1 group cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{sp.icon} {sp.name}</span>
                          <span className="text-[10px] text-teal-600 font-mono">8 từ →</span>
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-1">{sp.desc}</p>
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}

            {poolSource === 'mine' && (
              <Button
                className="h-10 w-full rounded-xl bg-teal-600 text-sm font-bold hover:bg-teal-700"
                disabled={!canGoTheme}
                onClick={() => {
                  setError(null);
                  setStep(2);
                }}
              >
                {canGoTheme ? `Tiếp · chọn chủ đề` : `Chọn ≥${PACK_PASSAGE_MIN_WORDS} từ`}
              </Button>
            )}
          </div>
        )}

        {/* ── Step 2: theme + level ── */}
        {step === 2 && (
          <div className="space-y-2.5 rounded-xl border border-teal-100 bg-white p-2.5 shadow-sm">
            <div className="flex flex-wrap gap-1">
              {selected.slice(0, 10).map((w) => (
                <span
                  key={wordKey(w)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                >
                  {w.word}
                </span>
              ))}
              {selected.length > 10 && (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                  +{selected.length - 10}
                </span>
              )}
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Chủ đề
              </p>
              <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
                {PACK_THEMES.map((t) => {
                  const on = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setThemeId(t.id);
                        setPassage(null);
                      }}
                      className={`rounded-lg border px-1.5 py-1.5 text-left transition ${
                        on
                          ? 'border-teal-500 bg-teal-50 ring-1 ring-teal-200'
                          : 'border-slate-200 bg-white hover:border-teal-200'
                      }`}
                    >
                      <span className="text-sm leading-none">{t.emoji}</span>
                      <p className="mt-0.5 text-[10px] font-bold leading-tight text-slate-800">
                        {t.labelVi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Cấp độ
              </p>
              <div className="grid gap-1">
                {PACK_READING_LEVELS.map((lv) => {
                  const on = readingLevelId === lv.id;
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      onClick={() => {
                        setReadingLevelId(lv.id);
                        setPassage(null);
                      }}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                        on
                          ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                          : 'border-slate-200 bg-white hover:border-indigo-200'
                      }`}
                    >
                      <span className="text-sm">{lv.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black text-slate-800">
                          {lv.labelVi}{' '}
                          <span className="font-bold text-indigo-600">{lv.cefr}</span>
                        </p>
                        <p className="text-[10px] font-medium text-slate-500">
                          {lv.minWords}–{lv.maxWords} từ
                        </p>
                      </div>
                      {on && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-1.5">
              <Button
                variant="outline"
                className="h-10 flex-1 rounded-xl text-sm font-bold"
                onClick={() => setStep(1)}
              >
                ← Từ
              </Button>
              <Button
                className="h-10 flex-[1.6] rounded-xl bg-teal-600 text-sm font-bold hover:bg-teal-700"
                disabled={!canGen}
                onClick={() => void genPassage()}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Đang Gen…
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                    Gen đoạn
                  </>
                )}
              </Button>
            </div>
            {!isPaid && (
              <Link
                href="/upgrade?from=pack_reading"
                className="flex items-center justify-center gap-1 text-[10px] font-semibold text-violet-700 hover:underline"
              >
                <Crown className="h-3 w-3" />
                Pro · nhanh hơn
              </Link>
            )}
          </div>
        )}

        {/* ── Step 3: result ── */}
        {step === 3 && passage && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <Badge className="bg-teal-600 text-[10px]">
                {passage.themeLabelVi || selectedTheme?.labelVi}
              </Badge>
              <Badge className="bg-indigo-600 text-[10px]">
                {passage.level}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {passage.wordCount}w
              </Badge>
              <Badge
                variant={passage.coverage >= 0.75 ? 'default' : 'destructive'}
                className="text-[10px]"
              >
                {Math.round(passage.coverage * 100)}%
              </Badge>
            </div>

            <div className="flex gap-1">
              {(
                [
                  ['passage', 'Đọc + hỏi'],
                  ['cloze', 'Điền từ'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setResultTab(id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    resultTab === id
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {resultTab === 'passage' && (
              <div className="space-y-3 rounded-xl border bg-white p-3 shadow-sm">
                <h2 className="text-base font-black text-slate-900">
                  <ExamInteractiveText text={passage.title} enabled as="span" inheritClassName />
                </h2>
                <p className="text-sm leading-relaxed text-slate-800">
                  <InteractiveFormattedText
                    text={passage.passage}
                    enabled
                    boldAsMark
                    markClassName="rounded bg-amber-200/90 px-0.5 font-semibold text-amber-950 dark:bg-amber-500/30 dark:text-amber-100"
                    contextSentence={passage.passagePlain}
                  />
                </p>
                {passage.missingWords.length > 0 && (
                  <p className="text-[10px] text-amber-700">
                    Thiếu:{' '}
                    {passage.missingWords.map((w, idx) => (
                      <span key={w}>
                        {idx > 0 && ', '}
                        <ExamInteractiveText text={w} enabled as="span" inheritClassName />
                      </span>
                    ))}
                  </p>
                )}

                <div className="space-y-2 border-t pt-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Câu hỏi
                  </p>
                  {passage.questions.map((q, i) => (
                    <div key={i} className="rounded-lg border bg-slate-50/80 p-2">
                      <p className="text-xs font-semibold text-slate-800">
                        {i + 1}.{' '}
                        <ExamInteractiveText
                          text={q.q}
                          enabled
                          as="span"
                          inheritClassName
                          contextSentence={q.q}
                        />
                      </p>
                      <div className="mt-1.5 grid gap-1">
                        {q.options.map((opt) => {
                          const sel = qAnswers[i] === opt;
                          const show = qRevealed;
                          const correct = opt === q.answer;
                          return (
                            <div
                              key={opt}
                              role="button"
                              tabIndex={qRevealed ? -1 : 0}
                              aria-disabled={qRevealed}
                              aria-pressed={sel}
                              onClick={(e) => {
                                if (qRevealed) return;
                                const target = e.target as HTMLElement | null;
                                if (target?.closest('.exam-lookup-trigger, .exam-lookup-card')) {
                                  return;
                                }
                                if (
                                  typeof window !== 'undefined' &&
                                  window.getSelection()?.toString().trim()
                                ) {
                                  return;
                                }
                                setQAnswers((prev) => ({ ...prev, [i]: opt }));
                              }}
                              onKeyDown={(e) => {
                                if (qRevealed || e.target !== e.currentTarget) return;
                                const target = e.target as HTMLElement | null;
                                if (target?.closest('.exam-lookup-trigger, .exam-lookup-card')) {
                                  return;
                                }
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setQAnswers((prev) => ({ ...prev, [i]: opt }));
                                }
                              }}
                              className={`rounded-md border px-2 py-1.5 text-left text-xs ${
                                qRevealed ? 'cursor-default select-text' : 'cursor-pointer'
                              } ${
                                show && correct
                                  ? 'border-emerald-400 bg-emerald-50'
                                  : show && sel && !correct
                                    ? 'border-red-300 bg-red-50'
                                    : sel
                                      ? 'border-teal-400 bg-teal-50'
                                      : 'border-slate-200 bg-white'
                              }`}
                            >
                              <ExamInteractiveText
                                text={opt}
                                enabled={qRevealed}
                                as="span"
                                inheritClassName
                                contextSentence={opt}
                              />
                            </div>
                          );
                        })}
                      </div>
                      {qRevealed && q.explain && (
                        <p className="mt-1.5 text-[10px] text-slate-500">{q.explain}</p>
                      )}
                    </div>
                  ))}
                  {!qRevealed ? (
                    <Button
                      className="h-9 w-full rounded-lg text-xs font-bold"
                      onClick={() => setQRevealed(true)}
                    >
                      Chấm điểm
                    </Button>
                  ) : (
                    <p className="flex items-center gap-1.5 text-xs font-bold text-teal-700">
                      <Check className="h-3.5 w-3.5" />
                      {qScore?.ok}/{qScore?.total} đúng
                    </p>
                  )}
                </div>
              </div>
            )}

            {resultTab === 'cloze' && (
              <div className="space-y-2.5 rounded-xl border bg-white p-3 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-slate-400">Điền từ</p>
                <InteractiveClozeText
                  as="p"
                  className="text-sm leading-relaxed"
                  text={passage.cloze.text}
                  enabled
                  renderBlank={({ rawToken, slotKey }) => {
                    if (!/^\d+$/.test(slotKey)) {
                      return <span>{rawToken}</span>;
                    }
                    const id = Number(slotKey);
                    const blank =
                      passage.cloze.blanks.find((b) => b.id === id) ?? passage.cloze.blanks[id];
                    const selected = clozeAnswers[id] ?? '';
                    const correct = blank?.answer?.toLowerCase() === selected.toLowerCase();
                    return (
                      <span className="mx-0.5 my-1 inline-flex flex-col align-middle">
                        <select
                          className={`min-w-[7rem] rounded border px-2 py-1 text-sm ${
                            clozeRevealed
                              ? correct
                                ? 'border-emerald-500 bg-emerald-50'
                                : 'border-red-400 bg-red-50'
                              : 'border-border bg-background'
                          }`}
                          value={selected}
                          onChange={(e) =>
                            setClozeAnswers((prev) => ({ ...prev, [id]: e.target.value }))
                          }
                          disabled={clozeRevealed}
                        >
                          <option value="">— chọn —</option>
                          {(blank?.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </span>
                    );
                  }}
                />
                {!clozeRevealed ? (
                  <Button
                    className="h-9 w-full rounded-lg text-xs font-bold"
                    onClick={() => setClozeRevealed(true)}
                  >
                    Chấm cloze
                  </Button>
                ) : (
                  <p className="text-xs font-bold text-teal-700">
                    {clozeScore?.ok}/{clozeScore?.total} chỗ đúng
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-1.5">
              <Button
                variant="outline"
                className="h-9 flex-1 rounded-lg text-xs font-bold"
                onClick={() => {
                  setStep(2);
                  setPassage(null);
                }}
              >
                Đổi theme
              </Button>
              <Button
                variant="outline"
                className="h-9 flex-1 rounded-lg text-xs font-bold"
                onClick={() => {
                  setStep(1);
                  setPassage(null);
                }}
              >
                Đổi từ
              </Button>
            </div>
          </div>
        )}

        {loading && step === 2 && (
          <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-teal-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            AI đang viết đoạn…
          </div>
        )}
      </div>
    </StudentShell>
  );
}

export default function PackReadingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải…
        </div>
      }
    >
      <PackReadingInner />
    </Suspense>
  );
}
