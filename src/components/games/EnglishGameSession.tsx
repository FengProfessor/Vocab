'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, RotateCcw, ShieldAlert, Sparkles, Trophy } from 'lucide-react';
import { GAME_MODES, type GameMode, type GameWord } from '@/data/english-games';
import { getDifficultyConfig, selectTieredDistractors } from '@/lib/arena/difficulty-engine';
import type { ArenaGameMode, DifficultyTier, RankTierInfo, ScoreBreakdown } from '@/lib/arena/types';
import { getWordsForTier } from '@/lib/arena/word-bank';
import { playInvalid, playTick, playWordCrush } from '@/lib/arena/sound-fx';
import { EMPTY_GAME_RESULT, makeGameRounds, normalizeGameAnswer, scoreGameAnswer, shuffleGame, type GameResult, type GameRound } from '@/lib/english-games';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';
import { InteractiveClozeText } from '@/components/vocab';

const button = 'min-h-[44px] rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-40 dark:hover:bg-slate-800';

export interface SessionFinishReport {
  mode: ArenaGameMode;
  difficulty: DifficultyTier;
  rawScore: number;
  accuracy: number;
  bestCombo: number;
  durationMs: number;
  attempts: number;
}

export interface SettledArenaResult {
  breakdown: ScoreBreakdown;
  rankTier?: RankTierInfo;
  dailyGamesUsed?: number;
}

interface Props {
  mode: GameMode;
  words: GameWord[];
  tier?: DifficultyTier;
  useCustomWordsOnly?: boolean;
  onExit: () => void;
  onRecord: (mode: GameMode, score: number) => void;
  onFinishSession?: (report: SessionFinishReport) => Promise<SettledArenaResult | null>;
}

export function EnglishGameSession({
  mode,
  words,
  tier = 2,
  useCustomWordsOnly = false,
  onExit,
  onRecord,
  onFinishSession,
}: Props) {
  const meta = GAME_MODES.find((item) => item.id === mode)!;
  const diffCfg = getDifficultyConfig(tier);
  const [rounds, setRounds] = useState(() => makeGameRounds(mode, words, tier, resolveCustomOnlyFlag(useCustomWordsOnly, words)));

  const memorySetup = useMemo(() => {
    const pairTarget = diffCfg.memoryPairs;
    const pool = useCustomWordsOnly && words.length >= pairTarget
      ? words.map((w) => ({ id: w.id, word: w.word, translation: w.translation, example: w.example }))
      : getWordsForTier(tier, pairTarget + 6).map((w) => ({
          id: w.id,
          word: w.word,
          // Tier 4–5 uses English clues/example snippets to make Memory genuinely academic!
          translation:
            tier >= 4 && w.example
              ? w.example.replace(new RegExp(`\\b${w.word}\\w*\\b`, 'i'), '[____]')
              : w.translation,
          example: w.example,
        }));
    const chosen = shuffleGame(pool).slice(0, pairTarget);
    const deck = shuffleGame(
      chosen.flatMap((w) => [
        { pair: w.id, text: w.word, side: 'en' as const },
        { pair: w.id, text: w.translation, side: 'vi' as const },
      ]),
    );
    return { memoryWords: chosen, deck };
  }, [diffCfg.memoryPairs, tier, useCustomWordsOnly, words]);

  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [result, setResult] = useState<GameResult>({ ...EMPTY_GAME_RESULT });
  const [mistakes, setMistakes] = useState<GameRound[]>([]);
  const [livesLeft, setLivesLeft] = useState<number | null>(diffCfg.lives);
  const [done, setDone] = useState(false);
  const [retry, setRetry] = useState(false);
  const [leavePrompt, setLeavePrompt] = useState(false);
  const [seconds, setSeconds] = useState(diffCfg.baseTimerSec);
  const [questionSecs, setQuestionSecs] = useState(diffCfg.questionTimerSec);
  const [settled, setSettled] = useState<SettledArenaResult | null>(null);
  const [settling, setSettling] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const remaining = useRef(diffCfg.baseTimerSec * 1000);
  const locked = useRef(false);
  const saved = useRef(false);
  const round = rounds[index];
  const memory = mode === 'memory';
  const completed = memory ? matched.length : index + Number(feedback !== null);
  const total = memory ? memorySetup.memoryWords.length : rounds.length;

  // Sprint global timer (scaled by difficulty tier: 90s -> 50s)
  useEffect(() => {
    if (mode !== 'sprint' || done || feedback || leavePrompt || retry) return;
    const started = Date.now();
    const budget = remaining.current;
    const timer = window.setInterval(() => {
      const left = Math.max(0, budget - (Date.now() - started));
      remaining.current = left;
      const nextSec = Math.ceil(left / 1000);
      setSeconds(nextSec);
      if (left <= 5000 && left > 0 && left % 1000 < 120) playTick();
      if (left === 0) {
        locked.current = true;
        setDone(true);
      }
    }, 100);
    return () => {
      remaining.current = Math.max(0, budget - (Date.now() - started));
      window.clearInterval(timer);
    };
  }, [mode, done, feedback, leavePrompt, retry]);

  // Per-question timer on Tier 3–5 for non-sprint/non-memory modes
  useEffect(() => {
    if (mode === 'sprint' || memory || tier < 3 || done || feedback || leavePrompt || retry) return;
    setQuestionSecs(diffCfg.questionTimerSec);
    const id = window.setInterval(() => {
      setQuestionSecs((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          // Auto timeout = wrong answer
          if (!locked.current && round) {
            locked.current = true;
            playInvalid();
            setResult((p) => scoreGameAnswer(p, false));
            setMistakes((p) => [...p, round]);
            setLivesLeft((lv) => {
              const nextLv = lv !== null ? Math.max(0, lv - 1) : null;
              if (nextLv === 0) setDone(true);
              return nextLv;
            });
            setFeedback({ correct: false, text: `⏰ Hết giờ (${diffCfg.questionTimerSec}s)! ${round.explanation}` });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, memory, tier, index, done, feedback, leavePrompt, retry, diffCfg.questionTimerSec, round]);

  useEffect(() => {
    if (done && !retry && !saved.current) {
      saved.current = true;
      onRecord(mode, result.score);
      if (onFinishSession) {
        const accuracy = result.attempts > 0 ? Math.round((result.correct / result.attempts) * 100) : 0;
        const durationMs = Math.max(3000, Date.now() - startedAtRef.current);
        setSettling(true);
        void onFinishSession({
          mode: mode as ArenaGameMode,
          difficulty: tier,
          rawScore: result.score,
          accuracy,
          bestCombo: result.bestCombo,
          durationMs,
          attempts: result.attempts,
        })
          .then((res) => { if (res) setSettled(res); })
          .finally(() => setSettling(false));
      }
    }
  }, [done, retry, mode, result.score, result.attempts, result.correct, result.bestCombo, tier, onRecord, onFinishSession]);

  function answer(value: string, tokenIndex?: number) {
    if (locked.current || done || !round) return;
    locked.current = true;
    if (mode === 'sprint' && !retry && remaining.current <= 0) {
      setDone(true);
      return;
    }
    const correct =
      mode === 'detective'
        ? tokenIndex === round.wrongIndex
        : normalizeGameAnswer(value) === normalizeGameAnswer(round.answer);

    if (correct) playWordCrush(result.combo + 1, false);
    else playInvalid();

    setResult((previous) => scoreGameAnswer(previous, correct));
    if (!correct) {
      setMistakes((previous) => [...previous, round]);
      if (livesLeft !== null) {
        const nextLives = Math.max(0, livesLeft - 1);
        setLivesLeft(nextLives);
        if (nextLives === 0) {
          setFeedback({ correct: false, text: `Hết 3 mạng sinh tử! ${round.explanation}` });
          setTimeout(() => setDone(true), 800);
          return;
        }
      }
    }
    setFeedback({ correct, text: round.explanation });
  }

  function flip(tileIndex: number) {
    if (locked.current || done || flipped.includes(tileIndex) || matched.includes(memorySetup.deck[tileIndex]!.pair)) return;
    const next = [...flipped, tileIndex];
    setFlipped(next);
    if (next.length !== 2) return;
    locked.current = true;
    const first = memorySetup.deck[next[0]!]!;
    const second = memorySetup.deck[next[1]!]!;
    const correct = first.pair === second.pair;
    if (correct) playWordCrush(result.combo + 1, false);
    else playInvalid();

    setResult((previous) => scoreGameAnswer(previous, correct));
    if (correct) {
      setMatched((previous) => [...previous, first.pair]);
      const word = memorySetup.memoryWords.find((w) => w.id === first.pair)!;
      setFeedback({ correct, text: `${word.word} = ${word.translation}.${word.example ? ` ${word.example}` : ''}` });
    } else {
      if (livesLeft !== null) {
        const nextLives = Math.max(0, livesLeft - 1);
        setLivesLeft(nextLives);
        if (nextLives === 0) {
          setFeedback({ correct: false, text: 'Hết 3 mạng sinh tử ở Tầng Huyền thoại!' });
          setTimeout(() => setDone(true), 700);
          return;
        }
      }
      const firstWord = memorySetup.memoryWords.find((w) => w.id === first.pair)!;
      const secondWord = memorySetup.memoryWords.find((w) => w.id === second.pair)!;
      setFeedback({ correct, text: `Chưa khớp cặp. ${firstWord.word} ↔ ${secondWord.word}. Ghi nhớ vị trí rồi thử lại!` });
    }
  }

  function next() {
    if (memory ? matched.length === memorySetup.memoryWords.length : index + 1 >= rounds.length) {
      setDone(true);
      return;
    }
    if (!memory) setIndex((previous) => previous + 1);
    setFlipped([]);
    setSelected([]);
    setFeedback(null);
    locked.current = false;
  }

  function retryMistakes() {
    setRounds(shuffleGame(mistakes));
    setMistakes([]);
    setIndex(0);
    setSelected([]);
    setFeedback(null);
    setResult({ ...EMPTY_GAME_RESULT });
    setLivesLeft(null);
    setRetry(true);
    setDone(false);
    locked.current = false;
  }

  const requiredSelectCount =
    mode === 'scramble'
      ? round?.requiredLength ?? round?.answer.length ?? 0
      : mode === 'sentence'
        ? round?.requiredLength ?? round?.tiles.length ?? 0
        : round?.tiles.length ?? 0;

  if (done) {
    const accPct = result.attempts > 0 ? Math.round((result.correct / result.attempts) * 100) : 0;
    return (
      <section className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
          <Trophy size={36} />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300">
            <span>{diffCfg.emoji}</span>
            <span>Tầng {tier}: {diffCfg.name} ({diffCfg.cefr}) · ×{diffCfg.apMultiplier} AP</span>
          </div>
          <h2 className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {livesLeft === 0 ? 'Hết mạng sinh tử!' : result.correct > 0 ? 'Hoàn thành xuất sắc! 🎯' : 'Mỗi bẫy sai là một bài học quý'}
          </h2>
          <p className="mt-1.5 text-xs text-slate-500">
            {mode === 'sprint' && seconds === 0 ? `Hết ${diffCfg.baseTimerSec} giây tăng tốc.` : 'Điểm sân chơi đã được quy đổi công bằng theo độ khó & độ chính xác.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            ['Điểm ván', `${result.score}`],
            ['Chính xác', `${accPct}%`],
            ['Combo đỉnh', `×${result.bestCombo}`],
            ['Điểm BXH', settling ? '...' : settled ? `+${settled.breakdown.finalArenaPoints} AP` : 'Local'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="font-mono text-lg font-black text-indigo-600 dark:text-indigo-300">{value}</div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
            </div>
          ))}
        </div>

        {settled && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-left text-xs dark:border-emerald-900/40 dark:bg-emerald-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-900 dark:text-emerald-200">
              <span className="inline-flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> Chi tiết quy đổi công bằng</span>
              <span className="font-mono text-sm">+{settled.breakdown.finalArenaPoints} AP · +{settled.breakdown.xpAwarded} XP</span>
            </div>
            <ul className="mt-2 space-y-1 text-emerald-800/90 dark:text-emerald-300/90">
              {settled.breakdown.notes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
            </ul>
          </div>
        )}

        {mistakes.length > 0 && (
          <div className="space-y-2.5 text-left">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Phân tích câu sai & Mẹo ghi nhớ</h3>
            {mistakes.map((q) => {
              const isEnglishPrompt = mode === 'grammar' || mode === 'detective';
              return (
                <div key={q.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
                  <p className="font-bold">
                    {mode === 'grammar' ? (
                      <InteractiveClozeText text={q.prompt} enabled as="span" />
                    ) : isEnglishPrompt ? (
                      <ExamInteractiveText text={q.prompt} enabled as="span" inheritClassName />
                    ) : (
                      q.prompt
                    )}
                  </p>
                  <p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400">✓ Đáp án chuẩn: {q.answer}</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{q.explanation}</p>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {mistakes.length > 0 && (
            <button onClick={retryMistakes} className={`${button} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500`}>
              Khắc phục {mistakes.length} câu sai
            </button>
          )}
          <button onClick={onExit} className={`${button} border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200`}>
            Chọn trò chơi / Xem BXH
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <header className="flex items-center gap-3">
        <button onClick={() => setLeavePrompt(true)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Rời ván chơi">
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold sm:text-lg text-slate-900 dark:text-slate-100">{meta.emoji} {meta.title}</h1>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${diffCfg.badgeClass}`}>
              {diffCfg.emoji} Tầng {tier} · {diffCfg.name} (×{diffCfg.apMultiplier})
            </span>
          </div>
          <p className="text-xs font-mono text-slate-500">{retry ? 'Chế độ sửa lỗi · Không tính BXH' : `${completed}/${total} ${memory ? 'cặp từ' : 'câu'}`}</p>
        </div>

        {livesLeft !== null && (
          <div className="flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-rose-600 dark:border-rose-900 dark:bg-rose-950/40">
            {Array.from({ length: 3 }).map((_, i) => (
              <Heart key={i} size={14} className={i < livesLeft ? 'fill-rose-500 text-rose-500' : 'text-slate-300 dark:text-slate-700'} />
            ))}
          </div>
        )}

        {mode === 'sprint' && !retry && (
          <div className={`rounded-xl px-3 py-1.5 text-center font-mono font-bold tabular-nums ${seconds <= 10 ? 'border border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300' : 'border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300'}`}>
            <span className="text-lg">{seconds}s</span>
            <p className="text-[9px] uppercase tracking-wider">{feedback || leavePrompt ? 'TẠM DỪNG' : 'CÒN LẠI'}</p>
          </div>
        )}

        {mode !== 'sprint' && !memory && tier >= 3 && !retry && (
          <div className={`rounded-xl px-3 py-1.5 text-center font-mono font-bold tabular-nums ${questionSecs <= 3 ? 'border border-rose-300 bg-rose-50 text-rose-700' : 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300'}`}>
            <span className="text-base">{questionSecs}s</span>
            <p className="text-[9px] uppercase tracking-wider">Mỗi câu</p>
          </div>
        )}
      </header>

      {leavePrompt && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-bold">Tạm dừng ván chơi? Điểm chưa hoàn thành sẽ không được cộng vào BXH.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setLeavePrompt(false)} className={`${button} border-amber-300 bg-white dark:bg-slate-800`}>Tiếp tục chơi</button>
            <button onClick={onExit} className={`${button} border-amber-300 bg-amber-600 text-white hover:bg-amber-500`}>Thoát</button>
          </div>
        </div>
      )}

      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={total}>
        <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
      </div>

      <div className="flex items-center justify-between text-xs font-mono font-bold">
        <span className="text-indigo-600 dark:text-indigo-300">⭐ {result.score} pts</span>
        <span className="text-orange-600 dark:text-orange-400">🔥 Combo: ×{result.combo}</span>
      </div>

      <fieldset disabled={leavePrompt} className="min-w-0 space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          {memory ? (
            <>
              <h2 className="mb-4 text-center text-xs font-semibold text-slate-500">
                {tier >= 4
                  ? `Tầng ${tier} (${diffCfg.cefr}): Ghép từ tiếng Anh với câu ngữ cảnh chuẩn xác (${memorySetup.memoryWords.length} cặp)`
                  : `Lật 2 thẻ khớp từ tiếng Anh với nghĩa tương ứng (${memorySetup.memoryWords.length} cặp)`}
              </h2>
              <div className={`grid gap-2 sm:gap-2.5 ${memorySetup.deck.length >= 16 ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'}`}>
                {memorySetup.deck.map((tile, i) => {
                  const found = matched.includes(tile.pair);
                  const visible = found || flipped.includes(i);
                  return (
                    <button
                      key={i}
                      onClick={() => flip(i)}
                      disabled={found || Boolean(feedback) || flipped.includes(i)}
                      className={`min-h-[70px] break-words rounded-xl border p-2 text-xs font-bold transition sm:min-h-[82px] ${
                        found
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : visible
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200'
                            : 'border-slate-300 bg-slate-900 text-white hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800'
                      }`}
                    >
                      {visible ? (
                        <>
                          <span className="mb-1 block font-mono text-[9px] uppercase tracking-wider opacity-60">
                            {found ? '✓ KHỚP' : tile.side === 'en' ? 'ENGLISH' : tier >= 4 ? 'CONTEXT' : 'NGHĨA'}
                          </span>
                          {tile.text}
                        </>
                      ) : (
                        <span className="font-mono text-xl opacity-40">?</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <p className="text-center font-mono text-xs font-bold uppercase tracking-wider text-slate-500">
                {mode === 'detective'
                  ? 'Chạm vào từ ngữ sai ngữ pháp'
                  : mode === 'sentence'
                    ? 'Lắp ghép các mảnh thành câu chuẩn'
                    : mode === 'scramble'
                      ? `Giải mã từ (${requiredSelectCount} ký tự${diffCfg.scrambleDecoyCount > 0 ? ` · +${diffCfg.scrambleDecoyCount} chữ nhiễu` : ''})`
                      : mode === 'grammar'
                        ? 'Chọn đáp án chính xác'
                        : 'Chọn từ tiếng Anh tương ứng'}
              </p>

              {mode !== 'detective' && round && (
                <div className="my-5 text-center">
                  <h2 className="break-words text-lg font-bold leading-relaxed text-slate-900 sm:text-xl dark:text-slate-100">
                    {round.prompt}
                  </h2>
                  {round.subPrompt && (
                    <p className="mt-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">{round.subPrompt}</p>
                  )}
                </div>
              )}

              {(mode === 'grammar' || mode === 'sprint') && round && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {round.options.map((option) => (
                    <button
                      key={option}
                      disabled={Boolean(feedback)}
                      onClick={() => answer(option)}
                      className={`${button} break-words ${
                        feedback && option === round.answer
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}

              {mode === 'detective' && round && (
                <div className="my-5 flex flex-wrap justify-center gap-1.5 sm:gap-2">
                  {round.tiles.map((tile, i) => (
                    <button
                      key={i}
                      disabled={Boolean(feedback)}
                      onClick={() => answer(tile, i)}
                      className={`${button} px-2.5 py-2 ${
                        feedback && i === round.wrongIndex
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-bold dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {tile}
                    </button>
                  ))}
                </div>
              )}

              {(mode === 'sentence' || mode === 'scramble') && round && (
                <>
                  <div className="mb-4 flex min-h-[64px] flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                    {selected.length === 0 ? (
                      <p className="text-xs text-slate-400 font-mono">
                        Chạm {requiredSelectCount} {mode === 'sentence' ? 'mệnh đề' : 'ký tự'} theo đúng thứ tự
                      </p>
                    ) : (
                      selected.map((tileIndex, position) => (
                        <button
                          key={`${tileIndex}-${position}`}
                          disabled={Boolean(feedback)}
                          onClick={() => setSelected((previous) => previous.filter((_, at) => at !== position))}
                          className="min-h-[40px] rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-700"
                        >
                          {round.tiles[tileIndex]}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                    {round.tiles.map((tile, i) => (
                      <button
                        key={i}
                        disabled={Boolean(feedback) || selected.includes(i)}
                        onClick={() => {
                          if (selected.length < requiredSelectCount) {
                            setSelected((previous) => (previous.includes(i) ? previous : [...previous, i]));
                          }
                        }}
                        className={`${button} border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200`}
                      >
                        {tile}
                      </button>
                    ))}
                  </div>
                  {(diffCfg.scrambleDecoyCount > 0 || (tier === 5 && mode === 'sentence')) && (
                    <p className="mt-2.5 flex items-center justify-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                      <ShieldAlert size={13} /> Đang có mảnh nhiễu — chỉ chọn đủ {requiredSelectCount} mảnh đúng!
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      aria-label="Đặt lại"
                      disabled={Boolean(feedback) || !selected.length}
                      onClick={() => setSelected([])}
                      className={`${button} border-slate-200 dark:border-slate-700`}
                    >
                      <RotateCcw size={16} />
                    </button>
                    <button
                      disabled={Boolean(feedback) || selected.length !== requiredSelectCount}
                      onClick={() => answer(selected.map((i) => round.tiles[i]).join(mode === 'scramble' ? '' : ' '))}
                      className={`${button} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500`}
                    >
                      Kiểm tra ({selected.length}/{requiredSelectCount})
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {feedback && (
          <div role="status" className={`rounded-xl border p-4 text-xs sm:text-sm leading-relaxed ${feedback.correct ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200'}`}>
            <p className="font-bold">{feedback.correct ? '✓ Chính xác! Phản xạ tuyệt vời.' : 'Lưu ý bẫy:'}</p>
            {!memory && !feedback.correct && round && <p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400">Đáp án chuẩn: {round.answer}</p>}
            <p className="mt-1.5 text-slate-700 dark:text-slate-300">{feedback.text}</p>
            <button onClick={next} className="mt-3.5 flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500">
              {(memory ? matched.length === total : index + 1 === total) ? 'Xem kết quả & Điểm BXH' : 'Tiếp theo'} <ArrowRight size={15} />
            </button>
          </div>
        )}
      </fieldset>
    </section>
  );
}

function resolveCustomOnlyFlag(flag: boolean, words: GameWord[]): boolean {
  return flag && words.length >= 6;
}
