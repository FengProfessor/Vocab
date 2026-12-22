import type { ArenaWordItem, DifficultyConfig, DifficultyTier } from './types';

export const DIFFICULTY_TIERS: Record<DifficultyTier, DifficultyConfig> = {
  1: {
    tier: 1,
    name: 'Tân binh',
    shortName: 'Tầng 1 · Dễ',
    cefr: 'A1–A2',
    emoji: '🌱',
    apMultiplier: 1.0,
    baseTimerSec: 90,
    questionTimerSec: 15,
    lives: null,
    hintsAllowed: 2,
    distractorStrategy: 'distant',
    scrambleDecoyCount: 0,
    memoryPairs: 4,
    recommendedMmrMin: 0,
    accentGradient: 'from-emerald-500 to-teal-600',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
    description: 'Từ vựng cốt lõi 3–6 chữ cái, gợi ý nghĩa Việt + chữ đầu, lưới 5×5 nối 4 hướng, thời gian thoải mái.',
    wordCrushGrid: {
      rows: 5,
      cols: 5,
      allowDiagonal: false,
      targetCount: 3,
      iceCount: 0,
      bombCount: 0,
      bombTurns: 0,
      durationSec: 90,
      clueMode: 'vi_first_letter',
    },
  },
  2: {
    tier: 2,
    name: 'Thông thạo',
    shortName: 'Tầng 2 · Trung bình',
    cefr: 'B1',
    emoji: '🌿',
    apMultiplier: 1.35,
    baseTimerSec: 80,
    questionTimerSec: 12,
    lives: null,
    hintsAllowed: 1,
    distractorStrategy: 'same_pos',
    scrambleDecoyCount: 0,
    memoryPairs: 6,
    recommendedMmrMin: 1000,
    accentGradient: 'from-sky-500 to-blue-600',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
    description: 'Từ vựng giao tiếp B1 (5–8 chữ cái), đáp án nhiễu cùng từ loại, lưới 6×6 nối 4 hướng.',
    wordCrushGrid: {
      rows: 6,
      cols: 6,
      allowDiagonal: false,
      targetCount: 3,
      iceCount: 0,
      bombCount: 0,
      bombTurns: 0,
      durationSec: 90,
      clueMode: 'vi_direct',
    },
  },
  3: {
    tier: 3,
    name: 'Chinh phục',
    shortName: 'Tầng 3 · Khá khó',
    cefr: 'B2',
    emoji: '⚡',
    apMultiplier: 1.75,
    baseTimerSec: 70,
    questionTimerSec: 10,
    lives: null,
    hintsAllowed: 1,
    distractorStrategy: 'same_topic_prefix',
    scrambleDecoyCount: 1,
    memoryPairs: 8,
    recommendedMmrMin: 1200,
    accentGradient: 'from-indigo-500 to-violet-600',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    description: 'Từ vựng B2 & Collocation, lưới 7×7 nối 8 hướng chéo, điền câu ngữ cảnh Cloze & ký tự nhiễu.',
    wordCrushGrid: {
      rows: 7,
      cols: 7,
      allowDiagonal: true,
      targetCount: 4,
      iceCount: 0,
      bombCount: 0,
      bombTurns: 0,
      durationSec: 90,
      clueMode: 'cloze_vi',
    },
  },
  4: {
    tier: 4,
    name: 'Học thuật',
    shortName: 'Tầng 4 · Khó',
    cefr: 'C1 / TOEIC 850+',
    emoji: '🔥',
    apMultiplier: 2.25,
    baseTimerSec: 60,
    questionTimerSec: 8,
    lives: null,
    hintsAllowed: 0,
    distractorStrategy: 'near_orthographic',
    scrambleDecoyCount: 2,
    memoryPairs: 9,
    recommendedMmrMin: 1450,
    accentGradient: 'from-amber-500 to-orange-600',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
    description: 'AWL & bẫy ETS cao cấp, đáp án nhiễu gần hình thái/nghĩa, lưới 7×8 có Ô Băng khóa chữ, manh mối Anh-IPA.',
    wordCrushGrid: {
      rows: 7,
      cols: 8,
      allowDiagonal: true,
      targetCount: 4,
      iceCount: 4,
      bombCount: 0,
      bombTurns: 0,
      durationSec: 95,
      clueMode: 'en_def_ipa',
    },
  },
  5: {
    tier: 5,
    name: 'Huyền thoại',
    shortName: 'Tầng 5 · Cực khó',
    cefr: 'C2 / Grandmaster',
    emoji: '👑',
    apMultiplier: 3.0,
    baseTimerSec: 50,
    questionTimerSec: 6,
    lives: 3,
    hintsAllowed: 0,
    distractorStrategy: 'adversarial',
    scrambleDecoyCount: 3,
    memoryPairs: 10,
    recommendedMmrMin: 1700,
    accentGradient: 'from-rose-600 via-fuchsia-600 to-purple-700',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300',
    description: 'Siêu khó C2: 3 mạng sinh tử, đồng hồ gắt, nhiễu đối kháng, lưới 8×8 có cả Ô Băng & Ô Bom đếm ngược.',
    wordCrushGrid: {
      rows: 8,
      cols: 8,
      allowDiagonal: true,
      targetCount: 4,
      iceCount: 5,
      bombCount: 2,
      bombTurns: 6,
      durationSec: 100,
      clueMode: 'cryptic_en',
    },
  },
};

export const ALL_DIFFICULTY_TIERS: DifficultyConfig[] = [
  DIFFICULTY_TIERS[1],
  DIFFICULTY_TIERS[2],
  DIFFICULTY_TIERS[3],
  DIFFICULTY_TIERS[4],
  DIFFICULTY_TIERS[5],
];

export function clampDifficultyTier(value: unknown): DifficultyTier {
  const num = Number(value);
  if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) return num;
  return 1;
}

export function getDifficultyConfig(tier: DifficultyTier): DifficultyConfig {
  return DIFFICULTY_TIERS[tier];
}

export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function similarityScoreForTier(
  target: ArenaWordItem,
  candidate: ArenaWordItem,
  tier: DifficultyTier,
): number {
  const tw = target.word.toLowerCase();
  const cw = candidate.word.toLowerCase();
  const dist = levenshteinDistance(tw, cw);
  const maxLen = Math.max(tw.length, cw.length, 1);
  const orthoSim = 1 - dist / maxLen; // 0..1 (higher = closer spelling)
  const samePos = Boolean(target.pos && candidate.pos && target.pos.toLowerCase() === candidate.pos.toLowerCase());
  const sameTopic = target.topic === candidate.topic;
  const sameFirst = tw[0] === cw[0];
  const sameSuffix = tw.slice(-2) === cw.slice(-2);
  const lenDiff = Math.abs(tw.length - cw.length);

  switch (tier) {
    case 1:
      // Prefer distant, unrelated distractors so beginners build confidence cleanly
      return (sameTopic ? -1.5 : 1.0) + (sameFirst ? -0.8 : 0.4) + (1 - orthoSim) * 1.5;
    case 2:
      return (samePos ? 1.5 : 0) + (lenDiff <= 2 ? 0.8 : 0) - (orthoSim > 0.7 ? 0.5 : 0);
    case 3:
      return (sameTopic ? 1.5 : 0) + (sameFirst ? 1.2 : 0) + (sameSuffix ? 0.8 : 0) + orthoSim;
    case 4:
      return orthoSim * 3.0 + (samePos ? 1.2 : 0) + (sameFirst ? 1.0 : 0) + (sameSuffix ? 1.0 : 0);
    case 5:
      return orthoSim * 4.5 + (sameTopic ? 1.4 : 0) + (samePos ? 1.2 : 0) + (sameFirst ? 1.2 : 0) + (sameSuffix ? 1.2 : 0);
  }
}

/**
 * Select `count` distractors calibrated to the cognitive difficulty tier.
 * Guarantees no duplicate words or identical translations.
 */
export function selectTieredDistractors(
  target: ArenaWordItem,
  pool: ReadonlyArray<ArenaWordItem>,
  tier: DifficultyTier,
  count = 3,
): ArenaWordItem[] {
  const targetWord = target.word.toLowerCase();
  const targetTrans = target.translation.trim().toLowerCase();

  const candidates = pool.filter(
    (c) =>
      c.word.toLowerCase() !== targetWord &&
      c.translation.trim().toLowerCase() !== targetTrans,
  );

  const scored = candidates.map((item) => ({
    item,
    score: similarityScoreForTier(target, item, tier),
  }));

  scored.sort((a, b) => b.score - a.score);

  // Pick from top candidate band with slight deterministic/random variety so rounds aren't identical
  const topBandSize = Math.min(scored.length, Math.max(count * 3, 12));
  const band = scored.slice(0, topBandSize);
  const chosen: ArenaWordItem[] = [];
  const usedTrans = new Set<string>([targetTrans]);

  // Fisher-Yates inside top band weighted slightly toward higher similarity
  for (let i = band.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    if (tier >= 4 && Math.min(i, j) === 0 && Math.random() < 0.7) continue;
    [band[i], band[j]] = [band[j], band[i]];
  }

  for (const entry of band) {
    const tr = entry.item.translation.trim().toLowerCase();
    if (usedTrans.has(tr)) continue;
    usedTrans.add(tr);
    chosen.push(entry.item);
    if (chosen.length >= count) break;
  }

  if (chosen.length < count) {
    for (const entry of scored) {
      if (chosen.some((x) => x.word === entry.item.word)) continue;
      chosen.push(entry.item);
      if (chosen.length >= count) break;
    }
  }

  return chosen;
}
