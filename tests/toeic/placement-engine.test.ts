/**
 * Big-Data 2-Stage Adaptive TOEIC Placement Engine & P0 Regression Test Suite
 *
 * Usage:
 *   TSX_TEST=1 npx tsx tests/toeic/placement-engine.test.ts
 */
import * as fs from 'fs';
import * as path from 'path';
import { TestRunner, expect } from './test-harness';
import {
  getPlacementCorpusPool,
  sampleStage1,
  computeStage1Route,
  sampleStage2,
  gradePlacementSession,
} from '../../src/lib/toeic-placement-engine';
import {
  signPlacementToken,
  verifyPlacementToken,
} from '../../src/lib/toeic-placement-token';
import {
  loadEtsProTest,
  stripSensitiveToeicData,
  clusterToeicQuestions,
  stripSensitiveClusterData,
} from '../../src/lib/toeic-test-loader';
import { getCefrLevel } from '../../src/lib/toeic-scoring';
import { getAllLessons } from '../../src/data/toeic/theory';

const REPO_ROOT = path.resolve(__dirname, '../..');

function assertNoSensitiveLeak(obj: unknown, ctx: string): void {
  const s = JSON.stringify(obj);
  expect(s.includes('"correctAnswer"')).toBe(false);
  expect(s.includes('"explanationVi"')).toBe(false);
  expect(s.includes('"transcript"')).toBe(false);
  expect(s.includes('"passageTranslationVi"')).toBe(false);
  expect(s.includes('"dichNghia"')).toBe(false);
  if (s.includes('"correctAnswer"') || s.includes('"transcript"')) {
    throw new Error(`Sensitive field leaked in ${ctx}`);
  }
}

export async function runPlacementEngineTests(runner: TestRunner): Promise<void> {
  runner.describe('TOEIC Adaptive Placement Engine & P0 Security/UX Regressions', () => {
    runner.it('PL-01: Corpus pool loads all 65 clean ETS tests (13,000 Qs) + 24 Foundation A0-A1 items', () => {
      const pool = getPlacementCorpusPool();
      expect(pool.stats.testsLoaded).toBe(65);
      expect(pool.stats.totalQuestions).toBe(13000);
      expect(pool.stats.foundationCount).toBe(24);
      for (const tier of ['easy', 'medium', 'hard'] as const) {
        expect(pool.p1[tier].length).toBeGreaterThanOrEqual(50);
        expect(pool.p2[tier].length).toBeGreaterThanOrEqual(200);
        expect(pool.p5[tier].length).toBeGreaterThanOrEqual(200);
        expect(pool.p3Clusters[tier].length).toBeGreaterThanOrEqual(50);
        expect(pool.p4Clusters[tier].length).toBeGreaterThanOrEqual(50);
        expect(pool.p6Clusters[tier].length).toBeGreaterThanOrEqual(30);
        expect(pool.p7Clusters[tier].length).toBeGreaterThanOrEqual(50);
      }
    });

    runner.it('PL-02: Stage 1 & Stage 2 client payloads enforce strict Zero-Bulk-Leak', () => {
      const s1 = sampleStage1('lr');
      expect(s1.itemIds.length).toBe(12);
      assertNoSensitiveLeak(s1.groups, 'sampleStage1(lr)');
      for (const g of s1.groups) {
        if (g.part <= 4) {
          expect(g.passage).toBeUndefined();
        }
        for (const q of g.questions) {
          if (q.part === 1 || q.part === 2) {
            expect(q.options.every((o) => o.text === '')).toBe(true);
          }
          if (q.part === 2) {
            expect(q.options.length).toBe(3);
            expect(q.prompt.startsWith('Nghe câu hỏi')).toBe(true);
          }
        }
      }

      const s2 = sampleStage2('lr', 'intermediate', s1.itemIds, 13);
      expect(s2.itemIds.length).toBeGreaterThanOrEqual(13);
      assertNoSensitiveLeak(s2.groups, 'sampleStage2(lr, intermediate)');
      // Ensure zero overlap with stage 1
      const s1Set = new Set(s1.itemIds);
      expect(s2.itemIds.some((id) => s1Set.has(id))).toBe(false);
    });

    runner.it('PL-03: Adaptive routing accurately sends skipped->foundation, mid->intermediate, perfect->advanced', () => {
      const pool = getPlacementCorpusPool();
      const s1 = sampleStage1('lr');

      // 1) All skipped => foundation
      const skipAnswers: Record<string, 'SKIP'> = {};
      for (const id of s1.itemIds) skipAnswers[id] = 'SKIP';
      const skipRoute = computeStage1Route(s1.itemIds, skipAnswers);
      expect(skipRoute.route).toBe('foundation');
      expect(skipRoute.summary.skippedCount).toBe(12);

      // 2) All correct => advanced
      const perfectAnswers: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
      for (const id of s1.itemIds) {
        perfectAnswers[id] = pool.byId.get(id)!.correctAnswer;
      }
      const advRoute = computeStage1Route(s1.itemIds, perfectAnswers);
      expect(advRoute.route).toBe('advanced');

      // 3) All foundation correct + ~50% others => intermediate
      const midAnswers: Record<string, 'A' | 'B' | 'C' | 'D' | 'SKIP'> = {};
      let nonFoundIdx = 0;
      for (const id of s1.itemIds) {
        const it = pool.byId.get(id)!;
        if (it.isFoundation) {
          midAnswers[id] = it.correctAnswer;
        } else {
          nonFoundIdx += 1;
          midAnswers[id] = nonFoundIdx % 2 === 1 ? it.correctAnswer : 'SKIP';
        }
      }
      const midRoute = computeStage1Route(s1.itemIds, midAnswers);
      expect(midRoute.route).toBe('intermediate');
    });

    runner.it('PL-04: Honest all-skip grading yields A1 foundation roadmap; perfect yields C1/B2+', () => {
      const pool = getPlacementCorpusPool();
      const s1 = sampleStage1('lr');
      const s2Low = sampleStage2('lr', 'foundation', s1.itemIds, 13);
      const lowRes = gradePlacementSession({
        mode: 'lr',
        route: 'foundation',
        stage1Ids: s1.itemIds,
        stage2Ids: s2Low.itemIds,
        stage1Answers: {},
        stage2Answers: {},
      });
      expect(lowRes.cefr).toBe('A1');
      expect(lowRes.estimatedTotal).toBeLessThanOrEqual(200);
      expect(lowRes.roadmapSteps[0].href).toBe('/ipa');
      expect(lowRes.reviewItems.length).toBe(s1.itemIds.length + s2Low.itemIds.length);
      expect(lowRes.reviewItems.every((r) => Boolean(r.explanationVi))).toBe(true);

      const s2High = sampleStage2('lr', 'advanced', s1.itemIds, 13);
      const ans1: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
      const ans2: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
      for (const id of s1.itemIds) ans1[id] = pool.byId.get(id)!.correctAnswer;
      for (const id of s2High.itemIds) ans2[id] = pool.byId.get(id)!.correctAnswer;
      const highRes = gradePlacementSession({
        mode: 'lr',
        route: 'advanced',
        stage1Ids: s1.itemIds,
        stage2Ids: s2High.itemIds,
        stage1Answers: ans1,
        stage2Answers: ans2,
      });
      expect(highRes.estimatedTotal).toBeGreaterThanOrEqual(945);
      expect(highRes.cefr).toBe('C1');
    });

    runner.it('PL-05: Anti-repeat excludeIds avoids returning recently seen items', () => {
      const first = sampleStage1('lr');
      const second = sampleStage1('lr', first.itemIds);
      const firstSet = new Set(first.itemIds);
      expect(second.itemIds.some((id) => firstSet.has(id))).toBe(false);
    });

    runner.it('PL-06: HMAC placement token signs, verifies, and rejects tampered payloads', () => {
      const tok = signPlacementToken({
        v: 1,
        sid: 'abc123',
        ipHash: 'hash',
        mode: 'lr',
        stage1Ids: ['pf-01'],
        issuedAt: Date.now(),
      });
      const verified = verifyPlacementToken(tok);
      expect(Boolean(verified && verified.sid === 'abc123')).toBe(true);
      const tampered = tok.slice(0, -1) + (tok.endsWith('A') ? 'B' : 'A');
      expect(verifyPlacementToken(tampered)).toBeNull();
    });

    runner.it('PL-07: stripSensitiveToeicData & stripSensitiveClusterData plug ALL ets-pro Part 1-4 leaks', () => {
      const raw = loadEtsProTest(1);
      expect(raw.length).toBeGreaterThanOrEqual(190);
      const sanitized = stripSensitiveToeicData(raw);
      assertNoSensitiveLeak(sanitized, 'stripSensitiveToeicData(ets-pro-01)');
      for (const q of sanitized) {
        if (q.part <= 4) {
          expect(q.passage).toBeUndefined();
        }
        if (q.part === 1 || q.part === 2) {
          expect(q.options.every((o) => o.text === '')).toBe(true);
        }
        if (q.part === 2) {
          expect(q.prompt).toBe(`Question ${q.questionNumber}`);
        }
      }

      const clusters = clusterToeicQuestions(raw);
      for (const cl of clusters) {
        const sc = stripSensitiveClusterData(cl);
        assertNoSensitiveLeak(sc, `stripSensitiveClusterData(${cl.clusterId})`);
        for (const q of sc.questions) {
          if (q.part <= 4) expect(q.passage).toBeUndefined();
          if (q.part === 1 || q.part === 2) {
            expect(q.options.every((o) => o.text === '')).toBe(true);
          }
        }
      }
    });

    runner.it('PL-08: P0 regressions (ExamInteractiveText VI guard, relative 308 redirects, Part 2 3-option ETS, CEFR thresholds)', () => {
      const eit = fs.readFileSync(path.join(REPO_ROOT, 'src/components/exam/ExamInteractiveText.tsx'), 'utf8');
      expect(eit.includes('if (!enabled || !text || isLikelyVietnameseProse)')).toBe(true);

      for (const r of [
        'src/app/grammar/learn/route.ts',
        'src/app/grammar/foundation/route.ts',
        'src/app/grammar/foundation/a1/route.ts',
      ]) {
        const src = fs.readFileSync(path.join(REPO_ROOT, r), 'utf8');
        expect(src.includes('request.url')).toBe(false);
        expect(src.includes('status: 308')).toBe(true);
      }

      // Check L00, L02, L07 Part 2 checkpoints all have exactly 3 options A/B/C
      const lessons = getAllLessons();
      for (const lid of [
        'toeic-listening-00-phonetics-linking-starter',
        'toeic-listening-02-part2-traps',
        'toeic-listening-07-part2-indirect-pragmatic-deflection',
      ]) {
        const l = lessons.find((x) => x.id === lid)!;
        const p2Cps = l.checkpoints.filter((c) => !c.id.endsWith('l00-04'));
        for (const cp of p2Cps) {
          expect(cp.options.length).toBe(3);
          expect(cp.correctAnswer === 'A' || cp.correctAnswer === 'B' || cp.correctAnswer === 'C').toBe(true);
        }
      }
      const l00 = lessons.find((x) => x.id === 'toeic-listening-00-phonetics-linking-starter')!;
      const cp4 = l00.checkpoints.find((c) => c.id === 'cp-l00-04')!;
      expect(Boolean(cp4.imageUrl && cp4.imageUrl.startsWith('/images/toeic/ets-2025/'))).toBe(true);
      expect(Boolean(cp4.passage && /Transcript/i.test(cp4.passage))).toBe(true);

      // Official ETS CEFR thresholds
      expect(getCefrLevel(220)).toBe('A1');
      expect(getCefrLevel(225)).toBe('A2');
      expect(getCefrLevel(550)).toBe('B1');
      expect(getCefrLevel(785)).toBe('B2');
      expect(getCefrLevel(945)).toBe('C1');
    });
  });
}

if (process.argv[1]?.includes('placement-engine.test')) {
  const runner = new TestRunner();
  runPlacementEngineTests(runner).then(() => {
    const stats = runner.getStats();
    console.log(
      `\nTOEIC Placement Engine Suite Results: ${stats.passed}/${stats.total} passed (${stats.durationMs}ms)`
    );
    process.exit(stats.failed > 0 ? 1 : 0);
  });
}
