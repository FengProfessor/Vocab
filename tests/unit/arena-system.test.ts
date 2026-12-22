import assert from 'node:assert/strict';
import {
  ALL_DIFFICULTY_TIERS,
  clampDifficultyTier,
  levenshteinDistance,
  selectTieredDistractors,
} from '../../src/lib/arena/difficulty-engine';
import { getPeriodWindow, isValidPeriod } from '../../src/lib/arena/periods';
import {
  computePvPOutcome,
  computeSoloScore,
  getFatigueMultiplier,
  getRankTier,
  validateAntiCheat,
} from '../../src/lib/arena/scoring';
import {
  ARENA_WORD_BANK,
  SYNONYM_CLASH_BANK,
  VALID_ENGLISH_WORDS,
} from '../../src/lib/arena/word-bank';
import {
  BOT_ROSTER,
  applyWordCrushMove,
  createWordCrushBoard,
  findWordPathOnGrid,
  shuffleWordCrushBoard,
  simulateBotProgress,
} from '../../src/lib/arena/wordcrush-engine';
import { makeGameRounds } from '../../src/lib/english-games';
import { GAME_MODES, GAME_TOPICS } from '../../src/data/english-games';
import type { DifficultyTier } from '../../src/lib/arena/types';

function runTests() {
  console.log('[ArenaTest] 1. Testing VN period boundaries (day/week/month/quarter/year)...');
  // Test timestamp: 2026-11-27T01:30:00+07:00 (Friday morning VN = 2026-11-26T18:30:00Z)
  const sampleNow = new Date('2026-11-26T18:30:00.000Z');
  assert.equal(isValidPeriod('day'), true);
  assert.equal(isValidPeriod('quarter'), true);
  assert.equal(isValidPeriod('invalid'), false);

  const dayWin = getPeriodWindow('day', sampleNow);
  assert.equal(dayWin.startIso, '2026-11-26T17:00:00.000Z'); // 2026-11-27 00:00 VN
  assert.equal(dayWin.endIso, '2026-11-27T17:00:00.000Z');

  const weekWin = getPeriodWindow('week', sampleNow);
  // Nov 27, 2026 is Friday -> Monday is Nov 23, 2026 00:00 VN = Nov 22 17:00Z
  assert.equal(weekWin.startIso, '2026-11-22T17:00:00.000Z');
  assert.equal(weekWin.endIso, '2026-11-29T17:00:00.000Z');

  const monthWin = getPeriodWindow('month', sampleNow);
  assert.equal(monthWin.startIso, '2026-10-31T17:00:00.000Z'); // Nov 1 00:00 VN
  assert.equal(monthWin.endIso, '2026-11-30T17:00:00.000Z'); // Dec 1 00:00 VN

  const quarterWin = getPeriodWindow('quarter', sampleNow);
  assert.equal(quarterWin.subLabelVi, 'Quý 4/2026');
  assert.equal(quarterWin.startIso, '2026-09-30T17:00:00.000Z'); // Oct 1 00:00 VN

  const yearWin = getPeriodWindow('year', sampleNow);
  assert.equal(yearWin.subLabelVi, 'Năm 2026');
  assert.equal(yearWin.startIso, '2025-12-31T17:00:00.000Z'); // Jan 1 00:00 VN
  assert.equal(yearWin.endIso, '2026-12-31T17:00:00.000Z');

  console.log('[ArenaTest] 2. Testing fair scoring invariants & anti-farming...');
  assert.equal(getRankTier(950).id, 'bronze');
  assert.equal(getRankTier(1000).id, 'silver');
  assert.equal(getRankTier(1500).id, 'platinum');
  assert.equal(getRankTier(2100).id, 'challenger');

  // Accuracy < 50% yields 0 AP
  const lowAcc = computeSoloScore({
    mode: 'sprint',
    difficulty: 5,
    rawScore: 400,
    accuracy: 49,
    bestCombo: 2,
    durationMs: 45_000,
    gamesPlayedToday: 0,
    playerMmr: 1000,
  });
  assert.equal(lowAcc.finalArenaPoints, 0);

  // Higher difficulty earns strictly more AP for identical performance
  const t1Score = computeSoloScore({
    mode: 'sprint',
    difficulty: 1,
    rawScore: 800,
    accuracy: 95,
    bestCombo: 6,
    durationMs: 45_000,
    gamesPlayedToday: 0,
    playerMmr: 1000,
  });
  const t5Score = computeSoloScore({
    mode: 'sprint',
    difficulty: 5,
    rawScore: 800,
    accuracy: 95,
    bestCombo: 6,
    durationMs: 45_000,
    gamesPlayedToday: 0,
    playerMmr: 1000,
  });
  assert.ok(t5Score.finalArenaPoints > t1Score.finalArenaPoints * 2);

  // Daily fatigue curve reduces AP after 10 games
  assert.equal(getFatigueMultiplier(0), 1.0);
  assert.equal(getFatigueMultiplier(9), 1.0);
  assert.equal(getFatigueMultiplier(10), 0.6);
  assert.equal(getFatigueMultiplier(20), 0.3);
  assert.equal(getFatigueMultiplier(30), 0.1);

  // Smurf dampener applies when high-MMR player farms Tier 1
  const smurf = computeSoloScore({
    mode: 'sprint',
    difficulty: 1,
    rawScore: 900,
    accuracy: 100,
    bestCombo: 8,
    durationMs: 40_000,
    gamesPlayedToday: 0,
    playerMmr: 1850,
  });
  assert.equal(smurf.smurfMultiplier, 0.45);

  // PvP win adds points & MMR; PvP loss subtracts points & MMR; forfeit loses more than normal loss
  const pvpWin = computePvPOutcome({
    difficulty: 3,
    myScore: 1200,
    oppScore: 800,
    myMmr: 1200,
    myRd: 150,
    oppMmr: 1350,
    oppIsBot: false,
    forfeited: false,
  });
  assert.equal(pvpWin.outcome, 'win');
  assert.ok(pvpWin.breakdown.finalArenaPoints > 0);
  assert.ok(pvpWin.breakdown.mmrDelta > 0);

  const pvpLoss = computePvPOutcome({
    difficulty: 3,
    myScore: 700,
    oppScore: 1200,
    myMmr: 1200,
    myRd: 150,
    oppMmr: 1200,
    oppIsBot: false,
    forfeited: false,
  });
  assert.equal(pvpLoss.outcome, 'loss');
  assert.ok(pvpLoss.breakdown.finalArenaPoints < 0);
  assert.ok(pvpLoss.breakdown.mmrDelta < 0);

  const pvpForfeit = computePvPOutcome({
    difficulty: 3,
    myScore: 700,
    oppScore: 1200,
    myMmr: 1200,
    myRd: 150,
    oppMmr: 1200,
    oppIsBot: false,
    forfeited: true,
  });
  assert.ok(pvpForfeit.breakdown.finalArenaPoints < pvpLoss.breakdown.finalArenaPoints);

  // Bot match earns 0.85x vs human win
  const pvpBotWin = computePvPOutcome({
    difficulty: 3,
    myScore: 1200,
    oppScore: 800,
    myMmr: 1200,
    myRd: 150,
    oppMmr: 1350,
    oppIsBot: true,
    forfeited: false,
  });
  assert.ok(pvpBotWin.breakdown.finalArenaPoints < pvpWin.breakdown.finalArenaPoints);

  // Bully rule: beating someone >400 MMR below caps MMR gain at +2
  const bullyWin = computePvPOutcome({
    difficulty: 3,
    myScore: 1200,
    oppScore: 400,
    myMmr: 1800,
    myRd: 120,
    oppMmr: 1100,
    oppIsBot: false,
    forfeited: false,
  });
  assert.ok(bullyWin.breakdown.mmrDelta <= 2);

  // Anti-cheat rejects sub-2.5s or impossible scores
  assert.equal(validateAntiCheat({ mode: 'sprint', difficulty: 1, rawScore: 500, accuracy: 90, durationMs: 1200, attempts: 5 }).ok, false);
  assert.equal(validateAntiCheat({ mode: 'sprint', difficulty: 1, rawScore: 999_999, accuracy: 100, durationMs: 40_000, attempts: 20 }).ok, false);
  assert.equal(validateAntiCheat({ mode: 'sprint', difficulty: 1, rawScore: 900, accuracy: 90, durationMs: 40_000, attempts: 10 }).ok, true);

  console.log('[ArenaTest] 3. Testing 5-tier difficulty engine & distractor similarity...');
  assert.equal(ALL_DIFFICULTY_TIERS.length, 5);
  assert.equal(clampDifficultyTier(99), 1);
  assert.equal(clampDifficultyTier(5), 5);
  assert.equal(levenshteinDistance('apple', 'apply'), 1);

  const sampleTarget = ARENA_WORD_BANK.find((w) => w.word.length >= 6)!;
  const distT1 = selectTieredDistractors(sampleTarget, ARENA_WORD_BANK, 1, 3);
  const distT5 = selectTieredDistractors(sampleTarget, ARENA_WORD_BANK, 5, 3);
  assert.equal(distT1.length, 3);
  assert.equal(distT5.length, 3);
  assert.ok(distT5.every((d) => d.word !== sampleTarget.word));

  console.log('[ArenaTest] 4. Testing WordCrush board generation, solvability, gravity cascade & 5-tier bots...');
  for (const tier of [1, 2, 3, 4, 5] as DifficultyTier[]) {
    let board = createWordCrushBoard(12345 + tier, tier, ARENA_WORD_BANK);
    assert.ok(board.activeTargets.length >= 2, `Tier ${tier} must have >= 2 active targets`);
    assert.equal(board.grid.length, ALL_DIFFICULTY_TIERS[tier - 1]!.wordCrushGrid.rows);
    assert.equal(board.grid[0]!.length, ALL_DIFFICULTY_TIERS[tier - 1]!.wordCrushGrid.cols);

    // Execute up to 8 valid moves using real pathfinder to verify zero soft-locks & gravity stability
    for (let m = 0; m < 8; m++) {
      let foundPath: Array<{ row: number; col: number }> | null = null;
      for (const target of board.activeTargets) {
        const p = findWordPathOnGrid(board.grid, target.word, board.allowDiagonal);
        if (p) {
          foundPath = p;
          break;
        }
      }
      if (!foundPath) {
        board = shuffleWordCrushBoard(board, ARENA_WORD_BANK);
        continue;
      }
      const moveRes = applyWordCrushMove(board, foundPath, VALID_ENGLISH_WORDS, ARENA_WORD_BANK);
      assert.equal(moveRes.accepted, true, `Tier ${tier} move ${m} should be accepted`);
      assert.ok(moveRes.pointsGained > 0);
      board = moveRes.board;
      assert.ok(board.activeTargets.length >= 1, `Tier ${tier} must maintain active targets after gravity`);
    }

    // Bot progression strictly increases across tiers
    const bot = BOT_ROSTER[tier];
    const botSim = simulateBotProgress(bot, 99999, 90, 90);
    assert.ok(botSim.score > 0 && botSim.wordsCrushed > 0);
  }

  const bot1 = simulateBotProgress(BOT_ROSTER[1], 777, 90, 90);
  const bot5 = simulateBotProgress(BOT_ROSTER[5], 777, 90, 90);
  assert.ok(bot5.score > bot1.score * 2, 'Tier 5 bot must score significantly higher than Tier 1 bot');

  console.log('[ArenaTest] 5. Testing all 10 game modes & Synonym Clash bank...');
  assert.equal(GAME_MODES.length, 10);
  assert.ok(SYNONYM_CLASH_BANK.length >= 30);
  for (const tier of [1, 2, 3, 4, 5] as DifficultyTier[]) {
    for (const mode of ['sprint', 'memory', 'scramble', 'detective', 'grammar', 'sentence'] as const) {
      const rounds = makeGameRounds(mode, GAME_TOPICS.daily.words, tier);
      assert.ok(rounds.length >= 4, `${mode} tier ${tier} must generate rounds`);
    }
  }

  console.log('[ArenaTest] ALL ARENA & LEADERBOARD TESTS PASSED!');
}

runTests();
