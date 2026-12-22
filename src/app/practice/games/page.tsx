'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  Gamepad2,
  Loader2,
  Shield,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { useStudentContext } from '@/components/student/StudentProvider';
import {
  EnglishGameSession,
  type SessionFinishReport,
  type SettledArenaResult,
} from '@/components/games/EnglishGameSession';
import { ArenaLeaderboardPanel } from '@/components/arena/ArenaLeaderboardPanel';
import { SoloSpecialGameSession } from '@/components/arena/SoloSpecialGames';
import { WordCrushPvPArena } from '@/components/arena/WordCrushPvPArena';
import { GAME_MODES, GAME_TOPICS, type GameMode, type GameTopic, type GameWord } from '@/data/english-games';
import { ALL_DIFFICULTY_TIERS, getDifficultyConfig } from '@/lib/arena/difficulty-engine';
import type { ArenaGameMode, ArenaProfile, DifficultyTier, RankTierInfo } from '@/lib/arena/types';
import { cleanGameWords, parseGameRecords, playableWords } from '@/lib/english-games';
import { trackFeatureEvent } from '@/lib/feature-analytics';
import { authFetch } from '@/lib/auth-fetch';
import { supabase } from '@/lib/supabase';

type Source = GameTopic | 'saved';
type MainTab = 'pvp' | 'solo' | 'leaderboard';

interface ClassroomOption {
  id: string;
  name: string;
}

function subscribeRecords(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener('lingopro-game-record', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('lingopro-game-record', listener);
  };
}
const serverRecords = () => null;

const SPECIAL_SOLO_MODES = new Set<GameMode>([
  'wordcrush_solo',
  'word_chain',
  'synonym_clash',
  'audio_blitz',
]);

export default function EnglishGamesPage() {
  const student = useStudentContext();
  const [mainTab, setMainTab] = useState<MainTab>('pvp');
  const [difficulty, setDifficulty] = useState<DifficultyTier>(2);
  const [category, setCategory] = useState('all');
  const [source, setSource] = useState<Source>('daily');
  const [wordLoad, setWordLoad] = useState<{ key: string; words: GameWord[]; error: string } | null>(null);
  const [reload, setReload] = useState(0);
  const [session, setSession] = useState<{ mode: GameMode; words: GameWord[]; serverSessionId: string | null } | null>(null);
  const [storageError, setStorageError] = useState(false);

  // Arena profile & classrooms
  const [arenaProfile, setArenaProfile] = useState<ArenaProfile | null>(null);
  const [rankTier, setRankTier] = useState<RankTierInfo | null>(null);
  const [todayGames, setTodayGames] = useState(0);
  const [fatigueMult, setFatigueMult] = useState(1);
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);

  const userId = student?.session?.user.id;
  const classroomId = student?.wordSummary.classroomId;
  const recordKey = `lingopro:english-games:v1:${userId ?? 'guest'}`;
  const readRecords = useCallback(() => {
    try {
      return localStorage.getItem(recordKey);
    } catch {
      return null;
    }
  }, [recordKey]);
  const records = parseGameRecords(useSyncExternalStore(subscribeRecords, readRecords, serverRecords));
  const loadKey = `${userId}:${classroomId}:${reload}`;
  const savedWords = wordLoad?.key === loadKey ? wordLoad.words : [];
  const loadError = wordLoad?.key === loadKey ? wordLoad.error : '';
  const loading = source === 'saved' && Boolean(userId) && wordLoad?.key !== loadKey;

  const refreshArenaProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await authFetch('/api/arena/profile');
      const json = await res.json();
      if (json?.success && json.profile) {
        setArenaProfile(json.profile);
        setRankTier(json.rankTier ?? null);
        setTodayGames(Number(json.todayGamesPlayed ?? 0));
        setFatigueMult(Number(json.fatigueMultiplier ?? 1));
      }
    } catch {
      // non-fatal
    }
  }, [userId]);

  useEffect(() => {
    void refreshArenaProfile();
  }, [refreshArenaProfile]);

  useEffect(() => {
    if (!userId) return;
    void supabase
      .from('enrollments')
      .select('classroom:classrooms(id, name)')
      .eq('student_id', userId)
      .then(({ data }) => {
        const list: ClassroomOption[] = [];
        for (const row of data ?? []) {
          const cls = row.classroom as unknown as { id: string; name: string } | null;
          if (cls) list.push(cls);
        }
        setClassrooms(list);
      });
  }, [userId]);

  useEffect(() => {
    if (source !== 'saved' || !userId) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ limit: '50', noCount: '1' });
    if (classroomId) query.set('classroomId', classroomId);
    authFetch(`/api/words?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Không tải được bộ từ');
        const payload: unknown = await response.json();
        if (!payload || typeof payload !== 'object' || !('success' in payload) || !payload.success || !('data' in payload)) {
          throw new Error('Dữ liệu chưa sẵn sàng');
        }
        if (!controller.signal.aborted) setWordLoad({ key: loadKey, words: cleanGameWords(payload.data), error: '' });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setWordLoad({ key: loadKey, words: [], error: 'Chưa tải được từ đã lưu. Thử lại hoặc chọn bộ từ chủ đề nhé.' });
        }
      });
    return () => controller.abort();
  }, [source, userId, classroomId, loadKey]);

  const recordScore = useCallback(
    (mode: GameMode, score: number) => {
      try {
        const current = parseGameRecords(localStorage.getItem(recordKey));
        const next = { ...current, [mode]: Math.max(current[mode] ?? 0, score) };
        localStorage.setItem(recordKey, JSON.stringify(next));
        window.dispatchEvent(new Event('lingopro-game-record'));
      } catch {
        setStorageError(true);
      }
    },
    [recordKey],
  );

  const launchSoloGame = async (mode: GameMode, availableWords: GameWord[]) => {
    trackFeatureEvent({
      feature: 'games',
      eventType: 'start',
      mode,
      meta: { difficulty, source },
    });
    let serverSessionId: string | null = null;
    if (userId) {
      try {
        const res = await authFetch('/api/arena/session/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, difficulty }),
        });
        const data = await res.json();
        if (data?.success && data.sessionId) {
          serverSessionId = data.sessionId;
        }
      } catch {
        // non-fatal
      }
    }
    setSession({ mode, words: availableWords, serverSessionId });
  };

  const serverSessionId = session?.serverSessionId ?? 'direct';
  const handleFinishSoloSession = useCallback(
    async (report: SessionFinishReport): Promise<SettledArenaResult | null> => {
      trackFeatureEvent({
        feature: 'games',
        eventType: 'complete',
        mode: report.mode,
        meta: {
          difficulty: report.difficulty,
          rawScore: report.rawScore,
          accuracy: report.accuracy,
        },
      });
      if (!userId) return null;
      try {
        const res = await authFetch('/api/arena/session/finish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: serverSessionId,
            mode: report.mode as ArenaGameMode,
            difficulty: report.difficulty,
            rawScore: report.rawScore,
            accuracy: report.accuracy,
            bestCombo: report.bestCombo,
            durationMs: report.durationMs,
            attempts: report.attempts,
          }),
        });
        const json = await res.json();
        if (json?.success && json.breakdown) {
          if (json.profile) setArenaProfile(json.profile);
          if (json.rankTier) setRankTier(json.rankTier);
          if (typeof json.dailyGamesUsed === 'number') setTodayGames(json.dailyGamesUsed);
          return {
            breakdown: json.breakdown,
            rankTier: json.rankTier,
            dailyGamesUsed: json.dailyGamesUsed,
          };
        }
      } catch {
        // non-fatal
      }
      return null;
    },
    [userId, serverSessionId],
  );

  const pool = source === 'saved' ? (userId ? savedWords : []) : GAME_TOPICS[source].words;
  const diffCfg = getDifficultyConfig(difficulty);

  if (session) {
    return (
      <StudentShell title="Đấu Trường & Sân Chơi LingoPro" requireAuth={false}>
        <div className="mx-auto max-w-5xl px-2 pb-24 pt-3 sm:px-4">
          {SPECIAL_SOLO_MODES.has(session.mode) ? (
            <SoloSpecialGameSession
              mode={session.mode as 'wordcrush_solo' | 'word_chain' | 'synonym_clash' | 'audio_blitz'}
              tier={difficulty}
              onExit={() => setSession(null)}
              onRecord={recordScore}
              onFinishSession={handleFinishSoloSession}
            />
          ) : (
            <EnglishGameSession
              mode={session.mode}
              words={session.words}
              tier={difficulty}
              useCustomWordsOnly={source === 'saved'}
              onExit={() => setSession(null)}
              onRecord={recordScore}
              onFinishSession={handleFinishSoloSession}
            />
          )}
        </div>
      </StudentShell>
    );
  }

  return (
    <StudentShell title="Đấu Trường & Sân Chơi LingoPro" requireAuth={false}>
      <div className="mx-auto max-w-5xl min-w-0 space-y-5 overflow-x-hidden px-2 pb-24 pt-3 text-slate-900 sm:px-4 dark:text-slate-100">
        {storageError && (
          <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Trình duyệt chưa lưu được kỷ lục cục bộ. Bạn vẫn có thể tiếp tục chơi bình thường.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/practice"
            onClick={(e) => {
              if (student) {
                e.preventDefault();
                student.openActionModal('practice');
              }
            }}
            className="inline-flex items-center gap-1.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition"
          >
            <ChevronLeft size={16} /> Quay lại Sử dụng từ & Luyện tập
          </Link>
          <Link href="/student/leaderboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 hover:underline dark:text-amber-400">
            <Trophy size={14} /> Mở trang BXH toàn màn hình
          </Link>
        </div>

        {/* Hero & Arena Player Status */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-5 text-white shadow-xl sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-mono font-bold text-indigo-300">
                <Gamepad2 size={14} /> LINGOPRO ARENA · 10 TRÒ CHƠI · 5 TẦNG ĐỘ KHÓ · BXH ONLINE
              </div>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                Sân Chơi Đa Dạng & Đấu Trường WordCrush
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                Hai chế độ rõ ràng: <strong>Tự luyện 1 mình (10 trò chơi)</strong> và <strong>Đấu đối kháng WordCrush VS (Người hoặc Bot 5 cấp)</strong>. Điểm số tính công bằng theo độ khó A1→C2, độ chính xác và cơ chế chống cày cuốc.
              </p>
            </div>

            {/* Player Arena Card */}
            <div className="w-full rounded-2xl border border-white/15 bg-white/5 p-4 backdrop-blur sm:w-72">
              {userId && arenaProfile && rankTier ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-black ${rankTier.badgeClass}`}>
                      {rankTier.emoji} {rankTier.name}
                    </span>
                    <span className="font-mono text-sm font-black text-amber-300">
                      {arenaProfile.mmr} MMR
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
                    <div className="rounded-lg bg-white/5 p-1.5">
                      <div className="text-xs font-black text-emerald-300">{arenaProfile.pvpWins}T–{arenaProfile.pvpLosses}B</div>
                      <div className="text-[10px] text-slate-400">PvP</div>
                    </div>
                    <div className="rounded-lg bg-white/5 p-1.5">
                      <div className="text-xs font-black text-indigo-300">{arenaProfile.totalArenaPoints}</div>
                      <div className="text-[10px] text-slate-400">Tổng AP</div>
                    </div>
                    <div className="rounded-lg bg-white/5 p-1.5">
                      <div className="text-xs font-black text-amber-300">{Math.round(fatigueMult * 100)}%</div>
                      <div className="text-[10px] text-slate-400">Hiệu suất</div>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Hôm nay đã chơi {todayGames} ván ({todayGames < 10 ? `còn ${10 - todayGames} ván 100% AP` : 'đang giảm dần chống cày'}).
                  </p>
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <p className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Shield size={14} /> Chế độ Khách (Xem & Chơi thử)
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    Bạn có thể chơi thử cả 10 trò và đấu WordCrush với Bot ngay. Đăng nhập để lưu điểm BXH Ngày/Tuần/Tháng/Quý/Năm!
                  </p>
                  <Link href="/auth" className="inline-block rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-500">
                    Đăng nhập ngay
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Primary Mode Switcher Tabs */}
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-black/30 p-1.5">
            {[
              { id: 'pvp' as const, label: '⚔️ Đối kháng PvP', sub: 'WordCrush VS' },
              { id: 'solo' as const, label: '🎯 Tự luyện 1 mình', sub: '10 trò chơi' },
              { id: 'leaderboard' as const, label: '🏆 BXH Online', sub: 'Ngày → Năm' },
            ].map((tab) => {
              const active = mainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMainTab(tab.id)}
                  className={`rounded-xl px-2.5 py-2.5 text-center transition ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-black sm:text-sm">{tab.label}</div>
                  <div className="text-[10px] opacity-75">{tab.sub}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* TAB 1: WordCrush PvP Arena */}
        {mainTab === 'pvp' && (
          <WordCrushPvPArena
            profile={arenaProfile}
            isAuthenticated={Boolean(userId)}
            selectedDifficulty={difficulty}
            onSelectDifficulty={setDifficulty}
            onMatchSettled={() => void refreshArenaProfile()}
            onOpenLeaderboard={() => setMainTab('leaderboard')}
          />
        )}

        {/* TAB 2: Solo 10 Games + 5-Tier Difficulty */}
        {mainTab === 'solo' && (
          <div className="space-y-5">
            {/* 5-Tier Difficulty Selector */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-amber-500" /> Chọn Độ Khó 5 Tầng (Ảnh hưởng trực tiếp cơ chế & Điểm BXH)
                </h2>
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  Đang chọn: {diffCfg.emoji} Tầng {difficulty} (×{diffCfg.apMultiplier} AP)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {ALL_DIFFICULTY_TIERS.map((cfg) => {
                  const active = difficulty === cfg.tier;
                  return (
                    <button
                      key={cfg.tier}
                      type="button"
                      onClick={() => setDifficulty(cfg.tier)}
                      aria-pressed={active}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/25 dark:border-indigo-500 dark:bg-indigo-950/40'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-lg">{cfg.emoji}</span>
                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-700 dark:text-amber-300">
                          ×{cfg.apMultiplier}
                        </span>
                      </div>
                      <span className="mt-1.5 text-xs font-black text-slate-900 dark:text-white">
                        {cfg.tier}. {cfg.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{cfg.cefr}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                <strong>Cơ chế Tầng {difficulty}:</strong> {diffCfg.description}
              </p>
            </section>

            {/* Word Corpus Selector */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900" aria-labelledby="word-source-title">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="word-source-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">Kho Từ Vựng Luyện Tập</h2>
                <span className="text-xs font-mono text-slate-500">Tầng 3–5 tự động mở rộng kho 450+ từ chuẩn CEFR & ETS</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {([...Object.keys(GAME_TOPICS), 'saved'] as Source[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => setSource(key)}
                    aria-pressed={source === key}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      source === key
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {key === 'saved' ? '📚 Từ đã lưu cá nhân' : `${GAME_TOPICS[key].emoji} ${GAME_TOPICS[key].title}`}
                  </button>
                ))}
              </div>
              {source === 'saved' && (
                <div className="mt-2.5 text-xs text-slate-500">
                  {!userId ? (
                    <Link href="/auth" className="font-semibold text-indigo-600 underline">Đăng nhập để luyện với kho từ FSRS cá nhân</Link>
                  ) : loading ? (
                    <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tải...</span>
                  ) : loadError ? (
                    <span>{loadError} <button onClick={() => setReload((v) => v + 1)} className="font-bold text-indigo-600 underline">Thử lại</button></span>
                  ) : (
                    <span>Đã tải {savedWords.length} từ cá nhân hợp lệ.</span>
                  )}
                </div>
              )}
            </section>

            {/* Category Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                <Target className="h-4 w-4 text-indigo-500" /> 10 Trò Chơi Tự Luyện
              </h2>
              <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-800">
                {[
                  ['all', 'Tất cả (10)'],
                  ['wordcrush', 'WordCrush'],
                  ['vocab', 'Từ vựng & Chuỗi'],
                  ['audio_syn', 'Nghe & Đồng nghĩa'],
                  ['grammar', 'Bẫy Ngữ pháp'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setCategory(id)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition ${
                      category === id
                        ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-indigo-200'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 10 Game Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {GAME_MODES.filter((g) => category === 'all' || g.category === category).map((game) => {
                const available = playableWords(game.id, pool);
                const isCustomEmpty = source === 'saved' && !SPECIAL_SOLO_MODES.has(game.id) && game.category === 'vocab' && available.length < 4 && (loading || Boolean(loadError));
                return (
                  <article
                    key={game.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-2xl text-white shadow-sm ${game.color}`}>
                          {game.emoji}
                        </div>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-mono font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {game.label}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-black text-slate-900 dark:text-white">{game.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{game.description}</p>
                    </div>

                    <div className="mt-5">
                      <div className="mb-3 flex items-center justify-between text-xs font-mono">
                        <span className="flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                          <Trophy size={13} /> Kỷ lục: <strong className="tabular-nums">{records[game.id] ?? 0}</strong>
                        </span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          ×{diffCfg.apMultiplier} AP
                        </span>
                      </div>
                      <button
                        disabled={isCustomEmpty}
                        onClick={() => void launchSoloGame(game.id, available)}
                        className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-600 disabled:opacity-40 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                      >
                        <span>Chơi Tầng {difficulty} ({diffCfg.name})</span>
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: Online Leaderboard */}
        {mainTab === 'leaderboard' && (
          <ArenaLeaderboardPanel
            classrooms={classrooms}
            defaultPeriod="week"
            onStartDuel={() => setMainTab('pvp')}
          />
        )}
      </div>
    </StudentShell>
  );
}
