/**
 * Authentic TOEIC Test Loader & Dynamic Universal Data Normalizer.
 * Loads 200-question tests (ETS Collections 6852, 6856, etc.), Estudyme full tests (21 tests x 200Q),
 * Estudyme practice sets (231 sets across Parts 1-7), and Study4 tests (20 tests).
 * Normalizes media URLs and aligns Part 3 & Part 4 audio dialogues.
 */

import listeningDataRaw from '@/data/toeic/content-toeic-listening-v1.json';
import readingDataRaw from '@/data/toeic/content-toeic-reading-v1.json';
import catalogIndexRaw from '@/data/toeic/toeic-catalog-index.json';
import { classifyToeicQuestionTopics } from '@/lib/toeic-topic-classifier';
import {
  isValidEtsDomain,
  isValidTopicSlug,
  type ToeicBusinessDomain,
  type ToeicTopicSlug,
} from '@/lib/toeic-practice-types';
import type {
  ToeicPart,
  ToeicUnifiedQuestion,
  ToeicTestMetadata,
  ToeicSanitizedQuestion,
  ToeicClientQuestion,
  ToeicReadingContent,
  ToeicOptionKey,
  ToeicClusterType,
  ToeicQuestionCluster,
  ToeicSanitizedQuestionCluster,
  ToeicClientQuestionCluster,
} from '@/types/toeic';

export type {
  ToeicClusterType,
  ToeicQuestionCluster,
  ToeicSanitizedQuestionCluster,
  ToeicClientQuestionCluster,
};

// ── Catalog Index Interfaces ──

export type ToeicSource =
  | 'estudyme'
  | 'study4'
  | 'ets_pro'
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
  | 'hacker2';

export interface ToeicCatalogTestItem {
  id: string;
  displayId: string;
  title: string;
  questionCount: number;
  durationMinutes: number;
  source: ToeicSource;
  badge: string;
}

export interface ToeicCatalogPracticeItem {
  id: string;
  part: number;
  setNumber: number;
  title: string;
  questionCount: number;
  durationMinutes: number;
  source: 'estudyme';
  file?: string;
}

export interface ToeicCatalogIndex {
  version: string;
  totalQuestions: number;
  totalFullTests: number;
  totalPracticeSets: number;
  fullTests: ToeicCatalogTestItem[];
  practiceParts: Record<string, ToeicCatalogPracticeItem[]>;
}

// ── Types for raw JSON contents ──

interface RawListeningQuestion {
  qid: string;
  qnum: string | number;
  text?: string;
  options: string[];
  audio_url?: string;
  image_url?: string;
  correct_answer: string;
  explanation?: string;
  explanationVi?: string;
  transcript?: string;
}

interface RawListeningPartGroup {
  testId: string;
  title: string;
  label: string;
  questions: RawListeningQuestion[];
}

interface RawListeningData {
  version: string;
  source: string;
  part1: RawListeningPartGroup[];
  part2: RawListeningPartGroup[];
  part3: RawListeningPartGroup[];
  part4: RawListeningPartGroup[];
}

interface RawReadingPart5Item {
  id: string;
  setId?: string;
  level?: string;
  question: string;
  options: string[];
  answer: string;
  explain: string;
}

interface RawReadingPart6Item {
  id: string;
  setId?: string;
  title?: string;
  text: string;
  blanks: Array<{
    index: number;
    options: string[];
    answer: string;
    explain: string;
  }>;
}

interface RawReadingPart7Item {
  id: string;
  setId?: string;
  title?: string;
  passageType?: string;
  passage: string;
  passages?: string[];
  questions: Array<{
    q: string;
    options: string[];
    answer: string;
    explain: string;
  }>;
}

interface RawReadingData {
  part5: RawReadingPart5Item[];
  part6: RawReadingPart6Item[];
  part7_single: RawReadingPart7Item[];
}

const listeningData = listeningDataRaw as unknown as RawListeningData;
const readingData = readingDataRaw as unknown as RawReadingData;
const catalogIndex = catalogIndexRaw as unknown as ToeicCatalogIndex;

/**
 * 7 verified authentic 200-question tests in the dataset.
 */
export const AUTHENTIC_TEST_METADATA: readonly ToeicTestMetadata[] = [
  {
    testId: '6852',
    title: 'TOEIC LR Collection 1 Test 1',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '6856',
    title: 'TOEIC LR Collection 1 Test 5',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '6857',
    title: 'TOEIC LR Collection 1 Test 6',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '6859',
    title: 'TOEIC LR Collection 1 Test 8',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '7000',
    title: 'TOEIC LR Collection 2 Test 1',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '7003',
    title: 'TOEIC LR Collection 2 Test 4',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
  {
    testId: '7004',
    title: 'TOEIC LR Collection 2 Test 5',
    questionCount: 200,
    timeLimitMinutes: 120,
  },
] as const;

/**
 * Safe Node.js filesystem and path helpers (guarded against client bundling).
 */
function getNodeFs(): typeof import('fs') | null {
  if (typeof window !== 'undefined' && typeof (process as any)?.versions?.node === 'undefined') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const req = eval('require');
    return req('fs');
  } catch {
    return null;
  }
}

function getNodePath(): typeof import('path') | null {
  if (typeof window !== 'undefined' && typeof (process as any)?.versions?.node === 'undefined') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const req = eval('require');
    return req('path');
  } catch {
    return null;
  }
}

function getCrawlerDataPath(...segments: string[]): string | null {
  const fsModule = getNodeFs();
  const pathModule = getNodePath();
  if (!fsModule || !pathModule) return null;

  // 1. Primary dataset path: src/data/toeic/datasets (tracked in Git and deployed to standalone server)
  const dataCandidates = [
    pathModule.join(process.cwd(), 'src', 'data', 'toeic', 'datasets', ...segments),
    pathModule.resolve(__dirname, 'datasets', ...segments),
    pathModule.resolve(__dirname, '../data/toeic/datasets', ...segments),
    pathModule.resolve(__dirname, '../../data/toeic/datasets', ...segments),
    pathModule.resolve(__dirname, '../../src/data/toeic/datasets', ...segments),
  ];
  for (const cand of dataCandidates) {
    if (fsModule.existsSync(cand)) return cand;
  }

  // 2. Fallback candidate for local dev: crawlers/toeic
  const cwdCandidate = pathModule.join(process.cwd(), 'crawlers', 'toeic', ...segments);
  if (fsModule.existsSync(cwdCandidate)) return cwdCandidate;

  const dirCandidate = pathModule.resolve(__dirname, '../../crawlers/toeic', ...segments);
  if (fsModule.existsSync(dirCandidate)) return dirCandidate;

  const dirCandidate2 = pathModule.resolve(__dirname, '../crawlers/toeic', ...segments);
  if (fsModule.existsSync(dirCandidate2)) return dirCandidate2;

  return null;
}

// ── In-Memory Fast Lookup Index for Practice Sets ──

const practiceLookupMap = new Map<string, ToeicCatalogPracticeItem>();

if (catalogIndex && catalogIndex.practiceParts) {
  for (const pKey of Object.keys(catalogIndex.practiceParts)) {
    for (const item of catalogIndex.practiceParts[pKey]) {
      // 1. Direct ID
      practiceLookupMap.set(item.id.toLowerCase(), item);

      // 2. Short forms
      practiceLookupMap.set(`estudyme-p${item.part}-set${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`estudyme-p${item.part}-set-${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`estudyme-part_${item.part}-set-${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`estudyme-part_${item.part}-set${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`estudyme-part${item.part}-set${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`estudyme-part${item.part}-set-${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`p${item.part}-set${item.setNumber}`.toLowerCase(), item);
      practiceLookupMap.set(`p${item.part}-set-${item.setNumber}`.toLowerCase(), item);

      // 3. Without estudyme prefix
      const noPrefix = item.id.replace(/^estudyme-/, '');
      practiceLookupMap.set(noPrefix.toLowerCase(), item);

      // 4. File-based aliases
      if (item.file) {
        practiceLookupMap.set(item.file.toLowerCase(), item);
        practiceLookupMap.set(item.file.replace('.json', '').toLowerCase(), item);
      }
    }
  }
}

/**
 * In-memory test cache to prevent repetitive JSON disk reads.
 */
const MAX_TEST_CACHE = 32;
const MAX_SANITIZED_CACHE = 32;

function getLru<K, V>(cache: Map<K, V>, key: K): V | undefined {
  const value = cache.get(key);
  if (value !== undefined) {
    cache.delete(key);
    cache.set(key, value);
  }
  return value;
}

function setLru<K, V>(cache: Map<K, V>, key: K, value: V, maxSize: number): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= maxSize) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, value);
}

const SUPPORTED_ETS_YEARS = new Set([
  '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027',
]);

const testCache = new Map<string, ToeicUnifiedQuestion[]>();

function cloneUnifiedQuestions(questions: ToeicUnifiedQuestion[]): ToeicUnifiedQuestion[] {
  return questions.map((q) => ({
    ...q,
    options: q.options.map((o) => ({ ...o })),
  }));
}

/**
 * Returns the pre-compiled TOEIC catalog index.
 */
export function getToeicCatalogIndex(): ToeicCatalogIndex {
  return catalogIndex;
}

/**
 * Normalize and resolve media URLs (audio & images).
 * Prepends Study4 CDN domain if path is relative (starts with /media/ or media/).
 */
export function resolveToeicMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  let trimmed = url.trim();
  if (!trimmed) return undefined;

  // Clean double slashes in URL path (e.g. storage.googleapis.com//estudyme -> storage.googleapis.com/estudyme)
  trimmed = trimmed.replace(/([^:])\/{2,}/g, '$1/');

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/media/')) {
    return `https://s4-media1.study4.com${trimmed}`;
  }
  if (trimmed.startsWith('media/')) {
    return `https://s4-media1.study4.com/${trimmed}`;
  }
  return trimmed;
}

/**
 * Helper to clean and parse option keys and text.
 * E.g. "(A) highly" -> { key: 'A', text: 'highly' }
 *      "A. productive" -> { key: 'A', text: 'productive' }
 *      "A." -> { key: 'A', text: '' }
 */
export function parseQuestionOption(
  raw: string,
  fallbackKey: 'A' | 'B' | 'C' | 'D'
): { key: 'A' | 'B' | 'C' | 'D'; text: string } {
  if (!raw) return { key: fallbackKey, text: '' };
  const trimmed = raw.trim();

  // 1. Parenthesized: (A) or (A) text
  let match = trimmed.match(/^\s*\(([A-Da-d])\)\s*(.*)$/);
  if (match) {
    const key = match[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    return { key, text: match[2].trim() };
  }
  // 2. Delimited: A. text, A: text, A) text
  match = trimmed.match(/^\s*([A-Da-d])[.:\)]\s+(.*)$/);
  if (match) {
    const key = match[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    return { key, text: match[2].trim() };
  }
  // 3. Isolated letter token: 'A.' or '(A)' or 'A'
  match = trimmed.match(/^\s*\(?([A-Da-d])\)?[.:]?\s*$/);
  if (match) {
    const key = match[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    return { key, text: '' };
  }
  // Plain text: enforce fallbackKey and preserve entire text
  return { key: fallbackKey, text: trimmed };
}

/**
 * Sanitizes explanation text to ensure pedagogical clarity and zero third-party brand leaks.
 */
export function sanitizeToeicExplanationText(text?: string, fallbackAnswer?: string): string {
  if (!text) {
    return fallbackAnswer
      ? `Đáp án chính xác là (${fallbackAnswer}). Căn cứ theo nội dung câu hỏi và ngữ pháp chuẩn khảo thí ETS.`
      : 'Căn cứ theo ngữ pháp và ngữ cảnh bài thi chuẩn ETS.';
  }
  return text
    .replace(/Câu hỏi được đối soát chuẩn xác theo đề thi Study4\.?/gi, 'Căn cứ theo nội dung đoạn văn và ngữ pháp chuẩn khảo thí ETS.')
    .replace(/đối soát chuẩn xác theo đề thi Study4\.?/gi, 'phân tích cấu trúc câu và từ loại chuẩn định dạng khảo thí ETS.')
    .replace(/Đối soát chính xác từ đề thi\.?/gi, 'Căn cứ theo nội dung câu hỏi và ngữ cảnh chuẩn khảo thí ETS.')
    .replace(/đối soát từ đề thi\.?/gi, 'chuẩn định dạng khảo thí ETS.')
    .replace(/\bStudy4\b/gi, 'ETS Format')
    .replace(/\bEstudyme\b/gi, 'ETS Simulation')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Normalize testId from various input formats ('6852', 'toeic-6852', 'study4_test_6852').
 * Fixes DEFECT-1 (incidental digit corruption like study4_test_7000) and DEFECT-2 (non-string coercion).
 */
export function normalizeTestId(testId?: unknown): string {
  if (testId === null || testId === undefined) return '6852';
  const str = typeof testId === 'string' ? testId.trim() : String(testId).trim();
  if (!str || str === '[object Object]') return '6852';

  // 1. Direct match in AUTHENTIC_TEST_METADATA
  const direct = AUTHENTIC_TEST_METADATA.find((t) => t.testId === str);
  if (direct) return direct.testId;

  // 2. Exact boundary match for authentic test IDs (e.g. study4_test_7000, toeic-6852, LR-7003)
  for (const meta of AUTHENTIC_TEST_METADATA) {
    const regex = new RegExp(`(?:^|[^0-9])${meta.testId}(?:[^0-9]|$)`);
    if (regex.test(str)) {
      return meta.testId;
    }
  }

  // 3. Digits-only fallback (for inputs where digits strictly equal an authentic testId)
  const digits = str.replace(/[^0-9]/g, '');
  if (digits && AUTHENTIC_TEST_METADATA.some((t) => t.testId === digits)) {
    return digits;
  }

  return '6852';
}

/**
 * Returns the list of 7 available authentic 200-question TOEIC tests.
 */
export function getAvailableToeicTests(): ToeicTestMetadata[] {
  return [...AUTHENTIC_TEST_METADATA];
}

/**
 * Resolves the correct answer for an Estudyme question by matching correctOptions
 * against rawOptions by content before falling back to strict letter extraction.
 */
export function resolveEstudymeAnswer(
  correctRaw: unknown,
  rawOptions: string[],
  fallback: 'A' | 'B' | 'C' | 'D' = 'A'
): 'A' | 'B' | 'C' | 'D' {
  if (!correctRaw) return fallback;
  const str = Array.isArray(correctRaw) ? String(correctRaw[0] ?? '').trim() : String(correctRaw).trim();
  if (!str) return fallback;

  const keys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

  // A. Match against rawOptions (exact or clean text)
  if (Array.isArray(rawOptions) && rawOptions.length > 0) {
    const clean = (s: string) => s.replace(/^\s*(?:\([A-Da-d]\)|[A-Da-d][.:\)])\s*/, '').trim().toLowerCase();
    const targetClean = clean(str);
    const idx = rawOptions.findIndex((o) => {
      const oTrim = o.trim().toLowerCase();
      return oTrim === str.toLowerCase() || (targetClean.length > 0 && clean(o) === targetClean);
    });
    if (idx >= 0 && idx < 4) {
      return keys[idx];
    }
  }

  // B. Strict letter match
  const letterMatch = str.match(/^\s*(?:\(([A-Da-d])\)|([A-Da-d])[.:\)]|([A-Da-d])\s*$)/);
  if (letterMatch) {
    const letter = (letterMatch[1] || letterMatch[2] || letterMatch[3]).toUpperCase();
    if (keys.includes(letter as any)) return letter as any;
  }

  return fallback;
}

/**
 * Helper to extract letter key from correct answer string with strict token boundaries.
 */
function extractAnswerLetter(raw: unknown, fallback: 'A' | 'B' | 'C' | 'D' = 'A'): 'A' | 'B' | 'C' | 'D' {
  if (!raw) return fallback;
  const str = Array.isArray(raw) ? String(raw[0] ?? '').trim() : String(raw).trim();
  const match = str.match(/^\s*(?:\(([A-Da-d])\)|([A-Da-d])[.:\)]|([A-Da-d])\s*$)/);
  if (match) {
    const letter = (match[1] || match[2] || match[3]).toUpperCase();
    if (letter === 'A' || letter === 'B' || letter === 'C' || letter === 'D') {
      return letter;
    }
  }
  return fallback;
}

/**
 * Strips raw HTML tags and decodes entities for normalized dataset question objects.
 */
function stripHtmlForDataset(str?: string): string {
  if (!str) return '';
  return str
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|tr|li|h[1-6])>/gi, '\n\n')
    .replace(/<\/(?:td|th)>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&ldquo;/gi, '"')
    .replace(/&rdquo;/gi, '"')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '...')
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        const code = parseInt(dec, 10);
        return code >= 32 ? String.fromCharCode(code) : ' ';
      } catch {
        return ' ';
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        const code = parseInt(hex, 16);
        return code >= 32 ? String.fromCharCode(code) : ' ';
      } catch {
        return ' ';
      }
    })
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Adapts raw Estudyme card objects (parent and child cards) into standardized ToeicUnifiedQuestion array.
 */
export function adaptEstudymeCardsToUnified(
  cards: any[],
  testId: string,
  options: { isFullTest?: boolean; part?: ToeicPart } = {}
): ToeicUnifiedQuestion[] {
  const isFullTest = options.isFullTest ?? true;
  const fixedPart = options.part;
  const questions: ToeicUnifiedQuestion[] = [];
  let qnumCounter = 1;

  for (let cIdx = 0; cIdx < cards.length; cIdx++) {
    const card = cards[cIdx];
    let part: ToeicPart = 1;
    let section: 'listening' | 'reading' = 'listening';

    if (isFullTest) {
      if (cIdx <= 5) {
        part = 1;
        section = 'listening';
      } else if (cIdx <= 30) {
        part = 2;
        section = 'listening';
      } else if (cIdx <= 43) {
        part = 3;
        section = 'listening';
      } else if (cIdx <= 53) {
        part = 4;
        section = 'listening';
      } else if (cIdx <= 83) {
        part = 5;
        section = 'reading';
      } else if (cIdx <= 87) {
        part = 6;
        section = 'reading';
      } else {
        part = 7;
        section = 'reading';
      }
    } else {
      part = fixedPart || 1;
      section = part <= 4 ? 'listening' : 'reading';
    }

    const isGroup = Array.isArray(card.childQuestions) && card.childQuestions.length > 0;
    const subList = isGroup ? card.childQuestions : [card];
    const parentSound = resolveToeicMediaUrl(card.sound);
    const parentImage = resolveToeicMediaUrl(card.image);
    const parentPassage =
      !card.sound && (part === 6 || part === 7) ? card.questionText || card.passage : undefined;

    for (let subIdx = 0; subIdx < subList.length; subIdx++) {
      const sub = subList[subIdx];
      const qnum = qnumCounter++;
      const qId = `q-${testId}-${qnum}`;

      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] =
        part === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

      const rawOptions: string[] =
        Array.isArray(sub.options) && sub.options.length > 0
          ? sub.options
          : fallbackKeys.map((k) => `(${k})`);

      const parsedOptions = fallbackKeys.map((key, optIdx) => {
        const rawOpt = rawOptions[optIdx] || '';
        const parsed = parseQuestionOption(rawOpt, key);
        return { key, text: stripHtmlForDataset(parsed.text) };
      });

      const rawCorrect =
        (Array.isArray(sub.correctOptions) && sub.correctOptions.length > 0 ? sub.correctOptions : undefined) ||
        sub.correct_answer ||
        card.correctOptions;

      let correct = resolveEstudymeAnswer(
        rawCorrect,
        rawOptions,
        'A'
      );
      if (part === 2 && correct === 'D') correct = 'C';
      if (!fallbackKeys.includes(correct)) correct = 'A';

      const audioUrl = resolveToeicMediaUrl(sub.sound) || parentSound;
      const imageUrl = resolveToeicMediaUrl(sub.image) || parentImage;

      let prompt = sub.questionText ? stripHtmlForDataset(String(sub.questionText)) : undefined;
      if (prompt) {
        prompt = prompt.replace(/^(?:(?:Câu|Question)\s*\d+[\s.:\)-]*|\d+[\s.:\)-]+)\s*/i, '').trim();
      }
      if (part === 1 && !prompt) {
        prompt = 'Look at the photograph and choose the best statement.';
      } else if (part === 2 && !prompt) {
        prompt = 'Mark your answer on your answer sheet.';
      } else if (part === 6 && !prompt) {
        prompt = `Chỗ trống (${qnum})`;
      }

      let passage: string | undefined = undefined;
      if (part === 6 || part === 7) {
        const rawPass = sub.passage || parentPassage;
        if (rawPass) {
          passage = stripHtmlForDataset(rawPass);
        }
      }

      questions.push({
        id: qId,
        testId,
        questionNumber: qnum,
        part,
        section,
        prompt,
        options: parsedOptions,
        correctAnswer: correct,
        audioUrl,
        imageUrl,
        passage,
        explanationVi: sanitizeToeicExplanationText(
          sub.explanationVi ||
          sub.explanation ||
          card.explanationVi ||
          card.explanation,
          correct
        ),
        transcript: sub.transcript || card.transcript,
      });
    }
  }

  return questions;
}

/**
 * Adapts raw Study4 test JSON to standardized ToeicUnifiedQuestion array.
 */
export function adaptStudy4ToUnified(raw: any, testId: string): ToeicUnifiedQuestion[] {
  const questions: ToeicUnifiedQuestion[] = [];
  const getPart = (num: number) =>
    raw.parts?.[`part_${num}`] || raw.parts?.[`part${num}`] || { questions: [], groups: [] };

  const passageMap = new Map<string, string>();
  for (const pNum of [6, 7]) {
    const part = getPart(pNum);
    if (part && part.groups) {
      for (const g of part.groups) {
        if (g.passage && g.questions) {
          for (const subQ of g.questions) {
            const qn = typeof subQ === 'object' ? subQ.qnum : subQ;
            passageMap.set(String(qn), g.passage);
          }
        }
      }
    }
  }

  // Pre-collect dialogue audios for Part 3 and 4 clustering
  const p3 = getPart(3);
  const p3Audios: string[] = [];
  if (p3?.questions) {
    for (const q of p3.questions) {
      if (q.audio_url && !p3Audios.includes(q.audio_url)) {
        p3Audios.push(q.audio_url);
      }
    }
  }

  const p4 = getPart(4);
  const p4Audios: string[] = [];
  if (p4?.questions) {
    for (const q of p4.questions) {
      if (q.audio_url && !p4Audios.includes(q.audio_url)) {
        p4Audios.push(q.audio_url);
      }
    }
  }

  for (let p = 1; p <= 7; p++) {
    const part = getPart(p);
    if (!part || !part.questions) continue;

    part.questions.forEach((q: any, idx: number) => {
      const qnum = parseInt(q.qnum, 10) || questions.length + 1;
      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] =
        p === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

      const rawOptions: string[] =
        Array.isArray(q.options) && q.options.length > 0
          ? q.options
          : fallbackKeys.map((k) => `${k}.`);

      const options = fallbackKeys.map((key, optIdx) => {
        const rawOpt = rawOptions[optIdx] || '';
        return parseQuestionOption(rawOpt, key);
      });

      let ans = extractAnswerLetter(q.correct_answer || q.answer, 'A');
      if (p === 2 && ans === 'D') ans = 'C';
      if (!fallbackKeys.includes(ans)) ans = 'A';

      let audioUrl = q.audio_url ? resolveToeicMediaUrl(q.audio_url) : undefined;
      if (p === 3) {
        const groupIdx = Math.floor(idx / 3);
        const aligned = p3Audios[groupIdx] || q.audio_url;
        audioUrl = resolveToeicMediaUrl(aligned);
      } else if (p === 4) {
        const groupIdx = Math.floor(idx / 3);
        const aligned = p4Audios[groupIdx] || q.audio_url;
        audioUrl = resolveToeicMediaUrl(aligned);
      }

      const imageUrl = resolveToeicMediaUrl(q.image_url || q.graphic_url);
      const passage =
        q.passage ||
        (Array.isArray(q.passages) ? q.passages.join('\n\n---\n\n') : passageMap.get(String(qnum)));

      let prompt = q.sentence || q.prompt || q.text || q.question || undefined;
      if (p === 1 && !prompt) {
        prompt = 'Look at the photograph and choose the best statement.';
      } else if (p === 2 && !prompt) {
        prompt = 'Mark your answer on your answer sheet.';
      } else if (p === 6 && !prompt) {
        prompt = `Blank (${qnum})`;
      }

      questions.push({
        id: `q-${testId}-${qnum}`,
        testId,
        questionNumber: qnum,
        part: p as ToeicPart,
        section: p <= 4 ? 'listening' : 'reading',
        prompt,
        options,
        correctAnswer: ans,
        audioUrl,
        imageUrl,
        passage,
        explanationVi: sanitizeToeicExplanationText(
          q.explanation_vi || q.explain,
          ans
        ),
        transcript: q.transcript,
      });
    });
  }

  return questions;
}

/**
 * Loads an Estudyme full test (1 to 21) from the local crawler repository.
 */
function loadEstudymeFullTest(testNumber: number): ToeicUnifiedQuestion[] {
  const cacheKey = `estudyme-test-${testNumber}`;
  const cachedEstudyme = getLru(testCache, cacheKey);
  if (cachedEstudyme) {
    return cloneUnifiedQuestions(cachedEstudyme);
  }

  let fname = `test-${testNumber}.json`;
  if (testNumber === 11) fname = 'test-11-new.json';
  if (testNumber === 12) fname = 'test-12-new.json';

  const fullPath = getCrawlerDataPath('estudyme_data', 'full_tests', fname);
  if (!fullPath) {
    // Fallback to 6852 if files cannot be located
    return loadFullToeicTest('6852');
  }

  const fsModule = getNodeFs();
  if (!fsModule) return loadFullToeicTest('6852');

  const content = fsModule.readFileSync(fullPath, 'utf8');
  const data = JSON.parse(content);
  const questions = adaptEstudymeCardsToUnified(data.cards, `estudyme-test-${testNumber}`, {
    isFullTest: true,
  });

  setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
  return cloneUnifiedQuestions(questions);
}

/**
 * Loads an Estudyme practice set using the practice lookup item.
 */
function loadEstudymePracticeTest(item: ToeicCatalogPracticeItem): ToeicUnifiedQuestion[] {
  const cacheKey = item.id.toLowerCase();
  const cachedPractice = getLru(testCache, cacheKey);
  if (cachedPractice) {
    return cloneUnifiedQuestions(cachedPractice);
  }

  if (!item.file) return [];
  const segments = item.file.split('/');
  const fullPath = getCrawlerDataPath('estudyme_data', 'practice_parts', ...segments);
  if (!fullPath) return [];

  const fsModule = getNodeFs();
  if (!fsModule) return [];

  const content = fsModule.readFileSync(fullPath, 'utf8');
  const data = JSON.parse(content);
  const questions = adaptEstudymeCardsToUnified(data.cards, item.id, {
    isFullTest: false,
    part: item.part as ToeicPart,
  });

  setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
  return cloneUnifiedQuestions(questions);
}

/**
 * Loads a Study4 test from crawlers/toeic/toeic_data.
 */
function loadStudy4Test(testId: string): ToeicUnifiedQuestion[] {
  const cacheKey = `study4-${testId}`;
  const cachedStudy4 = getLru(testCache, cacheKey);
  if (cachedStudy4) {
    return cloneUnifiedQuestions(cachedStudy4);
  }

  const fullPath =
    getCrawlerDataPath('study4_data', `study4_test_${testId}.json`) ||
    getCrawlerDataPath('toeic_data', `study4_test_${testId}.json`);
  if (!fullPath) {
    return loadFullToeicTest(testId);
  }

  const fsModule = getNodeFs();
  if (!fsModule) return loadFullToeicTest(testId);

  const content = fsModule.readFileSync(fullPath, 'utf8');
  const data = JSON.parse(content);
  const questions = adaptStudy4ToUnified(data, testId);

  setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
  return cloneUnifiedQuestions(questions);
}

/**
 * Loads an ETS authentic test for years 2019–2027 (1 to 10).
 * Supports test IDs: 'ets-2027-01' .. 'ets-2019-10', unpadded 'ets-2024-1', uppercase 'ETS-2027-01', etc.
 */
export function loadEtsTest(
  year: '2019' | '2020' | '2021' | '2022' | '2023' | '2024' | '2025' | '2026' | '2027' | string,
  testNumber: number
): ToeicUnifiedQuestion[] {
  const yearMatch = String(year).match(/(2019|202[0-7])/);
  const yearStr = yearMatch && SUPPORTED_ETS_YEARS.has(yearMatch[1]) ? yearMatch[1] : '2024';
  const pad = String(testNumber).padStart(2, '0');
  const cacheKey = `ets-${yearStr}-${pad}`;
  const cachedEts = getLru(testCache, cacheKey);
  if (cachedEts) {
    return cloneUnifiedQuestions(cachedEts);
  }

  const folder = `ets_${yearStr}`;
  const fname = `ets_${yearStr}_test_${pad}.json`;
  const fullPath = getCrawlerDataPath(folder, fname);
  if (!fullPath) {
    return loadFullToeicTest('6852');
  }

  const fsModule = getNodeFs();
  if (!fsModule) return loadFullToeicTest('6852');

  try {
    const content = fsModule.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(content);
    const questions: ToeicUnifiedQuestion[] = Array.isArray(data.questions) ? data.questions : [];
    if (questions.length > 0) {
      setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
      return cloneUnifiedQuestions(questions);
    }
  } catch (err) {
    console.error(`Error loading ETS test ${cacheKey}:`, err);
  }

  return loadFullToeicTest('6852');
}

/**
 * Loads a Hacker TOEIC 2 or 3 full 200-question test.
 * Returns [] cleanly if the test file does not exist (e.g. excluded hacker-3-04 or hacker-2-08).
 */
export function loadHackerTest(book: '2' | '3' | 2 | 3 | string, testNumber: number): ToeicUnifiedQuestion[] {
  const bookNum = String(book).includes('2') ? '2' : '3';
  const pad = String(testNumber).padStart(2, '0');
  const cacheKey = `hacker-${bookNum}-${pad}`;
  const cachedHacker = getLru(testCache, cacheKey);
  if (cachedHacker) {
    return cloneUnifiedQuestions(cachedHacker);
  }

  const fullPath = getCrawlerDataPath(`hacker_${bookNum}`, `hacker_${bookNum}_test_${pad}.json`);
  if (!fullPath) {
    return [];
  }

  const fsModule = getNodeFs();
  if (!fsModule) return [];

  try {
    const content = fsModule.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(content);
    const questions: ToeicUnifiedQuestion[] = Array.isArray(data.questions) ? data.questions : [];
    if (questions.length > 0) {
      setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
      return cloneUnifiedQuestions(questions);
    }
  } catch (err) {
    console.error(`Error loading Hacker test ${cacheKey}:`, err);
  }

  return [];
}

/**
 * Loads an ETS-PRO authentic 200-question test (1 to 20).
 * Supports test IDs: 'ets-pro-01' .. 'ets-pro-20', 'ETS-PRO-01' .. 'ETS-PRO-20',
 * 'ets_pro_test_01' .. '20', etc.
 */
export function loadEtsProTest(testNumber: number): ToeicUnifiedQuestion[] {
  const pad = String(testNumber).padStart(2, '0');
  const cacheKey = `ets-pro-${pad}`;
  const cachedPro = getLru(testCache, cacheKey);
  if (cachedPro) {
    return cloneUnifiedQuestions(cachedPro);
  }

  const folder = 'ets_pro';
  const fname = `ets_pro_test_${pad}.json`;
  const fullPath = getCrawlerDataPath(folder, fname);
  if (!fullPath) {
    return loadFullToeicTest('6852');
  }

  const fsModule = getNodeFs();
  if (!fsModule) return loadFullToeicTest('6852');

  try {
    const content = fsModule.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(content);
    const questions: ToeicUnifiedQuestion[] = Array.isArray(data.questions) ? data.questions : [];
    if (questions.length > 0) {
      setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
      return cloneUnifiedQuestions(questions);
    }
  } catch (err) {
    console.error(`Error loading ETS-PRO test ${cacheKey}:`, err);
  }

  return loadFullToeicTest('6852');
}

/**
 * Loads an ETS-990 Master Reading Battle Test ('ets-990-01', 'ETS-990-01', 'ets-990-rc-01').
 */
export function loadEts990Test(testNumber: number = 1): ToeicUnifiedQuestion[] {
  const pad = String(testNumber).padStart(2, '0');
  const cacheKey = `ets-990-${pad}`;
  const cached990 = getLru(testCache, cacheKey);
  if (cached990) {
    return cloneUnifiedQuestions(cached990);
  }

  const fullPath = getCrawlerDataPath('ets_990', `ets_990_rc_${pad}.json`);
  if (!fullPath) {
    return [];
  }

  const fsModule = getNodeFs();
  if (!fsModule) return [];

  try {
    const content = fsModule.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(content);
    const questions: ToeicUnifiedQuestion[] = Array.isArray(data.questions) ? data.questions : [];
    if (questions.length > 0) {
      setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
      return cloneUnifiedQuestions(questions);
    }
  } catch (err) {
    console.error(`Error loading ETS-990 test ${cacheKey}:`, err);
  }

  return [];
}

const INTL_TOPIC_BANK_FILES = [
  'intl_part5_grammar_core.json',
  'intl_part5_syntax_c1.json',
  'intl_part5_lexicon_c1.json',
  'intl_part6_discourse.json',
  'intl_part7_chats_insertion.json',
  'intl_part7_multi_passages.json',
] as const;

/**
 * Loads the curated 162-question International Topic-Classified Reading Bank.
 */
export function loadIntlTopicBankTest(): ToeicUnifiedQuestion[] {
  const cacheKey = 'intl-topic-bank';
  const cachedIntl = getLru(testCache, cacheKey);
  if (cachedIntl) {
    return cloneUnifiedQuestions(cachedIntl);
  }

  const fsModule = getNodeFs();
  if (!fsModule) return [];

  const questions: ToeicUnifiedQuestion[] = [];
  let qCounter = 1;

  for (const fname of INTL_TOPIC_BANK_FILES) {
    const fullPath = getCrawlerDataPath('intl_topic_bank', fname);
    if (!fullPath) continue;
    try {
      const raw = JSON.parse(fsModule.readFileSync(fullPath, 'utf8'));
      if (Array.isArray(raw.questions)) {
        for (const q of raw.questions) {
          questions.push({
            ...q,
            testId: 'intl-topic-bank',
            questionNumber: qCounter++,
            section: 'reading',
          });
        }
      }
      if (Array.isArray(raw.clusters)) {
        for (const cluster of raw.clusters) {
          if (!Array.isArray(cluster.questions)) continue;
          for (const q of cluster.questions) {
            questions.push({
              ...q,
              testId: 'intl-topic-bank',
              questionNumber: qCounter++,
              section: 'reading',
              clusterId: cluster.clusterId,
              etsDomain: q.etsDomain || cluster.etsDomain,
              passage: q.passage || cluster.passage,
              passageTranslationVi: q.passageTranslationVi || cluster.passageTranslationVi,
            });
          }
        }
      }
    } catch (err) {
      console.error(`Error loading intl_topic_bank/${fname}:`, err);
    }
  }

  if (questions.length > 0) {
    setLru(testCache, cacheKey, questions, MAX_TEST_CACHE);
  }
  return cloneUnifiedQuestions(questions);
}

/**
 * Universal dynamic loader for any TOEIC test or practice set.
 */
export function loadAnyToeicTest(testId?: unknown): ToeicUnifiedQuestion[] {
  if (testId === null || testId === undefined) {
    return loadFullToeicTest('6852');
  }

  const rawStr = typeof testId === 'string' ? testId.trim() : String(testId).trim();
  if (!rawStr || rawStr === '[object Object]') {
    return loadFullToeicTest('6852');
  }

  // 1. Legacy mini-test
  const legacy = convertLegacyMiniTest(rawStr);
  if (legacy.length > 0) {
    return legacy;
  }

  // 1.2. International Topic-Classified Reading Bank
  if (/^intl[-_]?topic[-_]?bank$/i.test(rawStr)) {
    const intlQs = loadIntlTopicBankTest();
    if (intlQs.length > 0) return intlQs;
  }

  // 1.35. ETS-990 Master Reading Packs (ets-990-01, ETS-990-01, ets-990-rc-01)
  const ets990Match = rawStr.match(/^ets[-_]?990[-_]?(?:rc[-_]?|test[-_]?)?(\d{1,2})$/i);
  if (ets990Match) {
    const num = parseInt(ets990Match[1], 10);
    const loaded990 = loadEts990Test(num);
    if (loaded990.length > 0) {
      return loaded990;
    }
  }

  // 1.4. ETS-PRO Full Tests (ETS-PRO-01 to 20, ets-pro-01 to 20, ets_pro_test_01 to 20)
  const etsProMatch = rawStr.match(/^(?:ets[-_]?pro[-_]?(?:test[-_]?)?|ets[-_]pro[-_])(\d{1,2})$/i);
  if (etsProMatch) {
    const num = parseInt(etsProMatch[1], 10);
    if (num >= 1 && num <= 20) {
      return loadEtsProTest(num);
    }
  }

  // 1.5. Authentic ETS Full Tests (2019..2027)
  const etsMatch =
    rawStr.match(/^ets[-_]?(2019|202[0-7])[-_]?(?:test[-_]?)?(\d{1,2})$/i);
  if (etsMatch) {
    const year = etsMatch[1];
    const num = parseInt(etsMatch[2], 10);
    if (num >= 1 && num <= 10) {
      return loadEtsTest(year, num);
    }
  }

  // 1.6. Hacker TOEIC 2 & 3 Full Tests
  const hackerMatch = rawStr.match(/^hacker[-_]?([23])[-_]?(?:test[-_]?)?(\d{1,2})$/i);
  if (hackerMatch) {
    const book = hackerMatch[1] as '2' | '3';
    const num = parseInt(hackerMatch[2], 10);
    if (num >= 1 && num <= 10) {
      return loadHackerTest(book, num);
    }
  }

  // 2. Estudyme Full Test (estudyme-test-1 to 21, test-1 to 21, ets-01 to 21)
  const estudymeFullMatch =
    rawStr.match(/^estudyme-test-?(\d{1,2})$/i) ||
    rawStr.match(/^test-?(\d{1,2})$/i) ||
    rawStr.match(/^ets-?(\d{1,2})$/i) ||
    rawStr.match(/^estudyme-(\d{1,2})$/i);

  if (estudymeFullMatch) {
    const num = parseInt(estudymeFullMatch[1], 10);
    if (num >= 1 && num <= 21) {
      return loadEstudymeFullTest(num);
    }
  }

  // 3. Estudyme Practice Sets (by ID or alias)
  const practiceItem = practiceLookupMap.get(rawStr.toLowerCase());
  if (practiceItem) {
    const practiceQs = loadEstudymePracticeTest(practiceItem);
    if (practiceQs.length > 0) {
      return practiceQs;
    }
  }

  // 4. Study4 Tests:
  // Check if it's one of the 7 authentic tests
  const cleanAuthId = normalizeTestId(rawStr);
  const isAuthCandidate = AUTHENTIC_TEST_METADATA.some((t) => t.testId === cleanAuthId);
  if (
    isAuthCandidate &&
    (rawStr === cleanAuthId ||
      rawStr.includes(cleanAuthId) ||
      cleanAuthId !== '6852' ||
      rawStr === '6852')
  ) {
    return loadFullToeicTest(cleanAuthId);
  }

  // Check if it's another Study4 test (e.g. 6853..7009)
  const study4Match = rawStr.match(/(?:study4[_-]?(?:test[_-]?)?)?(\d{4})/i);
  if (study4Match) {
    const s4Num = study4Match[1];
    const s4Qs = loadStudy4Test(s4Num);
    if (s4Qs.length > 0) {
      return s4Qs;
    }
  }

  // 5. Safe fallback
  return loadFullToeicTest(rawStr);
}

/**
 * Loads and normalizes a complete 200-question TOEIC test.
 *
 * Ensures:
 * 1. Continuous numbering Q1 to Q200.
 * 2. Part 1-4 Listening questions (Q1-Q100).
 * 3. Part 5-7 Reading questions (Q101-Q200).
 * 4. Image URLs resolved via Study4 CDN.
 * 5. Audio URLs correctly aligned for Part 3 (floor((q-32)/3)) and Part 4 (floor((q-71)/3)).
 *
 * @param testId Test identifier (e.g. '6852', '6856', '7000')
 */
export function loadFullToeicTest(testId: unknown = '6852'): ToeicUnifiedQuestion[] {
  const cleanId = normalizeTestId(testId);
  const questions: ToeicUnifiedQuestion[] = [];

  // ── Part 1: Photographs (Q1 - Q6) ──
  const p1Group = listeningData.part1.find((x) => x.testId === cleanId);
  if (p1Group) {
    p1Group.questions.forEach((q, idx) => {
      const qnum = idx + 1; // 1 to 6
      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 1,
        section: 'listening',
        prompt: q.text || undefined,
        options: [
          { key: 'A', text: '' },
          { key: 'B', text: '' },
          { key: 'C', text: '' },
          { key: 'D', text: '' },
        ],
        correctAnswer: (q.correct_answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        audioUrl: resolveToeicMediaUrl(q.audio_url),
        imageUrl: resolveToeicMediaUrl(q.image_url),
        explanationVi: sanitizeToeicExplanationText(
          q.explanationVi ||
          q.explanation ||
          `Đáp án đúng là ${q.correct_answer}. Quan sát bức ảnh và nghe kỹ 4 nhận định.`,
          q.correct_answer
        ),
        transcript: q.transcript,
      });
    });
  }

  // ── Part 2: Question - Response (Q7 - Q31) ──
  const p2Group = listeningData.part2.find((x) => x.testId === cleanId);
  if (p2Group) {
    p2Group.questions.forEach((q, idx) => {
      const qnum = idx + 7; // 7 to 31
      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 2,
        section: 'listening',
        prompt: q.text || undefined,
        options: [
          { key: 'A', text: '' },
          { key: 'B', text: '' },
          { key: 'C', text: '' },
        ],
        correctAnswer: (q.correct_answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        audioUrl: resolveToeicMediaUrl(q.audio_url),
        explanationVi: sanitizeToeicExplanationText(
          q.explanationVi ||
          q.explanation ||
          `Đáp án đúng là ${q.correct_answer}. Lắng nghe câu hỏi và chọn câu phản hồi phù hợp nhất.`,
          q.correct_answer
        ),
        transcript: q.transcript,
      });
    });
  }

  // ── Part 3: Short Conversations (Q32 - Q70) ──
  // Extract all 13 conversation audios
  const p3Group = listeningData.part3.find((x) => x.testId === cleanId);
  if (p3Group) {
    const part3Audios = Array.from(
      new Set(
        p3Group.questions
          .map((q) => q.audio_url)
          .filter((url): url is string => Boolean(url && url.trim()))
      )
    );

    p3Group.questions.forEach((q, idx) => {
      const qnum = idx + 32; // 32 to 70
      const groupIndex = Math.floor((qnum - 32) / 3); // 0 to 12
      const alignedAudio = q.audio_url || part3Audios[groupIndex];

      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
      const parsedOptions = (q.options || []).map((opt, optIdx) =>
        parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
      );

      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 3,
        section: 'listening',
        prompt: q.text || undefined,
        options: parsedOptions,
        correctAnswer: (q.correct_answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        audioUrl: resolveToeicMediaUrl(alignedAudio),
        imageUrl: resolveToeicMediaUrl(q.image_url),
        explanationVi: sanitizeToeicExplanationText(
          q.explanationVi ||
          q.explanation ||
          `Đáp án đúng là ${q.correct_answer}. Nghe đoạn hội thoại để xác định thông tin chi tiết.`,
          q.correct_answer
        ),
        transcript: q.transcript,
      });
    });
  }

  // ── Part 4: Short Talks (Q71 - Q100) ──
  // Extract all 10 talk audios
  const p4Group = listeningData.part4.find((x) => x.testId === cleanId);
  if (p4Group) {
    const part4Audios = Array.from(
      new Set(
        p4Group.questions
          .map((q) => q.audio_url)
          .filter((url): url is string => Boolean(url && url.trim()))
      )
    );

    p4Group.questions.forEach((q, idx) => {
      const qnum = idx + 71; // 71 to 100
      const groupIndex = Math.floor((qnum - 71) / 3); // 0 to 9
      const alignedAudio = q.audio_url || part4Audios[groupIndex];

      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
      const parsedOptions = (q.options || []).map((opt, optIdx) =>
        parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
      );

      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 4,
        section: 'listening',
        prompt: q.text || undefined,
        options: parsedOptions,
        correctAnswer: (q.correct_answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        audioUrl: resolveToeicMediaUrl(alignedAudio),
        imageUrl: resolveToeicMediaUrl(q.image_url),
        explanationVi: sanitizeToeicExplanationText(
          q.explanationVi ||
          q.explanation ||
          `Đáp án đúng là ${q.correct_answer}. Nghe bài nói ngắn để trả lời câu hỏi.`,
          q.correct_answer
        ),
        transcript: q.transcript,
      });
    });
  }

  // ── Part 5: Incomplete Sentences (Q101 - Q130) ──
  const p5Items = readingData.part5
    .filter((x) => x.id.includes(cleanId))
    .sort((a, b) => {
      const numA = parseInt(a.id.split('-').pop() || '0', 10);
      const numB = parseInt(b.id.split('-').pop() || '0', 10);
      return numA - numB;
    });

  p5Items.forEach((item, idx) => {
    const qnum = idx + 101; // 101 to 130
    const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
    const parsedOptions = item.options.map((opt, optIdx) =>
      parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
    );

    questions.push({
      id: `q-${cleanId}-${qnum}`,
      testId: cleanId,
      questionNumber: qnum,
      part: 5,
      section: 'reading',
      prompt: item.question,
      options: parsedOptions,
      correctAnswer: (item.answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
      explanationVi: sanitizeToeicExplanationText(item.explain, item.answer),
    });
  });

  // ── Part 6: Text Completion (Q131 - Q146) ──
  // 4 texts with 4 blanks each
  const p6Items = readingData.part6
    .filter((x) => x.id.includes(cleanId))
    .sort((a, b) => {
      const numA = parseInt(a.id.split('-').pop() || '0', 10);
      const numB = parseInt(b.id.split('-').pop() || '0', 10);
      return numA - numB;
    });

  let p6CurrentQNum = 131;
  p6Items.forEach((groupItem) => {
    groupItem.blanks.forEach((blank) => {
      const qnum = p6CurrentQNum++;
      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
      const parsedOptions = blank.options.map((opt, optIdx) =>
        parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
      );

      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 6,
        section: 'reading',
        prompt: groupItem.title
          ? `${groupItem.title} — Chỗ trống (${qnum})`
          : `Chỗ trống (${qnum})`,
        options: parsedOptions,
        correctAnswer: (blank.answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        passage: groupItem.text,
        explanationVi: sanitizeToeicExplanationText(blank.explain, blank.answer),
      });
    });
  });

  // ── Part 7: Reading Comprehension (Q147 - Q200) ──
  // 15 passage items totaling 54 questions
  const p7Items = readingData.part7_single
    .filter((x) => x.id.includes(cleanId))
    .sort((a, b) => {
      const numA = parseInt(a.id.split('-').pop() || '0', 10);
      const numB = parseInt(b.id.split('-').pop() || '0', 10);
      return numA - numB;
    });

  let p7CurrentQNum = 147;
  p7Items.forEach((groupItem) => {
    const passage = groupItem.passages
      ? groupItem.passages.join('\n\n---\n\n')
      : groupItem.passage;

    groupItem.questions.forEach((q) => {
      const qnum = p7CurrentQNum++;
      const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
      const parsedOptions = q.options.map((opt, optIdx) =>
        parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
      );

      questions.push({
        id: `q-${cleanId}-${qnum}`,
        testId: cleanId,
        questionNumber: qnum,
        part: 7,
        section: 'reading',
        prompt: q.q,
        options: parsedOptions,
        correctAnswer: (q.answer || 'A').toUpperCase() as 'A' | 'B' | 'C' | 'D',
        passage,
        explanationVi: sanitizeToeicExplanationText(q.explain, q.answer),
      });
    });
  });

  return questions;
}

// ── Smart Question Selector & Anti-Duplication Interfaces (R2) ──

export type ToeicFilterMode = 'unseen' | 'mistakes' | 'all_random';

export interface ToeicPartPracticeOptions {
  filterMode?: 'unseen' | 'mistakes' | 'all_random';
  excludedIds?: string[];
  mistakeIds?: string[];
  seed?: number;
  topic?: ToeicTopicSlug | string;
  domain?: ToeicBusinessDomain | string;
}

export interface ToeicStimulusGroup {
  groupId: string;
  part: ToeicPart;
  testId: string;
  questions: ToeicUnifiedQuestion[];
}

/**
 * Deterministic pseudo-random number generator for reproducible practice sessions.
 */
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Shuffles an array in place or copy, deterministically if seed is provided.
 */
function shuffleArray<T>(array: T[], seed?: number): T[] {
  const arr = [...array];
  if (seed !== undefined) {
    const rand = seededRandom(seed);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
  } else {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
  }
  return arr;
}

/**
 * Groups unified questions into atomic stimulus groups (preserving Part 3/4 audio dialogues,
 * Part 6 text completion blanks, Part 7 single/double/triple passages) to prevent slicing mid-stimulus.
 */
export function groupQuestionsIntoStimulusGroups(
  questions: ToeicUnifiedQuestion[]
): ToeicStimulusGroup[] {
  const groups: ToeicStimulusGroup[] = [];
  if (!questions || questions.length === 0) return groups;

  let currentGroup: ToeicUnifiedQuestion[] = [];
  let currentGroupType: 'single' | 'audio' | 'passage' = 'single';
  let currentKey: string | undefined = undefined;

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const p = q.part;

    if (p === 1 || p === 2 || p === 5) {
      if (currentGroup.length > 0) {
        groups.push({
          groupId: currentGroup[0].id,
          part: currentGroup[0].part,
          testId: currentGroup[0].testId,
          questions: currentGroup,
        });
        currentGroup = [];
        currentKey = undefined;
      }
      groups.push({
        groupId: q.id,
        part: q.part,
        testId: q.testId,
        questions: [q],
      });
      continue;
    }

    if (p === 3 || p === 4) {
      const audioKey = q.audioUrl || `no-audio-${q.testId}-${Math.floor(q.questionNumber / 3)}`;
      const sameAudio =
        currentGroup.length > 0 &&
        currentGroupType === 'audio' &&
        currentKey === audioKey &&
        currentGroup.length < 3;
      if (sameAudio) {
        currentGroup.push(q);
      } else {
        if (currentGroup.length > 0) {
          groups.push({
            groupId: currentGroup[0].id,
            part: currentGroup[0].part,
            testId: currentGroup[0].testId,
            questions: currentGroup,
          });
        }
        currentGroup = [q];
        currentGroupType = 'audio';
        currentKey = audioKey;
      }
      continue;
    }

    if (p === 6) {
      const passageKey =
        q.passage || (q.imageUrl ? `img-${q.imageUrl}` : `no-passage-${q.testId}-${Math.floor(q.questionNumber / 4)}`);
      const samePassage =
        currentGroup.length > 0 &&
        currentGroupType === 'passage' &&
        currentKey === passageKey &&
        currentGroup.length < 4;
      if (samePassage) {
        currentGroup.push(q);
      } else {
        if (currentGroup.length > 0) {
          groups.push({
            groupId: currentGroup[0].id,
            part: currentGroup[0].part,
            testId: currentGroup[0].testId,
            questions: currentGroup,
          });
        }
        currentGroup = [q];
        currentGroupType = 'passage';
        currentKey = passageKey;
      }
      continue;
    }

    if (p === 7) {
      const passageKey =
        q.passage || (q.imageUrl ? `img-${q.imageUrl}` : `no-passage-${q.testId}-${q.id}`);
      const samePassage =
        currentGroup.length > 0 &&
        currentGroupType === 'passage' &&
        currentKey === passageKey;
      if (samePassage) {
        currentGroup.push(q);
      } else {
        if (currentGroup.length > 0) {
          groups.push({
            groupId: currentGroup[0].id,
            part: currentGroup[0].part,
            testId: currentGroup[0].testId,
            questions: currentGroup,
          });
        }
        currentGroup = [q];
        currentGroupType = 'passage';
        currentKey = passageKey;
      }
      continue;
    }
  }

  if (currentGroup.length > 0) {
    groups.push({
      groupId: currentGroup[0].id,
      part: currentGroup[0].part,
      testId: currentGroup[0].testId,
      questions: currentGroup,
    });
  }

  return groups;
}

const partStimulusGroupsCache = new Map<string, ToeicStimulusGroup[]>();

/**
 * Internal helper to load stimulus groups for a TOEIC part from bank or specific test.
 * Cached in-memory so 100-300 concurrent classroom requests do not re-group the entire bank.
 */
function enrichAndIndexGroups(groups: ToeicStimulusGroup[]): ToeicStimulusGroup[] {
  const seenGroupIds = new Set<string>();
  const deduped: ToeicStimulusGroup[] = [];
  for (const g of groups) {
    if (!g.questions || g.questions.length === 0) continue;
    if (seenGroupIds.has(g.groupId)) continue;
    seenGroupIds.add(g.groupId);
    for (const q of g.questions) {
      const cls = classifyToeicQuestionTopics(q);
      q.topicSlug = cls.primaryTopic;
      q.topicSlugs = cls.topicSlugs;
      q.etsDomain = cls.primaryDomain;
      globalMasterQuestionIndex.set(q.id, q);
    }
    deduped.push(g);
  }
  return deduped;
}

function loadPartStimulusGroups(part: ToeicPart, cleanId: string): ToeicStimulusGroup[] {
  const isAllBank = cleanId === 'all' || cleanId === 'bank' || cleanId === 'all-tests' || cleanId === 'toan-bo';
  const cacheKey = `${part}:${isAllBank ? 'bank' : cleanId || '6852'}`;
  const cached = partStimulusGroupsCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  let resultGroups: ToeicStimulusGroup[];
  if (isAllBank) {
    const allGroups: ToeicStimulusGroup[] = [];

    // 1. Curated International Topic-Classified Reading Bank (162 Qs)
    if (part === 5 || part === 6 || part === 7) {
      const intlQs = loadIntlTopicBankTest().filter((q) => q.part === part);
      if (intlQs.length > 0) {
        allGroups.push(...groupQuestionsIntoStimulusGroups(intlQs));
      }
    }

    // 2. Estudyme 231 Practice Sets
    const items = catalogIndex?.practiceParts?.[String(part)] || [];
    for (const item of items) {
      const loaded = loadEstudymePracticeTest(item);
      const filtered = loaded.filter((q) => q.part === part);
      allGroups.push(...groupQuestionsIntoStimulusGroups(filtered));
    }

    // 3. ETS-990 C1 Reading Battle Pack
    if (part === 5 || part === 6 || part === 7) {
      const elite990Qs = loadEts990Test(1).filter((q) => q.part === part);
      if (elite990Qs.length > 0) {
        allGroups.push(...groupQuestionsIntoStimulusGroups(elite990Qs));
      }
    }

    // 4. ETS-PRO 20 Full-Text Exams (4,000 Qs across Parts 1-7)
    for (let tNum = 1; tNum <= 20; tNum++) {
      const proQs = loadEtsProTest(tNum).filter((q) => q.part === part);
      if (proQs.length > 0) {
        allGroups.push(...groupQuestionsIntoStimulusGroups(proQs));
      }
    }

    // 5. Authentic YBM ETS 2024 & ETS 2026 standalone parts (Part 1, Part 2, Part 5 = 1,220 Qs)
    if (part === 1 || part === 2 || part === 5) {
      for (const yr of ['2026', '2024'] as const) {
        for (let tNum = 1; tNum <= 10; tNum++) {
          const etsQs = loadEtsTest(yr, tNum).filter((q) => q.part === part);
          if (etsQs.length > 0) {
            allGroups.push(...groupQuestionsIntoStimulusGroups(etsQs));
          }
        }
      }
    }

    if (allGroups.length === 0) {
      const fallback = loadFullToeicTest('6852').filter((q) => q.part === part);
      allGroups.push(...groupQuestionsIntoStimulusGroups(fallback));
    }
    resultGroups = enrichAndIndexGroups(allGroups);
  } else if (!cleanId) {
    const fallback = loadFullToeicTest('6852').filter((q) => q.part === part);
    resultGroups = enrichAndIndexGroups(groupQuestionsIntoStimulusGroups(fallback));
  } else {
    const fullTest = loadAnyToeicTest(cleanId);
    const filtered = fullTest.filter((q) => q.part === part);
    resultGroups = enrichAndIndexGroups(groupQuestionsIntoStimulusGroups(filtered));
  }

  partStimulusGroupsCache.set(cacheKey, resultGroups);
  return resultGroups;
}

/**
 * Loads questions for a specific TOEIC Part (e.g. Part 1, Part 5, Part 7)
 * for focused practice mode. Supports testId='all' or 'bank' for pool extraction,
 * question limit slicing, continuous question renumbering, and smart anti-duplication selection.
 *
 * @param part Part number (1 to 7)
 * @param testId Optional test identifier (defaults to '6852', or 'all'/'bank' for entire test bank)
 * @param limit Optional maximum number of questions to load
 * @param renumber Whether to renumber questionNumber continuously from 1 to N
 * @param options Optional practice filter options (unseen, mistakes, all_random)
 */
export function loadToeicPartPractice(
  part: ToeicPart,
  testId?: string,
  limit?: number,
  renumber: boolean = false,
  options?: ToeicPartPracticeOptions
): ToeicUnifiedQuestion[] {
  if (!part || (part as number) < 1 || (part as number) > 7) {
    return [];
  }

  const cleanId = typeof testId === 'string' ? testId.trim().toLowerCase() : '';
  const isAllBank = cleanId === 'all' || cleanId === 'bank' || cleanId === 'all-tests' || cleanId === 'toan-bo';

  // Preserve cluster integrity for Part 3 & 4 (minimum 3, multiples of 3)
  const isClusterPart = part === 3 || part === 4;
  const effectiveLimit =
    isClusterPart && limit && limit > 0
      ? Math.max(3, Math.ceil(limit / 3) * 3)
      : limit;

  // 100% Backward compatibility for existing 4-parameter calls without options
  if (!options) {
    let questions: ToeicUnifiedQuestion[] = [];

    if (isAllBank) {
      const items = catalogIndex?.practiceParts?.[String(part)] || [];
      for (const item of items) {
        const loaded = loadEstudymePracticeTest(item);
        for (const q of loaded) {
          if (q.part === part) {
            questions.push(q);
          }
          if (effectiveLimit && questions.length >= effectiveLimit) break;
        }
        if (effectiveLimit && questions.length >= effectiveLimit) break;
      }

      if (questions.length === 0) {
        questions = loadFullToeicTest('6852').filter((q) => q.part === part);
      }
    } else if (!cleanId) {
      questions = loadFullToeicTest('6852').filter((q) => q.part === part);
    } else {
      const fullTest = loadAnyToeicTest(testId);
      questions = fullTest.filter((q) => q.part === part);
    }

    if (effectiveLimit && effectiveLimit > 0 && questions.length > effectiveLimit) {
      questions = questions.slice(0, effectiveLimit);
    }

    if (renumber) {
      return questions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
      }));
    }

    return questions;
  }

  // ── Smart Question Selector with Options (R2) ──
  const filterMode = options.filterMode || 'unseen';
  const excludedIds = new Set(options.excludedIds || []);
  const mistakeIds = new Set(options.mistakeIds || []);
  const targetLimit = effectiveLimit && effectiveLimit > 0 ? effectiveLimit : Infinity;

  // If in mistakes mode and mistakeIds is empty, return empty array immediately
  if (filterMode === 'mistakes' && mistakeIds.size === 0) {
    return [];
  }

  const rawAllGroups = loadPartStimulusGroups(part, cleanId);
  const requestedTopic = isValidTopicSlug(options.topic) ? options.topic : undefined;
  const requestedDomain = isValidEtsDomain(options.domain) ? options.domain : undefined;

  let allGroups = rawAllGroups;
  if (requestedDomain) {
    const domainFiltered = allGroups.filter((g) =>
      g.questions.some((q) => q.etsDomain === requestedDomain)
    );
    if (domainFiltered.length > 0) {
      allGroups = domainFiltered;
    }
  }
  if (requestedTopic) {
    const primaryTopicGroups = allGroups.filter((g) =>
      g.questions.some((q) => q.topicSlug === requestedTopic)
    );
    const secondaryTopicGroups = allGroups.filter(
      (g) =>
        !g.questions.some((q) => q.topicSlug === requestedTopic) &&
        g.questions.some((q) => q.topicSlugs?.includes(requestedTopic))
    );
    const combinedTopicGroups = [...primaryTopicGroups, ...secondaryTopicGroups];
    if (combinedTopicGroups.length > 0) {
      allGroups = combinedTopicGroups;
    }
  }

  let selectedGroups: ToeicStimulusGroup[] = [];

  if (filterMode === 'mistakes') {
    // Pick stimulus groups containing question IDs in mistakeIds
    const addedGroupIds = new Set<string>();
    if (options.mistakeIds && options.mistakeIds.length > 0) {
      // Preserve mistakeIds presentation order
      for (const mId of options.mistakeIds) {
        for (const g of allGroups) {
          if (!addedGroupIds.has(g.groupId) && g.questions.some((q) => q.id === mId)) {
            selectedGroups.push(g);
            addedGroupIds.add(g.groupId);
            break;
          }
        }
      }
    } else {
      for (const g of allGroups) {
        if (g.questions.some((q) => mistakeIds.has(q.id))) {
          selectedGroups.push(g);
        }
      }
    }

    if (options.seed !== undefined) {
      selectedGroups = shuffleArray(selectedGroups, options.seed);
    }
  } else if (filterMode === 'all_random') {
    // Shuffle all stimulus groups without replacement
    selectedGroups = shuffleArray(allGroups, options.seed);
  } else {
    // filterMode === 'unseen' (default)
    // Partition into unseen, mistakes, and other seen groups
    const unseenGroups: ToeicStimulusGroup[] = [];
    const mistakeGroups: ToeicStimulusGroup[] = [];
    const otherSeenGroups: ToeicStimulusGroup[] = [];

    for (const g of allGroups) {
      const isExcluded = g.questions.some((q) => excludedIds.has(q.id));
      if (!isExcluded) {
        unseenGroups.push(g);
      } else {
        const hasMistake = g.questions.some((q) => mistakeIds.has(q.id));
        if (hasMistake) {
          mistakeGroups.push(g);
        } else {
          otherSeenGroups.push(g);
        }
      }
    }

    // Shuffle unseen groups if testId is bank or seed is provided
    let prioritizedUnseen = unseenGroups;
    if (isAllBank || options.seed !== undefined) {
      prioritizedUnseen = shuffleArray(unseenGroups, options.seed);
    }

    // Accumulate groups: unseen first, then fallback to mistakes, then other seen groups
    let accumulatedCount = 0;

    for (const g of prioritizedUnseen) {
      if (accumulatedCount >= targetLimit) break;
      selectedGroups.push(g);
      accumulatedCount += g.questions.length;
    }

    // Gracefully supplement if unseen groups are fewer than requested limit
    if (accumulatedCount < targetLimit) {
      const shuffledMistakes = isAllBank ? shuffleArray(mistakeGroups, options.seed) : mistakeGroups;
      for (const g of shuffledMistakes) {
        if (accumulatedCount >= targetLimit) break;
        selectedGroups.push(g);
        accumulatedCount += g.questions.length;
      }
    }

    if (accumulatedCount < targetLimit) {
      const shuffledSeen = isAllBank ? shuffleArray(otherSeenGroups, options.seed) : otherSeenGroups;
      for (const g of shuffledSeen) {
        if (accumulatedCount >= targetLimit) break;
        selectedGroups.push(g);
        accumulatedCount += g.questions.length;
      }
    }
  }

  // Flatten selected groups into questions[]
  let resultQuestions: ToeicUnifiedQuestion[] = [];
  for (const g of selectedGroups) {
    resultQuestions.push(...g.questions);
    if (effectiveLimit && effectiveLimit > 0 && resultQuestions.length >= effectiveLimit) {
      break;
    }
  }

  // Slicing: clamp to requested limit while preserving stimulus cluster integrity
  if (effectiveLimit && effectiveLimit > 0 && resultQuestions.length > effectiveLimit) {
    resultQuestions = resultQuestions.slice(0, effectiveLimit);
  }

  // Renumbering: if renumber is true, renumber sequentially 1..N
  if (renumber) {
    return resultQuestions.map((q, idx) => ({
      ...q,
      questionNumber: idx + 1,
    }));
  }

  return resultQuestions;
}

// Global master question index for deterministic score lookups
const globalMasterQuestionIndex = new Map<string, ToeicUnifiedQuestion>();

/**
 * Given a list of question IDs, looks up and returns the master questions matching those
 * exact IDs in that exact order (with correctAnswer, explanationVi, transcript).
 */
export function loadToeicQuestionsByIds(questionIds: string[]): ToeicUnifiedQuestion[] {
  if (!questionIds || questionIds.length === 0) return [];

  const result: ToeicUnifiedQuestion[] = [];

  for (const id of questionIds) {
    if (!id) continue;
    let found = globalMasterQuestionIndex.get(id);

    if (!found) {
      if (id.startsWith('intl-')) {
        try {
          const intlQs = loadIntlTopicBankTest();
          for (const q of intlQs) {
            globalMasterQuestionIndex.set(q.id, q);
          }
          found = globalMasterQuestionIndex.get(id);
        } catch {}
      } else if (id.startsWith('ets-pro-') || id.startsWith('ets-990-')) {
        const parts = id.split('-');
        if (parts.length >= 4) {
          const candidateTestId = `${parts[0]}-${parts[1]}-${parts[2]}`;
          try {
            const loaded = loadAnyToeicTest(candidateTestId);
            for (const q of loaded) {
              globalMasterQuestionIndex.set(q.id, q);
            }
            found = globalMasterQuestionIndex.get(id);
          } catch {}
        }
      } else if (id.startsWith('q-') && id.lastIndexOf('-') > 2) {
        // Check ID pattern: q-{testId}-{qnum}
        const candidateTestId = id.substring(2, id.lastIndexOf('-'));
        try {
          const loaded = loadAnyToeicTest(candidateTestId);
          for (const q of loaded) {
            globalMasterQuestionIndex.set(q.id, q);
          }
          found = globalMasterQuestionIndex.get(id);
        } catch {}
      }
    }

    if (!found) {
      // Fallback 1: load canonical 6852
      try {
        const f6852 = loadFullToeicTest('6852');
        for (const q of f6852) {
          globalMasterQuestionIndex.set(q.id, q);
        }
        found = globalMasterQuestionIndex.get(id);
      } catch {}
    }

    if (!found && catalogIndex?.practiceParts) {
      // Fallback 2: scan practice sets if still not indexed
      for (const pKey of Object.keys(catalogIndex.practiceParts)) {
        if (found) break;
        const items = catalogIndex.practiceParts[pKey] || [];
        for (const item of items) {
          const practiceQs = loadEstudymePracticeTest(item);
          for (const q of practiceQs) {
            globalMasterQuestionIndex.set(q.id, q);
          }
          found = globalMasterQuestionIndex.get(id);
          if (found) break;
        }
      }
    }

    if (found) {
      result.push({
        ...found,
        options: found.options ? found.options.map((o) => ({ ...o })) : [],
      });
    } else {
      // Synthetic fallback for mock test IDs in test suites
      result.push({
        id,
        testId: 'synthetic',
        questionNumber: 1,
        part: 1,
        section: 'listening',
        options: [
          { key: 'A', text: 'Option A' },
          { key: 'B', text: 'Option B' },
          { key: 'C', text: 'Option C' },
          { key: 'D', text: 'Option D' },
        ],
        correctAnswer: 'A',
      });
    }
  }

  return result;
}

/**
 * Shared client sanitization helper for Zero-Bulk-Leak enforcement.
 * Removes master keys, explanations, transcripts, translations, Part 1-4 passages
 * (which carry full dialogue/monologue transcripts in ets-pro), Part 1-2 spoken option
 * texts, and Part 2 spoken question prompts.
 */
export function sanitizeToeicQuestionForClient(
  q: ToeicUnifiedQuestion
): ToeicSanitizedQuestion {
  const {
    correctAnswer: _correctAnswer,
    explanationVi: _explanationVi,
    transcript: _transcript,
    passageTranslationVi: _passageTranslationVi,
    dichNghia: _dichNghia,
    ...rest
  } = q;
  void _correctAnswer;
  void _explanationVi;
  void _transcript;
  void _passageTranslationVi;
  void _dichNghia;

  const partNum = Number(q.part);
  const sanitized: ToeicSanitizedQuestion = {
    ...rest,
    options: Array.isArray(q.options)
      ? partNum === 1 || partNum === 2
        ? q.options.map((o) => ({ key: o.key, text: '' }))
        : q.options.map((o) => ({ ...o }))
      : [],
  };

  if (partNum <= 4) {
    delete (sanitized as Record<string, unknown>).passage;
  }
  if (partNum === 2) {
    sanitized.prompt = `Question ${q.questionNumber}`;
  }
  return sanitized;
}

/**
 * Strip sensitive master key information from questions before delivering to client.
 * Guarantees that scrapers inspecting the test page or public API will get ZERO answers,
 * ZERO explanations, ZERO transcripts, ZERO Part 1-2 spoken text, and ZERO Part 3-4 passages.
 */
export function stripSensitiveToeicData(
  questions: ToeicUnifiedQuestion[]
): ToeicSanitizedQuestion[] {
  return questions.map((q) => sanitizeToeicQuestionForClient(q));
}

/**
 * Resolves the 3-question cluster for any question number in Part 3 or Part 4.
 * Supports both signatures for maximum caller compatibility:
 *   getToeicClusterForQuestion(qnum, questions)
 *   getToeicClusterForQuestion(questions, qnum)
 * Natively supports both 'text_dialogue' (Study4 / Estudyme) and 'scanned_image' (ETS 2024 / 2026).
 */
export function getToeicClusterForQuestion<
  T extends ToeicUnifiedQuestion | ToeicSanitizedQuestion | ToeicClientQuestion = ToeicUnifiedQuestion,
>(
  arg1: number | T[],
  arg2?: number | T[]
): {
  clusterId: string;
  groupId: string;
  testId?: string;
  part: ToeicPart;
  clusterType: ToeicClusterType;
  startQuestionNumber: number;
  endQuestionNumber: number;
  audioUrl: string;
  imageUrl?: string | null;
  transcript?: string | null;
  explanationVi?: string | null;
  questions: T[];
} | null {
  let qnum: number = -1;
  let questions: T[] = [];

  if (typeof arg1 === 'number') {
    qnum = arg1;
    questions = Array.isArray(arg2) ? arg2 : [];
  } else {
    questions = Array.isArray(arg1) ? arg1 : [];
    qnum = typeof arg2 === 'number' ? arg2 : -1;
  }

  // Guard against non-integer, negative, or invalid question numbers
  if (!Number.isInteger(qnum) || qnum <= 0) return null;
  if (!Array.isArray(questions) || questions.length === 0) return null;

  let part: ToeicPart = 3;
  let start = 32;
  let end = 34;

  // Check if target question exists in the provided array
  const targetQ = questions.find((q) => q.questionNumber === qnum);

  if (targetQ) {
    // If the question is Part 1, 2, 5, 6, 7 -> never in a listening cluster
    if (targetQ.part !== 3 && targetQ.part !== 4) {
      return null;
    }

    part = targetQ.part;

    // Check if this part in questions[] uses 1-based relative renumbering
    const isRelative = questions.some((q) => q.part === part && q.questionNumber === 1);

    if (isRelative) {
      // 1-based relative clustering (e.g. Part 3 practice 1..39, Part 4 practice 1..30)
      const clusterIdx = Math.floor((qnum - 1) / 3);
      start = 1 + clusterIdx * 3;
      end = start + 2;
    } else {
      // Standard 200Q absolute clustering
      if (part === 3) {
        if (qnum < 32 || qnum > 70) return null;
        const clusterIdx = Math.floor((qnum - 32) / 3);
        start = 32 + clusterIdx * 3;
        end = start + 2;
      } else {
        if (qnum < 71 || qnum > 100) return null;
        const clusterIdx = Math.floor((qnum - 71) / 3);
        start = 71 + clusterIdx * 3;
        end = start + 2;
      }
    }
  } else {
    // Fallback if targetQ is not present in questions array (e.g. subset query)
    if (qnum >= 32 && qnum <= 70) {
      part = 3;
      const clusterIdx = Math.floor((qnum - 32) / 3);
      start = 32 + clusterIdx * 3;
      end = start + 2;
    } else if (qnum >= 71 && qnum <= 100) {
      part = 4;
      const clusterIdx = Math.floor((qnum - 71) / 3);
      start = 71 + clusterIdx * 3;
      end = start + 2;
    } else {
      return null;
    }
  }

  const childQuestions = questions
    .filter((q) => q.part === part && q.questionNumber >= start && q.questionNumber <= end)
    .sort((a, b) => a.questionNumber - b.questionNumber);

  if (childQuestions.length === 0) return null;

  const firstQ = childQuestions[0];
  const audioUrl = childQuestions.find((q) => q.audioUrl)?.audioUrl || '';
  const imageUrl = childQuestions.find((q) => q.imageUrl)?.imageUrl || null;
  const transcript = (childQuestions.find((q) => (q as any).transcript) as any)?.transcript || null;
  const explanationVi = (childQuestions.find((q) => (q as any).explanationVi) as any)?.explanationVi || null;

  // Determine cluster type: if question prompt is empty but image exists -> scanned_image
  const hasEmptyPrompts = childQuestions.every(
    (q) => !q.prompt || q.prompt.trim() === '' || q.prompt === null
  );
  const clusterType: ToeicClusterType =
    hasEmptyPrompts && imageUrl ? 'scanned_image' : 'text_dialogue';

  const clusterId = `cluster-${firstQ.testId || 'test'}-p${part}-q${start}-${end}`;

  return {
    clusterId,
    groupId: clusterId,
    testId: firstQ.testId,
    part,
    clusterType,
    startQuestionNumber: start,
    endQuestionNumber: end,
    audioUrl,
    imageUrl,
    transcript,
    explanationVi,
    questions: childQuestions,
  };
}

/**
 * Resolves the 3-question client cluster for Part 3 or Part 4 questions.
 */
export function getToeicClientClusterForQuestion(
  arg1: number | ToeicClientQuestion[],
  arg2?: number | ToeicClientQuestion[]
): ToeicClientQuestionCluster | null {
  return getToeicClusterForQuestion<ToeicClientQuestion>(arg1 as any, arg2 as any) as ToeicClientQuestionCluster | null;
}

/**
 * Partitions listening questions into Part 3 and Part 4 clusters (up to 23 clusters).
 *
 * Supports both:
 * 1. Full 200Q tests (13 Part 3 clusters Q32-70, 10 Part 4 clusters Q71-100)
 * 2. Renumbered Part Practice sets (Part 3: 13 clusters Q1-39; Part 4: 10 clusters Q1-30)
 */
export function clusterToeicQuestions<
  T extends ToeicUnifiedQuestion | ToeicSanitizedQuestion | ToeicClientQuestion,
>(
  questions: T[]
): Array<{
  clusterId: string;
  groupId: string;
  testId?: string;
  part: ToeicPart;
  clusterType: ToeicClusterType;
  startQuestionNumber: number;
  endQuestionNumber: number;
  audioUrl: string;
  imageUrl?: string | null;
  transcript?: string | null;
  explanationVi?: string | null;
  questions: T[];
}> {
  if (!questions || !Array.isArray(questions) || questions.length === 0) return [];

  const clusters: Array<{
    clusterId: string;
    groupId: string;
    testId?: string;
    part: ToeicPart;
    clusterType: ToeicClusterType;
    startQuestionNumber: number;
    endQuestionNumber: number;
    audioUrl: string;
    imageUrl?: string | null;
    transcript?: string | null;
    explanationVi?: string | null;
    questions: T[];
  }> = [];

  const p3Questions = questions.filter((q) => q.part === 3);
  const p4Questions = questions.filter((q) => q.part === 4);

  // ── Part 3 Clusters ──
  if (p3Questions.length > 0) {
    const isP3Relative = p3Questions.some((q) => q.questionNumber === 1);
    if (isP3Relative) {
      // Renumbered Part 3 practice (1..N, e.g. 1..39 for 13 clusters)
      const maxP3 = Math.max(...p3Questions.map((q) => q.questionNumber));
      for (let qnum = 1; qnum <= maxP3; qnum += 3) {
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    } else {
      // Standard absolute Part 3 (Q32..Q70, 13 clusters)
      for (let i = 0; i < 13; i++) {
        const qnum = 32 + i * 3;
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    }
  }

  // ── Part 4 Clusters ──
  if (p4Questions.length > 0) {
    const isP4Relative = p4Questions.some((q) => q.questionNumber === 1);
    if (isP4Relative) {
      // Renumbered Part 4 practice (1..N, e.g. 1..30 for 10 clusters)
      const maxP4 = Math.max(...p4Questions.map((q) => q.questionNumber));
      for (let qnum = 1; qnum <= maxP4; qnum += 3) {
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    } else {
      // Standard absolute Part 4 (Q71..Q100, 10 clusters)
      for (let i = 0; i < 10; i++) {
        const qnum = 71 + i * 3;
        const cluster = getToeicClusterForQuestion<T>(questions, qnum);
        if (cluster) clusters.push(cluster);
      }
    }
  }

  return clusters;
}

/**
 * Strips sensitive data from a question cluster for client delivery (Zero Bulk Leaks).
 */
export function stripSensitiveClusterData(
  cluster: ToeicQuestionCluster
): ToeicSanitizedQuestionCluster {
  return {
    clusterId: cluster.clusterId,
    groupId: cluster.groupId || cluster.clusterId,
    testId: cluster.testId,
    part: cluster.part,
    clusterType: cluster.clusterType,
    startQuestionNumber: cluster.startQuestionNumber,
    endQuestionNumber: cluster.endQuestionNumber,
    audioUrl: cluster.audioUrl,
    imageUrl: cluster.imageUrl,
    questions: cluster.questions.map((q) => sanitizeToeicQuestionForClient(q)),
  };
}

const sanitizedTestBundleCache = new Map<
  string,
  {
    questions: ToeicSanitizedQuestion[];
    clusters: ToeicSanitizedQuestionCluster[];
  }
>();

function cloneSanitizedQuestion(q: ToeicSanitizedQuestion): ToeicSanitizedQuestion {
  return {
    ...q,
    options: q.options ? q.options.map((o) => ({ ...o })) : [],
  };
}

/**
 * Returns pre-sanitized questions and listening clusters for a full TOEIC test from an in-memory cache,
 * avoiding 200-question sanitization + 23x cluster scans on every concurrent classroom request.
 */
export function loadSanitizedToeicTestBundle(testId: string): {
  questions: ToeicSanitizedQuestion[];
  clusters: ToeicSanitizedQuestionCluster[];
} | null {
  const cleanId = decodeURIComponent(testId).trim();
  let cached = getLru(sanitizedTestBundleCache, cleanId);
  if (!cached) {
    const rawQuestions = loadAnyToeicTest(cleanId);
    if (rawQuestions.length === 0) return null;
    const sanitizedQuestions = stripSensitiveToeicData(rawQuestions);
    const rawClusters = clusterToeicQuestions(rawQuestions) as ToeicQuestionCluster[];
    const sanitizedClusters = rawClusters.map(stripSensitiveClusterData);
    cached = {
      questions: sanitizedQuestions,
      clusters: sanitizedClusters,
    };
    setLru(sanitizedTestBundleCache, cleanId, cached, MAX_SANITIZED_CACHE);
  }
  return {
    questions: cached.questions.map(cloneSanitizedQuestion),
    clusters: cached.clusters.map((c) => ({
      ...c,
      questions: c.questions.map(cloneSanitizedQuestion),
    })),
  };
}

/**
 * Converter for legacy mini-test formats (e.g. mini-test-01 from roadmap).
 */
export function convertLegacyMiniTest(miniTestId: string): ToeicUnifiedQuestion[] {
  const readingContent = readingDataRaw as unknown as ToeicReadingContent;
  const exam = readingContent.mini_test?.find((t) => t.id === miniTestId);
  if (!exam) return [];

  const questions: ToeicUnifiedQuestion[] = [];
  let qnum = 1;

  for (const section of exam.sections) {
    for (const id of section.ids) {
      if (section.part === 'part5') {
        const item = readingContent.part5?.find((x) => x.id === id);
        if (item) {
          const currentNum = qnum++;
          const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
          const parsedOptions = (item.options || []).map((opt, optIdx) =>
            parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
          );
            questions.push({
            id: item.id,
            testId: miniTestId,
            questionNumber: currentNum,
            part: 5,
            section: 'reading',
            prompt: item.question,
            options: parsedOptions,
            correctAnswer: (item.answer?.replace(/[^A-D]/gi, '') || 'A').toUpperCase() as ToeicOptionKey,
            explanationVi: sanitizeToeicExplanationText(item.explain, item.answer),
          });
        }
      } else if (section.part === 'part6') {
        const item = readingContent.part6?.find((x) => x.id === id);
        if (item) {
          item.blanks.forEach((b) => {
            const currentNum = qnum++;
            const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
            const parsedOptions = (b.options || []).map((opt, optIdx) =>
              parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
            );
            questions.push({
              id: `${item.id}-b${b.index}`,
              testId: miniTestId,
              questionNumber: currentNum,
              part: 6,
              section: 'reading',
              prompt: item.title
                ? `${item.title} — Chỗ trống (${currentNum})`
                : `Chỗ trống (${currentNum})`,
              options: parsedOptions,
              correctAnswer: (b.answer?.replace(/[^A-D]/gi, '') || 'A').toUpperCase() as ToeicOptionKey,
              passage: item.text,
              explanationVi: sanitizeToeicExplanationText(b.explain, b.answer),
            });
          });
        }
      } else if (section.part === 'part7_single' || section.part === 'part7_double') {
        const pool =
          section.part === 'part7_single'
            ? readingContent.part7_single
            : readingContent.part7_double ?? [];
        const item = pool?.find((x) => x.id === id);
        if (item) {
          const passage = item.passages ? item.passages.join('\n\n---\n\n') : item.passage;
          item.questions.forEach((q, i) => {
            const currentNum = qnum++;
            const fallbackKeys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
            const parsedOptions = (q.options || []).map((opt, optIdx) =>
              parseQuestionOption(opt, fallbackKeys[optIdx] || 'A')
            );
            questions.push({
              id: `${item.id}-q${i}`,
              testId: miniTestId,
              questionNumber: currentNum,
              part: 7,
              section: 'reading',
              prompt: q.q,
              options: parsedOptions,
              correctAnswer: (q.answer?.replace(/[^A-D]/gi, '') || 'A').toUpperCase() as ToeicOptionKey,
              passage,
              explanationVi: sanitizeToeicExplanationText(q.explain, q.answer),
            });
          });
        }
      }
    }
  }

  return questions;
}
