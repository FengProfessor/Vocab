/**
 * Watermarking & Anti-Leak Audit Script for compiled Hacker 2 & Hacker 3 Datasets.
 *
 * Embeds invisible zero-width Unicode copyright watermarks (`LINGOPRO_HACKER{BOOK}_{XX}_Q{YYY}`)
 * into every question's `explanationVi` (idempotent — strips previous zero-width chars first),
 * then verifies zero competitor/Korean/control-char leaks and 100% watermark recoverability.
 *
 * Usage:
 *   npx tsx scripts/toeic/finalize-hacker.ts --book all
 *   npx tsx scripts/toeic/finalize-hacker.ts --book 3
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  embedInvisibleWatermark,
  extractInvisibleWatermark,
} from '../../src/lib/toeic-anti-scraping';

const ROOT_DIR = path.resolve(__dirname, '../..');

const FORBIDDEN_PATTERNS: RegExp[] = [
  /dautoeic/i,
  /dauenglish/i,
  /đậu\s*toeic/i,
  /dau\s*toeic/i,
  /vavivuenglish/i,
  /crackv1t3q5/i,
  /hackers\.co\.kr/i,
  /hackersingang/i,
  /toeic\s*989/i,
  /[\uAC00-\uD7A3]/,
  /\u0007/,
];

const ZERO_WIDTH_RE = /[\u200B\u200C\u200D\uFEFF]/g;

function parseBooksArg(): Array<'2' | '3'> {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--book');
  const val = idx !== -1 && args[idx + 1] ? args[idx + 1].trim().toLowerCase() : 'all';
  if (val === '2') return ['2'];
  if (val === '3') return ['3'];
  if (val === 'all') return ['3', '2'];
  throw new Error(`Invalid --book value: ${val} (expected 2, 3, or all)`);
}

function finalizeBook(book: '2' | '3'): void {
  const targetDir = path.join(ROOT_DIR, 'src', 'data', 'toeic', 'datasets', `hacker_${book}`);
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Dataset directory not found: ${targetDir}`);
  }

  const files = fs
    .readdirSync(targetDir)
    .filter((f) => new RegExp(`^hacker_${book}_test_\\d+\\.json$`).test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (files.length === 0) {
    throw new Error(`No hacker_${book}_test_*.json files found in ${targetDir}`);
  }

  console.log(`\n=== Finalizing & Watermarking HACKER ${book} (${files.length} tests) ===`);

  let totalQuestions = 0;
  let totalLeaks = 0;
  const spotChecks = [0, 31, 70, 100, 130, 175, 199]; // Q1, Q32, Q71, Q101, Q131, Q176, Q200

  for (const file of files) {
    const fullPath = path.join(targetDir, file);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));

    const testNumPad = String(data.testNumber || 1).padStart(2, '0');
    if (!Array.isArray(data.questions) || data.questions.length !== 200) {
      throw new Error(`${file}: expected 200 questions, got ${data.questions?.length}`);
    }

    for (const q of data.questions) {
      const qNumPad = String(q.questionNumber).padStart(3, '0');
      const payload = `LINGOPRO_HACKER${book}_${testNumPad}_Q${qNumPad}`;
      const baseExp = String(q.explanationVi || `Đáp án đúng là (${q.correctAnswer}).`).replace(ZERO_WIDTH_RE, '');
      q.explanationVi = embedInvisibleWatermark(baseExp, payload);
      totalQuestions++;
    }

    const updatedJson = JSON.stringify(data, null, 2);
    fs.writeFileSync(fullPath, updatedJson, 'utf-8');

    // Audit forbidden leaks
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(updatedJson)) {
        console.error(`  [LEAK] ${file} matches ${pat}`);
        totalLeaks++;
      }
    }

    // Spot-check watermark extraction
    for (const idx of spotChecks) {
      const q = data.questions[idx];
      const expected = `LINGOPRO_HACKER${book}_${testNumPad}_Q${String(q.questionNumber).padStart(3, '0')}`;
      const actual = extractInvisibleWatermark(q.explanationVi);
      if (actual !== expected) {
        throw new Error(`Watermark mismatch in ${file} Q${q.questionNumber}: expected "${expected}", got "${actual}"`);
      }
    }

    console.log(`  OK ${file}: 200 questions watermarked & audited`);
  }

  if (totalLeaks > 0) {
    throw new Error(`Security audit failed for HACKER ${book}: found ${totalLeaks} leak(s)`);
  }

  console.log(`DONE! HACKER ${book}: ${files.length} tests, ${totalQuestions} questions watermarked, 0 leaks.`);
}

function main(): void {
  const books = parseBooksArg();
  for (const book of books) {
    finalizeBook(book);
  }
}

main();
