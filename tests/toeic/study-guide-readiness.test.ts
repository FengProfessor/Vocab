/**
 * TOEIC Study Guide Readiness Regression Test Suite (20 Invariants: SG-01..SG-20)
 *
 * Verifies 20 invariants locking down the TOEIC study guide, score-band roadmap,
 * foundation lessons + LESSON_TOPIC_MAP coverage, TTS audio URLs & clean spoken scripts,
 * blind-listening transcript guards, interactive ExampleAudioPlayButton, 133/133
 * non-boilerplate A/B/C/D explanations, encyclopedia chapters (ch28/ch36/ch43),
 * lead-magnet parity, API cache & RLS migration wiring, unified progress helpers,
 * certificate denominators, client bundle safety, and Service Worker v3 cache-busters.
 *
 * Usage:
 *   node tests/run-ts-test.mjs tests/toeic/study-guide-readiness.test.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { TestRunner, expect } from './test-harness';
import {
  getAllLessons,
  getAllModules,
  getModuleById,
  getAllFlashcards,
  getFlashcardsByLessonId,
  getAllCheatSheets,
  getCheatSheetByLessonId,
  getCurriculumStats,
} from '../../src/data/toeic/theory';
import { elite990GrammarLessons } from '../../src/data/toeic/theory/modules/elite-990-grammar';
import { elite990ListeningLessons } from '../../src/data/toeic/theory/modules/elite-990-listening';
import { elite990ReadingLessons } from '../../src/data/toeic/theory/modules/elite-990-reading';
import type { TheoryLesson, TheoryCheckpoint } from '../../src/data/toeic/theory/types';
import {
  TOEIC_SCORE_BAND_ROADMAP,
  getLessonTopicConfig,
} from '../../src/lib/toeic-practice-types';

const REPO_ROOT = path.resolve(__dirname, '../..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function sha256(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function walkFiles(dirPath: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s+\/\/.*$/gm, '');
}

function extractPutFunctionBody(routeSource: string): string {
  const marker = 'export async function PUT';
  const startIdx = routeSource.indexOf(marker);
  if (startIdx === -1) return '';
  const nextExportIdx = routeSource.indexOf('\nexport ', startIdx + marker.length);
  return nextExportIdx === -1
    ? routeSource.slice(startIdx)
    : routeSource.slice(startIdx, nextExportIdx);
}

interface CatalogIndexJson {
  fullTests: Array<{ id: string }>;
}

interface EncyclopediaChapter {
  id: string;
  num?: number;
  fullTitle?: string;
  shortTitle?: string;
  theoryHtml?: string;
  practiceTitle?: string;
  questions?: unknown[];
}

interface EncyclopediaJson {
  chapters: EncyclopediaChapter[];
}

interface AudioCarrier {
  audioUrl?: string;
  contextLabel: string;
}

function collectAudioCarriers(lessons: TheoryLesson[]): AudioCarrier[] {
  const carriers: AudioCarrier[] = [];
  for (const lesson of lessons) {
    for (const section of lesson.sections) {
      if (section.examples) {
        section.examples.forEach((ex, idx) => {
          if (typeof ex.audioUrl === 'string' && ex.audioUrl.length > 0) {
            carriers.push({
              audioUrl: ex.audioUrl,
              contextLabel: `${lesson.id} section:${section.id} example[${idx}]`,
            });
          }
        });
      }
    }
    for (const cp of lesson.checkpoints) {
      if (typeof cp.audioUrl === 'string' && cp.audioUrl.length > 0) {
        carriers.push({
          audioUrl: cp.audioUrl,
          contextLabel: `${lesson.id} checkpoint:${cp.id}`,
        });
      }
    }
  }
  return carriers;
}

function countAllAudioTargets(lessons: TheoryLesson[]): number {
  let total = 0;
  for (const lesson of lessons) {
    for (const section of lesson.sections) {
      if (section.examples) {
        total += section.examples.length;
      }
    }
    total += lesson.checkpoints.length;
  }
  return total;
}

export async function runStudyGuideReadinessTests(runner: TestRunner): Promise<void> {
  const allLessons = getAllLessons();
  const lessonIdSet = new Set(allLessons.map((l) => l.id));
  const catalogRaw = JSON.parse(
    readRepoFile('src/data/toeic/toeic-catalog-index.json')
  ) as CatalogIndexJson;
  const fullTestIds = new Set(catalogRaw.fullTests.map((t) => t.id));
  const encyclopediaRawText = readRepoFile('src/data/toeic/encyclopedia/encyclopedia-chapters.json');
  const encyclopediaRaw = JSON.parse(encyclopediaRawText) as EncyclopediaJson;

  runner.describe('TOEIC Study Guide Readiness (20 Invariants)', () => {
    runner.it('SG-01: TOEIC_SCORE_BAND_ROADMAP has 6 bands (350..990) with valid test and lesson IDs', () => {
      const expectedBands = ['350', '450', '600', '730', '860', '990'];
      const actualBands = TOEIC_SCORE_BAND_ROADMAP.map((item) => String(item.band));
      expect(actualBands.length).toBe(6);
      for (const band of expectedBands) {
        expect(actualBands.includes(band)).toBe(true);
      }

      const missingTests: string[] = [];
      const missingLessons: string[] = [];
      for (const item of TOEIC_SCORE_BAND_ROADMAP) {
        if (!fullTestIds.has(item.recommendedTestId)) {
          missingTests.push(`${item.band}:${item.recommendedTestId}`);
        }
        for (const coreLesson of item.coreLessons) {
          if (!lessonIdSet.has(coreLesson.id)) {
            missingLessons.push(`${item.band}:${coreLesson.id}`);
          }
        }
      }
      expect(missingTests).toEqual([]);
      expect(missingLessons).toEqual([]);
    });

    runner.it('SG-02: At least 2 foundation lessons exist with cheatsheets and flashcards', () => {
      const foundationLessons = allLessons.filter((l) => l.difficulty === 'foundation');
      expect(foundationLessons.length).toBeGreaterThanOrEqual(2);

      const requiredFoundationIds = [
        'toeic-grammar-00-svo-foundation',
        'toeic-listening-00-phonetics-linking-starter',
      ];
      for (const reqId of requiredFoundationIds) {
        const lesson = allLessons.find((l) => l.id === reqId);
        expect(Boolean(lesson)).toBe(true);
        expect(lesson?.difficulty).toBe('foundation');

        const cheatsheet = getCheatSheetByLessonId(reqId);
        expect(Boolean(cheatsheet)).toBe(true);

        const flashcards = getFlashcardsByLessonId(reqId);
        expect(flashcards.length).toBeGreaterThan(0);
      }
    });

    runner.it('SG-03: listening-tactics & elite-990-listening audioUrls are valid /api/tts?q= within MAX_LEN=750 and cover US/UK/AU/CA', () => {
      const listeningMod = getModuleById('listening-tactics');
      expect(Boolean(listeningMod)).toBe(true);
      const listeningLessons = listeningMod ? listeningMod.lessons : [];
      const combinedLessonsMap = new Map<string, TheoryLesson>();
      for (const l of listeningLessons) combinedLessonsMap.set(l.id, l);
      for (const l of elite990ListeningLessons) combinedLessonsMap.set(l.id, l);
      const combinedLessons = Array.from(combinedLessonsMap.values());

      const carriers = collectAudioCarriers(combinedLessons);
      const expectedTotal = countAllAudioTargets(combinedLessons);
      expect(carriers.length).toBe(expectedTotal);
      expect(carriers.length).toBeGreaterThan(0);

      const badUrls: string[] = [];
      const accentsSeen = new Set<string>();
      const htmlTagRegex = /<\/?[a-z][^>]*>/i;

      for (const carrier of carriers) {
        const urlStr = carrier.audioUrl ?? '';
        if (!urlStr.startsWith('/api/tts?q=')) {
          badUrls.push(`${carrier.contextLabel} (missing /api/tts?q= prefix)`);
          continue;
        }
        const parsed = new URL(urlStr, 'https://lingopro.local');
        const q = parsed.searchParams.get('q') ?? '';
        if (q.trim().length === 0) {
          badUrls.push(`${carrier.contextLabel} (empty q)`);
        }
        if (q.length > 750) {
          badUrls.push(`${carrier.contextLabel} (q length ${q.length} > 750)`);
        }
        if (htmlTagRegex.test(q)) {
          badUrls.push(`${carrier.contextLabel} (q contains HTML tag)`);
        }
        const accent = (parsed.searchParams.get('accent') ?? '').toUpperCase();
        if (accent) accentsSeen.add(accent);
      }

      expect(badUrls).toEqual([]);
      for (const requiredAccent of ['US', 'UK', 'AU', 'CA']) {
        expect(accentsSeen.has(requiredAccent)).toBe(true);
      }
    });

    runner.it('SG-04: All checkpoints in elite-990-* have explanationVi >= 260 chars and analyze every option key (A/B/C for Part 2, A/B/C/D otherwise)', () => {
      const eliteLessons: TheoryLesson[] = [
        ...elite990GrammarLessons,
        ...elite990ListeningLessons,
        ...elite990ReadingLessons,
      ];
      const eliteCheckpoints: Array<{ lessonId: string; cp: TheoryCheckpoint }> = [];
      for (const lesson of eliteLessons) {
        for (const cp of lesson.checkpoints) {
          eliteCheckpoints.push({ lessonId: lesson.id, cp });
        }
      }
      expect(eliteCheckpoints.length).toBeGreaterThan(0);

      const failures: string[] = [];
      for (const { lessonId, cp } of eliteCheckpoints) {
        const exp = (cp.explanationVi ?? '').trim();
        if (exp.length < 260) {
          failures.push(`${lessonId}/${cp.id}: length=${exp.length} < 260`);
        }
        const optKeys = cp.options.map((o) => o.key);
        const missingKeys: string[] = [];
        for (const key of optKeys) {
          const re = new RegExp(`\\(\\s*${key}\\s*\\)|(?:^|[\\s•\\-*;,])${key}\\s*[:.)]`);
          if (!re.test(exp)) {
            missingKeys.push(key);
          }
        }
        if (missingKeys.length > 0) {
          failures.push(
            `${lessonId}/${cp.id}: missing option analysis (${missingKeys.join(',')})`
          );
        }
      }
      expect(failures).toEqual([]);
    });

    runner.it('SG-05: ch28 has no internal leak strings and aligns on 31:00 (no 29:00)', () => {
      const ch28 = encyclopediaRaw.chapters.find((c) => c.id === 'ch28');
      expect(Boolean(ch28)).toBe(true);
      const ch28Text = JSON.stringify(ch28);

      const leaks = ['ETS 2027.zip', 'Test 1..10.jpg', 'Dr-English-990'];
      for (const leak of leaks) {
        expect(ch28Text.includes(leak)).toBe(false);
      }
      expect(ch28Text.includes('31:00')).toBe(true);
      expect(ch28Text.includes('29:00')).toBe(false);

      const remediationSrc = readRepoFile('src/lib/toeic-remediation-map.ts');
      const headerSrc = readRepoFile('src/components/toeic/ToeicExamHeader.tsx');
      expect(remediationSrc.includes('31:00')).toBe(true);
      expect(headerSrc.includes('31:00')).toBe(true);
    });

    runner.it('SG-06: ch36 and speaking/page.tsx clearly distinguish the 2 separate IIG exams', () => {
      const ch36 = encyclopediaRaw.chapters.find((c) => c.id === 'ch36');
      expect(Boolean(ch36)).toBe(true);
      const ch36Text = JSON.stringify(ch36);
      const speakingSrc = readRepoFile('src/app/toeic/speaking/page.tsx');

      for (const [label, text] of [
        ['ch36', ch36Text],
        ['speaking/page.tsx', speakingSrc],
      ] as const) {
        expect(label.length > 0 && /IIG/i.test(text)).toBe(true);
        expect(/riêng\s*biệt/i.test(text)).toBe(true);
        expect(/Listening\s*(?:&|&amp;|and)\s*Reading/i.test(text)).toBe(true);
        expect(/Speaking\s*(?:&|&amp;|and)\s*Writing/i.test(text)).toBe(true);
      }
    });

    runner.it('SG-07: All 3 lead-magnet markdown copies are identical without the wrong Part 1 claim', () => {
      const copyPaths = [
        'docs/sat-thu-toeic-listening-lead-magnet.md',
        'public/downloads/sat-thu-toeic-listening-lead-magnet.md',
        'public/lead-magnet/sat-thu-toeic-listening-lead-magnet.md',
      ];
      const contents = copyPaths.map((p) => readRepoFile(p));
      const hashes = contents.map((c) => sha256(c));

      expect(hashes[0]).toBe(hashes[1]);
      expect(hashes[1]).toBe(hashes[2]);
      for (const content of contents) {
        expect(content.includes('Some goods are being displayed')).toBe(false);
      }
    });

    runner.it('SG-08: encyclopedia progress PUT omits allowShortCache, uses user_toeic_study_progress, and registers migration', () => {
      const routeSrc = readRepoFile('src/app/api/toeic/encyclopedia/progress/route.ts');
      const putBody = stripComments(extractPutFunctionBody(routeSrc));
      expect(putBody.length).toBeGreaterThan(0);
      expect(/allowShortCache/.test(putBody)).toBe(false);
      expect(putBody.includes('user_toeic_study_progress')).toBe(true);

      const migrationPath = 'supabase/migrations/20261231_user_toeic_study_progress.sql';
      expect(fs.existsSync(path.join(REPO_ROOT, migrationPath))).toBe(true);

      const migrateScript = readRepoFile('scripts/apply-p0-migrations.mjs');
      expect(migrateScript.includes('20261231_user_toeic_study_progress.sql')).toBe(true);
    });

    runner.it('SG-09: toeic/page.tsx and ActionSelectionModal.tsx use unified progress helper instead of legacy key', () => {
      for (const relPath of [
        'src/app/toeic/page.tsx',
        'src/components/student/ActionSelectionModal.tsx',
      ]) {
        const src = readRepoFile(relPath);
        expect(src.includes('lingo_toeic_encyclopedia_v1')).toBe(false);
        expect(src.includes('readUnifiedToeicStudySummary')).toBe(true);
      }
    });

    runner.it('SG-10: ToeicCertificateModal.tsx has no hardcoded /16 or /61 denominators', () => {
      const modalSrc = readRepoFile('src/components/toeic/learn/ToeicCertificateModal.tsx');
      expect(/\/\s*16\b/.test(modalSrc)).toBe(false);
      expect(/\/\s*61\b/.test(modalSrc)).toBe(false);
    });

    runner.it('SG-11: No use-client TOEIC component has a runtime import of @/lib/toeic-test-loader', () => {
      const candidateFiles = [
        ...walkFiles(path.join(REPO_ROOT, 'src/app/toeic')),
        ...walkFiles(path.join(REPO_ROOT, 'src/components/toeic')),
      ];
      const runtimeLeaks: string[] = [];
      const staticImportRegex =
        /\bimport\s+(?!type\b)[^;]*?\bfrom\s+['"]@\/lib\/toeic-test-loader['"]/g;
      const sideEffectImportRegex =
        /\bimport\s+['"]@\/lib\/toeic-test-loader['"]/g;
      const dynamicImportRegex =
        /\b(?:import|require)\s*\(\s*['"]@\/lib\/toeic-test-loader['"]\s*\)/g;

      for (const filePath of candidateFiles) {
        const raw = fs.readFileSync(filePath, 'utf8');
        if (!/^\s*['"]use client['"]/m.test(raw)) continue;
        const clean = stripComments(raw);
        if (
          staticImportRegex.test(clean) ||
          sideEffectImportRegex.test(clean) ||
          dynamicImportRegex.test(clean)
        ) {
          runtimeLeaks.push(path.relative(REPO_ROOT, filePath));
        }
        staticImportRegex.lastIndex = 0;
        sideEffectImportRegex.lastIndex = 0;
        dynamicImportRegex.lastIndex = 0;
      }
      expect(runtimeLeaks).toEqual([]);
    });

    runner.it('SG-12: getCurriculumStats() matches actual arrays with zero duplicate lesson/checkpoint IDs', () => {
      const stats = getCurriculumStats();
      const modules = getAllModules();
      const flashcards = getAllFlashcards();
      const cheatsheets = getAllCheatSheets();
      const allCheckpoints = allLessons.flatMap((l) => l.checkpoints);

      expect(stats.totalModules).toBe(modules.length);
      expect(stats.totalLessons).toBe(allLessons.length);
      expect(stats.totalCheckpoints).toBe(allCheckpoints.length);
      expect(flashcards.length).toBeGreaterThan(0);
      expect(cheatsheets.length).toBe(allLessons.length);

      for (const mod of modules) {
        expect(stats.byModule[mod.id]).toBe(mod.lessons.length);
        const modCpCount = mod.lessons.reduce((sum, l) => sum + l.checkpoints.length, 0);
        expect(stats.checkpointsByModule[mod.id]).toBe(modCpCount);
      }

      const seenLessonIds = new Set<string>();
      const dupLessons: string[] = [];
      for (const lesson of allLessons) {
        if (seenLessonIds.has(lesson.id)) dupLessons.push(lesson.id);
        seenLessonIds.add(lesson.id);
      }
      expect(dupLessons).toEqual([]);

      const seenCpIds = new Set<string>();
      const dupCps: string[] = [];
      for (const cp of allCheckpoints) {
        if (seenCpIds.has(cp.id)) dupCps.push(cp.id);
        seenCpIds.add(cp.id);
      }
      expect(dupCps).toEqual([]);

      const coveredModuleIds = new Set(
        TOEIC_SCORE_BAND_ROADMAP.flatMap((b) =>
          b.coreLessons
            .map((cl) => allLessons.find((l) => l.id === cl.id)?.moduleId)
            .filter((m): m is NonNullable<typeof m> => Boolean(m))
        )
      );
      expect(coveredModuleIds.has('grammar-foundation')).toBe(true);
      expect(coveredModuleIds.has('listening-tactics')).toBe(true);
      expect(coveredModuleIds.has('reading-mastery')).toBe(true);
    });

    runner.it('SG-13: All 47 encyclopedia chapters & 475 questions contain zero personal disk paths or raw archive leaks', () => {
      expect(/D:\\|D:&#92;|C:\\|[A-Za-z0-9_-]+\.(?:zip|jpg|mp3)|Dr-English|toeic_mai_phuong/i.test(encyclopediaRawText)).toBe(false);
    });

    runner.it('SG-14: Supabase migration enforces explicit REVOKE FROM PUBLIC/anon and GRANT TO authenticated/service_role', () => {
      const sql = readRepoFile('supabase/migrations/20261231_user_toeic_study_progress.sql');
      expect(sql.includes('REVOKE ALL ON TABLE public.user_toeic_study_progress FROM PUBLIC, anon;')).toBe(true);
      expect(sql.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_toeic_study_progress TO authenticated, service_role;')).toBe(true);
    });

    runner.it('SG-15: Learn page avoids React updater side-effects, preserves cloud checkpoints, and avoids stale 32-lesson labels', () => {
      const learnSrc = readRepoFile('src/app/toeic/learn/page.tsx');
      const methSrc = readRepoFile('src/components/toeic/learn/ToeicInternationalMethodologyPanel.tsx');
      expect(learnSrc.includes('32 Bản Tóm Tắt Bỏ Túi')).toBe(false);
      expect(methSrc.includes('Mở giáo trình 32 chương')).toBe(false);
      const updaterBlock = learnSrc.match(/setCompletedLessonIds\(\(prev\)\s*=>\s*\{[\s\S]*?\}\);/g) || [];
      for (const blk of updaterBlock) {
        expect(blk.includes('syncCompletedLessons(')).toBe(false);
      }
      expect(learnSrc.includes('...(encProgress.passedCheckpoints || [])')).toBe(true);
    });

    runner.it('SG-16: All 133 checkpoints across 34 lessons analyze every option key individually (3 for Part 2, 4 otherwise) with zero boilerplate filler', () => {
      const bannedPhrases = [
        'sai cấu trúc ngữ pháp, dạng từ hoặc collocation chuẩn',
        'không khớp với thông tin/ngữ dụng chính trong audio',
        'thiếu bằng chứng trực tiếp trong văn bản hoặc diễn giải sai dữ kiện',
        'Mẹo thi 495',
        'Khi gặp dạng câu này ở mốc 990',
      ];
      const issues: string[] = [];
      for (const lesson of allLessons) {
        for (const cp of lesson.checkpoints) {
          const exp = cp.explanationVi ?? '';
          for (const phrase of bannedPhrases) {
            if (exp.includes(phrase)) {
              issues.push(`${lesson.id}/${cp.id}: boilerplate "${phrase}"`);
            }
          }
          for (const opt of cp.options) {
            const re = new RegExp(`\\(${opt.key}\\)|\\b${opt.key}\\b`);
            if (!re.test(exp)) {
              issues.push(`${lesson.id}/${cp.id}: missing option ${opt.key}`);
            }
          }
        }
      }
      expect(issues).toEqual([]);
    });

    runner.it('SG-17: All 71 Listening audioUrls are free of TTS speech artifacts and Part 2/3/4 prompts do not leak spoken transcripts', () => {
      const listeningMod = getModuleById('listening-tactics');
      const listeningLessons = listeningMod ? listeningMod.lessons : [];
      const carriers = collectAudioCarriers(listeningLessons);
      expect(carriers.length).toBe(71);

      const artifacts: string[] = [];
      for (const carrier of carriers) {
        const parsed = new URL(carrier.audioUrl ?? '', 'https://lingopro.local');
        const q = parsed.searchParams.get('q') ?? '';
        if (/[\\"\u201c\u201d]/.test(q)) {
          artifacts.push(`${carrier.contextLabel}: backslash or quote in q`);
        }
        if (/\([A-D]\)/.test(q)) {
          artifacts.push(`${carrier.contextLabel}: parenthetical option tag in q`);
        }
        if (/\b(?:Question|Man|Woman|Speaker|Director|Lead Dev|Analyst|Manager)\s*\d*\s*:|^Q:|\bA:/i.test(q)) {
          artifacts.push(`${carrier.contextLabel}: speaker label prefix in q`);
        }
      }
      expect(artifacts).toEqual([]);

      const promptSpoilers: string[] = [];
      for (const lesson of listeningLessons) {
        for (const cp of lesson.checkpoints) {
          if (/\[Audio (?:Part 2|Question)/i.test(cp.prompt)) {
            promptSpoilers.push(`${lesson.id}/${cp.id}: prompt leaks spoken question "${cp.prompt}"`);
          }
          if (lesson.targetPart >= 2 && cp.passage && !/(?:Audio\s+)?Transcript/i.test(cp.passage)) {
            promptSpoilers.push(`${lesson.id}/${cp.id}: passage lacks Transcript marker for blind-listening guard`);
          }
        }
      }
      expect(promptSpoilers).toEqual([]);
    });

    runner.it('SG-18: All 34 lessons map cleanly in LESSON_TOPIC_MAP, CheatSheets, and Flashcards', () => {
      expect(allLessons.length).toBe(34);
      const unmapped: string[] = [];
      for (const lesson of allLessons) {
        if (!getLessonTopicConfig(lesson.id)) {
          unmapped.push(`${lesson.id}: missing LESSON_TOPIC_MAP config`);
        }
        if (!getCheatSheetByLessonId(lesson.id)) {
          unmapped.push(`${lesson.id}: missing CheatSheet`);
        }
        if (getFlashcardsByLessonId(lesson.id).length < 2) {
          unmapped.push(`${lesson.id}: fewer than 2 flashcards`);
        }
      }
      expect(unmapped).toEqual([]);
    });

    runner.it('SG-19: ToeicLessonViewer renders interactive ExampleAudioPlayButton and ToeicQuickQuiz enforces preload="none" + blind transcript guard', () => {
      const viewerSrc = readRepoFile('src/components/toeic/learn/ToeicLessonViewer.tsx');
      const quizSrc = readRepoFile('src/components/toeic/learn/ToeicQuickQuiz.tsx');
      expect(viewerSrc.includes('function ExampleAudioPlayButton')).toBe(true);
      expect(viewerSrc.includes('<ExampleAudioPlayButton audioUrl={example.audioUrl} />')).toBe(true);
      expect(quizSrc.includes('preload="none"')).toBe(true);
      expect(quizSrc.includes('revealedTranscripts')).toBe(true);
    });

    runner.it('SG-20: Encyclopedia JSON has zero stale legacy figures (1.134/23.437/32 bài/184 thẻ) and hook uses v=3 cache-buster', () => {
      expect(encyclopediaRawText.includes('1.134')).toBe(false);
      expect(encyclopediaRawText.includes('23.437')).toBe(false);
      expect(encyclopediaRawText.includes('32 bài /toeic/learn')).toBe(false);
      expect(encyclopediaRawText.includes('184 thẻ SRS')).toBe(false);

      const hookSrc = readRepoFile('src/lib/use-toeic-encyclopedia.ts');
      expect(hookSrc.includes('&v=3')).toBe(true);
    });
  });
}

if (process.argv[1]?.includes('study-guide-readiness.test')) {
  const runner = new TestRunner();
  runStudyGuideReadinessTests(runner).then(() => {
    const stats = runner.getStats();
    console.log(
      `\nStudy Guide Readiness Suite Results: ${stats.passed}/${stats.total} passed (${stats.durationMs}ms)`
    );
    process.exit(stats.failed > 0 ? 1 : 0);
  });
}
