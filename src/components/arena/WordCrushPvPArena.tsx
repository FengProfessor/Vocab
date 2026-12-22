'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Bot,
  Crown,
  Flag,
  Flame,
  Loader2,
  Radar,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { trackFeatureEvent } from '@/lib/feature-analytics';
import { ALL_DIFFICULTY_TIERS, getDifficultyConfig } from '@/lib/arena/difficulty-engine';
import { computePvPOutcome, getRankTier } from '@/lib/arena/scoring';
import { playDefeat, playOpponentAttack, playTick, playVictory } from '@/lib/arena/sound-fx';
import type { ArenaProfile, DifficultyTier, PvPMatchState } from '@/lib/arena/types';
import { BOT_ROSTER, getBotForTier, simulateBotProgress } from '@/lib/arena/wordcrush-engine';
import { WordCrushBoard } from './WordCrushBoard';

interface WordCrushPvPArenaProps {
  profile: ArenaProfile | null;
  isAuthenticated: boolean;
  selectedDifficulty: DifficultyTier;
  onSelectDifficulty: (tier: DifficultyTier) => void;
  onMatchSettled?: () => void;
  onOpenLeaderboard?: () => void;
}

type ArenaPhase = 'lobby' | 'searching' | 'playing' | 'result';

export function WordCrushPvPArena({
  profile,
  isAuthenticated,
  selectedDifficulty,
  onSelectDifficulty,
  onMatchSettled,
  onOpenLeaderboard,
}: WordCrushPvPArenaProps) {
  const [phase, setPhase] = useState<ArenaPhase>('lobby');
  const [searchSec, setSearchSec] = useState(0);
  const [match, setMatch] = useState<PvPMatchState | null>(null);
  const [isGuestDemo, setIsGuestDemo] = useState(false);
  const [myLiveStats, setMyLiveStats] = useState({ score: 0, wordsCrushed: 0, bestCombo: 0, accuracy: 100 });
  const [forfeitConfirm, setForfeitConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedBotTier, setSelectedBotTier] = useState<DifficultyTier>(selectedDifficulty);
  const [eventToast, setEventToast] = useState<string | null>(null);

  const myStatsRef = useRef(myLiveStats);
  useEffect(() => {
    myStatsRef.current = myLiveStats;
  }, [myLiveStats]);
  const finishSentRef = useRef(false);
  const lastBotEventRef = useRef<string | null>(null);

  useEffect(() => {
    setSelectedBotTier(selectedDifficulty);
  }, [selectedDifficulty]);

  const diffCfg = getDifficultyConfig(selectedDifficulty);
  const myMmr = profile?.mmr ?? 1000;
  const myRd = profile?.rd ?? 200;
  const previewBot = getBotForTier(selectedBotTier);

  // Preview estimated Win / Loss stakes for transparency
  const previewWin = computePvPOutcome({
    difficulty: selectedDifficulty,
    myScore: 950,
    oppScore: 700,
    myMmr,
    myRd,
    oppMmr: previewBot.mmr,
    oppIsBot: true,
    forfeited: false,
  });
  const previewLoss = computePvPOutcome({
    difficulty: selectedDifficulty,
    myScore: 600,
    oppScore: 950,
    myMmr,
    myRd,
    oppMmr: previewBot.mmr,
    oppIsBot: true,
    forfeited: false,
  });

  const enterPlayingMatch = useCallback((m: PvPMatchState, guestDemo = false) => {
    finishSentRef.current = false;
    lastBotEventRef.current = null;
    setIsGuestDemo(guestDemo);
    setMyLiveStats({ score: 0, wordsCrushed: 0, bestCombo: 0, accuracy: 100 });
    setForfeitConfirm(false);
    setEventToast(null);
    setMatch(m);
    setPhase('playing');
    trackFeatureEvent({
      feature: 'games',
      eventType: 'start',
      mode: 'wordcrush_pvp',
      meta: { difficulty: m.difficulty, guestDemo, vsBot: m.player2.isBot },
    });
  }, []);

  const startGuestBotMatch = useCallback(
    (botTier: DifficultyTier) => {
      const bot = getBotForTier(botTier);
      const now = Date.now();
      const durationSec = getDifficultyConfig(selectedDifficulty).wordCrushGrid.durationSec;
      const demoMatch: PvPMatchState = {
        id: `demo-${now}`,
        difficulty: selectedDifficulty,
        boardSeed: Math.floor(100_000 + Math.random() * 899_999),
        durationSec,
        status: 'active',
        winnerSide: null,
        startedAt: new Date(now).toISOString(),
        endsAt: new Date(now + durationSec * 1000).toISOString(),
        remainingSec: durationSec,
        player1: {
          userId: 'guest',
          name: 'Bạn (Thử nghiệm)',
          mmr: 1000,
          rankTier: getRankTier(1000),
          isBot: false,
          score: 0,
          wordsCrushed: 0,
          bestCombo: 0,
          accuracy: 100,
          done: false,
          forfeited: false,
          apDelta: 0,
          mmrDelta: 0,
        },
        player2: {
          userId: bot.id,
          name: `${bot.avatarEmoji} ${bot.name}`,
          mmr: bot.mmr,
          rankTier: getRankTier(bot.mmr),
          isBot: true,
          botId: bot.id,
          botTier: bot.tier,
          avatarEmoji: bot.avatarEmoji,
          score: 0,
          wordsCrushed: 0,
          bestCombo: 0,
          accuracy: Math.round(bot.accuracy * 100),
          done: false,
          forfeited: false,
          apDelta: 0,
          mmrDelta: 0,
        },
        mySide: 'p1',
      };
      enterPlayingMatch(demoMatch, true);
    },
    [enterPlayingMatch, selectedDifficulty],
  );

  const startOnlineSearch = async (preferBot: boolean, botTier?: DifficultyTier) => {
    setErrorMsg('');
    if (!isAuthenticated) {
      startGuestBotMatch(botTier ?? selectedDifficulty);
      return;
    }

    if (preferBot) {
      try {
        const res = await authFetch('/api/arena/pvp/matchmake', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            difficulty: selectedDifficulty,
            preferBot: true,
            botTier: botTier ?? selectedBotTier,
          }),
        });
        const data = await res.json();
        if (res.status === 401) {
          startGuestBotMatch(botTier ?? selectedBotTier);
          return;
        }
        if (data.success && data.match) {
          enterPlayingMatch(data.match, false);
          return;
        }
        setErrorMsg(data.error || 'Không tạo được trận đấu Bot.');
      } catch {
        setErrorMsg('Lỗi kết nối khi tạo trận đấu.');
      }
      return;
    }

    setSearchSec(0);
    setPhase('searching');
  };

  // Matchmaking polling while searching for real opponent (auto fallback to Bot after 8s)
  useEffect(() => {
    if (phase !== 'searching') return;
    let cancelled = false;
    const started = Date.now();

    const poll = async () => {
      const elapsedMs = Date.now() - started;
      setSearchSec(Math.floor(elapsedMs / 1000));
      try {
        const res = await authFetch('/api/arena/pvp/matchmake', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            difficulty: selectedDifficulty,
            preferBot: elapsedMs >= 7500,
            botTier: selectedDifficulty,
            elapsedWaitMs: elapsedMs,
          }),
        });
        if (cancelled) return;
        if (res.status === 401) {
          startGuestBotMatch(selectedDifficulty);
          return;
        }
        const data = await res.json();
        if (data.status === 'matched' && data.match) {
          enterPlayingMatch(data.match, false);
        }
      } catch {
        // retry on next tick
      }
    };

    void poll();
    const id = window.setInterval(poll, 1600);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [phase, selectedDifficulty, enterPlayingMatch, startGuestBotMatch]);

  const cancelSearch = async () => {
    setPhase('lobby');
    if (isAuthenticated) {
      void authFetch('/api/arena/pvp/matchmake', { method: 'DELETE' }).catch(() => {});
    }
  };

  const settleMatch = useCallback(
    async (action: 'finish' | 'forfeit') => {
      if (!match || finishSentRef.current) return;
      finishSentRef.current = true;
      const s = myStatsRef.current;

      if (isGuestDemo) {
        const bot = getBotForTier(match.player2.botTier ?? match.difficulty);
        const elapsedSec = Math.max(1, (Date.now() - new Date(match.startedAt).getTime()) / 1000);
        const sim = simulateBotProgress(bot, match.boardSeed, Math.min(elapsedSec, match.durationSec), match.durationSec);
        const outcome = computePvPOutcome({
          difficulty: match.difficulty,
          myScore: s.score,
          oppScore: sim.score,
          myMmr: 1000,
          myRd: 200,
          oppMmr: bot.mmr,
          oppIsBot: true,
          forfeited: action === 'forfeit',
        });
        const finalMatch: PvPMatchState = {
          ...match,
          status: 'finished',
          remainingSec: 0,
          winnerSide: outcome.outcome === 'win' ? 'p1' : outcome.outcome === 'loss' ? 'p2' : 'draw',
          player1: {
            ...match.player1,
            score: s.score,
            wordsCrushed: s.wordsCrushed,
            bestCombo: s.bestCombo,
            accuracy: s.accuracy,
            done: true,
            forfeited: action === 'forfeit',
            apDelta: outcome.breakdown.finalArenaPoints,
            mmrDelta: outcome.breakdown.mmrDelta,
          },
          player2: {
            ...match.player2,
            score: sim.score,
            wordsCrushed: sim.wordsCrushed,
            bestCombo: sim.bestCombo,
            accuracy: sim.accuracy,
            done: true,
          },
          myBreakdown: outcome.breakdown,
        };
        setMatch(finalMatch);
        setPhase('result');
        if (action === 'finish') {
          trackFeatureEvent({
            feature: 'games',
            eventType: 'complete',
            mode: 'wordcrush_pvp',
            meta: { difficulty: match.difficulty, guestDemo: true, score: s.score, wordsCrushed: s.wordsCrushed },
          });
        }
        if (outcome.outcome === 'win') {
          playVictory();
          void confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
        } else if (outcome.outcome === 'loss') {
          playDefeat();
        }
        return;
      }

      try {
        const res = await authFetch(`/api/arena/pvp/match/${match.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            score: s.score,
            wordsCrushed: s.wordsCrushed,
            bestCombo: s.bestCombo,
            accuracy: s.accuracy,
          }),
        });
        const data = await res.json();
        if (data.success && data.match) {
          const updated: PvPMatchState = data.match;
          setMatch(updated);
          setPhase('result');
          onMatchSettled?.();
          if (action === 'finish') {
            trackFeatureEvent({
              feature: 'games',
              eventType: 'complete',
              mode: 'wordcrush_pvp',
              meta: { difficulty: match.difficulty, guestDemo: false, score: s.score, wordsCrushed: s.wordsCrushed },
            });
          }
          const iWon = updated.winnerSide === updated.mySide;
          const iLost = updated.winnerSide !== null && updated.winnerSide !== 'draw' && !iWon;
          if (iWon) {
            playVictory();
            void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
          } else if (iLost) {
            playDefeat();
          }
        }
      } catch {
        setErrorMsg('Không thể chốt kết quả trận đấu.');
      }
    },
    [isGuestDemo, match, onMatchSettled],
  );

  // Live match timer + opponent sync (every 1.5s)
  useEffect(() => {
    if (phase !== 'playing' || !match) return;

    const tickTimer = window.setInterval(() => {
      const elapsedSec = (Date.now() - new Date(match.startedAt).getTime()) / 1000;
      const rem = Math.max(0, Math.ceil(match.durationSec - elapsedSec));

      if (rem <= 5 && rem > 0) playTick();

      if (isGuestDemo || match.player2.isBot) {
        const bot = getBotForTier(match.player2.botTier ?? match.difficulty);
        const sim = simulateBotProgress(bot, match.boardSeed, elapsedSec, match.durationSec);
        if (sim.latestEvent && sim.latestEvent !== lastBotEventRef.current) {
          lastBotEventRef.current = sim.latestEvent;
          setEventToast(sim.latestEvent);
          playOpponentAttack();
        }
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                remainingSec: rem,
                player2: {
                  ...prev.player2,
                  score: sim.score,
                  wordsCrushed: sim.wordsCrushed,
                  bestCombo: sim.bestCombo,
                  accuracy: sim.accuracy,
                },
              }
            : prev,
        );
      } else {
        setMatch((prev) => (prev ? { ...prev, remainingSec: rem } : prev));
      }

      if (rem <= 0 && !finishSentRef.current) {
        void settleMatch('finish');
      }
    }, 1000);

    // Sync progress to server every 2.5s for authenticated matches
    const syncTimer = !isGuestDemo
      ? window.setInterval(async () => {
          if (finishSentRef.current) return;
          const s = myStatsRef.current;
          try {
            const res = await authFetch(`/api/arena/pvp/match/${match.id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'progress',
                score: s.score,
                wordsCrushed: s.wordsCrushed,
                bestCombo: s.bestCombo,
                accuracy: s.accuracy,
              }),
            });
            const data = await res.json();
            if (data.success && data.match) {
              const srv: PvPMatchState = data.match;
              setMatch(srv);
              if (srv.status === 'finished') {
                finishSentRef.current = true;
                setPhase('result');
                onMatchSettled?.();
              }
            }
          } catch {
            // non-fatal sync error
          }
        }, 2500)
      : null;

    return () => {
      window.clearInterval(tickTimer);
      if (syncTimer) window.clearInterval(syncTimer);
    };
  }, [phase, match?.id, match?.startedAt, match?.durationSec, isGuestDemo, settleMatch, onMatchSettled]);

  // ─── LOBBY ──────────────────────────────────────────────────────────────────
  if (phase === 'lobby') {
    return (
      <div className="space-y-5">
        {/* PvP Arena Hero */}
        <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 p-5 text-white shadow-xl sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
                <Swords className="h-3.5 w-3.5" /> ĐẤU TRƯỜNG WORDCRUSH 1VS1 (NGƯỜI HOẶC BOT 5 CẤP)
              </div>
              <h2 className="mt-3 text-xl font-black tracking-tight sm:text-2xl">
                So Tài Xếp Chữ Cùng Bảng Đấu — Thắng Cộng Điểm, Thua Trừ Điểm!
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                Hai đối thủ thi đấu trên <strong>cùng một bảng chữ cái đồng bộ (Seed)</strong> trong {diffCfg.wordCrushGrid.durationSec} giây. Nếu sau 8 giây chưa có người chơi trực tuyến phù hợp, hệ thống sẽ ghép ngay với <strong>Bot AI chuẩn hóa</strong> để bạn không phải chờ đợi.
              </p>
            </div>

            {/* Stakes Preview Box */}
            <div className="w-full rounded-xl border border-white/15 bg-white/5 p-3.5 backdrop-blur sm:w-64">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Cược Điểm Hạng (Tầng {selectedDifficulty})
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 p-2">
                  <div className="font-mono text-sm font-black text-emerald-300">
                    +{previewWin.breakdown.finalArenaPoints} AP
                  </div>
                  <div className="text-[10px] text-emerald-200">+{previewWin.breakdown.mmrDelta} MMR khi thắng</div>
                </div>
                <div className="rounded-lg border border-rose-400/30 bg-rose-500/15 p-2">
                  <div className="font-mono text-sm font-black text-rose-300">
                    {previewLoss.breakdown.finalArenaPoints} AP
                  </div>
                  <div className="text-[10px] text-rose-200">{previewLoss.breakdown.mmrDelta} MMR khi thua</div>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                *Đấu Người thật nhận 100% AP · Đấu Bot nhận 85% AP · Bỏ trận phạt 1.25×.
              </p>
            </div>
          </div>

          {!isAuthenticated && (
            <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              Bạn đang ở chế độ Khách — vẫn có thể đấu thử ngay với Bot AI 5 cấp! Đăng nhập để đấu Online với người chơi khác và lưu điểm BXH.
            </div>
          )}

          {errorMsg && (
            <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Action CTA Buttons */}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void startOnlineSearch(false)}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.99]"
            >
              <Users className="h-4 w-4" />
              <span>Tìm Đối Thủ Online (Tầng {selectedDifficulty})</span>
            </button>
            <button
              type="button"
              onClick={() => void startOnlineSearch(true, selectedBotTier)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/25 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500/40"
            >
              <Bot className="h-4 w-4" />
              <span>Đấu Ngay Với {previewBot.avatarEmoji} {previewBot.name}</span>
            </button>
          </div>
        </div>

        {/* Difficulty Tiers & Bot Roster Selector */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              1. Chọn Tầng Độ Khó Bảng Đấu (1–5)
            </h3>
            <div className="space-y-2">
              {ALL_DIFFICULTY_TIERS.map((cfg) => {
                const active = selectedDifficulty === cfg.tier;
                return (
                  <button
                    key={cfg.tier}
                    type="button"
                    onClick={() => onSelectDifficulty(cfg.tier)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-500/20 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{cfg.emoji}</span>
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          Tầng {cfg.tier}: {cfg.name} ({cfg.cefr})
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Lưới {cfg.wordCrushGrid.rows}×{cfg.wordCrushGrid.cols} · {cfg.wordCrushGrid.allowDiagonal ? '8 hướng' : '4 hướng'}
                        {cfg.wordCrushGrid.iceCount > 0 ? ' · ❄️ Băng' : ''}
                        {cfg.wordCrushGrid.bombCount > 0 ? ' · 💣 Bom' : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-amber-500/15 px-2 py-1 font-mono text-xs font-black text-amber-700 dark:text-amber-300">
                      ×{cfg.apMultiplier} AP
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              2. Chọn Cấp Độ Bot AI (Nếu Đấu Tập Hoặc Dự Phòng)
            </h3>
            <div className="space-y-2">
              {([1, 2, 3, 4, 5] as DifficultyTier[]).map((t) => {
                const bot = BOT_ROSTER[t];
                const active = selectedBotTier === t;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => setSelectedBotTier(t)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-fuchsia-500 bg-fuchsia-50/70 ring-2 ring-fuchsia-500/20 dark:border-fuchsia-500 dark:bg-fuchsia-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-lg">
                        {bot.avatarEmoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {bot.name} · <span className="text-indigo-600 dark:text-indigo-400">{bot.title}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{bot.tagline}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="text-xs font-black text-slate-800 dark:text-slate-200">{bot.mmr} MMR</div>
                      <div className="text-[10px] text-slate-400">{bot.wordsPerMinute} từ/phút</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── SEARCHING RADAR ────────────────────────────────────────────────────────
  if (phase === 'searching') {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-indigo-500/30 bg-slate-950 p-8 text-center text-white shadow-2xl">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-indigo-400/50 bg-indigo-500/20">
          <Radar className="h-10 w-10 animate-spin text-indigo-300" />
        </div>
        <h3 className="mt-5 text-lg font-black">Đang tìm đối thủ Tầng {selectedDifficulty} ({diffCfg.name})...</h3>
        <p className="mt-1.5 text-xs text-slate-300">
          Đã chờ {searchSec}s · Tự động ghép với Bot {diffCfg.emoji} cùng đẳng cấp sau 8s nếu chưa có người online.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void startOnlineSearch(true, selectedDifficulty)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
          >
            <Bot className="h-4 w-4" /> Đấu Bot ngay lập tức
          </button>
          <button
            type="button"
            onClick={() => void cancelSearch()}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
          >
            Hủy tìm trận
          </button>
        </div>
      </div>
    );
  }

  // ─── ACTIVE DUEL ────────────────────────────────────────────────────────────
  if (phase === 'playing' && match) {
    const me = match.mySide === 'p1' ? match.player1 : match.player2;
    const opp = match.mySide === 'p1' ? match.player2 : match.player1;
    const totalScore = Math.max(1, myLiveStats.score + opp.score);
    const myPct = Math.max(15, Math.min(85, Math.round((myLiveStats.score / totalScore) * 100)));

    return (
      <div className="mx-auto max-w-3xl space-y-3">
        {/* Dual-Player Battle HUD */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 p-3.5 text-white shadow-xl">
          <div className="flex items-center justify-between gap-2">
            {/* Player (Me) */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-black">
                  BẠN
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-black">{me.name}</p>
                  <p className="text-[10px] text-indigo-300">{me.rankTier.emoji} {me.mmr} MMR</p>
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono">
                <span className="text-xl font-black text-emerald-400">{myLiveStats.score}</span>
                <span className="text-[10px] text-slate-400">{myLiveStats.wordsCrushed} từ</span>
              </div>
            </div>

            {/* Center Timer + Forfeit */}
            <div className="flex flex-col items-center shrink-0 px-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {diffCfg.emoji} Tầng {match.difficulty}
              </span>
              <div className={`mt-0.5 rounded-xl px-3 py-1 font-mono text-lg font-black ${
                match.remainingSec <= 12 ? 'bg-rose-600 text-white animate-pulse' : 'bg-white/10 text-white'
              }`}>
                {match.remainingSec}s
              </div>
              <button
                type="button"
                onClick={() => setForfeitConfirm(true)}
                className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-rose-300"
              >
                <Flag className="h-3 w-3" /> Đầu hàng
              </button>
            </div>

            {/* Opponent */}
            <div className="min-w-0 flex-1 text-right">
              <div className="flex items-center justify-end gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-black">{opp.name}</p>
                  <p className="text-[10px] text-rose-300">{opp.rankTier.emoji} {opp.mmr} MMR</p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600/80 text-base font-black">
                  {opp.isBot ? opp.avatarEmoji || '🤖' : '⚔️'}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-end gap-2 font-mono">
                <span className="text-[10px] text-slate-400">{opp.wordsCrushed} từ</span>
                <span className="text-xl font-black text-rose-400">{opp.score}</span>
              </div>
            </div>
          </div>

          {/* Tug of War Progress Bar */}
          <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-rose-500/60">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${myPct}%` }}
            />
          </div>

          {eventToast && (
            <div className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
              <Zap className="h-3.5 w-3.5 text-amber-300" /> {eventToast}
            </div>
          )}
        </div>

        {forfeitConfirm && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-rose-500" /> Rời trận giữa chừng sẽ bị xử thua và chịu phạt 1.25× điểm trừ!
            </p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => setForfeitConfirm(false)}
                className="rounded-lg bg-white px-3 py-1.5 font-bold text-slate-800 border border-slate-300"
              >
                Tiếp tục chiến đấu
              </button>
              <button
                type="button"
                onClick={() => void settleMatch('forfeit')}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
              >
                Xác nhận bỏ trận
              </button>
            </div>
          </div>
        )}

        <WordCrushBoard
          seed={match.boardSeed}
          tier={match.difficulty}
          onScoreChange={(s) =>
            setMyLiveStats({
              score: s.score,
              wordsCrushed: s.wordsCrushed,
              bestCombo: s.bestCombo,
              accuracy: s.accuracy,
            })
          }
          onGameOver={() => void settleMatch('finish')}
        />
      </div>
    );
  }

  // ─── RESULT SCREEN ──────────────────────────────────────────────────────────
  if (phase === 'result' && match) {
    const me = match.mySide === 'p1' ? match.player1 : match.player2;
    const opp = match.mySide === 'p1' ? match.player2 : match.player1;
    const iWon = match.winnerSide === match.mySide;
    const isDraw = match.winnerSide === 'draw';

    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
          iWon
            ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
            : isDraw
              ? 'bg-indigo-100 text-indigo-600'
              : 'bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
        }`}>
          {iWon ? <Crown className="h-9 w-9" /> : <Trophy className="h-9 w-9" />}
        </div>

        <div>
          {isGuestDemo && (
            <span className="mb-2 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-bold text-amber-800">
              Chế độ Thử Nghiệm (Chưa lưu BXH)
            </span>
          )}
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">
            {iWon ? '🎉 CHIẾN THẮNG ĐẤU TRƯỜNG!' : isDraw ? '🤝 HÒA ĐIỂM KỊCH TÍNH!' : '💔 THẤT BẠI — ĐỪNG NẢN CHÍ!'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {diffCfg.emoji} Tầng {match.difficulty}: {diffCfg.name} · Đối thủ: {opp.name}
          </p>
        </div>

        {/* AP & MMR Delta */}
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-xl border p-3.5 ${me.apDelta >= 0 ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30' : 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30'}`}>
            <div className={`font-mono text-2xl font-black ${me.apDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {me.apDelta >= 0 ? `+${me.apDelta}` : me.apDelta} AP
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">Biến động Điểm BXH</div>
          </div>
          <div className={`rounded-xl border p-3.5 ${me.mmrDelta >= 0 ? 'border-indigo-200 bg-indigo-50 dark:border-indigo-900/50 dark:bg-indigo-950/30' : 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30'}`}>
            <div className={`font-mono text-2xl font-black ${me.mmrDelta >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {me.mmrDelta >= 0 ? `+${me.mmrDelta}` : me.mmrDelta} MMR
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">Điểm Hạng Elo PvP</div>
          </div>
        </div>

        {/* Head-to-Head Comparison */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/60">
          <div className="grid grid-cols-3 font-bold text-slate-500 pb-2 border-b border-slate-200 dark:border-slate-700">
            <span className="text-left text-indigo-600 dark:text-indigo-400">Bạn ({me.score})</span>
            <span>Chỉ số</span>
            <span className="text-right text-rose-600 dark:text-rose-400">{opp.name.split(' ')[0]} ({opp.score})</span>
          </div>
          <div className="mt-2 space-y-1.5 font-mono">
            <div className="grid grid-cols-3">
              <span className="text-left font-bold">{me.wordsCrushed}</span>
              <span className="text-slate-500">Số từ nghiền</span>
              <span className="text-right font-bold">{opp.wordsCrushed}</span>
            </div>
            <div className="grid grid-cols-3">
              <span className="text-left font-bold">×{me.bestCombo}</span>
              <span className="text-slate-500">Combo cao nhất</span>
              <span className="text-right font-bold">×{opp.bestCombo}</span>
            </div>
            <div className="grid grid-cols-3">
              <span className="text-left font-bold">{me.accuracy}%</span>
              <span className="text-slate-500">Độ chính xác</span>
              <span className="text-right font-bold">{opp.accuracy}%</span>
            </div>
          </div>
        </div>

        {match.myBreakdown && (
          <ul className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-[11px] text-slate-600 space-y-1 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
            {match.myBreakdown.notes.map((n, i) => (
              <li key={i}>• {n}</li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void startOnlineSearch(match.player2.isBot, match.player2.botTier ?? selectedDifficulty)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-black text-white hover:bg-indigo-500"
          >
            <Flame className="h-4 w-4" /> Tái đấu ngay
          </button>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Về sảnh PvP
          </button>
          {onOpenLeaderboard && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-300"
            >
              <Trophy className="h-4 w-4" /> Xem BXH Online
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}
