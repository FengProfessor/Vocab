'use client';

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/auth-fetch';
import type { DictionaryData, DictionaryMeaning, WordFamilyEntry, RichCollocationEntry, MorphologyData } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Search, Loader2, Volume2, X, CheckCircle2, Layers, GitFork, Link2, Languages, Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StudentShell } from '@/components/student/StudentShell';
import { speak } from '@/lib/study';
import { resolveImageSrc } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import { SentenceTranslator } from '@/components/dictionary/SentenceTranslator';
import { SentenceStructureView } from '@/components/dictionary/SentenceStructureView';
import type { SentenceAnalysisData } from '@/types/sentence-analysis';
import { isWordSavedLocally, saveWordLocally, getSavedMeaningsLocally, saveMeaningLocally } from '@/lib/exam-dict-cache';
import { notifyWordSavedOptimistic, notifyWordSaveRollback } from '@/lib/word-summary-cache';
import {
  getCachedDictionaryEntry,
  setCachedDictionaryEntry,
  isUsableDictionaryPageCacheEntry,
  normalizeDictSourceBadge,
  type DictionarySourceBadge,
} from '@/lib/dict-cache';
import { ExampleWithSub } from '@/components/study/ExampleWithSub';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';

const HISTORY_KEY = 'lingo_dict_history';
const MAX_HISTORY = 20;
const emptySubscribe = () => () => {};

// Regex phát hiện kết quả rác từ AI (từ không tồn tại)
const GARBAGE_PATTERNS = /không có trong từ điển|not a real word|word not found|không tồn tại/i;

type SourceBadge = DictionarySourceBadge;

/** Auto-route: user chỉ gõ — không chọn mode. */
type LookupKind = 'word' | 'phrase' | 'sentence';
type LookupForce = LookupKind | 'auto';

type SentenceAnalysis = SentenceAnalysisData;

interface LookupResult {
  data: DictionaryData;
  source: SourceBadge;
  imageUrl?: string;
  /** Từ user gõ vào — luôn dùng làm heading thay vì data.word từ external */
  queriedWord: string;
  /** word | phrase = thẻ nghĩa; sentence = SVO */
  kind: LookupKind;
  /** Có khi tra câu qua ai-sentence */
  sentence?: SentenceAnalysis;
  aiSource?: 'golden' | 'ai' | 'heuristic' | string;
}

function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function isMultiWord(s: string): boolean {
  return wordCount(s) >= 2;
}

/** Câu ngắn kiểu "I look up words" — không nhầm collocation. */
function looksLikeClause(s: string): boolean {
  const t = s.trim();
  const n = wordCount(t);
  if (n < 3) return false;
  if (/^(i|you|he|she|we|they|it)\s+[a-z]/i.test(t)) return true;
  if (/\b(because|although|when|while|if|that|which|who|whom|whose)\b/i.test(t) && n >= 4) {
    return true;
  }
  return false;
}

/**
 * Auto phân loại — mất gốc không cần biết collocation.
 * 1 từ → word; 2–5 từ không dấu câu → phrase; còn lại → sentence.
 */
function classifyLookup(raw: string, force: LookupForce = 'auto'): LookupKind {
  if (force !== 'auto') return force;
  const t = raw.trim();
  const n = wordCount(t);
  if (n <= 1) return 'word';
  if (/[.?!;:]/.test(t) || n >= 6 || looksLikeClause(t)) return 'sentence';
  if (n <= 5) return 'phrase';
  return 'sentence';
}

function looksVietnameseText(s: string): boolean {
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s);
}

function isEnglishBone(s: string): boolean {
  const t = s.trim();
  if (!t || looksVietnameseText(t)) return false;
  return /^[A-Za-z][A-Za-z'’\-\s]{0,100}$/.test(t);
}

function sentenceSourceBadge(aiSource?: string): SourceBadge {
  if (aiSource === 'golden') return 'Câu · giáo án';
  if (aiSource === 'heuristic') return 'Câu · ước lượng';
  return 'Câu · AI';
}

/** Chuẩn hóa payload ai-phrase-lookup → DictionaryData. */
function phrasePayloadToDict(
  phrase: string,
  payload: {
    resolvedWord?: string;
    results?: DictionaryData['results'];
    pronunciations?: DictionaryData['pronunciations'];
    word?: string;
  },
): DictionaryData {
  const first = payload.results?.[0];
  const nestedPron = (
    first as { pronunciations?: DictionaryData['pronunciations'] } | undefined
  )?.pronunciations;
  return {
    word: payload.resolvedWord || payload.word || phrase,
    pronunciations: payload.pronunciations || nestedPron || [],
    results: payload.results || [],
  };
}

function getHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function pushHistory(word: string) {
  const prev = getHistory().filter(w => w !== word);
  const next = [word, ...prev].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

function clearHistory() {
  localStorage.setItem(HISTORY_KEY, '[]');
}

function speakWord(word: string, lang: 'en-GB' | 'en-US') {
  // Dùng pick voice EN tường minh (tránh giọng Việt trên locale vi-VN)
  speak(word, 1.0, lang);
}

/** Chuẩn hóa familyWords (string cũ hoặc object mới) → WordFamilyEntry[]. Lọc thông minh: giữ lại từ gốc hoặc biến thể từ loại nếu chỉ có headword. */
function normalizeFamilyWords(
  raw: unknown,
  headword?: string,
  morphology?: MorphologyData,
): WordFamilyEntry[] {
  const headLower = headword?.trim().toLowerCase();
  const seen = new Set<string>();
  const parsed: WordFamilyEntry[] = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      let entry: WordFamilyEntry | null = null;
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (!trimmed) continue;
        const m = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*(.*)$/);
        if (m) {
          entry = { word: m[1].trim(), pos: m[2].trim(), meaning: m[3]?.trim() || undefined };
        } else {
          const simple = trimmed.match(/^(.+?)\s*\(([^)]+)\)$/);
          entry = simple ? { word: simple[1].trim(), pos: simple[2].trim() } : { word: trimmed };
        }
      } else if (item && typeof item === 'object' && (item as WordFamilyEntry).word) {
        entry = { ...(item as WordFamilyEntry) };
      }

      if (!entry || !entry.word) continue;
      const wLower = entry.word.trim().toLowerCase();
      const key = `${wLower}:${entry.pos || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        parsed.push(entry);
      }
    }
  }

  // Nếu có các từ phái sinh khác ngoài headword, hiển thị các từ đó
  const otherWords = parsed.filter((e) => e.word.trim().toLowerCase() !== headLower);
  if (morphology?.rootWord && morphology.rootWord.trim().toLowerCase() !== headLower) {
    const rootLower = morphology.rootWord.trim().toLowerCase();
    const hasRoot = otherWords.some((e) => e.word.trim().toLowerCase() === rootLower);
    if (!hasRoot) {
      otherWords.unshift({
        word: morphology.rootWord.trim(),
        pos: 'từ gốc',
        meaning: morphology.rootMeaning || undefined,
      });
    }
  }
  if (otherWords.length > 0) {
    return otherWords;
  }

  // Nếu chỉ có chính từ đó, nhưng có từ gốc trong morphology khác với headword
  if (morphology?.rootWord && morphology.rootWord.trim().toLowerCase() !== headLower) {
    const rootLower = morphology.rootWord.trim().toLowerCase();
    return [
      {
        word: morphology.rootWord.trim(),
        pos: 'từ gốc',
        meaning: morphology.rootMeaning || undefined,
      },
      ...parsed.filter((e) => e.word.trim().toLowerCase() !== rootLower),
    ];
  }

  // Nếu từ có nhiều từ loại chuyển thể (conversion) như tariff (danh từ) vs tariff (động từ)
  if (parsed.length > 1) {
    return parsed;
  }

  return [];
}

/** Chuẩn hóa collocations (chuỗi hoặc object RichCollocationEntry) → RichCollocationEntry[]. */
function normalizeCollocations(rawColls?: (string | RichCollocationEntry)[], meaningsColls?: (string | RichCollocationEntry)[]): RichCollocationEntry[] {
  const combined = [...(rawColls || []), ...(meaningsColls || [])];
  if (!combined.length) return [];
  const map = new Map<string, RichCollocationEntry>();
  for (const c of combined) {
    if (typeof c === 'string') {
      const phrase = c.trim();
      if (phrase && !map.has(phrase.toLowerCase())) map.set(phrase.toLowerCase(), { phrase });
    } else if (c && typeof c === 'object' && c.phrase) {
      const phrase = c.phrase.trim();
      if (phrase && !map.has(phrase.toLowerCase())) map.set(phrase.toLowerCase(), c);
    }
  }
  return Array.from(map.values());
}

const IPA_PHONETIC_MARKERS = /[ˈˌːˑəæɑɒɔɜɛɪʊʌɨʉɵɤɯʏøœɐɶᵻᵿθðʃʒŋɹɾɟɡβɸçʝɣχʁħʕʋɰɬɮɺɥʍʔ]/;

/** Bỏ slash bao ngoài, decode URL-encoding và loại bỏ placeholder giả dạng chữ tiếng Anh */
function formatIpa(raw: string | undefined | null): string {
  if (!raw) return '';
  let str = raw;
  try {
    const p = JSON.parse(raw);
    str = p.uk || p.us || Object.values(p)[0] || raw;
  } catch {}
  if (typeof str !== 'string') return '';
  let bare = str.trim().replace(/^\/+|\/+$/g, '').trim();
  if (!bare) return '';
  if (/%[0-9A-Fa-f]{2}/.test(bare)) {
    try { bare = decodeURIComponent(bare).replace(/^\/+|\/+$/g, '').trim(); } catch {}
  }
  if (/^(n\/a|unknown|placeholder|none|null|\.|\-|\?+|gibberish|not found|undefined)$/i.test(bare)) {
    return '';
  }
  if (bare.includes(' ') && !IPA_PHONETIC_MARKERS.test(bare)) return '';
  if (bare.length >= 4 && !IPA_PHONETIC_MARKERS.test(bare) && /^[a-zA-Z\s\-_]+$/.test(bare)) return '';
  return bare;
}

/** Kiểm tra data có phải kết quả rác không (IPA placeholder hoặc nghĩa bịa) */
function isGarbageResult(data: DictionaryData): boolean {
  // IPA chứa placeholder rác như "[word not found]" hay "not found"
  const firstIpa = data.pronunciations?.[0]?.ipa ?? '';
  if (/word not found|not found|unknown|placeholder|gibberish|n\/a/i.test(firstIpa)) return true;

  // Kiểm tra mọi definition xem có text rác không
  const allDefs: string[] = [
    ...(data.results?.flatMap(r => r.meanings?.map(m => m.definition ?? '') ?? []) ?? []),
    ...(data.core_senses?.map(cs => cs.definition_vi || cs.definition_en || '') ?? []),
  ];
  if (data.definition) allDefs.push(data.definition);
  if (allDefs.some(d => GARBAGE_PATTERNS.test(d))) return true;

  return false;
}

const clientLexicalCache = new Map<string, LookupResult>();
const clientSuggestCache = new Map<string, { suggestions: string[]; isFuzzy: boolean; didYouMean?: string[] }>();

export default function DictionaryPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const suggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>(getHistory);
  const isHydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  // Track saved state per meaning index
  const [savedIndexes, setSavedIndexes] = useState<Set<number>>(new Set());
  const [savingIndexes, setSavingIndexes] = useState<Set<number>>(new Set());
  // Trạng thái từ đã có trong sổ (có ít nhất 1 nghĩa đã lưu)
  const [wordAlreadySaved, setWordAlreadySaved] = useState(false);
  // Danh sách các nghĩa/bản dịch cụ thể đã lưu của từ này
  const [savedTranslations, setSavedTranslations] = useState<string[]>([]);

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSuggestFuzzy, setIsSuggestFuzzy] = useState<boolean>(false);
  const [didYouMean, setDidYouMean] = useState<string[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [selectedSuggestIdx, setSelectedSuggestIdx] = useState(-1);
  const suggestRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<'word' | 'sentence'>('word');

  useEffect(() => {
    (async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) return;
      if (!session?.user) { router.replace('/auth'); return; }
    })();

    // Check if opened with ?tab=sentence or ?mode=translate
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') || params.get('mode');
      if (tabParam === 'sentence' || tabParam === 'translate') {
        setActiveTab('sentence');
      }
    }
  }, []);

  // Reset saved state when result changes
  useEffect(() => {
    setSavedIndexes(new Set());
    setSavingIndexes(new Set());
    setSavedTranslations([]);
    setWordAlreadySaved(false);
  }, [result]);

  /** Kiểm tra từ đã có trong sổ user chưa (gọi sau khi có kết quả tra) */
  const checkWordSaved = useCallback(async (word: string) => {
    setWordAlreadySaved(false);
    setSavedTranslations([]);
    if (!word) return;
    const cleanWord = word.trim().toLowerCase();

    // 0ms Local Cache Check (không tốn roundtrip Supabase)
    const localMeanings = getSavedMeaningsLocally(cleanWord);
    if (localMeanings.length > 0) {
      setSavedTranslations(localMeanings);
      setWordAlreadySaved(true);
    } else if (isWordSavedLocally(cleanWord)) {
      setWordAlreadySaved(true);
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      // Lấy personal classroom của user
      const { data: cls } = await supabase
        .from('classrooms')
        .select('id')
        .eq('teacher_id', session.user.id)
        .eq('name', '__personal__')
        .maybeSingle();

      if (!cls?.id) return;

      const { data: existingWords } = await supabase
        .from('words')
        .select('id, translation, pos')
        .eq('classroom_id', cls.id)
        .ilike('word', word.trim());

      if (existingWords && existingWords.length > 0) {
        setWordAlreadySaved(true);
        saveWordLocally(cleanWord);
        const dbTranslations = existingWords
          .map((w) => (w.translation || '').trim())
          .filter(Boolean);

        setSavedTranslations((prev) => Array.from(new Set([...prev, ...dbTranslations])));

        for (const t of dbTranslations) {
          saveMeaningLocally(cleanWord, t);
        }
      }
    } catch {
      // không chặn UX nếu check fail
    }
  }, []);

  const isMeaningSaved = useCallback(
    (meaning: DictionaryMeaning, globalIdx: number): boolean => {
      if (savedIndexes.has(globalIdx)) return true;
      const def = (meaning.definition || '').toLowerCase().trim().replace(/[.,;!?:"'()]/g, '');
      const label = (meaning.label_vi || '').toLowerCase().trim().replace(/[.,;!?:"'()]/g, '');
      const defEn = (meaning.definition_en || '').toLowerCase().trim().replace(/[.,;!?:"'()]/g, '');

      return savedTranslations.some((saved) => {
        const s = (saved || '').toLowerCase().trim().replace(/[.,;!?:"'()]/g, '');
        if (!s) return false;
        if (s === def || s === label || s === defEn) return true;
        if (s.length >= 3 && def.length >= 3 && (def.includes(s) || s.includes(def))) return true;
        if (label && s.length >= 3 && label.length >= 3 && (label.includes(s) || s.includes(label))) return true;
        return false;
      });
    },
    [savedIndexes, savedTranslations]
  );

  const lookupLexical = useCallback(
    async (
      trimmed: string,
      kind: 'word' | 'phrase',
    ): Promise<LookupResult | null> => {
      const isPhrase = kind === 'phrase';
      const cacheKey = trimmed.toLowerCase();

      // 0ms Unified Dict Cache Hit (In-Memory + SessionStorage + Lemma expansion)
      const cachedEntry = getCachedDictionaryEntry(trimmed);
      if (isUsableDictionaryPageCacheEntry(cachedEntry) && !isGarbageResult(cachedEntry.data)) {
        const resObj: LookupResult = {
          data: cachedEntry.data,
          source: normalizeDictSourceBadge(cachedEntry.source, isPhrase),
          imageUrl: cachedEntry.imageUrl,
          queriedWord: trimmed,
          kind,
        };
        clientLexicalCache.set(cacheKey, resObj);
        return resObj;
      }

      // 0ms Cache Hit
      const cached = clientLexicalCache.get(cacheKey);
      if (cached) {
        return cached;
      }

      // Tier 1: local dictionary (cụm nếu đã có trong kho)
      try {
        const res = await fetch(
          `/api/dictionary/lookup?word=${encodeURIComponent(trimmed)}`,
          { signal: AbortSignal.timeout(2000) },
        );
        const json = await res.json().catch(() => ({}));
        if (res.ok) {
          if ((json.results && json.results.length > 0) || (json.core_senses && json.core_senses.length > 0) || json.definition) {
            const data: DictionaryData = json;
            if (!isGarbageResult(data)) {
              const resObj: LookupResult = {
                data,
                source: isPhrase ? 'Cụm · kho' : 'Kho từ điển',
                imageUrl: json.image_url,
                queriedWord: trimmed,
                kind,
              };
              clientLexicalCache.set(cacheKey, resObj);
              setCachedDictionaryEntry(trimmed, data, resObj.source, json.image_url);
              return resObj;
            }
          }
        } else if (res.status === 404 && Array.isArray(json.didYouMean) && json.didYouMean.length > 0) {
          // Bắt trúng lỗi gõ sai chính tả: hiển thị ngay gợi ý Did You Mean, không lãng phí 15s gọi API bên ngoài
          setDidYouMean(json.didYouMean);
          return null;
        }
      } catch {
        // fall through
      }

      // Tier 2: external (từ đơn hiệu quả cao trên Wiktionary; cụm từ bỏ qua để không chờ đợi vô ích)
      if (!isPhrase) {
        try {
          const res = await fetch(
            `/api/dictionary/external?word=${encodeURIComponent(trimmed)}`,
            { signal: AbortSignal.timeout(2500) },
          );
          if (res.ok) {
            const json = await res.json().catch(() => ({}));
            if (json.success && (json.results?.length > 0 || json.pronunciations?.length > 0)) {
              const data: DictionaryData = json;
              if (!isGarbageResult(data)) {
                const resObj: LookupResult = {
                  data,
                  source: 'Wiktionary',
                  queriedWord: trimmed,
                  kind,
                };
                clientLexicalCache.set(cacheKey, resObj);
                setCachedDictionaryEntry(trimmed, data, resObj.source, json.image_url);
                return resObj;
              }
            }
          }
        } catch {
          // fall through
        }
      }

      // Tier 3: AI word/phrase (free có quota ngày — prompt đã hỗ trợ phrase)
      if (trimmed.length <= 80) {
        try {
          const res = await authFetch('/api/dictionary/ai-lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ word: trimmed }),
            signal: AbortSignal.timeout(8000),
          });
          if (res.status === 429) {
            toast.error('AI đang bận, chờ chút rồi thử lại');
            return null;
          }
          if (res.ok) {
            const json = await res.json().catch(() => ({}));
            if (json.success && json.data) {
              const data: DictionaryData = json.data;
              if (!isGarbageResult(data)) {
                const resObj: LookupResult = {
                  data,
                  source: isPhrase ? 'Cụm · AI' : 'AI',
                  queriedWord: trimmed,
                  kind,
                };
                clientLexicalCache.set(cacheKey, resObj);
                setCachedDictionaryEntry(trimmed, data, resObj.source, json.data?.image_url);
                return resObj;
              }
            }
          }
        } catch {
          // fall through
        }
      }

      // Tier 4 (cụm): ai-phrase-lookup Pro — normalize collocation base form
      if (isPhrase) {
        try {
          const res = await authFetch('/api/dictionary/ai-phrase-lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phrase: trimmed }),
            signal: AbortSignal.timeout(15000),
          });
          if (res.ok) {
            const json = (await res.json()) as {
              success?: boolean;
              data?: Parameters<typeof phrasePayloadToDict>[1];
            };
            if (json.success && json.data) {
              const data = phrasePayloadToDict(trimmed, json.data);
              if (!isGarbageResult(data) && (data.results?.length ?? 0) > 0) {
                return {
                  data,
                  source: 'Cụm · AI',
                  queriedWord: trimmed,
                  kind: 'phrase',
                };
              }
            }
          }
        } catch {
          // fall through
        }
      }

      return null;
    },
    [],
  );

  const lookupSentence = useCallback(async (trimmed: string): Promise<LookupResult | 'pro' | 'busy' | null> => {
    try {
      const res = await authFetch('/api/dictionary/ai-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: trimmed }),
        signal: AbortSignal.timeout(28000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        code?: string;
        analysis?: SentenceAnalysis;
        data?: { sentenceAnalysis?: SentenceAnalysis } & DictionaryData;
        aiSource?: string;
      };
      if (res.status === 403 && json.code === 'PRO_REQUIRED') return 'pro';
      if (res.status === 429) return 'busy';
      if (res.ok && json.success) {
        const analysis = json.analysis || json.data?.sentenceAnalysis || null;
        if (analysis?.kernel || analysis?.translation_vi) {
          return {
            data: (json.data as DictionaryData) || { word: trimmed },
            source: sentenceSourceBadge(json.aiSource),
            queriedWord: trimmed,
            kind: 'sentence',
            sentence: analysis,
            aiSource: json.aiSource,
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const lookup = useCallback(async (word: string, force: LookupForce = 'auto') => {
    const raw = word.trim();
    if (!raw) return;

    const kind = classifyLookup(raw, force);
    // Câu: giữ hoa thường; từ/cụm: lower (match DB)
    const trimmed =
      kind === 'sentence' ? raw.slice(0, 400) : raw.toLowerCase().slice(0, 100);

    if (suggestTimerRef.current) {
      clearTimeout(suggestTimerRef.current);
      suggestTimerRef.current = null;
    }
    suggestAbortRef.current?.abort();
    suggestAbortRef.current = null;

    setLoading(true);
    setResult(null);
    setError(null);
    setDidYouMean([]);
    setWordAlreadySaved(false);
    setShowSuggest(false);
    setSelectedSuggestIdx(-1);

    // ── CÂU ──
    if (kind === 'sentence') {
      const sent = await lookupSentence(trimmed);
      if (sent === 'pro') {
        toast.error('Cần gói Pro để tra câu AI');
        setError('Tra câu cần gói Pro. Nâng cấp để phân tích câu dài.');
        setLoading(false);
        return;
      }
      if (sent === 'busy') {
        toast.error('AI đang bận, chờ chút rồi thử lại');
        setError('Quá nhiều yêu cầu tra câu — thử lại sau.');
        setLoading(false);
        return;
      }
      if (sent) {
        setResult(sent);
        pushHistory(trimmed);
        setHistory(getHistory());
        setLoading(false);
        return;
      }
      // Force sentence fail + input ngắn: thử lexical 1 lần
      if (force === 'sentence' && wordCount(trimmed) <= 5) {
        const lex = await lookupLexical(trimmed.toLowerCase(), 'phrase');
        if (lex) {
          setResult(lex);
          pushHistory(lex.queriedWord);
          setHistory(getHistory());
          setLoading(false);
          void checkWordSaved(lex.queriedWord);
          return;
        }
      }
      setError(`Không phân tích được: "${trimmed.slice(0, 60)}${trimmed.length > 60 ? '…' : ''}"`);
      setLoading(false);
      return;
    }

    // ── TỪ / CỤM (cùng UI thẻ nghĩa) ──
    const lex = await lookupLexical(trimmed, kind);
    if (lex) {
      setResult(lex);
      pushHistory(trimmed);
      setHistory(getHistory());
      setLoading(false);
      void checkWordSaved(trimmed);
      return;
    }

    // Cụm miss → chỉ auto fallback câu nếu từ 4 từ trở lên hoặc có cấu trúc mệnh đề.
    // Cụm ngắn (2-3 từ như "due to", "look up") không bị ép thành tra câu S-V-O.
    if (kind === 'phrase' && force === 'auto' && (wordCount(raw) >= 4 || looksLikeClause(raw))) {
      const sent = await lookupSentence(raw.slice(0, 400));
      if (sent && sent !== 'pro' && sent !== 'busy') {
        setResult(sent);
        pushHistory(raw.slice(0, 400));
        setHistory(getHistory());
        setLoading(false);
        return;
      }
      if (sent === 'pro') {
        // Cụm miss + free: không ép Pro — báo nghĩa cụm chưa có
        setError(`Chưa tìm được nghĩa cho "${trimmed}". Thử từ đơn hơn, hoặc nâng Pro để phân tích cả câu.`);
        setLoading(false);
        return;
      }
    }

    // Nếu từ đơn/cụm không tìm thấy: tự động lấy gợi ý sửa lỗi gõ sai từ RAM trie engine
    try {
      const sugRes = await fetch(`/api/dictionary/suggest?q=${encodeURIComponent(trimmed)}`);
      if (sugRes.ok) {
        const sugJson = (await sugRes.json()) as { didYouMean?: string[]; suggestions?: string[] };
        if (sugJson.didYouMean && sugJson.didYouMean.length > 0) {
          setDidYouMean(sugJson.didYouMean);
        } else if (sugJson.suggestions && sugJson.suggestions.length > 0) {
          setDidYouMean(sugJson.suggestions.slice(0, 4));
        }
      }
    } catch {
      // Ignore
    }

    setError(`Không tìm được nghĩa cho "${trimmed}"`);
    setLoading(false);
  }, [checkWordSaved, lookupLexical, lookupSentence]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookup(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showSuggest && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSuggestIdx(i => Math.min(i + 1, suggestions.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSuggestIdx(i => Math.max(i - 1, -1));
        return;
      }
      if (e.key === 'Escape') {
        setShowSuggest(false);
        setSelectedSuggestIdx(-1);
        return;
      }
      if (e.key === 'Enter' && selectedSuggestIdx >= 0) {
        e.preventDefault();
        const chosen = suggestions[selectedSuggestIdx];
        setQuery(chosen);
        setShowSuggest(false);
        setSelectedSuggestIdx(-1);
        void lookup(chosen);
        return;
      }
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      lookup(query);
    }
  };

  /** Fetch suggestions với debounce + AbortController — chỉ từ đơn */
  const fetchSuggestions = useCallback((val: string) => {
    const q = val.trim().toLowerCase();

    // Hủy timer cũ
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);

    // Câu/cụm ≥2 từ: không gợi ý autocomplete
    if (isMultiWord(q) || q.length < 2 || !/^[a-z' -]+$/.test(q)) {
      setSuggestions([]);
      setShowSuggest(false);
      return;
    }

    // 0ms Cache Hit từ client cache
    const cached = clientSuggestCache.get(q);
    if (cached) {
      setSuggestions(cached.suggestions);
      setIsSuggestFuzzy(cached.isFuzzy);
      setShowSuggest(cached.suggestions.length > 0);
      setSelectedSuggestIdx(-1);
      return;
    }

    suggestTimerRef.current = setTimeout(async () => {
      // Hủy request cũ
      suggestAbortRef.current?.abort();
      const ctrl = new AbortController();
      suggestAbortRef.current = ctrl;

      try {
        const res = await fetch(
          `/api/dictionary/suggest?q=${encodeURIComponent(q)}`,
          { signal: ctrl.signal }
        );
        if (ctrl.signal.aborted) return;
        if (!res.ok) { setSuggestions([]); setShowSuggest(false); return; }
        const json = (await res.json()) as {
          success: boolean;
          suggestions?: string[];
          isFuzzy?: boolean;
          didYouMean?: string[];
        };
        if (ctrl.signal.aborted) return;
        if (json.success && json.suggestions && json.suggestions.length > 0) {
          clientSuggestCache.set(q, {
            suggestions: json.suggestions,
            isFuzzy: Boolean(json.isFuzzy),
            didYouMean: json.didYouMean,
          });
          setSuggestions(json.suggestions);
          setIsSuggestFuzzy(Boolean(json.isFuzzy));
          setShowSuggest(true);
          setSelectedSuggestIdx(-1);
        } else {
          setSuggestions([]);
          setIsSuggestFuzzy(false);
          setShowSuggest(false);
        }
      } catch {
        // AbortError hoặc network error — bỏ qua
      }
    }, 80); // Debounce siêu nhạy 80ms (kết hợp RAM Trie 0.005ms phản hồi tức thì)
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    fetchSuggestions(val);
  };

  // Đóng dropdown khi click ngoài
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target as Node) &&
          inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSaveMeaning = async (meaning: DictionaryMeaning, index: number) => {
    if (!result) return;
    const word = result.queriedWord;
    const translation = meaning.definition ?? '';
    if (!translation) return;

    // 1. OPTIMISTIC UI: Chỉ đánh dấu đúng nghĩa này được lưu (<10ms)
    setSavedIndexes(prev => new Set(prev).add(index));
    setSavedTranslations(prev => Array.from(new Set([...prev, translation])));
    setWordAlreadySaved(true);
    saveWordLocally(word, translation);
    saveMeaningLocally(word, translation);
    notifyWordSavedOptimistic();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lingo_word_saved', { detail: { word, translation } }));
    }

    try {
      const res = await authFetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word,
          translation,
          pos: meaning.pos || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 429) {
        toast.error('Quá nhiều yêu cầu, thử lại sau');
      } else if (json.error === 'FREE_WORD_LIMIT' || (res.status === 403 && json.error === 'FREE_WORD_LIMIT')) {
        // Rollback optimistic state khi chạm hạn mức gói Free
        setSavedIndexes(prev => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
        setSavedTranslations(prev => prev.filter(t => t !== translation));
        notifyWordSaveRollback();
        const { requestUpsell, upsellFromWordLimitError } = await import('@/lib/upsell');
        requestUpsell(upsellFromWordLimitError(json));
        toast.error(json.message ?? 'Đã đủ hạn mức lưu từ tháng này');
      } else if (json.alreadyExists) {
        toast.info('Nghĩa này đã có trong sổ của bạn');
      } else if (json.success) {
        const shortDef = translation.length > 30 ? `${translation.slice(0, 30)}...` : translation;
        toast.success(`Đã lưu nghĩa "${shortDef}" của "${word}" vào sổ`);
        // Soft near-limit khi còn ≤50 (từ mốc 150)
        if (
          typeof json.wordQuota?.used === 'number' &&
          typeof json.wordQuota?.limit === 'number' &&
          json.wordQuota.used >= 150
        ) {
          const { requestUpsell } = await import('@/lib/upsell');
          requestUpsell({
            reason: json.wordQuota.remaining <= 0 ? 'word_limit' : 'word_near_limit',
            used: json.wordQuota.used,
            limit: json.wordQuota.limit,
            remaining: json.wordQuota.remaining ?? 0,
          });
        }
      } else {
        // Rollback on server error
        setSavedIndexes(prev => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
        setSavedTranslations(prev => prev.filter(t => t !== translation));
        notifyWordSaveRollback();
        toast.error(json.error ?? 'Lưu thất bại');
      }
    } catch {
      // Rollback on network failure
      setSavedIndexes(prev => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
      setSavedTranslations(prev => prev.filter(t => t !== translation));
      notifyWordSaveRollback();
      toast.error('Lỗi kết nối, thử lại');
    } finally {
      setSavingIndexes(prev => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  };

  // Collect all meanings flat with global index
  const allMeanings: Array<{ pos: string; meaning: DictionaryMeaning; globalIndex: number }> = [];
  let globalIdx = 0;
  const grouped: Record<string, Array<{ meaning: DictionaryMeaning; globalIndex: number }>> = {};
  // 1. Oxford/Cambridge curated core senses take top priority (popularity 1, 2, 3...)
  if (result?.data.core_senses && result.data.core_senses.length > 0) {
    const sortedCoreSenses = [...result.data.core_senses].sort(
      (a, b) => (a.popularity || 99) - (b.popularity || 99),
    );
    for (const cs of sortedCoreSenses) {
      const m: DictionaryMeaning = {
        definition: cs.definition_vi || cs.label_vi || cs.definition_en || '',
        label_vi: cs.label_vi,
        definition_en: cs.definition_en,
        pos: cs.pos,
        cefr: cs.cefr,
        popularity: cs.popularity,
        isPrimary: cs.popularity === 1 || allMeanings.length === 0,
        example: cs.example,
        example_vi: cs.example_vi,
        collocations: cs.collocations,
      };
      const pos = m.pos || 'other';
      if (!grouped[pos]) grouped[pos] = [];
      grouped[pos].push({ meaning: m, globalIndex: globalIdx });
      allMeanings.push({ pos, meaning: m, globalIndex: globalIdx });
      globalIdx++;
    }
  }

  // 2. Include results meanings (deduplicating with core senses)
  if (result?.data.results && result.data.results.length > 0) {
    for (const resEntry of result.data.results) {
      for (const meaning of resEntry.meanings ?? []) {
        if (!meaning.definition) continue;
        const isDuplicate = allMeanings.some(
          (existing) =>
            existing.meaning.definition?.toLowerCase().trim() === meaning.definition?.toLowerCase().trim() ||
            (existing.meaning.label_vi && meaning.definition?.toLowerCase().includes(existing.meaning.label_vi.toLowerCase())),
        );
        if (!isDuplicate) {
          const pos = meaning.pos ?? 'other';
          if (!grouped[pos]) grouped[pos] = [];
          grouped[pos].push({ meaning, globalIndex: globalIdx });
          allMeanings.push({ pos, meaning, globalIndex: globalIdx });
          globalIdx++;
        }
      }
    }
  }

  // 3. Fallback definition if empty
  if (allMeanings.length === 0 && result?.data.definition) {
    const m: DictionaryMeaning = {
      definition: result.data.definition,
      pos: result.data.pos || 'other',
      example: result.data.example,
      example_vi: result.data.example_vi,
      isPrimary: true,
    };
    const pos = m.pos || 'other';
    grouped[pos] = [{ meaning: m, globalIndex: globalIdx }];
    allMeanings.push({ pos, meaning: m, globalIndex: globalIdx });
    globalIdx++;
  }

  // 4. Elevate primary / most common meaning to the top
  let primaryItem = allMeanings.find(m => m.meaning.isPrimary) || null;
  if (!primaryItem && allMeanings.length > 0) {
    const cefrRank: Record<string, number> = { a1: 1, a2: 2, b1: 3, b2: 4, c1: 5, c2: 6 };
    let bestIdx = 0;
    let bestScore = 999;
    for (let i = 0; i < allMeanings.length; i++) {
      const m = allMeanings[i].meaning;
      let score = 100;
      if (typeof m.popularity === 'number') score = m.popularity;
      else if (m.cefr && cefrRank[m.cefr.toLowerCase()]) score = 10 + cefrRank[m.cefr.toLowerCase()];
      const def = (m.definition || '').toLowerCase();
      if (def.startsWith('xem ') || def.startsWith('dạng ') || def.includes('(cũ)')) score += 500;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    allMeanings[bestIdx].meaning.isPrimary = true;
    primaryItem = allMeanings[bestIdx];
  }
  const secondaryItems = primaryItem
    ? allMeanings.filter(m => m.globalIndex !== primaryItem.globalIndex)
    : [];

  const secondaryGrouped: Record<string, Array<{ meaning: DictionaryMeaning; globalIndex: number }>> = {};
  for (const item of secondaryItems) {
    const pos = item.pos || item.meaning.pos || 'other';
    if (!secondaryGrouped[pos]) secondaryGrouped[pos] = [];
    secondaryGrouped[pos].push(item);
  }

  const meaningsColls = allMeanings.flatMap(m => m.meaning.collocations || []);
  const collocations = normalizeCollocations(result?.data.collocations, meaningsColls);
  const morphology: MorphologyData | undefined = result?.data.morphology;

  const rawFamily = result?.data.familyWords || result?.data.wordFamily || result?.data.word_family;
  const familyWords = normalizeFamilyWords(rawFamily, result?.data.word || result?.queriedWord, morphology);
  const hasPronunciations = (result?.data.pronunciations?.length ?? 0) > 0;
  const ukPron = result?.data.pronunciations?.find(p => p.region === 'UK');
  const usPron = result?.data.pronunciations?.find(p => p.region === 'US');
  const singlePron = (!ukPron && !usPron) ? (result?.data.pronunciations?.[0] ?? null) : null;
  // Luôn dùng từ user gõ làm heading — tránh headword sai từ external API
  const displayWord = result?.queriedWord ?? query;

  return (
    <StudentShell title={activeTab === 'word' ? 'Tra từ điển' : 'Dịch câu'} contentClassName="p-0">
      {/* overflow-x-hidden: mitigation layout overflow text dài */}
      <div className="w-full min-w-0 min-h-[calc(100svh-var(--header-h)-var(--safe-top))] bg-background overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
      {/*
        Không dùng sub-header sticky thứ 2 (trùng title shell → che ô nhập).
        Sticky = đúng form search, dính dưới shell header.
      */}
      <div className="max-w-2xl mx-auto px-4 pt-3 pb-24 min-w-0">
        {/* Tab switcher: Tra từ vs Dịch câu */}
        <div className="flex items-center gap-1.5 p-1 bg-muted/80 rounded-2xl mb-4 w-fit border border-border/50">
          <button
            type="button"
            onClick={() => setActiveTab('word')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-sm font-semibold transition-all',
              activeTab === 'word'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Search className="h-4 w-4" />
            <span>Tra từ điển</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sentence')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-sm font-semibold transition-all',
              activeTab === 'sentence'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Languages className="h-4 w-4 text-indigo-500" />
            <span>Dịch câu</span>
            <span className="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
              Free
            </span>
          </button>
        </div>

        {activeTab === 'sentence' ? (
          <SentenceTranslator
            onLookupWord={(word) => {
              setActiveTab('word');
              setQuery(word);
              void lookup(word);
            }}
          />
        ) : (
          <>
        {/*
          Sticky search CHỈ khi đã có kết quả (scroll định nghĩa).
          Empty/lịch sử: flow thường — sticky sẽ đè “Đã tra gần đây”.
        */}
        <div
          className={
            result || loading
              ? 'sticky top-header-safe z-20 -mx-4 mb-4 border-b border-border/60 bg-background/95 px-4 pt-1 pb-3 backdrop-blur min-w-0'
              : 'relative z-10 mb-5 min-w-0'
          }
          data-onboarding="dict-search"
        >
          <form onSubmit={handleSubmit} className="relative flex min-w-0 gap-2">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => { if (suggestions.length > 0) setShowSuggest(true); }}
              placeholder="Gõ từ, cụm hoặc dán câu…"
              className="min-w-0 flex-1 h-12 px-4 rounded-xl border border-border bg-background text-base focus:outline-none focus:ring-2 focus:ring-ring"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <Button
              type="submit"
              variant="chunky"
              size="lg"
              disabled={loading || query.trim().length === 0}
              className="h-12 shrink-0 px-4"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
            </Button>

            {/* Autocomplete dropdown — trong form sticky để không bị clip */}
            {showSuggest && suggestions.length > 0 && !loading && (
              <div
                ref={suggestRef}
                className="absolute left-0 right-14 top-[calc(100%+4px)] z-[9999] bg-background border border-border rounded-xl shadow-lg overflow-hidden"
              >
                {isSuggestFuzzy && (
                  <div className="px-4 py-2 bg-amber-500/10 border-b border-border/60 text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Gợi ý sửa lỗi chính tả:</span>
                  </div>
                )}
                {suggestions.map((word, idx) => (
                  <button
                    key={word}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault(); // tránh blur input trước khi click
                      setQuery(word);
                      setShowSuggest(false);
                      setSelectedSuggestIdx(-1);
                      void lookup(word);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-muted transition-colors flex items-center justify-between ${
                      idx === selectedSuggestIdx ? 'bg-muted' : ''
                    }`}
                  >
                    <span>{word}</span>
                    {isSuggestFuzzy && (
                      <span className="text-[10px] text-muted-foreground font-mono">
                        sửa lỗi
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Loading — copy trung tính, không lộ jargon mode */}
        {loading && (
          <div className="flex items-center justify-center py-12 gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>
              {classifyLookup(query) === 'sentence'
                ? 'Đang phân tích câu...'
                : 'Đang tra...'}
            </span>
          </div>
        )}

        {/* Error / empty state */}
        {!loading && error && (
          <div className="text-center py-10 max-w-md mx-auto px-4">
            <p className="text-muted-foreground mb-3">{error}</p>

            {/* Did you mean banner */}
            {didYouMean.length > 0 && (
              <div className="my-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-left animate-in fade-in zoom-in-95">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300 mb-2.5">
                  <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Có phải bạn muốn tìm từ này không?</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {didYouMean.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => {
                        setQuery(sug);
                        void lookup(sug);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-background border border-amber-500/30 hover:border-amber-500 text-foreground font-medium text-sm transition-all hover:scale-105 shadow-sm cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="text-amber-600 dark:text-amber-400">👉</span>
                      <span className="font-semibold underline decoration-amber-500/50">{sug}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/Pro/i.test(error) && (
              <Link
                href="/upgrade"
                className="inline-flex mb-3 h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
              >
                Nâng Pro
              </Link>
            )}
            <div className="flex justify-center gap-2 flex-wrap">
              <Button variant="outline" onClick={() => lookup(query)}>
                Thử lại
              </Button>
              {isMultiWord(query) && wordCount(query) <= 5 && (
                <Button variant="ghost" size="sm" onClick={() => lookup(query, 'sentence')}>
                  Thử như câu
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Result — CÂU (SVO & Multi-Clause Decomposition) */}
        {!loading && result?.sentence && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                  result.aiSource === 'golden'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                    : result.aiSource === 'heuristic'
                      ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200'
                      : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200'
                }`}
              >
                {result.source}
              </span>
            </div>

            <SentenceStructureView
              data={result.sentence}
              onLookupWord={(word) => {
                setQuery(word);
                void lookup(word);
              }}
            />

            <p className="text-[11px] text-muted-foreground">
              Tip: bấm vào từ vựng hoặc chip S/V/O để tra từ đơn. Copy nhanh ngoài trình duyệt → dùng Desktop.
            </p>
            {/* Override ẩn: chỉ khi cụm ngắn bị nhận nhầm thành câu */}
            {wordCount(displayWord) <= 5 && !/[.?!;:]/.test(displayWord) && (
              <p className="text-[11px] text-muted-foreground">
                Chỉ cần nghĩa cụm?{' '}
                <button
                  type="button"
                  className="underline underline-offset-2 hover:text-foreground font-medium"
                  onClick={() => lookup(displayWord, 'phrase')}
                >
                  Tra lại như cụm
                </button>
              </p>
            )}
          </div>
        )}

        {/* Result — TỪ / CỤM (cùng thẻ nghĩa) */}
        {!loading && result && !result.sentence && (
          <div className="space-y-4">
            {/* Word header */}
            <div className="flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <h1 className="text-3xl font-black min-w-0 break-words [overflow-wrap:anywhere]">{displayWord}</h1>
                  {/* Source badge */}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium shrink-0">
                    {result.source}
                  </span>
                  {/* Nhãn nhẹ — không phải mode selector */}
                  {result.kind === 'phrase' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 font-medium shrink-0">
                      Cụm cố định
                    </span>
                  )}
                  {/* Badge từ đã lưu */}
                  {wordAlreadySaved && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-medium flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="h-3 w-3" /> Đã có trong sổ{savedTranslations.length > 1 ? ` (${savedTranslations.length} nghĩa)` : ''}
                    </span>
                  )}
                </div>

                {/* Pronunciation chips & speaker buttons */}
                <div className="flex flex-wrap items-center gap-2 mt-2.5 min-w-0">
                  {/* UK Badge & Button */}
                  <button
                    type="button"
                    onClick={() => speakWord(displayWord, 'en-GB')}
                    title="Nghe phát âm Anh - Anh (UK)"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 border border-blue-200/60 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 transition-colors text-xs font-semibold"
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    <span>🇬🇧 UK</span>
                    {formatIpa(ukPron?.ipa) && (
                      <span className="font-mono opacity-85">/{formatIpa(ukPron?.ipa)}/</span>
                    )}
                  </button>

                  {/* US Badge & Button */}
                  <button
                    type="button"
                    onClick={() => speakWord(displayWord, 'en-US')}
                    title="Nghe phát âm Anh - Mỹ (US)"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 border border-amber-200/60 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 transition-colors text-xs font-semibold"
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    <span>🇺🇸 US</span>
                    {formatIpa(usPron?.ipa) && (
                      <span className="font-mono opacity-85">/{formatIpa(usPron?.ipa)}/</span>
                    )}
                  </button>

                  {/* General IPA fallback */}
                  {formatIpa(singlePron?.ipa) && !ukPron && !usPron && (
                    <span className="text-xs bg-muted px-2.5 py-1 rounded-full font-mono text-muted-foreground">
                      /{formatIpa(singlePron?.ipa)}/
                    </span>
                  )}
                </div>
              </div>

              {/* Image */}
              {result.imageUrl && (
                <img
                  src={resolveImageSrc(result.imageUrl)}
                  alt={displayWord}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover shrink-0"
                />
              )}
            </div>

            {/* Primary / Most Common Meaning (Nghĩa phổ biến nhất) */}
            {primaryItem && (
              <div className="rounded-2xl p-4 bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      Nghĩa phổ biến nhất
                    </span>
                    {primaryItem.pos && primaryItem.pos !== 'other' && (
                      <span className="text-xs uppercase font-semibold text-muted-foreground tracking-wider px-2 py-0.5 rounded-md bg-muted/80">
                        {primaryItem.pos}
                      </span>
                    )}
                    {primaryItem.meaning.cefr && (
                      <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                        {primaryItem.meaning.cefr}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const isPrimarySaved = isMeaningSaved(primaryItem.meaning, primaryItem.globalIndex);
                    const isPrimarySaving = savingIndexes.has(primaryItem.globalIndex);
                    return (
                      <Button
                        variant={isPrimarySaved ? 'outline' : 'chunky'}
                        size="sm"
                        disabled={isPrimarySaved || isPrimarySaving}
                        onClick={() => handleSaveMeaning(primaryItem.meaning, primaryItem.globalIndex)}
                        className="shrink-0 text-xs"
                      >
                        {isPrimarySaving ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : isPrimarySaved ? (
                          <><CheckCircle2 className="h-3 w-3" /> Đã lưu</>
                        ) : (
                          <>＋ Lưu từ này</>
                        )}
                      </Button>
                    );
                  })()}
                </div>

                <div className="space-y-1">
                  <p className="text-base font-bold text-foreground leading-snug break-words [overflow-wrap:anywhere]">
                    {primaryItem.meaning.definition}
                  </p>
                  {primaryItem.meaning.definition_en && primaryItem.meaning.definition_en !== primaryItem.meaning.definition && (
                    <ExamInteractiveText
                      text={primaryItem.meaning.definition_en}
                      enabled
                      as="p"
                      inheritClassName
                      className="text-xs text-muted-foreground italic break-words [overflow-wrap:anywhere]"
                      contextSentence={primaryItem.meaning.definition_en}
                    />
                  )}
                </div>

                {primaryItem.meaning.example && (
                  <div className="pt-2 border-t border-amber-500/20">
                    <ExampleWithSub
                      example={primaryItem.meaning.example}
                      exampleVi={primaryItem.meaning.example_vi}
                      defaultShowVi
                      autoTranslateIfMissing
                      showSlowAudio
                      enClassName="text-xs font-medium italic text-slate-700 dark:text-slate-300 leading-snug break-words [overflow-wrap:anywhere]"
                      viClassName="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 not-italic leading-snug break-words [overflow-wrap:anywhere]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Secondary / Subsequent Meanings (Các nghĩa khác) */}
            {secondaryItems.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs uppercase tracking-widest text-muted-foreground italic font-semibold">
                    Các nghĩa khác ({secondaryItems.length})
                  </h2>
                  <div className="h-px flex-1 bg-border/60" />
                </div>

                <div className="space-y-4">
                  {Object.entries(secondaryGrouped).map(([pos, items]) => (
                    <div key={pos}>
                      {pos !== 'other' && (
                        <h3 className="text-xs uppercase tracking-widest text-muted-foreground/80 font-semibold mb-2">
                          {pos}
                        </h3>
                      )}
                      <div className="space-y-2">
                        {items.map(({ meaning, globalIndex }, i) => (
                          <div
                            key={globalIndex}
                            className="bg-muted/40 rounded-xl p-3 flex gap-3 items-start border border-border/50"
                          >
                            <span className="text-xs font-bold text-muted-foreground mt-0.5 min-w-[1.2rem]">
                              {i + 1}.
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-semibold text-sm leading-snug break-words [overflow-wrap:anywhere]">
                                  {meaning.definition}
                                </p>
                                {meaning.cefr && (
                                  <span className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-muted text-muted-foreground border">
                                    {meaning.cefr}
                                  </span>
                                )}
                              </div>
                              {meaning.definition_en && meaning.definition_en !== meaning.definition && (
                                <ExamInteractiveText
                                  text={meaning.definition_en}
                                  enabled
                                  as="p"
                                  inheritClassName
                                  className="text-xs text-muted-foreground mt-0.5 italic break-words [overflow-wrap:anywhere]"
                                  contextSentence={meaning.definition_en}
                                />
                              )}
                              {meaning.example && (
                                <div className="mt-1.5">
                                  <ExampleWithSub
                                    example={meaning.example}
                                    exampleVi={meaning.example_vi}
                                    defaultShowVi
                                    autoTranslateIfMissing
                                    showSlowAudio
                                    enClassName="text-xs font-medium italic text-slate-700 dark:text-slate-300 leading-snug break-words [overflow-wrap:anywhere]"
                                    viClassName="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 not-italic leading-snug break-words [overflow-wrap:anywhere]"
                                  />
                                </div>
                              )}
                            </div>
                            {(() => {
                              const isSecSaved = isMeaningSaved(meaning, globalIndex);
                              const isSecSaving = savingIndexes.has(globalIndex);
                              return (
                                <Button
                                  variant={isSecSaved ? 'outline' : 'chunky'}
                                  size="sm"
                                  disabled={isSecSaved || isSecSaving}
                                  onClick={() => handleSaveMeaning(meaning, globalIndex)}
                                  className="shrink-0 text-xs"
                                >
                                  {isSecSaving ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : isSecSaved ? (
                                    <><CheckCircle2 className="h-3 w-3" /> Đã lưu</>
                                  ) : (
                                    <>＋ Lưu</>
                                  )}
                                </Button>
                              );
                            })()}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Synonyms / Antonyms */}
            {((result.data.synonyms?.length ?? 0) > 0 || (result.data.antonyms?.length ?? 0) > 0) && (
              <div className="flex flex-col gap-3">
                {(result.data.synonyms?.length ?? 0) > 0 && (
                  <div>
                    <h2 className="text-xs uppercase tracking-widest text-muted-foreground italic mb-2 font-semibold">
                      Đồng nghĩa
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {result.data.synonyms!.slice(0, 8).map((s, i) => (
                        <button
                          key={`syn-${i}`}
                          type="button"
                          onClick={() => { setQuery(s); lookup(s); }}
                          className="px-3 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-sm hover:opacity-80 transition-opacity break-words max-w-full"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {(result.data.antonyms?.length ?? 0) > 0 && (
                  <div>
                    <h2 className="text-xs uppercase tracking-widest text-muted-foreground italic mb-2 font-semibold">
                      Trái nghĩa
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {result.data.antonyms!.slice(0, 8).map((s, i) => (
                        <button
                          key={`ant-${i}`}
                          type="button"
                          onClick={() => { setQuery(s); lookup(s); }}
                          className="px-3 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-sm hover:opacity-80 transition-opacity break-words max-w-full"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Morphology / Cấu tạo từ */}
            {morphology && (morphology.rootWord || (morphology.prefixes?.length ?? 0) > 0 || (morphology.suffixes?.length ?? 0) > 0) && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <GitFork className="h-4 w-4" />
                  <span>Cấu tạo từ (Morphology)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {morphology.rootWord && (
                    <div className="bg-background/80 rounded-lg p-2 border border-border/40">
                      <span className="font-semibold text-muted-foreground">Từ gốc: </span>
                      <button
                        type="button"
                        onClick={() => { setQuery(morphology.rootWord!); lookup(morphology.rootWord!); }}
                        className="font-bold text-primary hover:underline"
                      >
                        {morphology.rootWord}
                      </button>
                      {morphology.rootMeaning && (
                        <span className="text-muted-foreground ml-1">({morphology.rootMeaning})</span>
                      )}
                    </div>
                  )}
                  {(morphology.prefixes?.length ?? 0) > 0 && (
                    <div className="bg-background/80 rounded-lg p-2 border border-border/40">
                      <span className="font-semibold text-muted-foreground">Tiền tố: </span>
                      {morphology.prefixes!.map((p, i) => (
                        <span key={i} className="inline-block mr-2 font-medium text-foreground">
                          <code className="bg-muted px-1 rounded text-[11px]">{p.affix}</code> {p.meaning_vi ? `(${p.meaning_vi})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {(morphology.suffixes?.length ?? 0) > 0 && (
                    <div className="bg-background/80 rounded-lg p-2 border border-border/40">
                      <span className="font-semibold text-muted-foreground">Hậu tố: </span>
                      {morphology.suffixes!.map((s, i) => (
                        <span key={i} className="inline-block mr-2 font-medium text-foreground">
                          <code className="bg-muted px-1 rounded text-[11px]">{s.affix}</code> {s.meaning_vi ? `(${s.meaning_vi})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Collocations */}
            {collocations.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Link2 className="h-4 w-4 text-indigo-500" />
                  <h2 className="text-xs uppercase tracking-widest text-muted-foreground italic font-semibold">
                    Cụm từ hay đi kèm (Collocations)
                  </h2>
                </div>
                <div className="space-y-2">
                  {collocations.map((col, i) => (
                    <div
                      key={`col-${i}`}
                      className="bg-indigo-500/5 hover:bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <ExamInteractiveText
                            text={col.phrase}
                            enabled
                            as="span"
                            inheritClassName
                            className="font-semibold text-sm text-foreground break-words"
                            contextSentence={col.example || col.phrase}
                          />
                          {col.type && (
                            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                              {col.type}
                            </span>
                          )}
                        </div>
                        {col.meaning_vi && (
                          <p className="text-xs text-muted-foreground mt-0.5">{col.meaning_vi}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => { setQuery(col.phrase); lookup(col.phrase); }}
                        className="shrink-0 p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Tra cụm từ này"
                      >
                        <Search className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Word family — các từ phái sinh kèm nghĩa */}
            {familyWords.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-xs uppercase tracking-widest text-muted-foreground italic font-semibold">
                    Họ từ vựng ({familyWords.length})
                  </h2>
                  <div className="h-px flex-1 bg-border/60" />
                </div>
                <div className="space-y-2">
                  {familyWords.map((fw, i) => (
                    <button
                      key={`${fw.word}-${i}`}
                      type="button"
                      onClick={() => { setQuery(fw.word); lookup(fw.word); }}
                      className="w-full bg-muted/40 rounded-xl p-3 flex gap-3 items-center border border-border/50 text-left hover:bg-muted transition-colors group"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm break-words [overflow-wrap:anywhere] group-hover:text-primary transition-colors">
                            {fw.word}
                          </span>
                          {fw.pos && (
                            <span className="text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/40">
                              {fw.pos}
                            </span>
                          )}
                        </div>
                        {fw.meaning && (
                          <p className="text-xs text-muted-foreground leading-snug mt-1 break-words [overflow-wrap:anywhere]">
                            {fw.meaning}
                          </p>
                        )}
                      </div>
                      <Search className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* No meanings fallback */}
            {!primaryItem && allMeanings.length === 0 && hasPronunciations && (
              <p className="text-muted-foreground text-sm">Chỉ tìm được phát âm, không có nghĩa.</p>
            )}

            {/* Override phụ — chỉ cụm, không lộ mode trước khi tra */}
            {result.kind === 'phrase' && (
              <p className="text-[11px] text-muted-foreground pt-1">
                Muốn xem như cả câu?{' '}
                <button
                  type="button"
                  className="underline underline-offset-2 hover:text-foreground font-medium"
                  onClick={() => lookup(displayWord, 'sentence')}
                >
                  Phân tích câu
                </button>
              </p>
            )}
          </div>
        )}

        {/* History — show when no result and not loading */}
        {isHydrated && !loading && !result && !error && history.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-muted-foreground">Đã tra gần đây</p>
              <button
                type="button"
                onClick={() => { clearHistory(); setHistory([]); }}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <X className="h-3 w-3" /> Xóa lịch sử
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {history.map(word => (
                <button
                  key={word}
                  type="button"
                  onClick={() => { setQuery(word); lookup(word); }}
                  className="px-3 py-1.5 rounded-full bg-muted text-sm hover:bg-primary hover:text-primary-foreground transition-colors"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        )}
          </>
        )}
      </div>
      </div>
    </StudentShell>
  );
}
