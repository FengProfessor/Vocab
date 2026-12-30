/**
 * Pre-compiles the TOEIC Catalog Index (~85 KB) from crawler and authentic exam datasets.
 *
 * Indexed Datasets:
 * 1. Estudyme full tests: 21 tests x 200Q = 4,200 questions
 * 2. Study4 full tests: 20 tests (7 of 200Q, 13 partial) = 3,426 questions
 * 3. ETS 2024 full tests: 10 tests x 200Q = 2,000 questions
 * 4. ETS 2026 full tests: 10 tests x 200Q = 2,000 questions
 * 5. Estudyme practice parts: 231 sets across 9 folders = 7,549 questions
 *
 * Grand Total: 19,175 authentic TOEIC questions across 61 full tests + 231 practice sets.
 */

import fs from 'fs';
import path from 'path';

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

function naturalSort(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function countEstudymeQuestions(cards: any[]): number {
  let count = 0;
  for (const c of cards) {
    if (c.childQuestions && c.childQuestions.length > 0) {
      count += c.childQuestions.length;
    } else {
      count += 1;
    }
  }
  return count;
}

function countStudy4Questions(parts: any): number {
  let count = 0;
  for (let p = 1; p <= 7; p++) {
    const part = parts['part_' + p] || parts['part' + p];
    if (part && part.questions) count += part.questions.length;
  }
  return count;
}

const RECOMMENDED_MINS_PER_Q: Record<number, number> = {
  1: 4 / 6,
  2: 10 / 25,
  3: 17 / 39,
  4: 15 / 30,
  5: 12 / 30,
  6: 10 / 16,
  7: 55 / 54,
};

function resolveDatasetDir(rootDir: string, primaryRel: string, fallbackRel: string): string {
  const primary = path.join(rootDir, primaryRel);
  if (fs.existsSync(primary)) return primary;
  const fallback = path.join(rootDir, fallbackRel);
  if (fs.existsSync(fallback)) return fallback;
  return primary;
}

export function generateToeicCatalogIndex(rootDir: string = process.cwd()): ToeicCatalogIndex {
  const fullTests: ToeicCatalogTestItem[] = [];

  // ── 0. ETS-990 Master Reading Pack (preserved at index 0 to match origin/main) ──
  const ets990Path = path.join(rootDir, 'src/data/toeic/datasets/ets_990/ets_990_rc_01.json');
  if (fs.existsSync(ets990Path)) {
    const data990 = JSON.parse(fs.readFileSync(ets990Path, 'utf8'));
    fullTests.push({
      id: 'ets-990-01',
      displayId: 'ETS-990-01',
      title: 'Đề Thực Chiến Reading 990 Master — Vol. 01 (Part 5–7 C1)',
      questionCount: data990.questionCount || (Array.isArray(data990.questions) ? data990.questions.length : 100),
      durationMinutes: data990.durationMinutes || 75,
      source: 'ets2026',
      badge: '990 MASTER',
    });
  }

  // ── 1. Estudyme Full Tests (21 tests x 200Q = 4,200 questions) ──
  const ftDir = resolveDatasetDir(
    rootDir,
    'src/data/toeic/datasets/estudyme_data/full_tests',
    'crawlers/toeic/estudyme_data/full_tests'
  );
  for (let i = 1; i <= 21; i++) {
    let fname = `test-${i}.json`;
    if (i === 11) fname = 'test-11-new.json';
    if (i === 12) fname = 'test-12-new.json';
    const filePath = path.join(ftDir, fname);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Estudyme full test file not found: ${filePath}`);
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const qCount = countEstudymeQuestions(data.cards);
    const numStr = i < 10 ? `0${i}` : String(i);
    fullTests.push({
      id: `estudyme-test-${i}`,
      displayId: `ETS-${numStr}`,
      title: `Đề mô phỏng ${numStr}`,
      questionCount: qCount,
      durationMinutes: 120,
      source: 'estudyme',
      badge: '200 câu',
    });
  }

  // ── 2. Study4 Tests (20 tests = 3,426 questions) ──
  const s4Dir = resolveDatasetDir(
    rootDir,
    'src/data/toeic/datasets/study4_data',
    'crawlers/toeic/toeic_data'
  );
  const s4Files = fs.readdirSync(s4Dir).filter((f) => f.startsWith('study4_test_')).sort(naturalSort);

  const s4_200q = ['6852', '6856', '6857', '6859', '7000', '7003', '7004'];
  const s4Tests200: ToeicCatalogTestItem[] = [];
  const s4TestsOther: ToeicCatalogTestItem[] = [];

  const STUDY4_WHITELABEL_TITLES: Record<string, string> = {
    '6852': 'Bộ đề tuyển chọn 1 Test 1',
    '6853': 'Bộ đề tuyển chọn 1 Test 2',
    '6854': 'Bộ đề tuyển chọn 1 Test 3',
    '6855': 'Bộ đề tuyển chọn 1 Test 4',
    '6856': 'Bộ đề tuyển chọn 1 Test 5',
    '6857': 'Bộ đề tuyển chọn 1 Test 6',
    '6858': 'Bộ đề tuyển chọn 1 Test 7',
    '6859': 'Bộ đề tuyển chọn 1 Test 8',
    '6860': 'Bộ đề tuyển chọn 1 Test 9',
    '6861': 'Bộ đề tuyển chọn 1 Test 10',
    '7000': 'Bộ đề tuyển chọn 2 Test 1',
    '7001': 'Bộ đề tuyển chọn 2 Test 2',
    '7002': 'Bộ đề tuyển chọn 2 Test 3',
    '7003': 'Bộ đề tuyển chọn 2 Test 4',
    '7004': 'Bộ đề tuyển chọn 2 Test 5',
    '7005': 'Bộ đề tuyển chọn 2 Test 6',
    '7006': 'Bộ đề tuyển chọn 2 Test 7',
    '7007': 'Bộ đề tuyển chọn 2 Test 8',
    '7008': 'Bộ đề tuyển chọn 2 Test 9',
    '7009': 'Bộ đề tuyển chọn 2 Test 10',
  };

  for (const f of s4Files) {
    const data = JSON.parse(fs.readFileSync(path.join(s4Dir, f), 'utf8'));
    const tid = String(data.test_id);
    const qCount = countStudy4Questions(data.parts);
    const cleanTitle = STUDY4_WHITELABEL_TITLES[tid] || (data.title || `TOEIC Test ${tid}`).replace(/\s*-\s*STUDY4.*$/i, '').trim();
    const is200 = s4_200q.includes(tid);
    const item: ToeicCatalogTestItem = {
      id: tid,
      displayId: `TEST ${tid}`,
      title: cleanTitle,
      questionCount: qCount,
      durationMinutes: is200 ? 120 : Math.round((qCount / 200) * 120),
      source: 'study4',
      badge: is200 ? 'ETS 200Q' : qCount >= 140 ? `ETS Intensive ${qCount}Q` : `ETS Mini ${qCount}Q`,
    };
    if (is200) {
      s4Tests200.push(item);
    } else {
      s4TestsOther.push(item);
    }
  }

  fullTests.push(...s4Tests200);
  fullTests.push(...s4TestsOther);

  // ── 3. Multi-Year ETS Full Tests (2027..2019) ──
  const ETS_YEARS = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019] as const;
  for (const year of ETS_YEARS) {
    const etsDir = path.join(rootDir, `src/data/toeic/datasets/ets_${year}`);
    if (!fs.existsSync(etsDir)) continue;
    const files = fs
      .readdirSync(etsDir)
      .filter((f) => new RegExp(`^ets_${year}_test_\\d+\\.json$`).test(f))
      .sort(naturalSort);
    for (const f of files) {
      const data = JSON.parse(fs.readFileSync(path.join(etsDir, f), 'utf8'));
      const numMatch = f.match(/test_(\d+)\.json$/);
      const numStr = numMatch ? numMatch[1].padStart(2, '0') : String(data.testNumber || 1).padStart(2, '0');
      fullTests.push({
        id: data.testId || `ets-${year}-${numStr}`,
        displayId: data.displayId || `ETS-${year}-${numStr}`,
        title: `Đề thi ${year} — Test ${numStr}`,
        questionCount: data.questionCount || (data.questions ? data.questions.length : 200),
        durationMinutes: data.durationMinutes || 120,
        source: `ets${year}` as ToeicSource,
        badge: `Năm ${year}`,
      });
    }
  }

  // ── 4. ETS PRO Full Tests (20 tests x 200Q = 4,000 questions) ──
  const etsProDir = path.join(rootDir, 'src/data/toeic/datasets/ets_pro');
  if (fs.existsSync(etsProDir)) {
    const proFiles = fs
      .readdirSync(etsProDir)
      .filter((f) => /^ets_pro_test_\d+\.json$/.test(f))
      .sort(naturalSort);
    for (const f of proFiles) {
      const data = JSON.parse(fs.readFileSync(path.join(etsProDir, f), 'utf8'));
      const numMatch = f.match(/test_(\d+)\.json$/);
      const numStr = numMatch ? numMatch[1].padStart(2, '0') : String(data.testNumber || 1).padStart(2, '0');
      fullTests.push({
        id: data.testId || `ets-pro-${numStr}`,
        displayId: data.displayId || `ETS-PRO-${numStr}`,
        title: data.title || `Series Khảo Thí Chuẩn ETS Format - Bộ Đề Thực Chiến Tinh Hoa - Test ${numStr}`,
        questionCount: data.questionCount || (data.questions ? data.questions.length : 200),
        durationMinutes: data.durationMinutes || 120,
        source: 'ets_pro',
        badge: 'ETS Pro',
      });
    }
  }

  // ── 5. Hacker TOEIC 3 & Hacker TOEIC 2 Full Tests (9 + 9 tests x 200Q = 3,600 questions) ──
  for (const book of [3, 2] as const) {
    const hackerDir = path.join(rootDir, `src/data/toeic/datasets/hacker_${book}`);
    if (!fs.existsSync(hackerDir)) continue;
    const hFiles = fs
      .readdirSync(hackerDir)
      .filter((f) => new RegExp(`^hacker_${book}_test_\\d+\\.json$`).test(f))
      .sort(naturalSort);
    for (const f of hFiles) {
      const data = JSON.parse(fs.readFileSync(path.join(hackerDir, f), 'utf8'));
      const numMatch = f.match(/test_(\d+)\.json$/);
      const numStr = numMatch ? numMatch[1].padStart(2, '0') : String(data.testNumber || 1).padStart(2, '0');
      fullTests.push({
        id: data.testId || `hacker-${book}-${numStr}`,
        displayId: data.displayId || `HACKER-${book}-${numStr}`,
        title: data.title || `Hacker TOEIC ${book} — Test ${numStr}`,
        questionCount: data.questionCount || (data.questions ? data.questions.length : 200),
        durationMinutes: data.durationMinutes || 120,
        source: `hacker${book}` as ToeicSource,
        badge: `Hacker ${book}`,
      });
    }
  }

  // ── 5. Estudyme Practice Parts (231 sets across 9 folders = 7,549 questions) ──
  const ppDir = resolveDatasetDir(
    rootDir,
    'src/data/toeic/datasets/estudyme_data/practice_parts',
    'crawlers/toeic/estudyme_data/practice_parts'
  );
  const practiceParts: Record<string, ToeicCatalogPracticeItem[]> = {
    '1': [],
    '2': [],
    '3': [],
    '4': [],
    '5': [],
    '6': [],
    '7': [],
  };

  const dirToPart = [
    { dir: 'part_1_photos', part: 1, label: 'Photos' },
    { dir: 'part_2_question_response', part: 2, label: 'Question - Response' },
    { dir: 'part_3_conversations', part: 3, label: 'Conversations' },
    { dir: 'part_4_short_talks', part: 4, label: 'Short Talks' },
    { dir: 'part_5_incomplete_sentences', part: 5, label: 'Incomplete Sentences' },
    { dir: 'part_6_text_completion', part: 6, label: 'Text Completion' },
    { dir: 'part_7_single_passages', part: 7, label: 'Single Passage' },
    { dir: 'part_7_double_passages', part: 7, label: 'Double Passages' },
    { dir: 'part_7_triple_passages', part: 7, label: 'Triple Passages' },
  ];

  let part7SetNum = 1;

  for (const { dir: sd, part, label } of dirToPart) {
    const sdp = path.join(ppDir, sd);
    const files = fs.readdirSync(sdp).sort(naturalSort);
    for (const f of files) {
      const data = JSON.parse(fs.readFileSync(path.join(sdp, f), 'utf8'));
      const qCount = countEstudymeQuestions(data.cards);
      const slug = f.replace('.json', '');

      let setNumber = practiceParts[String(part)].length + 1;
      if (part === 7) {
        setNumber = part7SetNum++;
      }

      const minsRate = RECOMMENDED_MINS_PER_Q[part] || 1;
      const durationMinutes = Math.max(3, Math.round(qCount * minsRate));
      const title = data.name
        ? `Part ${part} - Set ${setNumber} (${data.name})`
        : `Part ${part} - Set ${setNumber} (${label})`;

      practiceParts[String(part)].push({
        id: `estudyme-${sd}-${slug}`,
        part,
        setNumber,
        title,
        questionCount: qCount,
        durationMinutes,
        source: 'estudyme',
        file: `${sd}/${f}`,
      });
    }
  }

  let totalPracticeQuestions = 0;
  let totalPracticeSets = 0;
  for (let p = 1; p <= 7; p++) {
    const list = practiceParts[String(p)];
    totalPracticeSets += list.length;
    totalPracticeQuestions += list.reduce((s, x) => s + x.questionCount, 0);
  }

  const totalFullQuestions = fullTests.reduce((s, x) => s + x.questionCount, 0);
  const totalQuestions = totalFullQuestions + totalPracticeQuestions;

  return {
    version: '1.0.0',
    totalQuestions,
    totalFullTests: fullTests.length,
    totalPracticeSets,
    fullTests,
    practiceParts,
  };
}

// CLI Execution
if (process.argv[1]?.endsWith('generate-toeic-catalog.ts') || process.argv[1]?.endsWith('generate-toeic-catalog.mjs')) {
  const catalog = generateToeicCatalogIndex();
  const outputPath = path.resolve(process.cwd(), 'src/data/toeic/toeic-catalog-index.json');

  const jsonStr = JSON.stringify(catalog, null, 2);
  fs.writeFileSync(outputPath, jsonStr, 'utf8');

  const kbSize = (Buffer.byteLength(jsonStr, 'utf8') / 1024).toFixed(2);
  console.log(`Successfully generated TOEIC Catalog Index at: ${outputPath}`);
  console.log(`- File Size: ${kbSize} KB`);
  console.log(`- Total Questions: ${catalog.totalQuestions.toLocaleString()}`);
  console.log(`- Total Full Tests: ${catalog.totalFullTests} (${catalog.fullTests.filter((t) => t.questionCount === 200).length} tests are 200Q)`);
  console.log(`- Total Practice Sets: ${catalog.totalPracticeSets} across Parts 1-7`);
}
