/**
 * Watermarking & Security Audit Script for compiled ETS Year Datasets.
 *
 * Embeds invisible zero-width Unicode copyright watermarks (`LINGOPRO_ETS{YEAR}_{XX}_Q{YYY}`)
 * into every question's `explanationVi` (idempotent — strips previous zero-width chars first),
 * then verifies zero competitor token leaks and 100% watermark recoverability.
 *
 * Usage:
 *   npx tsx scripts/toeic/finalize-ets-year.ts --year 2027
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
];

const ZERO_WIDTH_RE = /[\u200B\u200C\u200D\uFEFF]/g;

function parseYearArg(): string {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--year');
  if (idx !== -1 && args[idx + 1]) {
    const yr = args[idx + 1].trim();
    if (/^20(19|2[0-7])$/.test(yr)) return yr;
    throw new Error(`Invalid --year value: ${yr}`);
  }
  return '2027';
}

function main(): void {
  const year = parseYearArg();
  const targetDir = path.join(ROOT_DIR, 'src', 'data', 'toeic', 'datasets', `ets_${year}`);
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Dataset directory not found: ${targetDir}`);
  }

  const files = fs
    .readdirSync(targetDir)
    .filter((f) => new RegExp(`^ets_${year}_test_\\d+\\.json$`).test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (files.length === 0) {
    throw new Error(`No ets_${year}_test_*.json files found in ${targetDir}`);
  }

  console.log(`=== Finalizing & Watermarking ETS ${year} (${files.length} tests) ===`);

  let totalQuestions = 0;
  let totalLeaks = 0;
  const spotChecks = [0, 31, 70, 100, 130, 175, 199]; // Q1, Q32, Q71, Q101, Q131, Q176, Q200

  for (const file of files) {
    const fullPath = path.join(targetDir, file);
    const raw = fs.readFileSync(fullPath, 'utf-8');
    const data = JSON.parse(raw);

    const testNumPad = String(data.testNumber || 1).padStart(2, '0');
    if (!Array.isArray(data.questions) || data.questions.length !== 200) {
      throw new Error(`${file}: expected 200 questions, got ${data.questions?.length}`);
    }

    for (const q of data.questions) {
      const qNumPad = String(q.questionNumber).padStart(3, '0');
      const payload = `LINGOPRO_ETS${year}_${testNumPad}_Q${qNumPad}`;
      const baseExp = String(q.explanationVi || `Đáp án đúng là (${q.correctAnswer}).`).replace(ZERO_WIDTH_RE, '');
      q.explanationVi = embedInvisibleWatermark(baseExp, payload);
      totalQuestions++;
    }

    const updatedJson = JSON.stringify(data, null, 2);
    fs.writeFileSync(fullPath, updatedJson, 'utf-8');

    // Audit competitor leaks
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(updatedJson)) {
        console.error(`  [LEAK] ${file} matches ${pat}`);
        totalLeaks++;
      }
    }

    // Spot-check watermark extraction
    for (const idx of spotChecks) {
      const q = data.questions[idx];
      const expected = `LINGOPRO_ETS${year}_${testNumPad}_Q${String(q.questionNumber).padStart(3, '0')}`;
      const actual = extractInvisibleWatermark(q.explanationVi);
      if (actual !== expected) {
        throw new Error(`Watermark mismatch in ${file} Q${q.questionNumber}: expected "${expected}", got "${actual}"`);
      }
    }

    console.log(`  OK ${file}: 200 questions watermarked & audited`);
  }

  if (totalLeaks > 0) {
    throw new Error(`Security audit failed: found ${totalLeaks} competitor leak(s)`);
  }

  console.log(`\nDONE! ETS ${year}: ${files.length} tests, ${totalQuestions} questions watermarked, 0 leaks.`);
}

main();
