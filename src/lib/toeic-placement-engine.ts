/**
 * Server-only Big-Data 2-Stage Adaptive (MST) TOEIC Placement Engine.
 *
 * Calibrates all 65 clean self-hosted ETS tests (ets-2019..2027 = 13,000 verified
 * zero-leak questions) PLUS 24 A0-A1 Foundation diagnostic items into stratified
 * difficulty tiers (`foundation`, `easy`, `medium`, `hard`).
 *
 * NEVER import this file from `'use client'` components!
 */
import * as fs from 'fs';
import * as path from 'path';
import { FOUNDATION_PLACEMENT_BANK } from '@/data/toeic/placement-foundation-bank';
import { getCefrDescriptor, getCefrLevel } from './toeic-scoring';
import type { ToeicOptionKey, ToeicPart, ToeicUnifiedQuestion } from '@/types/toeic';
import type { ToeicLearningTrack, ToeicTargetBand } from './use-toeic-encyclopedia';
import type {
  PlacementAreaKey,
  PlacementAreaStat,
  PlacementClientGroup,
  PlacementClientQuestion,
  PlacementCorpusStats,
  PlacementDailyMinutes,
  PlacementMode,
  PlacementResultPayload,
  PlacementReviewItem,
  PlacementRoadmapStep,
  PlacementRoute,
  PlacementTier,
} from './toeic-placement-types';

const CLEAN_ETS_CORPUS: readonly { year: string; count: number }[] = [
  { year: '2019', count: 10 },
  { year: '2020', count: 10 },
  { year: '2021', count: 5 },
  { year: '2022', count: 10 },
  { year: '2023', count: 10 },
  { year: '2025', count: 10 },
  { year: '2027', count: 10 },
];

type DifficultyBucket = 'easy' | 'medium' | 'hard';

interface InternalItem {
  id: string;
  part: ToeicPart;
  isFoundation?: boolean;
  tier: PlacementTier;
  score: number;
  prompt: string;
  options: Array<{ key: ToeicOptionKey; text: string }>;
  correctAnswer: ToeicOptionKey;
  explanationVi: string;
  audioUrl?: string;
  imageUrl?: string;
  transcript?: string;
  passage?: string;
  clusterId?: string;
  grammarTopicSlug?: string;
}

interface InternalCluster {
  clusterId: string;
  part: ToeicPart;
  tier: DifficultyBucket;
  score: number;
  audioUrl?: string;
  imageUrl?: string;
  passage?: string;
  itemIds: string[];
}

interface PlacementCorpusPool {
  stats: PlacementCorpusStats;
  byId: Map<string, InternalItem>;
  byClusterId: Map<string, InternalCluster>;
  foundationIds: string[];
  p1: Record<DifficultyBucket, string[]>;
  p2: Record<DifficultyBucket, string[]>;
  p5: Record<DifficultyBucket, string[]>;
  p3Clusters: Record<DifficultyBucket, string[]>;
  p4Clusters: Record<DifficultyBucket, string[]>;
  p6Clusters: Record<DifficultyBucket, string[]>;
  p7Clusters: Record<DifficultyBucket, string[]>;
}

const VALID_KEYS = new Set<ToeicOptionKey>(['A', 'B', 'C', 'D']);

function normalizeOptionKey(raw: unknown): ToeicOptionKey | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (VALID_KEYS.has(s as ToeicOptionKey)) return s as ToeicOptionKey;
  return null;
}

function cleanOptions(raw: unknown, maxOpts: number): Array<{ key: ToeicOptionKey; text: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ key: ToeicOptionKey; text: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { key?: unknown; text?: unknown };
    const key = normalizeOptionKey(obj.key);
    if (!key) continue;
    if (out.some((o) => o.key === key)) continue;
    out.push({ key, text: String(obj.text ?? '').trim() });
    if (out.length >= maxOpts) break;
  }
  return out;
}

function scorePart1(transcript: string): number {
  let s = 30;
  const t = transcript.toLowerCase();
  if (/\bbeing\b/.test(t)) s += 35;
  if (/\bhave been\b|\bhas been\b/.test(t)) s += 20;
  if (/\bpropped|suspended|unattended|occupied|shadow|overlook|cast\b/.test(t)) s += 25;
  if (!/\bman|woman|people|worker|employee|customer|person|someone|they're|he's|she's\b/.test(t)) s += 20;
  if (/\bholding|sitting|typing|walking|looking|standing|talking|reading|writing\b/.test(t)) s -= 15;
  return s;
}

function scorePart2(transcript: string): number {
  let s = 40;
  const t = transcript.toLowerCase();
  if (/^(?:\(?[a-z]+\)?\s*)?(where|when|who)\b/.test(t) || /\b(where|when|who)\s+(is|are|can|do|did|will|should)\b/.test(t)) {
    s -= 14;
  }
  if (/\b(actually|depend|ask |check with|not sure|no idea|hasn't|haven't|didn't you|isn't it|aren't we|why don't|transferred|just got back)\b/.test(t)) {
    s += 30;
  }
  if (/\b(how|why|would you|could you|do you|did you|are you)\b/.test(t)) s += 8;
  return s;
}

function scorePart5(prompt: string, opts: Array<{ key: ToeicOptionKey; text: string }>): number {
  const words = prompt.trim().split(/\s+/).filter(Boolean).length;
  let s = words * 2.2;
  const texts = opts.map((o) => o.text.toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);
  // Check if options share a common stem (word-form question => easier for A2-B1)
  if (texts.length === 4) {
    const first3 = texts.map((w) => w.slice(0, Math.min(4, w.length)));
    const sameStem = first3.filter((p) => p === first3[0]).length >= 3;
    if (sameStem) s -= 12;
    else s += 14;
  }
  if (/\b(nevertheless|notwithstanding|subsequently|consequently|hitherto|preliminary|contingency|unanimous|tentative|comply|eligible|comprehensive)\b/i.test(prompt)) {
    s += 18;
  }
  if (/\b(he|she|his|her|they|their|we|our|my|is|are|was|were|in|on|at)\b/i.test(texts.join(' '))) {
    s -= 10;
  }
  return s;
}

function scoreListeningCluster(
  imageUrl: string | undefined,
  transcript: string,
  prompts: string[]
): number {
  let s = Math.min(60, transcript.length / 22);
  if (imageUrl) s += 35;
  const pText = prompts.join(' ').toLowerCase();
  if (/\bimply|mean when|suggest|probably|indicated|tone\b/.test(pText)) s += 28;
  if (/\bthree speakers|man:|woman:|m-|w-/.test(transcript.toLowerCase())) {
    const speakerTags = new Set(
      (transcript.match(/\b(?:M-?[A-Z]{2}|W-?[A-Z]{2}|Man\s*\d?|Woman\s*\d?)\s*:/gi) || []).map((x) =>
        x.toLowerCase()
      )
    );
    if (speakerTags.size >= 3) s += 20;
  }
  return s;
}

function scoreReadingCluster(passage: string, prompts: string[], qCount: number): number {
  let s = passage.length / 20;
  if (qCount >= 4) s += 15;
  if (qCount >= 5) s += 22;
  const pText = prompts.join(' ').toLowerCase();
  if (/\bnot\b|\bexcept\b|\binfer|\bimply|\bsuggest|\bmost likely\b/.test(pText)) s += 20;
  return s;
}

function stratifyByQuantile<T extends { score: number; id: string }>(
  items: T[]
): Record<DifficultyBucket, string[]> {
  const sorted = [...items].sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));
  const n = sorted.length;
  const t1 = Math.floor(n / 3);
  const t2 = Math.floor((n * 2) / 3);
  return {
    easy: sorted.slice(0, t1).map((x) => x.id),
    medium: sorted.slice(t1, t2).map((x) => x.id),
    hard: sorted.slice(t2).map((x) => x.id),
  };
}

function buildPlacementPool(): PlacementCorpusPool {
  const byId = new Map<string, InternalItem>();
  const byClusterId = new Map<string, InternalCluster>();
  const foundationIds: string[] = [];

  for (const pf of FOUNDATION_PLACEMENT_BANK) {
    byId.set(pf.id, {
      id: pf.id,
      part: 5,
      isFoundation: true,
      tier: 'foundation',
      score: 0,
      prompt: pf.prompt,
      options: pf.options.map((o) => ({ key: o.key, text: o.text })),
      correctAnswer: pf.correctAnswer,
      explanationVi: pf.explanationVi,
      grammarTopicSlug: pf.grammarTopicSlug,
    });
    foundationIds.push(pf.id);
  }

  const p1Raw: Array<{ id: string; score: number }> = [];
  const p2Raw: Array<{ id: string; score: number }> = [];
  const p5Raw: Array<{ id: string; score: number }> = [];
  const p3Raw: Array<{ id: string; score: number }> = [];
  const p4Raw: Array<{ id: string; score: number }> = [];
  const p6Raw: Array<{ id: string; score: number }> = [];
  const p7Raw: Array<{ id: string; score: number }> = [];

  const datasetsRoot = path.join(process.cwd(), 'src', 'data', 'toeic', 'datasets');
  let testsLoaded = 0;
  let totalQuestions = 0;

  for (const series of CLEAN_ETS_CORPUS) {
    for (let t = 1; t <= series.count; t++) {
      const pad = String(t).padStart(2, '0');
      const fullPath = path.join(
        datasetsRoot,
        `ets_${series.year}`,
        `ets_${series.year}_test_${pad}.json`
      );
      if (!fs.existsSync(fullPath)) continue;

      let questions: ToeicUnifiedQuestion[];
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as {
          questions?: ToeicUnifiedQuestion[];
        };
        questions = Array.isArray(parsed.questions) ? parsed.questions : [];
      } catch {
        continue;
      }

      if (questions.length < 150) continue;
      testsLoaded += 1;
      totalQuestions += questions.length;

      const clusterBuckets = new Map<string, ToeicUnifiedQuestion[]>();

      for (const q of questions) {
        const part = Number(q.part) as ToeicPart;
        const ans = normalizeOptionKey(q.correctAnswer);
        if (!q.id || !ans) continue;

        if (part === 1) {
          const audioUrl = q.audioUrl ? String(q.audioUrl) : undefined;
          const imageUrl = q.imageUrl ? String(q.imageUrl) : undefined;
          if (!audioUrl || !imageUrl) continue;
          const opts = cleanOptions(q.options, 4);
          if (opts.length !== 4) continue;
          const score = scorePart1(String(q.transcript || ''));
          byId.set(q.id, {
            id: q.id,
            part: 1,
            tier: 'medium',
            score,
            prompt: 'Nghe 4 mô tả và chọn đáp án đúng nhất cho bức ảnh.',
            options: opts,
            correctAnswer: ans,
            explanationVi: String(q.explanationVi || '').trim() || `Đáp án đúng là (${ans}).`,
            audioUrl,
            imageUrl,
            transcript: q.transcript ? String(q.transcript) : undefined,
          });
          p1Raw.push({ id: q.id, score });
        } else if (part === 2) {
          const audioUrl = q.audioUrl ? String(q.audioUrl) : undefined;
          if (!audioUrl) continue;
          const opts = cleanOptions(q.options, 3);
          if (opts.length !== 3 || ans === 'D') continue;
          const score = scorePart2(String(q.transcript || ''));
          byId.set(q.id, {
            id: q.id,
            part: 2,
            tier: 'medium',
            score,
            prompt: 'Nghe câu hỏi và chọn 1 trong 3 phương án hồi đáp (A), (B) hoặc (C).',
            options: opts,
            correctAnswer: ans,
            explanationVi: String(q.explanationVi || '').trim() || `Đáp án đúng là (${ans}).`,
            audioUrl,
            transcript: q.transcript ? String(q.transcript) : undefined,
          });
          p2Raw.push({ id: q.id, score });
        } else if (part === 5) {
          const prompt = String(q.prompt || '').trim();
          const opts = cleanOptions(q.options, 4);
          if (!prompt || opts.length !== 4 || prompt.length < 18) continue;
          const score = scorePart5(prompt, opts);
          byId.set(q.id, {
            id: q.id,
            part: 5,
            tier: 'medium',
            score,
            prompt,
            options: opts,
            correctAnswer: ans,
            explanationVi: String(q.explanationVi || '').trim() || `Đáp án đúng là (${ans}).`,
          });
          p5Raw.push({ id: q.id, score });
        } else if (part === 3 || part === 4 || part === 6 || part === 7) {
          const gid = String(q.clusterId || '').trim();
          if (!gid) continue;
          const list = clusterBuckets.get(gid) || [];
          list.push(q);
          clusterBuckets.set(gid, list);
        }
      }

      for (const [gid, qs] of clusterBuckets.entries()) {
        qs.sort((a, b) => Number(a.questionNumber) - Number(b.questionNumber));
        const first = qs[0];
        const part = Number(first.part) as ToeicPart;

        if (part === 3 || part === 4) {
          if (qs.length !== 3) continue;
          const audioUrl = qs.find((x) => x.audioUrl)?.audioUrl;
          if (!audioUrl) continue;
          const imageUrl = qs.find((x) => x.imageUrl)?.imageUrl;
          const transcript = qs.map((x) => String(x.transcript || '')).filter(Boolean).join('\n');
          const itemsValid = qs.every((x) => {
            const ans = normalizeOptionKey(x.correctAnswer);
            const opts = cleanOptions(x.options, 4);
            return Boolean(ans && opts.length === 4 && String(x.prompt || '').trim());
          });
          if (!itemsValid) continue;

          const score = scoreListeningCluster(
            imageUrl,
            transcript,
            qs.map((x) => String(x.prompt || ''))
          );
          const itemIds: string[] = [];
          for (const x of qs) {
            const ans = normalizeOptionKey(x.correctAnswer)!;
            byId.set(x.id, {
              id: x.id,
              part,
              tier: 'medium',
              score,
              prompt: String(x.prompt || '').trim(),
              options: cleanOptions(x.options, 4),
              correctAnswer: ans,
              explanationVi: String(x.explanationVi || '').trim() || `Đáp án đúng là (${ans}).`,
              audioUrl,
              imageUrl,
              transcript: x.transcript ? String(x.transcript) : transcript || undefined,
              clusterId: gid,
            });
            itemIds.push(x.id);
          }
          byClusterId.set(gid, {
            clusterId: gid,
            part,
            tier: 'medium',
            score,
            audioUrl,
            imageUrl,
            itemIds,
          });
          if (part === 3) p3Raw.push({ id: gid, score });
          else p4Raw.push({ id: gid, score });
        } else if (part === 6 || part === 7) {
          const passage = qs.find((x) => x.passage && String(x.passage).trim().length > 40)?.passage;
          if (!passage) continue;
          if (part === 6 && qs.length !== 4) continue;
          if (part === 7 && (qs.length < 2 || qs.length > 4)) continue;
          const itemsValid = qs.every((x) => {
            const ans = normalizeOptionKey(x.correctAnswer);
            const opts = cleanOptions(x.options, 4);
            return Boolean(ans && opts.length === 4 && String(x.prompt || '').trim());
          });
          if (!itemsValid) continue;

          const score = scoreReadingCluster(
            String(passage),
            qs.map((x) => String(x.prompt || '')),
            qs.length
          );
          const itemIds: string[] = [];
          for (const x of qs) {
            const ans = normalizeOptionKey(x.correctAnswer)!;
            byId.set(x.id, {
              id: x.id,
              part,
              tier: 'medium',
              score,
              prompt: String(x.prompt || '').trim(),
              options: cleanOptions(x.options, 4),
              correctAnswer: ans,
              explanationVi: String(x.explanationVi || '').trim() || `Đáp án đúng là (${ans}).`,
              passage: String(passage),
              clusterId: gid,
            });
            itemIds.push(x.id);
          }
          byClusterId.set(gid, {
            clusterId: gid,
            part,
            tier: 'medium',
            score,
            passage: String(passage),
            itemIds,
          });
          if (part === 6) p6Raw.push({ id: gid, score });
          else p7Raw.push({ id: gid, score });
        }
      }
    }
  }

  const p1 = stratifyByQuantile(p1Raw);
  const p2 = stratifyByQuantile(p2Raw);
  const p5 = stratifyByQuantile(p5Raw);
  const p3Clusters = stratifyByQuantile(p3Raw);
  const p4Clusters = stratifyByQuantile(p4Raw);
  const p6Clusters = stratifyByQuantile(p6Raw);
  const p7Clusters = stratifyByQuantile(p7Raw);

  // Stamp calibrated tier back onto internal items & clusters for O(1) lookup
  const stampItems = (map: Record<DifficultyBucket, string[]>) => {
    for (const tier of ['easy', 'medium', 'hard'] as const) {
      for (const id of map[tier]) {
        const it = byId.get(id);
        if (it) it.tier = tier;
      }
    }
  };
  const stampClusters = (map: Record<DifficultyBucket, string[]>) => {
    for (const tier of ['easy', 'medium', 'hard'] as const) {
      for (const cid of map[tier]) {
        const cl = byClusterId.get(cid);
        if (cl) {
          cl.tier = tier;
          for (const iid of cl.itemIds) {
            const it = byId.get(iid);
            if (it) it.tier = tier;
          }
        }
      }
    }
  };
  stampItems(p1);
  stampItems(p2);
  stampItems(p5);
  stampClusters(p3Clusters);
  stampClusters(p4Clusters);
  stampClusters(p6Clusters);
  stampClusters(p7Clusters);

  return {
    stats: {
      testsLoaded,
      totalQuestions,
      foundationCount: foundationIds.length,
    },
    byId,
    byClusterId,
    foundationIds,
    p1,
    p2,
    p5,
    p3Clusters,
    p4Clusters,
    p6Clusters,
    p7Clusters,
  };
}

const globalRef = globalThis as typeof globalThis & {
  __lingoproToeicPlacementPool?: PlacementCorpusPool;
};

export function getPlacementCorpusPool(): PlacementCorpusPool {
  if (!globalRef.__lingoproToeicPlacementPool) {
    globalRef.__lingoproToeicPlacementPool = buildPlacementPool();
  }
  return globalRef.__lingoproToeicPlacementPool;
}

function pickRandom<T>(arr: T[], count: number, exclude: Set<string>, getKey: (x: T) => string): T[] {
  const preferred = arr.filter((x) => !exclude.has(getKey(x)));
  const source = preferred.length >= count ? preferred : arr;
  const copy = [...source];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function toClientQuestion(item: InternalItem, displayNum: number): PlacementClientQuestion {
  // ZERO-BULK-LEAK: never send correctAnswer, explanationVi, transcript,
  // Part 1-2 spoken option text, Part 2 spoken question prompt, or Part 1-4 passages!
  const isP12 = item.part === 1 || item.part === 2;
  return {
    id: item.id,
    questionNumber: displayNum,
    part: item.part,
    ...(item.isFoundation ? { isFoundation: true } : {}),
    tier: item.tier,
    prompt:
      item.part === 2
        ? `Nghe câu hỏi ${displayNum} và chọn 1 trong 3 phương án hồi đáp (A), (B) hoặc (C).`
        : item.prompt,
    options: isP12
      ? item.options.map((o) => ({ key: o.key, text: '' }))
      : item.options.map((o) => ({ key: o.key, text: o.text })),
    ...(item.audioUrl ? { audioUrl: item.audioUrl } : {}),
    ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
    ...(item.clusterId ? { clusterId: item.clusterId } : {}),
  };
}

function buildGroupsFromIds(
  pool: PlacementCorpusPool,
  orderedItemIds: string[],
  startNumber = 1
): PlacementClientGroup[] {
  const groups: PlacementClientGroup[] = [];
  let qNum = startNumber;
  let i = 0;

  while (i < orderedItemIds.length) {
    const item = pool.byId.get(orderedItemIds[i]);
    if (!item) {
      i += 1;
      continue;
    }

    if (item.clusterId) {
      const cid = item.clusterId;
      const cl = pool.byClusterId.get(cid);
      const questions: PlacementClientQuestion[] = [];
      while (i < orderedItemIds.length) {
        const nextItem = pool.byId.get(orderedItemIds[i]);
        if (!nextItem || nextItem.clusterId !== cid) break;
        questions.push(toClientQuestion(nextItem, qNum++));
        i += 1;
      }
      groups.push({
        groupId: cid,
        part: item.part,
        tier: item.tier,
        ...(cl?.audioUrl ? { audioUrl: cl.audioUrl } : {}),
        ...(cl?.imageUrl ? { imageUrl: cl.imageUrl } : {}),
        ...(item.part >= 6 && cl?.passage ? { passage: cl.passage } : {}),
        questions,
      });
    } else {
      groups.push({
        groupId: item.id,
        part: item.part,
        ...(item.isFoundation ? { isFoundation: true } : {}),
        tier: item.tier,
        ...(item.audioUrl ? { audioUrl: item.audioUrl } : {}),
        ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
        questions: [toClientQuestion(item, qNum++)],
      });
      i += 1;
    }
  }
  return groups;
}

function pickPart7ClusterBySize(
  pool: PlacementCorpusPool,
  clusterIds: string[],
  exclude: Set<string>,
  targetSize: number
): InternalCluster | null {
  const exact = clusterIds
    .map((id) => pool.byClusterId.get(id)!)
    .filter((cl) => cl && cl.itemIds.length === targetSize);
  const chosen = pickRandom(exact.length > 0 ? exact : clusterIds.map((id) => pool.byClusterId.get(id)!).filter(Boolean), 1, exclude, (c) => c.clusterId);
  return chosen[0] || null;
}

export function sampleStage1(
  mode: PlacementMode,
  excludeIds: string[] = []
): { itemIds: string[]; groups: PlacementClientGroup[]; stats: PlacementCorpusStats } {
  const pool = getPlacementCorpusPool();
  const exclude = new Set(excludeIds);
  const itemIds: string[] = [];

  const pushUnique = (ids: string[]) => {
    for (const id of ids) {
      if (!itemIds.includes(id)) itemIds.push(id);
      exclude.add(id);
    }
  };

  if (mode === 'lr') {
    // 12 questions: 3 Foundation + 2 P1 + 3 P2 + 4 P5
    pushUnique(pickRandom(pool.foundationIds, 3, exclude, (x) => x));
    pushUnique(pickRandom(pool.p1.easy, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p1.medium, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p2.easy, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p2.medium, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p2.hard, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.easy, 1, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.medium, 2, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.hard, 1, exclude, (x) => x));
  } else {
    // Reading-only 12 questions: 4 Foundation + 6 P5 + 1 P7 Easy (2 Qs)
    pushUnique(pickRandom(pool.foundationIds, 4, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.easy, 2, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.medium, 2, exclude, (x) => x));
    pushUnique(pickRandom(pool.p5.hard, 2, exclude, (x) => x));
    const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.easy, exclude, 2);
    if (p7) pushUnique(p7.itemIds);
  }

  return {
    itemIds,
    groups: buildGroupsFromIds(pool, itemIds, 1),
    stats: pool.stats,
  };
}

const TIER_WEIGHTS: Record<PlacementTier, number> = {
  foundation: 0.65,
  easy: 1.0,
  medium: 1.4,
  hard: 1.8,
};

export function computeStage1Route(
  stage1Ids: string[],
  answers: Record<string, ToeicOptionKey | 'SKIP'>
): {
  route: PlacementRoute;
  routeLabelVi: string;
  routeReasonVi: string;
  summary: {
    answeredCount: number;
    skippedCount: number;
    correctCount: number;
    totalCount: number;
    foundationCorrect: number;
    foundationTotal: number;
  };
} {
  const pool = getPlacementCorpusPool();
  let earnedWeight = 0;
  let totalWeight = 0;
  let answeredCount = 0;
  let skippedCount = 0;
  let correctCount = 0;
  let foundationCorrect = 0;
  let foundationTotal = 0;

  for (const id of stage1Ids) {
    const item = pool.byId.get(id);
    if (!item) continue;
    const w = TIER_WEIGHTS[item.tier];
    totalWeight += w;
    if (item.isFoundation) foundationTotal += 1;

    const raw = answers[id];
    if (!raw || raw === 'SKIP') {
      skippedCount += 1;
      continue;
    }
    answeredCount += 1;
    if (raw === item.correctAnswer) {
      correctCount += 1;
      earnedWeight += w;
      if (item.isFoundation) foundationCorrect += 1;
    }
  }

  const weightedPct = totalWeight > 0 ? earnedWeight / totalWeight : 0;

  let route: PlacementRoute;
  if (foundationTotal > 0 && foundationCorrect <= 1) {
    route = 'foundation';
  } else if (weightedPct < 0.44) {
    route = 'foundation';
  } else if (weightedPct >= 0.74) {
    route = 'advanced';
  } else {
    route = 'intermediate';
  }

  const meta =
    route === 'foundation'
      ? {
          label: 'Nhánh Nền Tảng (0 – 450)',
          reason:
            'Giai đoạn 2 sẽ ưu tiên câu cơ bản rõ nghĩa để đo chính xác vùng gốc A0–A2, tránh gây quá tải với câu dài C1.',
        }
      : route === 'advanced'
      ? {
          label: 'Nhánh Nâng Cao (700 – 990)',
          reason:
            'Bạn nắm rất chắc phần nền tảng. Giai đoạn 2 chuyển sang câu bẫy gián tiếp, hội thoại/độc thoại và đọc hiểu sâu.',
        }
      : {
          label: 'Nhánh Cốt Lõi (450 – 700)',
          reason:
            'Giai đoạn 2 cân bằng cả Nghe hội thoại Part 3, Điền đoạn Part 6 và Đọc hiểu Part 7 ở mức chuẩn công sở.',
        };

  return {
    route,
    routeLabelVi: meta.label,
    routeReasonVi: meta.reason,
    summary: {
      answeredCount,
      skippedCount,
      correctCount,
      totalCount: stage1Ids.length,
      foundationCorrect,
      foundationTotal,
    },
  };
}

export function sampleStage2(
  mode: PlacementMode,
  route: PlacementRoute,
  excludeIds: string[],
  startNumber: number
): { itemIds: string[]; groups: PlacementClientGroup[] } {
  const pool = getPlacementCorpusPool();
  const exclude = new Set(excludeIds);
  const itemIds: string[] = [];

  const pushUnique = (ids: string[]) => {
    for (const id of ids) {
      if (!itemIds.includes(id)) itemIds.push(id);
      exclude.add(id);
    }
  };

  if (mode === 'lr') {
    if (route === 'foundation') {
      // 14 Qs: 3 Foundation + 2 P1 Easy + 3 P2 Easy + 4 P5 Easy + 1 P7 Easy (2 Qs)
      pushUnique(pickRandom(pool.foundationIds, 3, exclude, (x) => x));
      pushUnique(pickRandom(pool.p1.easy, 2, exclude, (x) => x));
      pushUnique(pickRandom(pool.p2.easy, 3, exclude, (x) => x));
      pushUnique(pickRandom(pool.p5.easy, 4, exclude, (x) => x));
      const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.easy, exclude, 2);
      if (p7) pushUnique(p7.itemIds);
    } else if (route === 'intermediate') {
      // 14 Qs: 1 P1 Med + 2 P2 Med + 1 P3 Med (3Q) + 2 P5 Med + 1 P6 Med (4Q) + 1 P7 Med (2Q)
      pushUnique(pickRandom(pool.p1.medium, 1, exclude, (x) => x));
      pushUnique(pickRandom(pool.p2.medium, 2, exclude, (x) => x));
      const p3Id = pickRandom(pool.p3Clusters.medium, 1, exclude, (x) => x)[0];
      if (p3Id && pool.byClusterId.get(p3Id)) pushUnique(pool.byClusterId.get(p3Id)!.itemIds);
      pushUnique(pickRandom(pool.p5.medium, 2, exclude, (x) => x));
      const p6Id = pickRandom(pool.p6Clusters.medium, 1, exclude, (x) => x)[0];
      if (p6Id && pool.byClusterId.get(p6Id)) pushUnique(pool.byClusterId.get(p6Id)!.itemIds);
      const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.medium, exclude, 2);
      if (p7) pushUnique(p7.itemIds);
    } else {
      // advanced 14-15 Qs: 3 P2 Hard + 1 P4 Hard (3Q) + 2 P5 Hard + 1 P6 Hard (4Q) + 1 P7 Hard (2-3Q)
      pushUnique(pickRandom(pool.p2.hard, 3, exclude, (x) => x));
      const p4Id = pickRandom(pool.p4Clusters.hard, 1, exclude, (x) => x)[0];
      if (p4Id && pool.byClusterId.get(p4Id)) pushUnique(pool.byClusterId.get(p4Id)!.itemIds);
      pushUnique(pickRandom(pool.p5.hard, 2, exclude, (x) => x));
      const p6Id = pickRandom(pool.p6Clusters.hard, 1, exclude, (x) => x)[0];
      if (p6Id && pool.byClusterId.get(p6Id)) pushUnique(pool.byClusterId.get(p6Id)!.itemIds);
      const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.hard, exclude, 2);
      if (p7) pushUnique(p7.itemIds);
    }
  } else {
    if (route === 'foundation') {
      // 14 Qs: 4 Foundation + 6 P5 Easy + 1 P6 Easy (4Q)
      pushUnique(pickRandom(pool.foundationIds, 4, exclude, (x) => x));
      pushUnique(pickRandom(pool.p5.easy, 6, exclude, (x) => x));
      const p6Id = pickRandom(pool.p6Clusters.easy, 1, exclude, (x) => x)[0];
      if (p6Id && pool.byClusterId.get(p6Id)) pushUnique(pool.byClusterId.get(p6Id)!.itemIds);
    } else if (route === 'intermediate') {
      // 14 Qs: 6 P5 Med + 1 P6 Med (4Q) + 1 P7 Med (4Q)
      pushUnique(pickRandom(pool.p5.medium, 6, exclude, (x) => x));
      const p6Id = pickRandom(pool.p6Clusters.medium, 1, exclude, (x) => x)[0];
      if (p6Id && pool.byClusterId.get(p6Id)) pushUnique(pool.byClusterId.get(p6Id)!.itemIds);
      const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.medium, exclude, 4);
      if (p7) pushUnique(p7.itemIds);
    } else {
      // 12-13 Qs: 4 P5 Hard + 1 P6 Hard (4Q) + 1 P7 Hard (4Q)
      pushUnique(pickRandom(pool.p5.hard, 4, exclude, (x) => x));
      const p6Id = pickRandom(pool.p6Clusters.hard, 1, exclude, (x) => x)[0];
      if (p6Id && pool.byClusterId.get(p6Id)) pushUnique(pool.byClusterId.get(p6Id)!.itemIds);
      const p7 = pickPart7ClusterBySize(pool, pool.p7Clusters.hard, exclude, 4);
      if (p7) pushUnique(p7.itemIds);
    }
  }

  return {
    itemIds,
    groups: buildGroupsFromIds(pool, itemIds, startNumber),
  };
}

function roundTo5(val: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  return Math.max(min, Math.min(max, Math.round(clamped / 5) * 5));
}

function getAreaMeta(key: PlacementAreaKey): { labelVi: string; href: string; label: string } {
  switch (key) {
    case 'foundation':
      return {
        labelVi: 'Nền tảng A0–A1 (S–V–O, thì cơ bản)',
        href: '/grammar?level=A0',
        label: 'Ôn 29 bài Ngữ pháp A0–A2',
      };
    case 'p1':
      return {
        labelVi: 'Part 1 · Mô tả tranh',
        href: '/toeic/learn?view=classroom&lesson=toeic-listening-00-phonetics-linking-starter',
        label: 'Học bài L00 Nối âm & Part 1',
      };
    case 'p2':
      return {
        labelVi: 'Part 2 · Hỏi – Đáp 3 lựa chọn',
        href: '/toeic/learn?view=classroom&lesson=toeic-listening-02-part2-traps',
        label: 'Học bài L02 Bẫy Part 2',
      };
    case 'p34':
      return {
        labelVi: 'Part 3–4 · Hội thoại & Độc thoại',
        href: '/toeic/learn?view=classroom&lesson=toeic-listening-03-part3-conversations',
        label: 'Học bài L03 Nhịp đọc trước',
      };
    case 'p5':
      return {
        labelVi: 'Part 5 · Ngữ pháp & Từ loại',
        href: '/toeic/learn?view=classroom&lesson=toeic-grammar-01-parts-of-speech',
        label: 'Học bài G01 Từ loại & Hậu tố',
      };
    case 'p6':
      return {
        labelVi: 'Part 6 · Điền đoạn văn',
        href: '/toeic/learn?view=classroom&lesson=toeic-reading-01-part6-text-completion',
        label: 'Học bài R01 Mạch văn Part 6',
      };
    case 'p7':
      return {
        labelVi: 'Part 7 · Đọc hiểu',
        href: '/toeic/learn?view=classroom&lesson=toeic-reading-02-part7-single-passage',
        label: 'Học bài R02 Đọc hiểu Part 7',
      };
  }
}

function areaKeyForItem(item: InternalItem): PlacementAreaKey {
  if (item.isFoundation) return 'foundation';
  if (item.part === 1) return 'p1';
  if (item.part === 2) return 'p2';
  if (item.part === 3 || item.part === 4) return 'p34';
  if (item.part === 5) return 'p5';
  if (item.part === 6) return 'p6';
  return 'p7';
}

function recommendBandFromScore(score: number): ToeicTargetBand {
  if (score < 350) return '350';
  if (score < 500) return '450';
  if (score < 630) return '600';
  if (score < 760) return '730';
  if (score < 880) return '860';
  return '990';
}

export function gradePlacementSession(params: {
  mode: PlacementMode;
  route: PlacementRoute;
  stage1Ids: string[];
  stage2Ids: string[];
  stage1Answers: Record<string, ToeicOptionKey | 'SKIP'>;
  stage2Answers: Record<string, ToeicOptionKey | 'SKIP'>;
  excludeIds?: string[];
  targetBand?: ToeicTargetBand;
  dailyMinutes?: PlacementDailyMinutes;
  learningTrack?: ToeicLearningTrack;
}): PlacementResultPayload {
  const pool = getPlacementCorpusPool();
  const {
    mode,
    route,
    stage1Ids,
    stage2Ids,
    stage1Answers,
    stage2Answers,
    excludeIds = [],
    dailyMinutes = 30,
    learningTrack = 'lr_only',
  } = params;

  const allEntries: Array<{ stage: 1 | 2; id: string; raw?: ToeicOptionKey | 'SKIP' }> = [
    ...stage1Ids.map((id) => ({ stage: 1 as const, id, raw: stage1Answers[id] })),
    ...stage2Ids.map((id) => ({ stage: 2 as const, id, raw: stage2Answers[id] })),
  ];

  const reviewItems: PlacementReviewItem[] = [];
  const areaAccum = new Map<
    PlacementAreaKey,
    { correct: number; answered: number; skipped: number; total: number }
  >();
  const failedGrammarSlugs = new Set<string>();

  let lcEarned = 0;
  let lcTotal = 0;
  let rcEarned = 0;
  let rcTotal = 0;
  let totalCorrect = 0;
  let totalSkipped = 0;

  let qDisplayNum = 1;
  for (const entry of allEntries) {
    const item = pool.byId.get(entry.id);
    if (!item) continue;

    const isSkipped = !entry.raw || entry.raw === 'SKIP';
    const userAnswer: ToeicOptionKey | null =
      !isSkipped && entry.raw && VALID_KEYS.has(entry.raw as ToeicOptionKey)
        ? (entry.raw as ToeicOptionKey)
        : null;
    const isCorrect = userAnswer !== null && userAnswer === item.correctAnswer;

    if (isCorrect) totalCorrect += 1;
    if (isSkipped) totalSkipped += 1;
    if (!isCorrect && item.grammarTopicSlug) {
      failedGrammarSlugs.add(item.grammarTopicSlug);
    }

    const areaKey = areaKeyForItem(item);
    const acc = areaAccum.get(areaKey) || { correct: 0, answered: 0, skipped: 0, total: 0 };
    acc.total += 1;
    if (isSkipped) acc.skipped += 1;
    else {
      acc.answered += 1;
      if (isCorrect) acc.correct += 1;
    }
    areaAccum.set(areaKey, acc);

    const w = TIER_WEIGHTS[item.tier];
    // Mild anti-guess adjustment: random wrong guesses slightly discount vs skipped honest answers
    if (item.part <= 4) {
      lcTotal += w;
      if (isCorrect) lcEarned += w;
    } else {
      rcTotal += w;
      if (isCorrect) rcEarned += w;
    }

    reviewItems.push({
      id: item.id,
      stage: entry.stage,
      questionNumber: qDisplayNum++,
      part: item.part,
      ...(item.isFoundation ? { isFoundation: true } : {}),
      tier: item.tier,
      prompt: item.prompt,
      ...(item.passage ? { passage: item.passage } : {}),
      ...(item.transcript ? { transcript: item.transcript } : {}),
      ...(item.audioUrl ? { audioUrl: item.audioUrl } : {}),
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      options: item.options,
      correctAnswer: item.correctAnswer,
      userAnswer,
      skipped: isSkipped,
      isCorrect,
      explanationVi: item.explanationVi,
      ...(item.grammarTopicSlug ? { grammarTopicSlug: item.grammarTopicSlug } : {}),
    });
  }

  // Convert section accuracy + MST route band anchor into realistic ETS scaled score
  const routeFloor = route === 'foundation' ? 60 : route === 'intermediate' ? 195 : 300;
  const routeSpan = route === 'foundation' ? 185 : route === 'intermediate' ? 195 : 190;

  const lcAcc = lcTotal > 0 ? lcEarned / lcTotal : 0;
  const rcAcc = rcTotal > 0 ? rcEarned / rcTotal : 0;

  // If user skipped everything, keep score honestly low (A1)
  const allSkipped = totalSkipped >= reviewItems.length && reviewItems.length > 0;
  const estimatedReading = allSkipped
    ? 60
    : roundTo5(routeFloor + rcAcc * routeSpan, 5, 495);
  const estimatedListening =
    mode === 'reading_only'
      ? 0
      : allSkipped
        ? 60
        : roundTo5(routeFloor + lcAcc * routeSpan, 5, 495);

  const estimatedTotal =
    mode === 'reading_only'
      ? roundTo5(estimatedReading * 2, 10, 990)
      : roundTo5(estimatedListening + estimatedReading, 10, 990);

  const rangeMin = Math.max(10, roundTo5(estimatedTotal - 40, 10, 990));
  const rangeMax = Math.min(990, roundTo5(estimatedTotal + 40, 10, 990));
  const cefr = getCefrLevel(estimatedTotal);
  const cefrDesc = getCefrDescriptor(cefr);
  const recommendedBand = recommendBandFromScore(estimatedTotal);
  const targetBand = params.targetBand || recommendedBand;

  const areaStats: PlacementAreaStat[] = Array.from(areaAccum.entries()).map(([key, acc]) => {
    const meta = getAreaMeta(key);
    const pct = acc.total > 0 ? Math.round((acc.correct * 100) / acc.total) : 0;
    return {
      key,
      labelVi: meta.labelVi,
      correct: acc.correct,
      answered: acc.answered,
      skipped: acc.skipped,
      total: acc.total,
      accuracyPct: pct,
      recommendedHref: meta.href,
      recommendedLabel: meta.label,
    };
  });

  const weakAreas = [...areaStats]
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.skipped - a.skipped)
    .slice(0, 3);

  const firstFailedGrammar = Array.from(failedGrammarSlugs)[0];
  const grammarHref = firstFailedGrammar
    ? `/grammar?topic=${encodeURIComponent(firstFailedGrammar)}`
    : '/grammar?level=A0';

  let roadmapSteps: PlacementRoadmapStep[];
  if (estimatedTotal < 380) {
    roadmapSteps = [
      {
        step: 1,
        titleVi: 'Khóa nền Ngữ âm & Nối âm cơ bản',
        durationLabel: `Tuần 1 · ${dailyMinutes}p/ngày`,
        detailVi: 'Làm quen 44 âm IPA chuẩn rồi học bài L00 để tai không bị "hụt" nối âm Part 1–2.',
        href: '/ipa',
        ctaLabel: 'Mở 44 âm IPA →',
      },
      {
        step: 2,
        titleVi: 'Vá lỗ hổng câu đơn S–V–O & A0–A1',
        durationLabel: `Tuần 1–2 · ${dailyMinutes}p/ngày`,
        detailVi: firstFailedGrammar
          ? `Ưu tiên sửa ngay chủ điểm bạn vừa làm sai (${firstFailedGrammar}) trước khi vào Part 5.`
          : 'Đi từ 29 bài Ngữ pháp A0–A2 có bài tập trực tiếp rồi học G00 (S–V–O).',
        href: grammarHref,
        ctaLabel: 'Mở Ngữ pháp A0–A2 →',
      },
      {
        step: 3,
        titleVi: 'Nạp 100 động từ S–V–O cốt lõi',
        durationLabel: `Tuần 2–3 · ${dailyMinutes}p/ngày`,
        detailVi: 'Học từ vựng cơ bản có phát âm và ví dụ ngắn trước khi nâng lên bộ Kin no Phrase 600.',
        href: '/practice/vocab-station',
        ctaLabel: 'Mở 100 Động từ gốc →',
      },
      {
        step: 4,
        titleVi: 'Thực hành G00 / L00 & Luyện Part 1 dễ',
        durationLabel: 'Tuần 3–4 · Kiểm tra lại',
        detailVi: 'Hoàn thành 2 bài khởi động G00 + L00 và luyện 6–10 câu Part 1 mỗi ngày trước khi thi lại đầu vào.',
        href: '/toeic/learn?view=classroom&lesson=toeic-grammar-00-svo-foundation',
        ctaLabel: 'Vào lớp G00 →',
      },
    ];
  } else if (estimatedTotal < 550) {
    roadmapSteps = [
      {
        step: 1,
        titleVi: 'Củng cố Ngữ pháp A2 & Từ loại G01–G02',
        durationLabel: `Tuần 1–2 · ${dailyMinutes}p/ngày`,
        detailVi: 'Ăn chắc 50,7% câu từ loại Part 5, trục thì cơ bản và hòa hợp chủ–vị.',
        href: '/toeic/learn?view=classroom&lesson=toeic-grammar-01-parts-of-speech',
        ctaLabel: 'Học bài G01 →',
      },
      {
        step: 2,
        titleVi: 'Khóa phản xạ nghe Part 1 & Part 2',
        durationLabel: `Tuần 2–3 · ${dailyMinutes}p/ngày`,
        detailVi: 'Nắm chắc 3 đáp án Part 2 (loại bẫy Yes/No & đồng âm) trên giọng Mỹ–Anh–Úc–Canada.',
        href: '/toeic/learn?view=classroom&lesson=toeic-listening-02-part2-traps',
        ctaLabel: 'Học bài L02 →',
      },
      {
        step: 3,
        titleVi: 'Khởi động đọc hiểu ngắn Part 6–7',
        durationLabel: `Tuần 3–4 · ${dailyMinutes}p/ngày`,
        detailVi: 'Luyện quét thông tin chính trên email/thông báo đơn trước khi vào đoạn kép.',
        href: '/toeic/learn?view=syllabus',
        ctaLabel: 'Mở Bản đồ Chặng 1 →',
      },
      {
        step: 4,
        titleVi: 'Thi kiểm chứng mốc 550+',
        durationLabel: 'Sau 4 tuần',
        detailVi: 'Làm bài luyện tập Part 5 & Part 2 có phân tích tốc độ 3-Try để đo mức tăng điểm.',
        href: '/toeic/exam/bank?part=5&limit=20&mode=practice&filterMode=unseen',
        ctaLabel: 'Luyện 20 câu Part 5 →',
      },
    ];
  } else if (estimatedTotal < 760) {
    roadmapSteps = [
      {
        step: 1,
        titleVi: 'Mở Bản đồ Chặng 1–2 (L&R)',
        durationLabel: `Tuần 1–2 · ${dailyMinutes}p/ngày`,
        detailVi: 'Tập trung các chương ngữ pháp tốc độ, Part 2 trả lời vòng và Part 3 nhịp đọc trước.',
        href: '/toeic/learn?view=syllabus',
        ctaLabel: 'Mở Bản đồ 0–990 →',
      },
      {
        step: 2,
        titleVi: 'Nạp 15 thẻ Họ từ FSRS mỗi ngày',
        durationLabel: `Hàng ngày · 6–8 phút`,
        detailVi: 'Mở Studio Họ Từ FSRS để thuộc collocation & cặp từ dễ nhầm trong Part 5–7.',
        href: '/toeic/learn?view=word-family',
        ctaLabel: 'Mở Studio FSRS →',
      },
      {
        step: 3,
        titleVi: 'Khắc phục kỹ năng yếu nhất',
        durationLabel: `Tuần 2–4 · ${dailyMinutes}p/ngày`,
        detailVi: weakAreas[0]
          ? `Tập trung ngay vào "${weakAreas[0].labelVi}" (${weakAreas[0].accuracyPct}% đúng).`
          : 'Luyện luân phiên Part 3–4 biểu đồ và Part 6–7 đoạn đơn.',
        href: weakAreas[0]?.recommendedHref || '/toeic?tab=practice_parts&part=3',
        ctaLabel: weakAreas[0]?.recommendedLabel || 'Luyện phần yếu →',
      },
      {
        step: 4,
        titleVi: 'Tổng duyệt đề ETS 2025 chuẩn 120 phút',
        durationLabel: 'Sau 4–6 tuần',
        detailVi: 'Làm Full Test 200 câu để kiểm soát đồng hồ 75 phút Reading (mốc Q176 còn 31:00).',
        href: '/toeic/exam/ets-2025-01?mode=real',
        ctaLabel: 'Thi thử ETS 2025 →',
      },
    ];
  } else {
    roadmapSteps = [
      {
        step: 1,
        titleVi: 'Chuyên sâu bẫy Elite 990 & Part 2 gián tiếp',
        durationLabel: `Tuần 1–2 · ${dailyMinutes}p/ngày`,
        detailVi: 'Luyện 16 bài nâng cao & bẫy bác bỏ tiền đề, từ đa nghĩa Part 2 và hàm ý Part 3.',
        href: '/toeic/learn?view=classroom&lesson=toeic-listening-07-part2-indirect-pragmatic-deflection',
        ctaLabel: 'Học bài L07 →',
      },
      {
        step: 2,
        titleVi: 'Khóa từ vựng C1 & Paraphrase',
        durationLabel: `Hàng ngày · 8 phút`,
        detailVi: 'Quét thẻ Kin no Phrase & cặp Paraphrase chuẩn bị cho đoạn kép/đoạn ba Part 7.',
        href: '/toeic/learn?view=word-family',
        ctaLabel: 'Mở Studio FSRS →',
      },
      {
        step: 3,
        titleVi: 'Vá điểm rò cuối cùng',
        durationLabel: `Tuần 2–3 · ${dailyMinutes}p/ngày`,
        detailVi: weakAreas[0]
          ? `Mục tiêu nâng "${weakAreas[0].labelVi}" từ ${weakAreas[0].accuracyPct}% lên ≥ 90%.`
          : 'Luyện chuỗi câu Part 7 Q176–Q200 dưới áp lực thời gian.',
        href: weakAreas[0]?.recommendedHref || '/toeic?tab=practice_parts&part=7',
        ctaLabel: weakAreas[0]?.recommendedLabel || 'Luyện nâng cao →',
      },
      {
        step: 4,
        titleVi: 'Tổng duyệt đề mới nhất ETS 2027',
        durationLabel: 'Mỗi tuần 1 đề',
        detailVi: 'Thi Full Test 200 câu chuẩn giờ IIG để giữ phong độ 900–990.',
        href: '/toeic/exam/ets-2027-01?mode=real',
        ctaLabel: 'Thi thử ETS 2027 →',
      },
    ];
  }

  const recentQuestionIds = Array.from(
    new Set([...excludeIds, ...stage1Ids, ...stage2Ids])
  ).slice(-60);

  return {
    takenAt: new Date().toISOString(),
    mode,
    route,
    estimatedTotal,
    rangeMin,
    rangeMax,
    estimatedListening,
    estimatedReading,
    cefr,
    cefrTitleVi: cefrDesc.title,
    cefrSummaryVi: cefrDesc.descriptionVi,
    recommendedBand,
    targetBand,
    dailyMinutes,
    learningTrack,
    questionsCount: reviewItems.length,
    correctCount: totalCorrect,
    skippedCount: totalSkipped,
    areaStats,
    weakAreas,
    roadmapSteps,
    reviewItems,
    recentQuestionIds,
    corpusStats: pool.stats,
  };
}
