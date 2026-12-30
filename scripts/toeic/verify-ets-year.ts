/**
 * Reusable End-to-End Integration Verifier for compiled ETS Year Datasets.
 *
 * Usage:
 *   npx tsx scripts/toeic/verify-ets-year.ts --year 2027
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

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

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
  const dir = path.join(ROOT_DIR, 'src', 'data', 'toeic', 'datasets', `ets_${year}`);
  assert(fs.existsSync(dir), `Dataset directory missing: ${dir}`);

  const testFiles = fs
    .readdirSync(dir)
    .filter((f) => new RegExp(`^ets_${year}_test_\\d+\\.json$`).test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  assert(testFiles.length > 0, `No test JSON files in ${dir}`);

  const expectedParts: Record<number, number> = {
    1: 6,
    2: 25,
    3: 39,
    4: 30,
    5: 30,
    6: 16,
    7: 54,
  };

  const seenAudio = new Set<string>();
  const seenImages = new Set<string>();

  for (const file of testFiles) {
    const numMatch = file.match(/test_(\d+)\.json$/);
    assert(!!numMatch, `Unexpected filename: ${file}`);
    const pad = numMatch![1].padStart(2, '0');
    const testId = `ets-${year}-${pad}`;

    const qs = loadAnyToeicTest(testId);
    assert(qs.length === 200, `${testId}: expected 200 questions, got ${qs.length}`);

    const parts: Record<number, number> = {};
    for (const q of qs) {
      parts[q.part] = (parts[q.part] || 0) + 1;

      if (q.audioUrl && !seenAudio.has(q.audioUrl)) {
        seenAudio.add(q.audioUrl);
        const ap = path.join(ROOT_DIR, 'public', q.audioUrl.replace(/^\//, ''));
        assert(fs.existsSync(ap), `${testId} Q${q.questionNumber}: missing audio ${ap}`);
        assert(fs.statSync(ap).size > 4096, `${testId} Q${q.questionNumber}: audio too small ${ap}`);
      }

      if (q.imageUrl && !seenImages.has(q.imageUrl)) {
        seenImages.add(q.imageUrl);
        const ip = path.join(ROOT_DIR, 'public', q.imageUrl.replace(/^\//, ''));
        assert(fs.existsSync(ip), `${testId} Q${q.questionNumber}: missing image ${ip}`);
        assert(fs.statSync(ip).size > 2048, `${testId} Q${q.questionNumber}: image too small ${ip}`);
      }
    }

    for (const [p, cnt] of Object.entries(expectedParts)) {
      assert(
        parts[Number(p)] === cnt,
        `${testId}: Part ${p} expected ${cnt}, got ${parts[Number(p)]}`
      );
    }
  }

  console.log(
    `PASS [1]: All ${testFiles.length} tests loaded (200Q each, exact 6/25/39/30/30/16/54). Media verified: ${seenAudio.size} MP3s, ${seenImages.size} WebPs.`
  );

  // Zero-bulk-leak + clustering check on test 01
  const firstPad = testFiles[0].match(/test_(\d+)\.json$/)![1].padStart(2, '0');
  const firstTestId = `ets-${year}-${firstPad}`;
  const bundle = loadSanitizedToeicTestBundle(firstTestId);
  assert(!!bundle, `Bundle null for ${firstTestId}`);
  assert(bundle!.questions.length === 200, `Bundle length mismatch for ${firstTestId}`);

  for (const q of bundle!.questions as Array<Record<string, unknown>>) {
    assert(q.correctAnswer === undefined, `Leak correctAnswer on Q${q.questionNumber}`);
    assert(q.explanationVi === undefined, `Leak explanationVi on Q${q.questionNumber}`);
    assert(q.transcript === undefined, `Leak transcript on Q${q.questionNumber}`);
    assert(q.passageTranslationVi === undefined, `Leak passageTranslationVi on Q${q.questionNumber}`);
    assert(q.dichNghia === undefined, `Leak dichNghia on Q${q.questionNumber}`);
  }

  assert(bundle!.clusters.length === 23, `Expected 23 clusters, got ${bundle!.clusters.length}`);
  assert(
    bundle!.clusters.every((c) => c.clusterType === 'text_dialogue'),
    'All clusters must be text_dialogue'
  );
  const graphicClusters = bundle!.clusters
    .filter((c) => !!c.imageUrl)
    .map((c) => `${c.startQuestionNumber}-${c.endQuestionNumber}`);
  assert(graphicClusters.length === 5, `Expected 5 graphic clusters, got ${graphicClusters.length}`);

  console.log(
    `PASS [2]: Zero-bulk-leak verified on ${firstTestId}! Clusters=${bundle!.clusters.length} (all text_dialogue), graphic clusters: ${graphicClusters.join(', ')}`
  );

  // On-demand ID resolution + watermark + bilingual translation check
  const sampleQNums = [1, 7, 32, 101, 131, 176, 200];
  const sampleIds = sampleQNums.map((qn) => `q-${firstTestId}-${qn}`);
  const resolved = loadToeicQuestionsByIds(sampleIds);
  assert(resolved.length === sampleIds.length, `Resolved ${resolved.length}/${sampleIds.length} IDs`);

  for (const q of resolved) {
    assert(q.testId === firstTestId, `Expected testId ${firstTestId} for ${q.id}, got ${q.testId}`);
    assert(!!q.correctAnswer, `Missing correctAnswer for ${q.id}`);
    assert(!!q.explanationVi && q.explanationVi.length > 20, `Missing explanationVi for ${q.id}`);
    const expectedWm = `LINGOPRO_ETS${year}_${firstPad}_Q${String(q.questionNumber).padStart(3, '0')}`;
    const actualWm = extractInvisibleWatermark(q.explanationVi!);
    assert(actualWm === expectedWm, `Watermark mismatch on ${q.id}: expected ${expectedWm}, got ${actualWm}`);
    if ([131, 176, 200].includes(q.questionNumber)) {
      assert(
        !!q.passageTranslationVi && q.passageTranslationVi.length > 40,
        `Missing passageTranslationVi on ${q.id}`
      );
    }
  }

  console.log(
    `PASS [3]: All ${sampleIds.length} IDs resolved with valid answers, watermarks (${`LINGOPRO_ETS${year}_${firstPad}_QYYY`}), and bilingual passageTranslationVi on Q131/176/200.`
  );
}

main();
