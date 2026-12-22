export type DifficultyTier = 1 | 2 | 3 | 4 | 5;

export type LeaderboardPeriod = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type LeaderboardScope = 'global' | 'classroom';

export type LeaderboardTrack = 'overall' | 'pvp' | 'solo';

export type ArenaPlayType = 'solo' | 'pvp';

export type ArenaGameMode =
  | 'wordcrush_pvp'
  | 'wordcrush_solo'
  | 'sprint'
  | 'memory'
  | 'scramble'
  | 'detective'
  | 'grammar'
  | 'sentence'
  | 'word_chain'
  | 'synonym_clash'
  | 'audio_blitz';

export interface RankTierInfo {
  id: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'master' | 'challenger';
  name: string;
  emoji: string;
  minMmr: number;
  maxMmr: number;
  gradient: string;
  badgeClass: string;
  progressPct: number;
}

export interface DifficultyConfig {
  tier: DifficultyTier;
  name: string;
  shortName: string;
  cefr: string;
  emoji: string;
  apMultiplier: number;
  baseTimerSec: number;
  questionTimerSec: number;
  lives: number | null; // null = unlimited lives
  hintsAllowed: number;
  distractorStrategy: 'distant' | 'same_pos' | 'same_topic_prefix' | 'near_orthographic' | 'adversarial';
  scrambleDecoyCount: number;
  memoryPairs: number;
  recommendedMmrMin: number;
  accentGradient: string;
  badgeClass: string;
  description: string;
  wordCrushGrid: {
    rows: number;
    cols: number;
    allowDiagonal: boolean;
    targetCount: number;
    iceCount: number;
    bombCount: number;
    bombTurns: number;
    durationSec: number;
    clueMode: 'vi_first_letter' | 'vi_direct' | 'cloze_vi' | 'en_def_ipa' | 'cryptic_en';
  };
}

export interface PeriodWindow {
  period: LeaderboardPeriod;
  labelVi: string;
  subLabelVi: string;
  startIso: string;
  endIso: string;
  resetInMs: number;
}

export interface BotProfile {
  id: string;
  tier: DifficultyTier;
  name: string;
  title: string;
  avatarEmoji: string;
  mmr: number;
  wordsPerMinute: number;
  accuracy: number;
  avgWordLength: number;
  comboChance: number;
  attackChance: number;
  tagline: string;
}

export interface ScoreBreakdown {
  playType: ArenaPlayType;
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
  basePoints: number;
  difficultyMultiplier: number;
  accuracyFactor: number;
  speedFactor: number;
  comboFactor: number;
  fatigueMultiplier: number;
  smurfMultiplier: number;
  opponentWeight: number;
  botFactor: number;
  closeMatchRelief: number;
  forfeitMultiplier: number;
  finalArenaPoints: number; // Can be negative in PvP losses
  mmrDelta: number;
  xpAwarded: number;
  notes: string[];
}

export interface ArenaProfile {
  userId: string;
  displayName: string;
  mmr: number;
  rd: number;
  volatility: number;
  peakMmr: number;
  pvpWins: number;
  pvpLosses: number;
  pvpDraws: number;
  pvpStreak: number;
  bestPvpStreak: number;
  soloGamesPlayed: number;
  totalArenaPoints: number;
  bestDifficulty: DifficultyTier;
}

export interface ArenaScoreEventRow {
  id: string;
  userId: string;
  sessionId: string | null;
  mode: ArenaGameMode;
  playType: ArenaPlayType;
  difficulty: DifficultyTier;
  pointsDelta: number;
  mmrDelta: number;
  rawScore: number;
  accuracy: number;
  isWin: boolean | null;
  createdAt: string;
}

export interface ArenaLeaderboardRow {
  rank: number;
  userId: string;
  displayName: string;
  avatarInitials: string;
  mmr: number;
  rankTier: RankTierInfo;
  arenaPoints: number;
  gamesPlayed: number;
  pvpWins: number;
  pvpLosses: number;
  winRate: number;
  bestDifficulty: DifficultyTier;
  avgAccuracy: number;
  isMe?: boolean;
}

export interface ArenaLeaderboardResponse {
  success: boolean;
  period: LeaderboardPeriod;
  window: PeriodWindow;
  scope: LeaderboardScope;
  track: LeaderboardTrack;
  storageMode: 'supabase' | 'local';
  entries: ArenaLeaderboardRow[];
  me: ArenaLeaderboardRow | null;
  totalPlayers: number;
}

export interface ArenaWordItem {
  id: string;
  word: string; // clean uppercase/lowercase target word (single word a-z for crush/scramble)
  displayWord: string;
  translation: string;
  ipa?: string;
  pos?: string;
  example?: string;
  collocation?: string;
  topic: string;
  cefr: string;
  tier: DifficultyTier;
}

export type WordCrushTileSpecial = 'none' | 'lightning' | 'ice' | 'bomb' | 'gold';

export interface WordCrushCell {
  row: number;
  col: number;
  letter: string;
  special: WordCrushTileSpecial;
  iceHp?: number;
  bombTimer?: number;
  key: string;
}

export interface WordCrushClue {
  id: string;
  word: string; // Uppercase A-Z
  displayClue: string;
  subClue?: string;
  translation: string;
  ipa?: string;
  example?: string;
  points: number;
  solved: boolean;
}

export interface WordCrushBoardState {
  seed: number;
  tier: DifficultyTier;
  rows: number;
  cols: number;
  allowDiagonal: boolean;
  grid: WordCrushCell[][];
  activeTargets: WordCrushClue[];
  queuedWords: ArenaWordItem[];
  solvedWords: string[];
  bonusWords: string[];
  score: number;
  combo: number;
  bestCombo: number;
  moves: number;
  invalidMoves: number;
  hintsLeft: number;
  livesLeft: number | null;
  lastEventText: string;
  gameOverReason?: 'bomb_exploded' | 'out_of_lives' | null;
}

export interface PvPPlayerSnapshot {
  userId: string;
  name: string;
  mmr: number;
  rankTier: RankTierInfo;
  isBot: boolean;
  botId?: string | null;
  botTier?: DifficultyTier | null;
  avatarEmoji?: string;
  score: number;
  wordsCrushed: number;
  bestCombo: number;
  accuracy: number;
  done: boolean;
  forfeited: boolean;
  apDelta: number;
  mmrDelta: number;
}

export interface PvPMatchState {
  id: string;
  difficulty: DifficultyTier;
  boardSeed: number;
  durationSec: number;
  status: 'active' | 'finished' | 'abandoned';
  winnerSide: 'p1' | 'p2' | 'draw' | null;
  startedAt: string;
  endsAt: string;
  remainingSec: number;
  player1: PvPPlayerSnapshot;
  player2: PvPPlayerSnapshot;
  botEventBanner?: string | null;
  mySide: 'p1' | 'p2';
  myBreakdown?: ScoreBreakdown | null;
}
