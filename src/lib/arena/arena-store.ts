import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomUUID } from 'crypto';
import { createServiceClient } from '@/lib/supabase-server';
import { dateKeyInTimeZone } from '@/lib/gamification';
import { clampDifficultyTier } from './difficulty-engine';
import { getPeriodWindow } from './periods';
import { computePvPOutcome, computeSoloScore, getFatigueMultiplier, getRankTier } from './scoring';
import { ARENA_WORD_BANK } from './word-bank';
import { getBotForTier, simulateBotProgress } from './wordcrush-engine';
import type {
  ArenaGameMode,
  ArenaLeaderboardResponse,
  ArenaLeaderboardRow,
  ArenaPlayType,
  ArenaProfile,
  ArenaScoreEventRow,
  DifficultyTier,
  LeaderboardPeriod,
  LeaderboardScope,
  LeaderboardTrack,
  PvPMatchState,
  ScoreBreakdown,
} from './types';

// ─────────────────────────────────────────────────────────────────────────────
// Local Store Fallback (when Supabase arena tables aren't migrated yet)
// ─────────────────────────────────────────────────────────────────────────────

interface LocalSessionRecord {
  id: string;
  userId: string;
  mode: ArenaGameMode;
  playType: ArenaPlayType;
  difficulty: DifficultyTier;
  seed: number;
  botTier: DifficultyTier | null;
  matchId: string | null;
  status: 'active' | 'completed' | 'abandoned';
  startedAt: string;
  completedAt: string | null;
  rawScore: number;
  accuracy: number;
  bestCombo: number;
  durationMs: number;
  arenaPointsDelta: number;
  mmrDelta: number;
}

interface LocalQueueRecord {
  userId: string;
  difficulty: DifficultyTier;
  mmr: number;
  displayName: string;
  status: 'waiting' | 'matched' | 'cancelled';
  matchId: string | null;
  createdAt: string;
}

interface LocalMatchRecord {
  id: string;
  gameMode: 'wordcrush_pvp';
  difficulty: DifficultyTier;
  boardSeed: number;
  durationSec: number;
  player1Id: string;
  player1Name: string;
  player1Mmr: number;
  player1Score: number;
  player1WordsCrushed: number;
  player1BestCombo: number;
  player1Accuracy: number;
  player1Done: boolean;
  player1Forfeited: boolean;
  player1ApDelta: number;
  player1MmrDelta: number;
  player2Id: string | null;
  player2IsBot: boolean;
  player2BotId: string | null;
  player2BotTier: DifficultyTier | null;
  player2Name: string;
  player2Mmr: number;
  player2Score: number;
  player2WordsCrushed: number;
  player2BestCombo: number;
  player2Accuracy: number;
  player2Done: boolean;
  player2Forfeited: boolean;
  player2ApDelta: number;
  player2MmrDelta: number;
  status: 'active' | 'finished' | 'abandoned';
  winnerSide: 'p1' | 'p2' | 'draw' | null;
  startedAt: string;
  endsAt: string;
  finishedAt: string | null;
  settled: boolean;
}

interface LocalArenaStoreData {
  profiles: Record<string, ArenaProfile>;
  sessions: Record<string, LocalSessionRecord>;
  events: ArenaScoreEventRow[];
  queue: Record<string, LocalQueueRecord>;
  matches: Record<string, LocalMatchRecord>;
  seededAt?: string;
}

const LOCAL_STORE_PATH = path.join(os.tmpdir(), 'lingopro-arena-runtime-v1.json');

function toInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

function buildSeededLocalStore(): LocalArenaStoreData {
  const now = Date.now();
  if (process.env.NODE_ENV === 'production') {
    return {
      profiles: {},
      sessions: {},
      events: [],
      queue: {},
      matches: {},
      seededAt: new Date(now).toISOString(),
    };
  }
  const seedUsers = [
    { id: 'arena-seed-1', name: 'Minh Khôi IELTS', mmr: 1860, wins: 28, losses: 7, solo: 32, bestDiff: 5 as DifficultyTier },
    { id: 'arena-seed-2', name: 'Bảo Ngọc TOEIC', mmr: 1690, wins: 22, losses: 8, solo: 27, bestDiff: 5 as DifficultyTier },
    { id: 'arena-seed-3', name: 'Gia Huy C1', mmr: 1510, wins: 19, losses: 10, solo: 24, bestDiff: 4 as DifficultyTier },
    { id: 'arena-seed-4', name: 'Thảo Vy VSTEP', mmr: 1360, wins: 15, losses: 9, solo: 21, bestDiff: 4 as DifficultyTier },
    { id: 'arena-seed-5', name: 'Đức Anh B2', mmr: 1245, wins: 12, losses: 10, solo: 18, bestDiff: 3 as DifficultyTier },
    { id: 'arena-seed-6', name: 'Khánh Linh', mmr: 1120, wins: 8, losses: 7, solo: 16, bestDiff: 3 as DifficultyTier },
    { id: 'arena-seed-7', name: 'Tuấn Kiệt', mmr: 1040, wins: 5, losses: 6, solo: 12, bestDiff: 2 as DifficultyTier },
  ];

  const profiles: Record<string, ArenaProfile> = {};
  const events: ArenaScoreEventRow[] = [];

  seedUsers.forEach((u, idx) => {
    const dayPoints = [195, 168, 142, 118, 96, 74, 52][idx] ?? 50;
    // Generate events spanning today, this week, this month, this quarter, this year
    const offsetsHours = [2, 5, 30, 72, 180, 420, 960, 2400];
    let totalAp = 0;
    offsetsHours.forEach((hr, eIdx) => {
      const isPvp = eIdx % 2 === 0;
      const pts = Math.max(18, Math.round(dayPoints * (0.45 + (eIdx % 3) * 0.25)));
      totalAp += pts;
      events.push({
        id: `seed-evt-${idx}-${eIdx}`,
        userId: u.id,
        sessionId: null,
        mode: isPvp ? 'wordcrush_pvp' : (['sprint', 'synonym_clash', 'audio_blitz', 'word_chain'][eIdx % 4] as ArenaGameMode),
        playType: isPvp ? 'pvp' : 'solo',
        difficulty: u.bestDiff,
        pointsDelta: pts,
        mmrDelta: isPvp ? 14 : 0,
        rawScore: 850 + eIdx * 90,
        accuracy: Math.max(72, 96 - idx * 3),
        isWin: isPvp ? true : null,
        createdAt: new Date(now - hr * 3600_000).toISOString(),
      });
    });

    profiles[u.id] = {
      userId: u.id,
      displayName: u.name,
      mmr: u.mmr,
      rd: 85,
      volatility: 0.06,
      peakMmr: u.mmr + 35,
      pvpWins: u.wins,
      pvpLosses: u.losses,
      pvpDraws: 1,
      pvpStreak: Math.max(0, 4 - idx),
      bestPvpStreak: 6 - Math.min(4, idx),
      soloGamesPlayed: u.solo,
      totalArenaPoints: totalAp,
      bestDifficulty: u.bestDiff,
    };
  });

  return {
    profiles,
    sessions: {},
    events,
    queue: {},
    matches: {},
    seededAt: new Date(now).toISOString(),
  };
}

function readLocalStore(): LocalArenaStoreData {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as LocalArenaStoreData;
      if (parsed && parsed.profiles && Array.isArray(parsed.events)) {
        return parsed;
      }
    }
  } catch {
    // reseed cleanly
  }
  const seeded = buildSeededLocalStore();
  writeLocalStore(seeded);
  return seeded;
}

function writeLocalStore(data: LocalArenaStoreData): void {
  try {
    fs.mkdirSync(path.dirname(LOCAL_STORE_PATH), { recursive: true });
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(data), 'utf8');
  } catch (err) {
    console.warn('[ArenaStore] Failed to write local fallback cache:', err);
  }
}

function isMissingRelationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = String((err as { message?: string }).message ?? '');
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    /does not exist|schema cache/i.test(msg)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function defaultArenaProfile(userId: string, displayName: string): ArenaProfile {
  return {
    userId,
    displayName: displayName || 'Học viên',
    mmr: 1000,
    rd: 200,
    volatility: 0.06,
    peakMmr: 1000,
    pvpWins: 0,
    pvpLosses: 0,
    pvpDraws: 0,
    pvpStreak: 0,
    bestPvpStreak: 0,
    soloGamesPlayed: 0,
    totalArenaPoints: 0,
    bestDifficulty: 1,
  };
}

async function resolveUserName(
  supabase: ReturnType<typeof createServiceClient>,
  userId: string,
): Promise<string> {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('full_name, email')
      .eq('id', userId)
      .maybeSingle();
    const full = typeof data?.full_name === 'string' ? data.full_name.trim() : '';
    if (full) return full;
    const email = typeof data?.email === 'string' ? data.email.split('@')[0] : '';
    return email || 'Học viên';
  } catch {
    return 'Học viên';
  }
}

function formatLeaderboardRow(
  rank: number,
  row: {
    userId: string;
    displayName: string;
    mmr: number;
    arenaPoints: number;
    gamesPlayed: number;
    pvpWins: number;
    pvpLosses: number;
    bestDifficulty: DifficultyTier;
    avgAccuracy: number;
  },
  currentUserId?: string | null,
): ArenaLeaderboardRow {
  const totalPvp = row.pvpWins + row.pvpLosses;
  return {
    rank,
    userId: row.userId,
    displayName: row.displayName,
    avatarInitials: toInitials(row.displayName),
    mmr: row.mmr,
    rankTier: getRankTier(row.mmr),
    arenaPoints: Math.max(0, Math.round(row.arenaPoints)),
    gamesPlayed: row.gamesPlayed,
    pvpWins: row.pvpWins,
    pvpLosses: row.pvpLosses,
    winRate: totalPvp > 0 ? Math.round((row.pvpWins / totalPvp) * 100) : 0,
    bestDifficulty: clampDifficultyTier(row.bestDifficulty),
    avgAccuracy: Math.round(row.avgAccuracy),
    isMe: Boolean(currentUserId && row.userId === currentUserId),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Public Store Operations
// ─────────────────────────────────────────────────────────────────────────────

export async function getArenaProfileSummary(userId: string): Promise<{
  profile: ArenaProfile;
  todayGamesPlayed: number;
  fatigueMultiplier: number;
  recentEvents: ArenaScoreEventRow[];
  modeBests: Partial<Record<ArenaGameMode, number>>;
  storageMode: 'supabase' | 'local';
}> {
  const supabase = createServiceClient();
  const displayName = await resolveUserName(supabase, userId);
  const todayStartIso = getPeriodWindow('day').startIso;

  try {
    const [{ data: profRow, error: profErr }, { data: eventRows, error: evtErr }] = await Promise.all([
      supabase.from('arena_profiles').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('arena_score_events')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (profErr && isMissingRelationError(profErr)) throw profErr;
    if (evtErr && isMissingRelationError(evtErr)) throw evtErr;

    let profile: ArenaProfile;
    if (!profRow) {
      const created = defaultArenaProfile(userId, displayName);
      await supabase.from('arena_profiles').upsert({
        user_id: userId,
        mmr: created.mmr,
        rd: created.rd,
        volatility: created.volatility,
        peak_mmr: created.peakMmr,
      });
      profile = created;
    } else {
      profile = {
        userId,
        displayName,
        mmr: Number(profRow.mmr ?? 1000),
        rd: Number(profRow.rd ?? 200),
        volatility: Number(profRow.volatility ?? 0.06),
        peakMmr: Number(profRow.peak_mmr ?? 1000),
        pvpWins: Number(profRow.pvp_wins ?? 0),
        pvpLosses: Number(profRow.pvp_losses ?? 0),
        pvpDraws: Number(profRow.pvp_draws ?? 0),
        pvpStreak: Number(profRow.pvp_streak ?? 0),
        bestPvpStreak: Number(profRow.best_pvp_streak ?? 0),
        soloGamesPlayed: Number(profRow.solo_games_played ?? 0),
        totalArenaPoints: Number(profRow.total_arena_points ?? 0),
        bestDifficulty: clampDifficultyTier(profRow.best_difficulty),
      };
    }

    const recentEvents: ArenaScoreEventRow[] = (eventRows ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      sessionId: r.session_id ? String(r.session_id) : null,
      mode: r.mode as ArenaGameMode,
      playType: r.play_type as ArenaPlayType,
      difficulty: clampDifficultyTier(r.difficulty),
      pointsDelta: Number(r.points_delta ?? 0),
      mmrDelta: Number(r.mmr_delta ?? 0),
      rawScore: Number(r.raw_score ?? 0),
      accuracy: Number(r.accuracy ?? 0),
      isWin: typeof r.is_win === 'boolean' ? r.is_win : null,
      createdAt: String(r.created_at),
    }));

    const todayGamesPlayed = recentEvents.filter((e) => e.createdAt >= todayStartIso).length;
    const modeBests: Partial<Record<ArenaGameMode, number>> = {};
    for (const ev of recentEvents) {
      modeBests[ev.mode] = Math.max(modeBests[ev.mode] ?? 0, ev.rawScore);
    }

    return {
      profile,
      todayGamesPlayed,
      fatigueMultiplier: getFatigueMultiplier(todayGamesPlayed),
      recentEvents: recentEvents.slice(0, 15),
      modeBests,
      storageMode: 'supabase',
    };
  } catch (err) {
    if (!isMissingRelationError(err)) {
      console.warn('[ArenaStore] getArenaProfileSummary fallback:', err);
    }
    const store = readLocalStore();
    let profile = store.profiles[userId];
    if (!profile) {
      profile = defaultArenaProfile(userId, displayName);
      store.profiles[userId] = profile;
      writeLocalStore(store);
    } else if (displayName && profile.displayName === 'Học viên') {
      profile.displayName = displayName;
    }

    const userEvents = store.events
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const todayKey = dateKeyInTimeZone();
    const todayGamesPlayed = userEvents.filter(
      (e) => dateKeyInTimeZone(new Date(e.createdAt)) === todayKey,
    ).length;

    const modeBests: Partial<Record<ArenaGameMode, number>> = {};
    for (const ev of userEvents) {
      modeBests[ev.mode] = Math.max(modeBests[ev.mode] ?? 0, ev.rawScore);
    }

    return {
      profile,
      todayGamesPlayed,
      fatigueMultiplier: getFatigueMultiplier(todayGamesPlayed),
      recentEvents: userEvents.slice(0, 15),
      modeBests,
      storageMode: 'local',
    };
  }
}

export async function startArenaSoloSession(input: {
  userId: string;
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
}): Promise<{ sessionId: string; seed: number; startedAt: string; storageMode: 'supabase' | 'local' }> {
  const supabase = createServiceClient();
  const seed = Math.floor(100_000 + Math.random() * 899_999);
  const startedAt = new Date().toISOString();

  try {
    const { data, error } = await supabase
      .from('arena_sessions')
      .insert({
        user_id: input.userId,
        mode: input.mode,
        play_type: 'solo',
        difficulty: input.difficulty,
        seed,
        status: 'active',
        started_at: startedAt,
      })
      .select('id')
      .single();

    if (error) {
      if (isMissingRelationError(error)) throw error;
      throw error;
    }

    return {
      sessionId: String(data.id),
      seed,
      startedAt,
      storageMode: 'supabase',
    };
  } catch {
    const store = readLocalStore();
    const sessionId = randomUUID();
    store.sessions[sessionId] = {
      id: sessionId,
      userId: input.userId,
      mode: input.mode,
      playType: 'solo',
      difficulty: input.difficulty,
      seed,
      botTier: null,
      matchId: null,
      status: 'active',
      startedAt,
      completedAt: null,
      rawScore: 0,
      accuracy: 0,
      bestCombo: 0,
      durationMs: 0,
      arenaPointsDelta: 0,
      mmrDelta: 0,
    };
    writeLocalStore(store);
    return { sessionId, seed, startedAt, storageMode: 'local' };
  }
}

const ARENA_LB_CACHE_TTL_MS = 15_000;
const ARENA_LB_CACHE_MAX_KEYS = 128;

interface CachedArenaLeaderboardBase {
  window: ReturnType<typeof getPeriodWindow>;
  baseEntries: ArenaLeaderboardRow[];
  expiresAt: number;
}

const arenaLbCache = new Map<string, CachedArenaLeaderboardBase>();
const arenaLbInFlight = new Map<string, Promise<CachedArenaLeaderboardBase>>();

export function invalidateArenaLeaderboardCache(): void {
  arenaLbCache.clear();
}

function personalizeArenaLeaderboard(
  input: {
    period: LeaderboardPeriod;
    scope: LeaderboardScope;
    track: LeaderboardTrack;
    currentUserId?: string | null;
  },
  cached: CachedArenaLeaderboardBase,
): ArenaLeaderboardResponse {
  const uid = input.currentUserId ?? null;
  const entries = cached.baseEntries.map((row) => ({
    ...row,
    isMe: Boolean(uid && row.userId === uid),
  }));
  const me = uid ? (entries.find((e) => e.isMe) ?? null) : null;
  return {
    success: true,
    period: input.period,
    window: cached.window,
    scope: input.scope,
    track: input.track,
    storageMode: 'supabase',
    entries,
    me,
    totalPlayers: entries.length,
  };
}

export async function finishArenaSoloSession(input: {
  userId: string;
  sessionId: string;
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
  rawScore: number;
  accuracy: number;
  bestCombo: number;
  durationMs: number;
}): Promise<{
  breakdown: ScoreBreakdown;
  profile: ArenaProfile;
  todayGamesPlayed: number;
  storageMode: 'supabase' | 'local';
}> {
  const summary = await getArenaProfileSummary(input.userId);
  const breakdown = computeSoloScore({
    mode: input.mode,
    difficulty: input.difficulty,
    rawScore: input.rawScore,
    accuracy: input.accuracy,
    bestCombo: input.bestCombo,
    durationMs: input.durationMs,
    gamesPlayedToday: summary.todayGamesPlayed,
    playerMmr: summary.profile.mmr,
  });

  const supabase = createServiceClient();
  const completedAt = new Date().toISOString();

  // Award standard LingoPro XP non-fatally
  void Promise.resolve(
    supabase.rpc('award_xp', { p_user_id: input.userId, p_xp: breakdown.xpAwarded }),
  ).catch(() => {});

  try {
    // Check idempotency if session already completed
    const { data: existingSession, error: sessCheckErr } = await supabase
      .from('arena_sessions')
      .select('id, status, arena_points_delta')
      .eq('id', input.sessionId)
      .eq('user_id', input.userId)
      .maybeSingle();

    if (sessCheckErr && isMissingRelationError(sessCheckErr)) throw sessCheckErr;

    if (existingSession?.status === 'completed') {
      return {
        breakdown: { ...breakdown, finalArenaPoints: Number(existingSession.arena_points_delta ?? breakdown.finalArenaPoints) },
        profile: summary.profile,
        todayGamesPlayed: summary.todayGamesPlayed,
        storageMode: 'supabase',
      };
    }

    if (existingSession) {
      await supabase
        .from('arena_sessions')
        .update({
          status: 'completed',
          completed_at: completedAt,
          raw_score: Math.round(input.rawScore),
          accuracy: input.accuracy,
          best_combo: input.bestCombo,
          duration_ms: Math.round(input.durationMs),
          arena_points_delta: breakdown.finalArenaPoints,
          mmr_delta: 0,
        })
        .eq('id', input.sessionId)
        .eq('user_id', input.userId);
    }

    await supabase.from('arena_score_events').insert({
      user_id: input.userId,
      session_id: existingSession ? input.sessionId : null,
      mode: input.mode,
      play_type: 'solo',
      difficulty: input.difficulty,
      points_delta: breakdown.finalArenaPoints,
      mmr_delta: 0,
      raw_score: Math.round(input.rawScore),
      accuracy: input.accuracy,
      is_win: null,
      created_at: completedAt,
    });

    const nextBestDiff = Math.max(summary.profile.bestDifficulty, input.difficulty) as DifficultyTier;
    const nextTotalAp = summary.profile.totalArenaPoints + breakdown.finalArenaPoints;
    const nextSoloCount = summary.profile.soloGamesPlayed + 1;

    await supabase.from('arena_profiles').upsert({
      user_id: input.userId,
      mmr: summary.profile.mmr,
      rd: summary.profile.rd,
      volatility: summary.profile.volatility,
      peak_mmr: summary.profile.peakMmr,
      pvp_wins: summary.profile.pvpWins,
      pvp_losses: summary.profile.pvpLosses,
      pvp_draws: summary.profile.pvpDraws,
      pvp_streak: summary.profile.pvpStreak,
      best_pvp_streak: summary.profile.bestPvpStreak,
      solo_games_played: nextSoloCount,
      total_arena_points: nextTotalAp,
      best_difficulty: nextBestDiff,
      updated_at: completedAt,
    });

    invalidateArenaLeaderboardCache();
    return {
      breakdown,
      profile: {
        ...summary.profile,
        soloGamesPlayed: nextSoloCount,
        totalArenaPoints: nextTotalAp,
        bestDifficulty: nextBestDiff,
      },
      todayGamesPlayed: summary.todayGamesPlayed + 1,
      storageMode: 'supabase',
    };
  } catch {
    const store = readLocalStore();
    const sess = store.sessions[input.sessionId];
    if (sess && sess.status === 'completed') {
      return {
        breakdown: { ...breakdown, finalArenaPoints: sess.arenaPointsDelta },
        profile: store.profiles[input.userId] ?? summary.profile,
        todayGamesPlayed: summary.todayGamesPlayed,
        storageMode: 'local',
      };
    }

    if (sess) {
      sess.status = 'completed';
      sess.completedAt = completedAt;
      sess.rawScore = Math.round(input.rawScore);
      sess.accuracy = input.accuracy;
      sess.bestCombo = input.bestCombo;
      sess.durationMs = Math.round(input.durationMs);
      sess.arenaPointsDelta = breakdown.finalArenaPoints;
    }

    store.events.push({
      id: randomUUID(),
      userId: input.userId,
      sessionId: sess ? input.sessionId : null,
      mode: input.mode,
      playType: 'solo',
      difficulty: input.difficulty,
      pointsDelta: breakdown.finalArenaPoints,
      mmrDelta: 0,
      rawScore: Math.round(input.rawScore),
      accuracy: input.accuracy,
      isWin: null,
      createdAt: completedAt,
    });

    const cur = store.profiles[input.userId] ?? summary.profile;
    cur.soloGamesPlayed += 1;
    cur.totalArenaPoints += breakdown.finalArenaPoints;
    cur.bestDifficulty = Math.max(cur.bestDifficulty, input.difficulty) as DifficultyTier;
    store.profiles[input.userId] = cur;
    writeLocalStore(store);
    invalidateArenaLeaderboardCache();

    return {
      breakdown,
      profile: cur,
      todayGamesPlayed: summary.todayGamesPlayed + 1,
      storageMode: 'local',
    };
  }
}

export async function queryArenaLeaderboard(input: {
  period: LeaderboardPeriod;
  scope: LeaderboardScope;
  classroomId?: string | null;
  track: LeaderboardTrack;
  limit: number;
  currentUserId?: string | null;
}): Promise<ArenaLeaderboardResponse> {
  const scopedClassroomId = input.scope === 'classroom' && input.classroomId ? input.classroomId : null;
  const cacheKey = `${input.period}|${input.scope}|${scopedClassroomId ?? ''}|${input.track}|${input.limit}`;
  const now = Date.now();
  const hit = arenaLbCache.get(cacheKey);
  if (hit && now < hit.expiresAt) {
    return personalizeArenaLeaderboard(input, hit);
  }

  const window = getPeriodWindow(input.period);
  const supabase = createServiceClient();

  try {
    let inflight = arenaLbInFlight.get(cacheKey);
    if (!inflight) {
      inflight = (async (): Promise<CachedArenaLeaderboardBase> => {
        const { data, error } = await supabase.rpc('get_arena_leaderboard', {
          p_period: input.period,
          p_scope: input.scope,
          p_classroom_id: scopedClassroomId,
          p_track: input.track,
          p_limit: input.limit,
        });

        if (error) {
          if (isMissingRelationError(error)) throw error;
          throw error;
        }

        const rows = Array.isArray(data) ? data : [];
        const baseEntries: ArenaLeaderboardRow[] = rows.map((r: Record<string, unknown>, idx: number) =>
          formatLeaderboardRow(
            Number(r.rank ?? idx + 1),
            {
              userId: String(r.user_id),
              displayName: String(r.display_name ?? 'Học viên'),
              mmr: Number(r.mmr ?? 1000),
              arenaPoints: Number(r.arena_points ?? 0),
              gamesPlayed: Number(r.games_played ?? 0),
              pvpWins: Number(r.pvp_wins ?? 0),
              pvpLosses: Number(r.pvp_losses ?? 0),
              bestDifficulty: clampDifficultyTier(r.best_difficulty),
              avgAccuracy: Number(r.avg_accuracy ?? 0),
            },
            null,
          ),
        );

        const entry: CachedArenaLeaderboardBase = {
          window,
          baseEntries,
          expiresAt: Date.now() + ARENA_LB_CACHE_TTL_MS,
        };
        if (arenaLbCache.size >= ARENA_LB_CACHE_MAX_KEYS) {
          const oldestKey = arenaLbCache.keys().next().value;
          if (oldestKey !== undefined) arenaLbCache.delete(oldestKey);
        }
        arenaLbCache.set(cacheKey, entry);
        return entry;
      })().finally(() => {
        arenaLbInFlight.delete(cacheKey);
      });
      arenaLbInFlight.set(cacheKey, inflight);
    }

    const resolved = await inflight;
    return personalizeArenaLeaderboard(input, resolved);
  } catch {
    // Local fallback store aggregation
    const store = readLocalStore();
    let classroomStudentSet: Set<string> | null = null;
    if (input.scope === 'classroom' && input.classroomId) {
      try {
        const { data: enr } = await supabase
          .from('enrollments')
          .select('student_id')
          .eq('classroom_id', input.classroomId);
        classroomStudentSet = new Set((enr ?? []).map((e) => String(e.student_id)));
      } catch {
        classroomStudentSet = new Set();
      }
    }

    const agg = new Map<
      string,
      { points: number; games: number; wins: number; losses: number; bestDiff: DifficultyTier; accSum: number }
    >();

    for (const ev of store.events) {
      if (ev.createdAt < window.startIso || ev.createdAt >= window.endIso) continue;
      if (input.track === 'pvp' && ev.playType !== 'pvp') continue;
      if (input.track === 'solo' && ev.playType !== 'solo') continue;
      if (classroomStudentSet && !classroomStudentSet.has(ev.userId)) continue;

      const cur = agg.get(ev.userId) ?? {
        points: 0,
        games: 0,
        wins: 0,
        losses: 0,
        bestDiff: 1 as DifficultyTier,
        accSum: 0,
      };
      cur.points += ev.pointsDelta;
      cur.games += 1;
      if (ev.playType === 'pvp' && ev.isWin === true) cur.wins += 1;
      if (ev.playType === 'pvp' && ev.isWin === false) cur.losses += 1;
      if (ev.difficulty > cur.bestDiff) cur.bestDiff = ev.difficulty;
      cur.accSum += ev.accuracy;
      agg.set(ev.userId, cur);
    }

    const userIds = new Set<string>([
      ...Object.keys(store.profiles),
      ...agg.keys(),
    ]);

    const unsorted: Array<{
      userId: string;
      displayName: string;
      mmr: number;
      arenaPoints: number;
      gamesPlayed: number;
      pvpWins: number;
      pvpLosses: number;
      bestDifficulty: DifficultyTier;
      avgAccuracy: number;
    }> = [];

    for (const uid of userIds) {
      if (classroomStudentSet && !classroomStudentSet.has(uid)) continue;
      const prof = store.profiles[uid];
      const stats = agg.get(uid);
      if (!prof && !stats) continue;

      const points = Math.max(0, stats?.points ?? 0);
      const games = stats?.games ?? 0;
      const wins = stats ? stats.wins : prof?.pvpWins ?? 0;
      const losses = stats ? stats.losses : prof?.pvpLosses ?? 0;
      if (input.track === 'solo' && games === 0) continue;

      unsorted.push({
        userId: uid,
        displayName: prof?.displayName ?? 'Học viên',
        mmr: prof?.mmr ?? 1000,
        arenaPoints: points,
        gamesPlayed: games,
        pvpWins: wins,
        pvpLosses: losses,
        bestDifficulty: Math.max(prof?.bestDifficulty ?? 1, stats?.bestDiff ?? 1) as DifficultyTier,
        avgAccuracy: games > 0 ? stats!.accSum / games : 85,
      });
    }

    unsorted.sort((a, b) => {
      if (input.track === 'pvp') {
        return b.mmr - a.mmr || b.arenaPoints - a.arenaPoints || b.pvpWins - a.pvpWins;
      }
      return b.arenaPoints - a.arenaPoints || b.mmr - a.mmr || b.pvpWins - a.pvpWins;
    });

    const entries = unsorted
      .slice(0, input.limit)
      .map((row, idx) => formatLeaderboardRow(idx + 1, row, input.currentUserId));

    const meIdx = input.currentUserId
      ? unsorted.findIndex((r) => r.userId === input.currentUserId)
      : -1;
    const me =
      meIdx >= 0
        ? formatLeaderboardRow(meIdx + 1, unsorted[meIdx]!, input.currentUserId)
        : null;

    return {
      success: true,
      period: input.period,
      window,
      scope: input.scope,
      track: input.track,
      storageMode: 'local',
      entries,
      me,
      totalPlayers: unsorted.length,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PvP Matchmaking & Match State
// ─────────────────────────────────────────────────────────────────────────────

function mapLocalMatchToState(m: LocalMatchRecord, viewerId: string): PvPMatchState {
  const isP1 = m.player1Id === viewerId;
  const durationSec = m.durationSec;
  const elapsedSec = Math.max(0, (Date.now() - new Date(m.startedAt).getTime()) / 1000);
  const remainingSec = m.status === 'active' ? Math.max(0, Math.ceil(durationSec - elapsedSec)) : 0;

  let p2Score = m.player2Score;
  let p2Words = m.player2WordsCrushed;
  let p2Combo = m.player2BestCombo;
  let p2Acc = m.player2Accuracy;
  let p2Done = m.player2Done;
  let botEventBanner: string | null = null;

  if (m.player2IsBot && m.status === 'active') {
    const bot = getBotForTier(m.player2BotTier ?? m.difficulty);
    const sim = simulateBotProgress(bot, m.boardSeed, elapsedSec, durationSec);
    p2Score = sim.score;
    p2Words = sim.wordsCrushed;
    p2Combo = sim.bestCombo;
    p2Acc = sim.accuracy;
    p2Done = sim.done;
    botEventBanner = sim.latestEvent;
  }

  return {
    id: m.id,
    difficulty: m.difficulty,
    boardSeed: m.boardSeed,
    durationSec,
    status: m.status,
    winnerSide: m.winnerSide,
    startedAt: m.startedAt,
    endsAt: m.endsAt,
    remainingSec,
    player1: {
      userId: m.player1Id,
      name: m.player1Name,
      mmr: m.player1Mmr,
      rankTier: getRankTier(m.player1Mmr),
      isBot: false,
      score: m.player1Score,
      wordsCrushed: m.player1WordsCrushed,
      bestCombo: m.player1BestCombo,
      accuracy: m.player1Accuracy,
      done: m.player1Done,
      forfeited: m.player1Forfeited,
      apDelta: m.player1ApDelta,
      mmrDelta: m.player1MmrDelta,
    },
    player2: {
      userId: m.player2Id ?? (m.player2BotId || 'bot'),
      name: m.player2Name,
      mmr: m.player2Mmr,
      rankTier: getRankTier(m.player2Mmr),
      isBot: m.player2IsBot,
      botId: m.player2BotId,
      botTier: m.player2BotTier,
      avatarEmoji: m.player2IsBot ? getBotForTier(m.player2BotTier ?? m.difficulty).avatarEmoji : undefined,
      score: p2Score,
      wordsCrushed: p2Words,
      bestCombo: p2Combo,
      accuracy: p2Acc,
      done: p2Done,
      forfeited: m.player2Forfeited,
      apDelta: m.player2ApDelta,
      mmrDelta: m.player2MmrDelta,
    },
    botEventBanner,
    mySide: isP1 ? 'p1' : 'p2',
  };
}

export async function matchmakePvP(input: {
  userId: string;
  difficulty: DifficultyTier;
  preferBot?: boolean;
  botTier?: DifficultyTier;
  elapsedWaitMs?: number;
}): Promise<
  | { status: 'matched'; match: PvPMatchState; storageMode: 'supabase' | 'local' }
  | { status: 'queued'; waitedMs: number; storageMode: 'supabase' | 'local' }
> {
  const summary = await getArenaProfileSummary(input.userId);
  const store = readLocalStore();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  // Clean expired queue entries (> 45s)
  for (const [uid, q] of Object.entries(store.queue)) {
    if (now - new Date(q.createdAt).getTime() > 45_000) {
      delete store.queue[uid];
    }
  }

  // Check if user already matched while waiting
  const existingQueue = store.queue[input.userId];
  if (existingQueue?.status === 'matched' && existingQueue.matchId && store.matches[existingQueue.matchId]) {
    const m = store.matches[existingQueue.matchId]!;
    delete store.queue[input.userId];
    writeLocalStore(store);
    return { status: 'matched', match: mapLocalMatchToState(m, input.userId), storageMode: 'local' };
  }

  // Look for another waiting human opponent at same difficulty (unless preferBot)
  if (!input.preferBot) {
    const waitSec = (input.elapsedWaitMs ?? 0) / 1000;
    const mmrBand = 250 + waitSec * 35;
    const candidate = Object.values(store.queue).find(
      (q) =>
        q.userId !== input.userId &&
        q.status === 'waiting' &&
        q.difficulty === input.difficulty &&
        Math.abs(q.mmr - summary.profile.mmr) <= mmrBand,
    );

    if (candidate) {
      const matchId = randomUUID();
      const durationSec = 90;
      const endsAt = new Date(now + durationSec * 1000).toISOString();
      const boardSeed = Math.floor(100_000 + Math.random() * 899_999);

      const match: LocalMatchRecord = {
        id: matchId,
        gameMode: 'wordcrush_pvp',
        difficulty: input.difficulty,
        boardSeed,
        durationSec,
        player1Id: candidate.userId,
        player1Name: candidate.displayName,
        player1Mmr: candidate.mmr,
        player1Score: 0,
        player1WordsCrushed: 0,
        player1BestCombo: 0,
        player1Accuracy: 100,
        player1Done: false,
        player1Forfeited: false,
        player1ApDelta: 0,
        player1MmrDelta: 0,
        player2Id: input.userId,
        player2IsBot: false,
        player2BotId: null,
        player2BotTier: null,
        player2Name: summary.profile.displayName,
        player2Mmr: summary.profile.mmr,
        player2Score: 0,
        player2WordsCrushed: 0,
        player2BestCombo: 0,
        player2Accuracy: 100,
        player2Done: false,
        player2Forfeited: false,
        player2ApDelta: 0,
        player2MmrDelta: 0,
        status: 'active',
        winnerSide: null,
        startedAt: nowIso,
        endsAt,
        finishedAt: null,
        settled: false,
      };

      store.matches[matchId] = match;
      candidate.status = 'matched';
      candidate.matchId = matchId;
      delete store.queue[input.userId];
      writeLocalStore(store);

      return { status: 'matched', match: mapLocalMatchToState(match, input.userId), storageMode: 'local' };
    }
  }

  // Spawn Bot immediately if requested OR after 7s search timeout
  if (input.preferBot || (input.elapsedWaitMs ?? 0) >= 7000) {
    const botTier = clampDifficultyTier(input.botTier ?? input.difficulty);
    const bot = getBotForTier(botTier);
    const matchId = randomUUID();
    const durationSec = 90;
    const endsAt = new Date(now + durationSec * 1000).toISOString();
    const boardSeed = Math.floor(100_000 + Math.random() * 899_999);

    const match: LocalMatchRecord = {
      id: matchId,
      gameMode: 'wordcrush_pvp',
      difficulty: input.difficulty,
      boardSeed,
      durationSec,
      player1Id: input.userId,
      player1Name: summary.profile.displayName,
      player1Mmr: summary.profile.mmr,
      player1Score: 0,
      player1WordsCrushed: 0,
      player1BestCombo: 0,
      player1Accuracy: 100,
      player1Done: false,
      player1Forfeited: false,
      player1ApDelta: 0,
      player1MmrDelta: 0,
      player2Id: null,
      player2IsBot: true,
      player2BotId: bot.id,
      player2BotTier: bot.tier,
      player2Name: `${bot.avatarEmoji} ${bot.name}`,
      player2Mmr: bot.mmr,
      player2Score: 0,
      player2WordsCrushed: 0,
      player2BestCombo: 0,
      player2Accuracy: Math.round(bot.accuracy * 100),
      player2Done: false,
      player2Forfeited: false,
      player2ApDelta: 0,
      player2MmrDelta: 0,
      status: 'active',
      winnerSide: null,
      startedAt: nowIso,
      endsAt,
      finishedAt: null,
      settled: false,
    };

    delete store.queue[input.userId];
    store.matches[matchId] = match;
    writeLocalStore(store);

    return { status: 'matched', match: mapLocalMatchToState(match, input.userId), storageMode: 'local' };
  }

  // Put into waiting queue
  store.queue[input.userId] = {
    userId: input.userId,
    difficulty: input.difficulty,
    mmr: summary.profile.mmr,
    displayName: summary.profile.displayName,
    status: 'waiting',
    matchId: null,
    createdAt: existingQueue?.createdAt ?? nowIso,
  };
  writeLocalStore(store);

  return { status: 'queued', waitedMs: input.elapsedWaitMs ?? 0, storageMode: 'local' };
}

export async function cancelMatchmaking(userId: string): Promise<void> {
  const store = readLocalStore();
  if (store.queue[userId]) {
    delete store.queue[userId];
    writeLocalStore(store);
  }
}

export async function getPvPMatchById(
  matchId: string,
  viewerId: string,
): Promise<PvPMatchState | null> {
  const store = readLocalStore();
  const m = store.matches[matchId];
  if (!m) return null;
  if (m.player1Id !== viewerId && m.player2Id !== viewerId) return null;
  return mapLocalMatchToState(m, viewerId);
}

async function applyPvPSettlementToProfile(
  userId: string,
  displayName: string,
  difficulty: DifficultyTier,
  rawScore: number,
  accuracy: number,
  outcome: 'win' | 'loss' | 'draw',
  newMmr: number,
  newRd: number,
  breakdown: ScoreBreakdown,
): Promise<void> {
  const store = readLocalStore();
  const prof = store.profiles[userId] ?? defaultArenaProfile(userId, displayName);
  prof.mmr = newMmr;
  prof.rd = newRd;
  prof.peakMmr = Math.max(prof.peakMmr, newMmr);
  if (outcome === 'win') {
    prof.pvpWins += 1;
    prof.pvpStreak += 1;
    prof.bestPvpStreak = Math.max(prof.bestPvpStreak, prof.pvpStreak);
  } else if (outcome === 'loss') {
    prof.pvpLosses += 1;
    prof.pvpStreak = 0;
  } else {
    prof.pvpDraws += 1;
  }
  prof.totalArenaPoints = Math.max(0, prof.totalArenaPoints + breakdown.finalArenaPoints);
  prof.bestDifficulty = Math.max(prof.bestDifficulty, difficulty) as DifficultyTier;
  store.profiles[userId] = prof;

  const nowIso = new Date().toISOString();
  store.events.push({
    id: randomUUID(),
    userId,
    sessionId: null,
    mode: 'wordcrush_pvp',
    playType: 'pvp',
    difficulty,
    pointsDelta: breakdown.finalArenaPoints,
    mmrDelta: breakdown.mmrDelta,
    rawScore,
    accuracy,
    isWin: outcome === 'draw' ? null : outcome === 'win',
    createdAt: nowIso,
  });
  writeLocalStore(store);
  invalidateArenaLeaderboardCache();

  // Also mirror to Supabase best-effort if tables exist
  const supabase = createServiceClient();
  void Promise.resolve(
    supabase.rpc('award_xp', { p_user_id: userId, p_xp: breakdown.xpAwarded }),
  ).catch(() => {});

  try {
    await supabase.from('arena_score_events').insert({
      user_id: userId,
      session_id: null,
      mode: 'wordcrush_pvp',
      play_type: 'pvp',
      difficulty,
      points_delta: breakdown.finalArenaPoints,
      mmr_delta: breakdown.mmrDelta,
      raw_score: rawScore,
      accuracy,
      is_win: outcome === 'draw' ? null : outcome === 'win',
      created_at: nowIso,
    });
    await supabase.from('arena_profiles').upsert({
      user_id: userId,
      mmr: prof.mmr,
      rd: prof.rd,
      volatility: prof.volatility,
      peak_mmr: prof.peakMmr,
      pvp_wins: prof.pvpWins,
      pvp_losses: prof.pvpLosses,
      pvp_draws: prof.pvpDraws,
      pvp_streak: prof.pvpStreak,
      best_pvp_streak: prof.bestPvpStreak,
      solo_games_played: prof.soloGamesPlayed,
      total_arena_points: prof.totalArenaPoints,
      best_difficulty: prof.bestDifficulty,
      updated_at: nowIso,
    });
    invalidateArenaLeaderboardCache();
  } catch {
    // non-fatal when migration isn't applied yet
  }
}

export async function updatePvPMatchAction(input: {
  matchId: string;
  userId: string;
  action: 'progress' | 'finish' | 'forfeit';
  score?: number;
  wordsCrushed?: number;
  bestCombo?: number;
  accuracy?: number;
}): Promise<PvPMatchState | null> {
  const store = readLocalStore();
  const m = store.matches[input.matchId];
  if (!m) return null;
  if (m.player1Id !== input.userId && m.player2Id !== input.userId) return null;

  const isP1 = m.player1Id === input.userId;
  const safeScore = Math.max(0, Math.min(25_000, Math.round(input.score ?? (isP1 ? m.player1Score : m.player2Score))));
  const safeWords = Math.max(0, Math.min(80, Math.round(input.wordsCrushed ?? (isP1 ? m.player1WordsCrushed : m.player2WordsCrushed))));
  const safeCombo = Math.max(0, Math.min(80, Math.round(input.bestCombo ?? (isP1 ? m.player1BestCombo : m.player2BestCombo))));
  const safeAcc = Math.max(0, Math.min(100, Math.round(input.accuracy ?? (isP1 ? m.player1Accuracy : m.player2Accuracy))));

  if (m.status === 'active') {
    if (isP1) {
      m.player1Score = Math.max(m.player1Score, safeScore);
      m.player1WordsCrushed = Math.max(m.player1WordsCrushed, safeWords);
      m.player1BestCombo = Math.max(m.player1BestCombo, safeCombo);
      m.player1Accuracy = safeAcc;
      if (input.action === 'finish') m.player1Done = true;
      if (input.action === 'forfeit') {
        m.player1Done = true;
        m.player1Forfeited = true;
      }
    } else {
      m.player2Score = Math.max(m.player2Score, safeScore);
      m.player2WordsCrushed = Math.max(m.player2WordsCrushed, safeWords);
      m.player2BestCombo = Math.max(m.player2BestCombo, safeCombo);
      m.player2Accuracy = safeAcc;
      if (input.action === 'finish') m.player2Done = true;
      if (input.action === 'forfeit') {
        m.player2Done = true;
        m.player2Forfeited = true;
      }
    }

    // Freeze bot score at match end when settling
    const elapsedSec = Math.max(0, (Date.now() - new Date(m.startedAt).getTime()) / 1000);
    if (m.player2IsBot && (m.player1Done || elapsedSec >= m.durationSec)) {
      const bot = getBotForTier(m.player2BotTier ?? m.difficulty);
      const sim = simulateBotProgress(bot, m.boardSeed, Math.min(elapsedSec, m.durationSec), m.durationSec);
      m.player2Score = sim.score;
      m.player2WordsCrushed = sim.wordsCrushed;
      m.player2BestCombo = sim.bestCombo;
      m.player2Accuracy = sim.accuracy;
      m.player2Done = true;
    }

    const shouldSettle =
      !m.settled &&
      (m.player1Forfeited ||
        m.player2Forfeited ||
        (m.player1Done && m.player2Done) ||
        elapsedSec >= m.durationSec + 2);

    if (shouldSettle) {
      m.settled = true;
      m.status = 'finished';
      m.finishedAt = new Date().toISOString();

      const p1Prof = store.profiles[m.player1Id] ?? defaultArenaProfile(m.player1Id, m.player1Name);
      const p1Outcome = computePvPOutcome({
        difficulty: m.difficulty,
        myScore: m.player1Score,
        oppScore: m.player2Score,
        myMmr: p1Prof.mmr,
        myRd: p1Prof.rd,
        oppMmr: m.player2Mmr,
        oppIsBot: m.player2IsBot,
        forfeited: m.player1Forfeited,
        oppForfeited: m.player2Forfeited,
      });

      m.player1ApDelta = p1Outcome.breakdown.finalArenaPoints;
      m.player1MmrDelta = p1Outcome.breakdown.mmrDelta;
      m.winnerSide =
        p1Outcome.outcome === 'win' ? 'p1' : p1Outcome.outcome === 'loss' ? 'p2' : 'draw';

      store.matches[m.id] = m;
      writeLocalStore(store);

      await applyPvPSettlementToProfile(
        m.player1Id,
        m.player1Name,
        m.difficulty,
        m.player1Score,
        m.player1Accuracy,
        p1Outcome.outcome,
        p1Outcome.newMmr,
        p1Outcome.newRd,
        p1Outcome.breakdown,
      );

      if (!m.player2IsBot && m.player2Id) {
        const p2Prof = store.profiles[m.player2Id] ?? defaultArenaProfile(m.player2Id, m.player2Name);
        const p2Outcome = computePvPOutcome({
          difficulty: m.difficulty,
          myScore: m.player2Score,
          oppScore: m.player1Score,
          myMmr: p2Prof.mmr,
          myRd: p2Prof.rd,
          oppMmr: p1Prof.mmr,
          oppIsBot: false,
          forfeited: m.player2Forfeited,
          oppForfeited: m.player1Forfeited,
        });
        m.player2ApDelta = p2Outcome.breakdown.finalArenaPoints;
        m.player2MmrDelta = p2Outcome.breakdown.mmrDelta;
        store.matches[m.id] = m;
        writeLocalStore(store);

        await applyPvPSettlementToProfile(
          m.player2Id,
          m.player2Name,
          m.difficulty,
          m.player2Score,
          m.player2Accuracy,
          p2Outcome.outcome,
          p2Outcome.newMmr,
          p2Outcome.newRd,
          p2Outcome.breakdown,
        );
      }

      const state = mapLocalMatchToState(m, input.userId);
      if (isP1) state.myBreakdown = p1Outcome.breakdown;
      return state;
    }

    store.matches[m.id] = m;
    writeLocalStore(store);
  }

  return mapLocalMatchToState(m, input.userId);
}

export function getSeedWordCount(): number {
  return ARENA_WORD_BANK.length;
}
