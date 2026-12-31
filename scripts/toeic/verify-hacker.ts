/**
 * End-to-End Integration Verifier for compiled Hacker 2 & Hacker 3 Datasets.
 *
 * Usage:
 *   npx tsx scripts/toeic/verify-hacker.ts --book all
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  loadAnyToeicTest,
  loadSanitizedToeicTestBundle,
  loadToeicQuestionsByIds,
} from '../../src/lib/toeic-test-loader';
import { extractInvisibleWatermark } from '../../src/lib/toeic-anti-scraping';

const ROOT_DIR = path.resolve(__dirname, '../..');
const HANGUL_RE = /[\uAC00-\uD7A3]/;

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

function parseBooksArg(): Array<'2' | '3'> {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--book');
  const val = idx !== -1 && args[idx + 1] ? args[idx + 1].trim().toLowerCase() : 'all';
  if (val === '2') return ['2'];
  if (val === '3') return ['3'];
  if (val === 'all') return ['3', '2'];
  throw new Error(`Invalid --book value: ${val}`);
}

function verifyBook(book: '2' | '3'): void {
  const dir = path.join(ROOT_DIR, 'src', 'data', 'toeic', 'datasets', `hacker_${book}`);
  assert(fs.existsSync(dir), `Dataset directory missing: ${dir}`);

  const testFiles = fs
    .readdirSync(dir)
    .filter((f) => new RegExp(`^hacker_${book}_test_\\d+\\.json$`).test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  assert(testFiles.length === 9, `Expected 9 intact tests for HACKER ${book}, got ${testFiles.length}`);

  const expectedParts: Record<number, number> = {
    1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54,
  };

  const seenAudio = new Set<string>();
  const seenImages = new Set<string>();
  let p5WithBlank = 0;
  let lcWithTranscript = 0;

  for (const file of testFiles) {
    const numMatch = file.match(/test_(\d+)\.json$/);
    assert(!!numMatch, `Unexpected filename: ${file}`);
    const pad = numMatch![1].padStart(2, '0');
    const testId = `hacker-${book}-${pad}`;

    const qs = loadAnyToeicTest(testId);
    assert(qs.length === 200, `${testId}: expected 200 questions, got ${qs.length}`);

    const parts: Record<number, number> = {};
    for (const q of qs) {
      parts[q.part] = (parts[q.part] || 0) + 1;

      if (q.audioUrl && !seenAudio.has(q.audioUrl)) {
        seenAudio.add(q.audioUrl);
        const ap = path.join(ROOT_DIR, 'public', q.audioUrl.split('?')[0].replace(/^\//, ''));
        assert(fs.existsSync(ap), `${testId} Q${q.questionNumber}: missing audio ${ap}`);
        assert(fs.statSync(ap).size > 4096, `${testId} Q${q.questionNumber}: audio too small ${ap}`);
      }

      if (q.imageUrl && !seenImages.has(q.imageUrl)) {
        seenImages.add(q.imageUrl);
        const ip = path.join(ROOT_DIR, 'public', q.imageUrl.split('?')[0].replace(/^\//, ''));
        assert(fs.existsSync(ip), `${testId} Q${q.questionNumber}: missing image ${ip}`);
        assert(fs.statSync(ip).size > 2048, `${testId} Q${q.questionNumber}: image too small ${ip}`);
      }

      if (q.part <= 4) {
        assert(!!q.transcript && q.transcript.trim().length > 10, `${testId} Q${q.questionNumber}: missing transcript`);
        assert(!HANGUL_RE.test(q.transcript!), `${testId} Q${q.questionNumber}: Hangul leaked in transcript`);
        lcWithTranscript++;
      }

      if (q.part === 5) {
        assert(!!q.prompt && q.prompt.includes('-------'), `${testId} Q${q.questionNumber}: Part 5 missing blank: "${q.prompt}"`);
        assert(q.options.length === 4 && q.options.every((o) => !!o.text.trim()), `${testId} Q${q.questionNumber}: Part 5 empty option`);
        p5WithBlank++;
      }

      if ([3, 4, 6, 7].includes(q.part)) {
        assert(!!q.prompt && q.prompt.trim().length > 0, `${testId} Q${q.questionNumber}: empty prompt`);
        assert(q.options.length === 4 && q.options.every((o) => !!o.text.trim()), `${testId} Q${q.questionNumber}: empty option`);
      }

      if (q.part === 6 || q.part === 7) {
        assert(!!q.imageUrl, `${testId} Q${q.questionNumber}: missing passage imageUrl`);
      }
    }

    for (const [p, cnt] of Object.entries(expectedParts)) {
      assert(parts[Number(p)] === cnt, `${testId}: Part ${p} expected ${cnt}, got ${parts[Number(p)]}`);
    }

    // Zero-bulk-leak + clustering check on every test
    const bundle = loadSanitizedToeicTestBundle(testId);
    assert(!!bundle, `Bundle null for ${testId}`);
    assert(bundle!.questions.length === 200, `Bundle length mismatch for ${testId}`);
    for (const q of bundle!.questions as Array<Record<string, unknown>>) {
      assert(q.correctAnswer === undefined, `Leak correctAnswer on ${testId} Q${q.questionNumber}`);
      assert(q.explanationVi === undefined, `Leak explanationVi on ${testId} Q${q.questionNumber}`);
      assert(q.transcript === undefined, `Leak transcript on ${testId} Q${q.questionNumber}`);
      assert(q.passageTranslationVi === undefined, `Leak passageTranslationVi on ${testId} Q${q.questionNumber}`);
      assert(q.dichNghia === undefined, `Leak dichNghia on ${testId} Q${q.questionNumber}`);
    }
    assert(bundle!.clusters.length === 23, `${testId}: expected 23 clusters, got ${bundle!.clusters.length}`);
    assert(bundle!.clusters.every((c) => c.clusterType === 'text_dialogue'), `${testId}: non-text_dialogue cluster`);
    const gCount = bundle!.clusters.filter((c) => !!c.imageUrl).length;
    assert(gCount === 5, `${testId}: expected 5 graphic clusters, got ${gCount}`);
  }

  console.log(
    `\nPASS [HACKER ${book} - 1]: ${testFiles.length} tests (200Q each, exact 6/25/39/30/30/16/54). ` +
    `Media: ${seenAudio.size} MP3s, ${seenImages.size} WebPs. P5 blanks=${p5WithBlank}/270, LC transcripts=${lcWithTranscript}/900.`
  );
  console.log(`PASS [HACKER ${book} - 2]: Zero-bulk-leak + 23 text_dialogue clusters + 5 graphic clusters verified on ALL ${testFiles.length} tests!`);

  // On-demand ID resolution + watermark check on Test 01
  const firstPad = testFiles[0].match(/test_(\d+)\.json$/)![1].padStart(2, '0');
  const firstTestId = `hacker-${book}-${firstPad}`;
  const sampleQNums = [1, 7, 32, 101, 131, 176, 200];
  const sampleIds = sampleQNums.map((qn) => `q-${firstTestId}-${qn}`);
  const resolved = loadToeicQuestionsByIds(sampleIds);
  assert(resolved.length === sampleIds.length, `${firstTestId}: resolved ${resolved.length}/${sampleIds.length} IDs`);
  for (const q of resolved) {
    assert(q.testId === firstTestId, `Expected testId ${firstTestId}, got ${q.testId}`);
    assert(!!q.correctAnswer, `Missing correctAnswer for ${q.id}`);
    assert(!!q.explanationVi && q.explanationVi.length > 15, `Missing explanationVi for ${q.id}`);
    const expectedWm = `LINGOPRO_HACKER${book}_${firstPad}_Q${String(q.questionNumber).padStart(3, '0')}`;
    const actualWm = extractInvisibleWatermark(q.explanationVi!);
    assert(actualWm === expectedWm, `Watermark mismatch on ${q.id}: expected ${expectedWm}, got ${actualWm}`);
  }
  console.log(`PASS [HACKER ${book} - 3]: All ${sampleIds.length} IDs resolved with exact watermarks (${`LINGOPRO_HACKER${book}_${firstPad}_QYYY`}).`);
}

function main(): void {
  const books = parseBooksArg();
  for (const book of books) {
    verifyBook(book);
  }
}

main();
