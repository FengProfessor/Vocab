import { getDifficultyConfig } from './difficulty-engine';
import type { ArenaGameMode, DifficultyTier, RankTierInfo, ScoreBreakdown } from './types';

const RANK_TIERS: ReadonlyArray<Omit<RankTierInfo, 'progressPct'>> = [
  {
    id: 'bronze',
    name: 'Đồng',
    emoji: '🥉',
    minMmr: 0,
    maxMmr: 999,
    gradient: 'from-amber-700 to-stone-700',
    badgeClass: 'border-amber-700/40 bg-amber-950/30 text-amber-300',
  },
  {
    id: 'silver',
    name: 'Bạc',
    emoji: '🥈',
    minMmr: 1000,
    maxMmr: 1199,
    gradient: 'from-slate-400 to-slate-600',
    badgeClass: 'border-slate-400/40 bg-slate-800/60 text-slate-200',
  },
  {
    id: 'gold',
    name: 'Vàng',
    emoji: '🥇',
    minMmr: 1200,
    maxMmr: 1399,
    gradient: 'from-yellow-400 to-amber-500',
    badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
  },
  {
    id: 'platinum',
    name: 'Bạch Kim',
    emoji: '💠',
    minMmr: 1400,
    maxMmr: 1599,
    gradient: 'from-cyan-400 to-teal-500',
    badgeClass: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
  },
  {
    id: 'diamond',
    name: 'Kim Cương',
    emoji: '💎',
    minMmr: 1600,
    maxMmr: 1799,
    gradient: 'from-sky-400 via-indigo-500 to-purple-500',
    badgeClass: 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200',
  },
  {
    id: 'master',
    name: 'Cao Thủ',
    emoji: '🔮',
    minMmr: 1800,
    maxMmr: 1999,
    gradient: 'from-fuchsia-500 to-purple-600',
    badgeClass: 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200',
  },
  {
    id: 'challenger',
    name: 'Thách Đấu',
    emoji: '👑',
    minMmr: 2000,
    maxMmr: 9999,
    gradient: 'from-rose-500 via-amber-400 to-yellow-300',
    badgeClass: 'border-rose-400/60 bg-rose-500/20 text-amber-200',
  },
];

export function getRankTier(mmr: number): RankTierInfo {
  const safeMmr = Math.max(0, Math.round(mmr));
  const tier =
    RANK_TIERS.find((t) => safeMmr >= t.minMmr && safeMmr <= t.maxMmr) ??
    RANK_TIERS[RANK_TIERS.length - 1];
  const span = Math.max(1, tier.maxMmr - tier.minMmr + 1);
  const progressPct =
    tier.id === 'challenger'
      ? 100
      : Math.min(100, Math.max(0, Math.round(((safeMmr - tier.minMmr) / span) * 100)));
  return { ...tier, progressPct };
}

export function mmrToExpectedTier(mmr: number): DifficultyTier {
  if (mmr >= 1750) return 5;
  if (mmr >= 1450) return 4;
  if (mmr >= 1200) return 3;
  if (mmr >= 1020) return 2;
  return 1;
}

/**
 * Anti-farming daily fatigue curve (VN day).
 * Games 1..10: 1.0x | 11..20: 0.6x | 21..30: 0.3x | 31+: 0.1x
 */
export function getFatigueMultiplier(gamesPlayedToday: number): number {
  const n = Math.max(0, Math.floor(gamesPlayedToday));
  if (n < 10) return 1.0;
  if (n < 20) return 0.6;
  if (n < 30) return 0.3;
  return 0.1;
}

const MODE_BASE_NORM: Record<ArenaGameMode, number> = {
  wordcrush_pvp: 45,
  wordcrush_solo: 50,
  sprint: 46,
  memory: 44,
  scramble: 48,
  detective: 50,
  grammar: 50,
  sentence: 52,
  word_chain: 48,
  synonym_clash: 48,
  audio_blitz: 52,
};

const MODE_EXPECTED_DURATION_MS: Record<ArenaGameMode, number> = {
  wordcrush_pvp: 90_000,
  wordcrush_solo: 75_000,
  sprint: 55_000,
  memory: 45_000,
  scramble: 50_000,
  detective: 55_000,
  grammar: 55_000,
  sentence: 65_000,
  word_chain: 55_000,
  synonym_clash: 45_000,
  audio_blitz: 55_000,
};

const MODE_MAX_RAW_SCORE: Record<ArenaGameMode, number> = {
  wordcrush_pvp: 12_000,
  wordcrush_solo: 12_000,
  sprint: 8_000,
  memory: 5_000,
  scramble: 6_000,
  detective: 6_000,
  grammar: 6_000,
  sentence: 6_000,
  word_chain: 10_000,
  synonym_clash: 8_000,
  audio_blitz: 8_000,
};

export interface AntiCheatInput {
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
  rawScore: number;
  accuracy: number; // 0..100
  durationMs: number;
  attempts: number;
}

export function validateAntiCheat(input: AntiCheatInput): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(input.rawScore) || input.rawScore < 0) {
    return { ok: false, reason: 'Điểm thô không hợp lệ' };
  }
  const maxRaw = (MODE_MAX_RAW_SCORE[input.mode] ?? 8000) * (1 + input.difficulty * 0.25);
  if (input.rawScore > maxRaw) {
    return { ok: false, reason: 'Điểm thô vượt ngưỡng hợp lệ của chế độ chơi' };
  }
  if (!Number.isFinite(input.accuracy) || input.accuracy < 0 || input.accuracy > 100) {
    return { ok: false, reason: 'Độ chính xác phải trong khoảng 0–100%' };
  }
  if (!Number.isFinite(input.durationMs) || input.durationMs < 2500) {
    return { ok: false, reason: 'Thời gian hoàn thành quá ngắn' };
  }
  if (input.attempts < 0 || input.attempts > 200) {
    return { ok: false, reason: 'Số lượt trả lời không hợp lệ' };
  }
  return { ok: true };
}

export interface SoloScoreInput {
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
  rawScore: number;
  accuracy: number; // 0..100
  bestCombo: number;
  durationMs: number;
  gamesPlayedToday: number;
  playerMmr: number;
}

export function computeSoloScore(input: SoloScoreInput): ScoreBreakdown {
  const diffCfg = getDifficultyConfig(input.difficulty);
  const basePoints = MODE_BASE_NORM[input.mode] ?? 48;
  const accuracyRatio = Math.max(0, Math.min(1, input.accuracy / 100));
  const notes: string[] = [];

  if (input.accuracy < 50 || input.rawScore <= 0) {
    notes.push('Độ chính xác dưới 50% — không nhận điểm BXH để chống bấm bừa.');
    return {
      playType: 'solo',
      mode: input.mode,
      difficulty: input.difficulty,
      basePoints,
      difficultyMultiplier: diffCfg.apMultiplier,
      accuracyFactor: 0,
      speedFactor: 1,
      comboFactor: 1,
      fatigueMultiplier: getFatigueMultiplier(input.gamesPlayedToday),
      smurfMultiplier: 1,
      opponentWeight: 1,
      botFactor: 1,
      closeMatchRelief: 1,
      forfeitMultiplier: 1,
      finalArenaPoints: 0,
      mmrDelta: 0,
      xpAwarded: input.rawScore > 0 ? 5 : 2,
      notes,
    };
  }

  const accuracyFactor = Number(Math.pow(accuracyRatio, 1.5).toFixed(3));
  const expectedMs = MODE_EXPECTED_DURATION_MS[input.mode] ?? 55_000;
  const ratio = expectedMs / Math.max(10_000, input.durationMs);
  const speedFactor = Number(Math.max(0.85, Math.min(1.25, 0.9 + (ratio - 1) * 0.2)).toFixed(3));
  const comboFactor = Number((1 + Math.min(Math.max(0, input.bestCombo), 10) * 0.025).toFixed(3));
  const fatigueMultiplier = getFatigueMultiplier(input.gamesPlayedToday);

  const expectedTier = mmrToExpectedTier(input.playerMmr);
  const smurfMultiplier = input.difficulty <= expectedTier - 2 ? 0.45 : 1.0;

  const rawAp =
    basePoints *
    diffCfg.apMultiplier *
    accuracyFactor *
    speedFactor *
    comboFactor *
    fatigueMultiplier *
    smurfMultiplier;

  const finalArenaPoints = Math.max(1, Math.round(rawAp));
  const xpAwarded = Math.max(5, Math.min(80, Math.round(finalArenaPoints * 0.45)));

  notes.push(`Chuẩn chế độ ${basePoints} × Tầng ${input.difficulty} (${diffCfg.apMultiplier}×)`);
  notes.push(`Chính xác ${Math.round(input.accuracy)}% (hệ số ${accuracyFactor}×) · Tốc độ ${speedFactor}× · Combo ${comboFactor}×`);
  if (fatigueMultiplier < 1) {
    notes.push(`Giảm dần chống cày ván #${input.gamesPlayedToday + 1} hôm nay: ${Math.round(fatigueMultiplier * 100)}%`);
  }
  if (smurfMultiplier < 1) {
    notes.push(`Giảm điểm do MMR (${input.playerMmr}) cao hơn nhiều so với Tầng ${input.difficulty} (×${smurfMultiplier})`);
  }

  return {
    playType: 'solo',
    mode: input.mode,
    difficulty: input.difficulty,
    basePoints,
    difficultyMultiplier: diffCfg.apMultiplier,
    accuracyFactor,
    speedFactor,
    comboFactor,
    fatigueMultiplier,
    smurfMultiplier,
    opponentWeight: 1,
    botFactor: 1,
    closeMatchRelief: 1,
    forfeitMultiplier: 1,
    finalArenaPoints,
    mmrDelta: 0,
    xpAwarded,
    notes,
  };
}

export interface PvPOutcomeInput {
  difficulty: DifficultyTier;
  myScore: number;
  oppScore: number;
  myMmr: number;
  myRd: number;
  oppMmr: number;
  oppIsBot: boolean;
  forfeited: boolean;
  oppForfeited?: boolean;
  gamesPlayedToday?: number;
}

export function computePvPOutcome(input: PvPOutcomeInput): {
  outcome: 'win' | 'loss' | 'draw';
  newMmr: number;
  newRd: number;
  breakdown: ScoreBreakdown;
} {
  const diffCfg = getDifficultyConfig(input.difficulty);
  const notes: string[] = [];

  let outcome: 'win' | 'loss' | 'draw';
  if (input.forfeited) {
    outcome = 'loss';
  } else if (input.oppForfeited) {
    outcome = 'win';
  } else if (input.myScore > input.oppScore) {
    outcome = 'win';
  } else if (input.myScore < input.oppScore) {
    outcome = 'loss';
  } else {
    outcome = 'draw';
  }

  // Dynamic K-factor inspired by Glicko-2 RD (higher uncertainty => faster calibration)
  const clampedRd = Math.max(45, Math.min(350, input.myRd || 150));
  const kFactor = 20 + ((clampedRd - 45) / (350 - 45)) * 24; // 20..44
  const expectedScore = 1 / (1 + Math.pow(10, (input.oppMmr - input.myMmr) / 400));
  const actualScore = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;

  let mmrDelta = Math.round(kFactor * (actualScore - expectedScore));

  // Bully rule & floor guarantees
  const mmrGap = input.myMmr - input.oppMmr;
  if (outcome === 'win') {
    if (mmrGap > 400) {
      mmrDelta = Math.min(mmrDelta, 2);
      notes.push('Luật chống bắt nạt: thắng đối thủ thấp hơn >400 MMR chỉ nhận tối đa +2 MMR.');
    } else {
      mmrDelta = Math.max(6, mmrDelta);
    }
  } else if (outcome === 'loss') {
    mmrDelta = Math.min(-5, mmrDelta);
    if (input.forfeited) {
      mmrDelta = Math.round(mmrDelta * 1.25);
    }
  }

  const newMmr = Math.max(400, input.myMmr + mmrDelta);
  const newRd = Math.max(45, Math.round(clampedRd * 0.92));

  // Arena Points (signed! Win adds AP, Loss subtracts AP!)
  const botFactor = input.oppIsBot ? 0.85 : 1.0;
  const fatigueMultiplier = getFatigueMultiplier(input.gamesPlayedToday ?? 0);

  if (outcome === 'win') {
    const maxScore = Math.max(100, input.myScore, input.oppScore);
    const marginRatio = Math.max(0, Math.min(1, (input.myScore - input.oppScore) / maxScore));
    const marginBonus = Number((marginRatio * 0.35).toFixed(3));
    // Higher reward for beating stronger opponents, lower for weaker opponents
    const oppWeight = Number(Math.max(0.65, Math.min(1.35, 1 + (0.5 - expectedScore) * 0.85)).toFixed(3));
    const basePoints = 45;

    const finalArenaPoints = Math.max(
      5,
      Math.round(
        basePoints *
          diffCfg.apMultiplier *
          (1 + marginBonus) *
          oppWeight *
          botFactor *
          Math.max(0.4, fatigueMultiplier),
      ),
    );
    notes.push(`Thắng PvP Tầng ${input.difficulty} (${diffCfg.apMultiplier}×) · Hệ số đối thủ ${oppWeight}×`);
    if (input.oppIsBot) notes.push('Đấu với Bot AI: hệ số 0.85×');

    return {
      outcome,
      newMmr,
      newRd,
      breakdown: {
        playType: 'pvp',
        mode: 'wordcrush_pvp',
        difficulty: input.difficulty,
        basePoints,
        difficultyMultiplier: diffCfg.apMultiplier,
        accuracyFactor: 1 + marginBonus,
        speedFactor: 1,
        comboFactor: 1,
        fatigueMultiplier: Math.max(0.4, fatigueMultiplier),
        smurfMultiplier: 1,
        opponentWeight: oppWeight,
        botFactor,
        closeMatchRelief: 1,
        forfeitMultiplier: 1,
        finalArenaPoints,
        mmrDelta,
        xpAwarded: Math.min(90, Math.max(15, Math.round(finalArenaPoints * 0.5))),
        notes,
      },
    };
  }

  if (outcome === 'draw') {
    const basePoints = 12;
    const finalArenaPoints = Math.max(2, Math.round(basePoints * diffCfg.apMultiplier * botFactor));
    notes.push('Hòa điểm kịch tính — giữ vững phong độ!');
    return {
      outcome,
      newMmr,
      newRd,
      breakdown: {
        playType: 'pvp',
        mode: 'wordcrush_pvp',
        difficulty: input.difficulty,
        basePoints,
        difficultyMultiplier: diffCfg.apMultiplier,
        accuracyFactor: 1,
        speedFactor: 1,
        comboFactor: 1,
        fatigueMultiplier: 1,
        smurfMultiplier: 1,
        opponentWeight: 1,
        botFactor,
        closeMatchRelief: 1,
        forfeitMultiplier: 1,
        finalArenaPoints,
        mmrDelta,
        xpAwarded: 12,
        notes,
      },
    };
  }

  // Loss: subtract real AP!
  const lossBase = 24;
  const oppWeight = Number(Math.max(0.7, Math.min(1.3, 1 + (expectedScore - 0.5) * 0.7)).toFixed(3));
  const isCloseMatch = !input.forfeited && input.oppScore > 0 && input.myScore >= input.oppScore * 0.85;
  const closeMatchRelief = isCloseMatch ? 0.75 : 1.0;
  const forfeitMultiplier = input.forfeited ? 1.25 : 1.0;

  const penalty = Math.max(
    4,
    Math.round(
      lossBase *
        diffCfg.apMultiplier *
        oppWeight *
        botFactor *
        closeMatchRelief *
        forfeitMultiplier,
    ),
  );
  const finalArenaPoints = -penalty;

  notes.push(`Thua trận PvP Tầng ${input.difficulty}: trừ ${penalty} AP`);
  if (isCloseMatch) notes.push('Thua sát nút (≥85% điểm đối thủ): giảm 25% mức trừ điểm.');
  if (input.forfeited) notes.push('Bỏ trận giữa chừng: chịu phạt 1.25×.');

  return {
    outcome,
    newMmr,
    newRd,
    breakdown: {
      playType: 'pvp',
      mode: 'wordcrush_pvp',
      difficulty: input.difficulty,
      basePoints: lossBase,
      difficultyMultiplier: diffCfg.apMultiplier,
      accuracyFactor: 1,
      speedFactor: 1,
      comboFactor: 1,
      fatigueMultiplier: 1,
      smurfMultiplier: 1,
      opponentWeight: oppWeight,
      botFactor,
      closeMatchRelief,
      forfeitMultiplier,
      finalArenaPoints,
      mmrDelta,
      xpAwarded: input.forfeited ? 0 : 4,
      notes,
    },
  };
}
