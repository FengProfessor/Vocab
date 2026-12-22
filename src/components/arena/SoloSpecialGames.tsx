'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Heart,
  Link2,
  Send,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { getDifficultyConfig } from '@/lib/arena/difficulty-engine';
import { playInvalid, playTick, playWordCrush } from '@/lib/arena/sound-fx';
import type { ArenaGameMode, DifficultyTier } from '@/lib/arena/types';
import {
  ARENA_WORD_BANK,
  SYNONYM_CLASH_BANK,
  VALID_ENGLISH_WORDS,
  getWordsForTier,
} from '@/lib/arena/word-bank';
import { shuffleGame } from '@/lib/english-games';
import type { SessionFinishReport, SettledArenaResult } from '@/components/games/EnglishGameSession';
import { WordCrushBoard } from './WordCrushBoard';

interface SpecialGameProps {
  mode: 'wordcrush_solo' | 'word_chain' | 'synonym_clash' | 'audio_blitz';
  tier: DifficultyTier;
  onExit: () => void;
  onRecord: (mode: 'wordcrush_solo' | 'word_chain' | 'synonym_clash' | 'audio_blitz', score: number) => void;
  onFinishSession?: (report: SessionFinishReport) => Promise<SettledArenaResult | null>;
}

function speakWord(text: string, rate = 1.0): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors in headless environments
  }
}

export function SoloSpecialGameSession({
  mode,
  tier,
  onExit,
  onRecord,
  onFinishSession,
}: SpecialGameProps) {
  const diffCfg = getDifficultyConfig(tier);
  const startedAtRef = useRef(Date.now());
  const settledRef = useRef(false);
  const [settled, setSettled] = useState<SettledArenaResult | null>(null);
  const [settling, setSettling] = useState(false);

  const finalizeGame = useCallback(
    (rawScore: number, correct: number, attempts: number, bestCombo: number) => {
      if (settledRef.current) return;
      settledRef.current = true;
      onRecord(mode, rawScore);
      if (onFinishSession) {
        const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
        const durationMs = Math.max(3000, Date.now() - startedAtRef.current);
        setSettling(true);
        void onFinishSession({
          mode: mode as ArenaGameMode,
          difficulty: tier,
          rawScore,
          accuracy,
          bestCombo,
          durationMs,
          attempts,
        })
          .then((res) => { if (res) setSettled(res); })
          .finally(() => setSettling(false));
      }
    },
    [mode, onFinishSession, onRecord, tier],
  );

  if (mode === 'wordcrush_solo') {
    return (
      <WordCrushSoloWrapper
        tier={tier}
        onExit={onExit}
        settled={settled}
        settling={settling}
        onComplete={finalizeGame}
      />
    );
  }
  if (mode === 'word_chain') {
    return (
      <WordChainSession
        tier={tier}
        onExit={onExit}
        settled={settled}
        settling={settling}
        onComplete={finalizeGame}
      />
    );
  }
  if (mode === 'synonym_clash') {
    return (
      <SynonymClashSession
        tier={tier}
        onExit={onExit}
        settled={settled}
        settling={settling}
        onComplete={finalizeGame}
      />
    );
  }
  return (
    <AudioBlitzSession
      tier={tier}
      onExit={onExit}
      settled={settled}
      settling={settling}
      onComplete={finalizeGame}
      diffName={`${diffCfg.emoji} Tầng ${tier} · ${diffCfg.name}`}
    />
  );
}

// ─── 1. WordCrush Solo ────────────────────────────────────────────────────────

function WordCrushSoloWrapper({
  tier,
  onExit,
  settled,
  settling,
  onComplete,
}: {
  tier: DifficultyTier;
  onExit: () => void;
  settled: SettledArenaResult | null;
  settling: boolean;
  onComplete: (score: number, correct: number, attempts: number, bestCombo: number) => void;
}) {
  const diffCfg = getDifficultyConfig(tier);
  const [seed] = useState(() => Math.floor(100_000 + Math.random() * 899_999));
  const [secondsLeft, setSecondsLeft] = useState(diffCfg.wordCrushGrid.durationSec);
  const [stats, setStats] = useState({ score: 0, wordsCrushed: 0, bestCombo: 0, accuracy: 100 });
  const [doneReason, setDoneReason] = useState<string | null>(null);
  const statsRef = useRef(stats);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  useEffect(() => {
    if (doneReason) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setDoneReason('Hết thời gian!');
          const s = statsRef.current;
          onComplete(s.score, s.wordsCrushed, Math.max(1, s.wordsCrushed), s.bestCombo);
          return 0;
        }
        if (prev <= 6) playTick();
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [doneReason, onComplete]);

  const handleFinishEarly = () => {
    if (doneReason) return;
    setDoneReason('Đã hoàn thành lượt tự luyện!');
    const s = statsRef.current;
    onComplete(s.score, s.wordsCrushed, Math.max(1, s.wordsCrushed), s.bestCombo);
  };

  if (doneReason) {
    return (
      <ResultCard
        title="💎 WordCrush Tự Luyện"
        tier={tier}
        subtitle={doneReason}
        score={stats.score}
        accuracy={stats.accuracy}
        bestCombo={stats.bestCombo}
        extraLabel="Từ đã nghiền"
        extraValue={`${stats.wordsCrushed}`}
        settled={settled}
        settling={settling}
        onExit={onExit}
      />
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 hover:bg-slate-800"
            aria-label="Quay lại"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-sm font-black sm:text-base">💎 WordCrush Tự Luyện</h1>
            <p className="text-[11px] text-slate-400">
              {diffCfg.emoji} Tầng {tier} · {diffCfg.name} ({diffCfg.cefr}) · ×{diffCfg.apMultiplier} AP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`rounded-xl px-3 py-1.5 font-mono text-sm font-black ${secondsLeft <= 12 ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 text-amber-300'}`}>
            ⏱ {secondsLeft}s
          </div>
          <button
            type="button"
            onClick={handleFinishEarly}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
          >
            Chốt điểm
          </button>
        </div>
      </header>

      <WordCrushBoard
        seed={seed}
        tier={tier}
        onScoreChange={(s) =>
          setStats({
            score: s.score,
            wordsCrushed: s.wordsCrushed,
            bestCombo: s.bestCombo,
            accuracy: s.accuracy,
          })
        }
        onGameOver={(reason, board) => {
          setDoneReason(reason === 'bomb_exploded' ? '💣 Ô Bom phát nổ!' : '💔 Hết 3 mạng sinh tử!');
          const total = board.solvedWords.length + board.bonusWords.length;
          const acc = board.moves > 0 ? Math.round(((board.moves - board.invalidMoves) / board.moves) * 100) : 0;
          onComplete(board.score, total, Math.max(1, board.moves), board.bestCombo);
        }}
      />
    </section>
  );
}

// ─── 2. Word Chain (Nối Chuỗi Từ Vựng) ───────────────────────────────────────

function WordChainSession({
  tier,
  onExit,
  settled,
  settling,
  onComplete,
}: {
  tier: DifficultyTier;
  onExit: () => void;
  settled: SettledArenaResult | null;
  settling: boolean;
  onComplete: (score: number, correct: number, attempts: number, bestCombo: number) => void;
}) {
  const diffCfg = getDifficultyConfig(tier);
  const minWordLen = tier >= 4 ? 5 : tier === 3 ? 4 : 3;
  const startSeedWord = useMemo(() => {
    const pool = getWordsForTier(tier, 20).filter((w) => /^[a-z]{4,8}$/.test(w.word));
    return (pool[Math.floor(Math.random() * pool.length)]?.word ?? 'action').toLowerCase();
  }, [tier]);

  const [chain, setChain] = useState<string[]>([startSeedWord]);
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(diffCfg.baseTimerSec);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const currentWord = chain[chain.length - 1]!;
  const requiredStartChar = currentWord[currentWord.length - 1]!;
  const scoreRef = useRef({ score, correctCount, attempts, bestCombo });
  useEffect(() => {
    scoreRef.current = { score, correctCount, attempts, bestCombo };
  }, [score, correctCount, attempts, bestCombo]);

  // Suggest 3 valid hint chips for lower tiers
  const quickSuggestions = useMemo(() => {
    if (tier >= 4) return [];
    const matching = [...VALID_ENGLISH_WORDS].filter(
      (w) => w.startsWith(requiredStartChar) && w.length >= minWordLen && !chain.includes(w),
    );
    return shuffleGame(matching).slice(0, 3);
  }, [tier, requiredStartChar, minWordLen, chain]);

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setDone(true);
          const s = scoreRef.current;
          onComplete(s.score, s.correctCount, Math.max(1, s.attempts), s.bestCombo);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [done, onComplete]);

  const submitWord = (raw: string) => {
    if (done) return;
    const word = raw.trim().toLowerCase();
    setAttempts((a) => a + 1);

    if (!/^[a-z]+$/.test(word) || word.length < minWordLen) {
      playInvalid();
      setCombo(0);
      setErrorMsg(`Từ phải có ít nhất ${minWordLen} chữ cái tiếng Anh.`);
      return;
    }
    if (!word.startsWith(requiredStartChar)) {
      playInvalid();
      setCombo(0);
      setErrorMsg(`Từ mới phải bắt đầu bằng chữ "${requiredStartChar.toUpperCase()}".`);
      return;
    }
    if (chain.includes(word)) {
      playInvalid();
      setCombo(0);
      setErrorMsg(`Từ "${word}" đã dùng rồi!`);
      return;
    }
    if (!VALID_ENGLISH_WORDS.has(word)) {
      playInvalid();
      setCombo(0);
      setErrorMsg(`"${word}" chưa có trong từ điển sân chơi (thử từ phổ biến hơn).`);
      return;
    }

    const nextCombo = combo + 1;
    const pts = Math.round((80 + word.length * 16 + Math.min(nextCombo - 1, 6) * 20) * diffCfg.apMultiplier);
    playWordCrush(nextCombo, false);
    setChain((c) => [...c, word]);
    setScore((s) => s + pts);
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));
    setCorrectCount((c) => c + 1);
    setSecondsLeft((t) => Math.min(diffCfg.baseTimerSec, t + (tier >= 4 ? 2 : 4)));
    setErrorMsg('');
    setInput('');
  };

  if (done) {
    const acc = attempts > 0 ? Math.round((correctCount / attempts) * 100) : 0;
    return (
      <ResultCard
        title="⛓️ Nối Chuỗi Từ Vựng"
        tier={tier}
        subtitle={`Bạn đã nối chuỗi dài ${chain.length} từ!`}
        score={score}
        accuracy={acc}
        bestCombo={bestCombo}
        extraLabel="Độ dài chuỗi"
        extraValue={`${chain.length} từ`}
        settled={settled}
        settling={settling}
        onExit={onExit}
      />
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={onExit} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-black text-slate-900 dark:text-white">⛓️ Nối Chuỗi Từ Vựng</h1>
            <p className="text-xs text-slate-500">{diffCfg.emoji} Tầng {tier} · Tối thiểu {minWordLen} chữ cái</p>
          </div>
        </div>
        <div className={`rounded-xl px-3 py-1.5 font-mono text-sm font-black ${secondsLeft <= 10 ? 'bg-rose-600 text-white' : 'bg-indigo-600 text-white'}`}>
          ⏱ {secondsLeft}s
        </div>
      </header>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-mono font-bold mb-4">
          <span className="text-indigo-600 dark:text-indigo-400">⭐ {score} pts</span>
          <span className="text-orange-500">🔥 Combo ×{combo}</span>
        </div>

        <div className="text-center py-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Từ hiện tại</p>
          <p className="mt-2 font-mono text-3xl font-black tracking-wider text-slate-900 dark:text-white">
            {currentWord.slice(0, -1)}
            <span className="rounded-lg bg-amber-500/20 px-1.5 text-amber-500 underline">{requiredStartChar.toUpperCase()}</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Gõ từ bắt đầu bằng <strong className="text-indigo-600 dark:text-indigo-400">{requiredStartChar.toUpperCase()}</strong> (ít nhất {minWordLen} chữ)
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitWord(input);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Nhập từ bắt đầu bằng "${requiredStartChar}"...`}
            autoFocus
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-black text-white hover:bg-indigo-500"
          >
            <Send className="h-4 w-4" /> Nối
          </button>
        </form>

        {errorMsg && <p className="mt-2 text-xs font-semibold text-rose-500">{errorMsg}</p>}

        {quickSuggestions.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400">Gợi ý nhanh (Tầng {tier}):</span>
            {quickSuggestions.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => submitWord(w)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {w}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Link2 className="h-3.5 w-3.5 text-slate-400" />
          {chain.slice(-8).map((w, idx) => (
            <span key={`${w}-${idx}`} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {w}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── 3. Synonym Clash (Đồng - Trái Nghĩa & Bẫy Từ) ────────────────────────────

function SynonymClashSession({
  tier,
  onExit,
  settled,
  settling,
  onComplete,
}: {
  tier: DifficultyTier;
  onExit: () => void;
  settled: SettledArenaResult | null;
  settling: boolean;
  onComplete: (score: number, correct: number, attempts: number, bestCombo: number) => void;
}) {
  const diffCfg = getDifficultyConfig(tier);
  const questions = useMemo(() => {
    const exact = SYNONYM_CLASH_BANK.filter((q) => q.tier === tier);
    const near = SYNONYM_CLASH_BANK.filter((q) => Math.abs(q.tier - tier) <= 1);
    return shuffleGame(exact.length >= 5 ? exact : near).slice(0, 8).map((q) => ({
      ...q,
      options: shuffleGame(q.options),
    }));
  }, [tier]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [lives, setLives] = useState<number | null>(diffCfg.lives);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  const current = questions[idx];

  const handleChoose = (opt: string) => {
    if (!current || feedback || done) return;
    const ok = opt === current.answer;
    const nextAttempts = attempts + 1;
    const nextCombo = ok ? combo + 1 : 0;
    const nextBest = Math.max(bestCombo, nextCombo);
    const nextCorrect = correct + (ok ? 1 : 0);
    const nextScore = score + (ok ? Math.round((100 + Math.min(nextCombo - 1, 5) * 20) * diffCfg.apMultiplier) : 0);

    if (ok) playWordCrush(nextCombo, false);
    else playInvalid();

    setAttempts(nextAttempts);
    setCombo(nextCombo);
    setBestCombo(nextBest);
    setCorrect(nextCorrect);
    setScore(nextScore);
    setFeedback({ ok, text: current.explanation });

    if (!ok && lives !== null) {
      const nl = Math.max(0, lives - 1);
      setLives(nl);
      if (nl === 0) {
        setTimeout(() => {
          setDone(true);
          onComplete(nextScore, nextCorrect, nextAttempts, nextBest);
        }, 700);
      }
    }
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setDone(true);
      onComplete(score, correct, attempts, bestCombo);
      return;
    }
    setIdx((i) => i + 1);
    setFeedback(null);
  };

  if (done) {
    return (
      <ResultCard
        title="⚔️ Đồng - Trái Nghĩa & Bẫy Từ"
        tier={tier}
        subtitle={`Hoàn thành ${correct}/${attempts} câu hỏi từ vựng sâu`}
        score={score}
        accuracy={attempts > 0 ? Math.round((correct / attempts) * 100) : 0}
        bestCombo={bestCombo}
        extraLabel="Số câu đúng"
        extraValue={`${correct}/${questions.length}`}
        settled={settled}
        settling={settling}
        onExit={onExit}
      />
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={onExit} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-black">⚔️ Đồng - Trái Nghĩa & Bẫy Từ</h1>
            <p className="text-xs text-slate-500">{diffCfg.emoji} Tầng {tier} · Câu {idx + 1}/{questions.length}</p>
          </div>
        </div>
        {lives !== null && (
          <div className="flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <Heart key={i} className={`h-3.5 w-3.5 ${i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}`} />
            ))}
          </div>
        )}
      </header>

      {current && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-mono font-bold mb-4">
            <span className="text-indigo-600 dark:text-indigo-400">⭐ {score} pts</span>
            <span className="text-orange-500 inline-flex items-center gap-1"><Flame className="h-3.5 w-3.5" /> ×{combo}</span>
          </div>

          <div className="text-center mb-5">
            <span className={`inline-block rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
              current.mode === 'synonym'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : current.mode === 'antonym'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
            }`}>
              {current.questionLabel}
            </span>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">{current.promptWord}</h2>
            {tier <= 3 && <p className="mt-1 text-xs text-slate-500">({current.promptVi})</p>}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {current.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => handleChoose(opt)}
                className={`min-h-[48px] rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  feedback && opt === current.answer
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {feedback && (
            <div className={`mt-4 rounded-xl border p-3.5 text-xs ${feedback.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'}`}>
              <p className="font-bold">{feedback.ok ? '✓ Chuẩn xác!' : `✗ Đáp án đúng: ${current.answer}`}</p>
              <p className="mt-1">{feedback.text}</p>
              <button
                type="button"
                onClick={handleNext}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white dark:bg-indigo-600"
              >
                {idx + 1 >= questions.length ? 'Xem kết quả' : 'Câu tiếp'} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ─── 4. Audio Blitz (Nghe & Phản Xạ / Dictation) ───────────────────────────────

function AudioBlitzSession({
  tier,
  diffName,
  onExit,
  settled,
  settling,
  onComplete,
}: {
  tier: DifficultyTier;
  diffName: string;
  onExit: () => void;
  settled: SettledArenaResult | null;
  settling: boolean;
  onComplete: (score: number, correct: number, attempts: number, bestCombo: number) => void;
}) {
  const diffCfg = getDifficultyConfig(tier);
  const isDictation = tier >= 4;
  const speechRate = tier === 1 ? 0.85 : tier === 2 ? 0.95 : tier === 3 ? 1.05 : tier === 4 ? 1.15 : 1.25;

  const rounds = useMemo(() => {
    const pool = getWordsForTier(tier, 24).filter((w) => /^[a-z]{3,11}$/i.test(w.word));
    const chosen = shuffleGame(pool).slice(0, 8);
    return chosen.map((target) => {
      const distractors = shuffleGame(
        ARENA_WORD_BANK.filter((w) => w.word !== target.word && Math.abs(w.tier - tier) <= 1),
      )
        .slice(0, 3)
        .map((d) => d.word);
      return {
        target,
        options: shuffleGame([target.word, ...distractors]),
      };
    });
  }, [tier]);

  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  const cur = rounds[idx];

  useEffect(() => {
    if (cur && !done && !feedback) {
      speakWord(cur.target.word, speechRate);
    }
  }, [idx, cur, done, feedback, speechRate]);

  const submitAnswer = (val: string) => {
    if (!cur || feedback || done) return;
    const ok = val.trim().toLowerCase() === cur.target.word.toLowerCase();
    const nextAttempts = attempts + 1;
    const nextCombo = ok ? combo + 1 : 0;
    const nextBest = Math.max(bestCombo, nextCombo);
    const nextCorrect = correct + (ok ? 1 : 0);
    const nextScore = score + (ok ? Math.round((110 + Math.min(nextCombo - 1, 5) * 20) * diffCfg.apMultiplier) : 0);

    if (ok) playWordCrush(nextCombo, false);
    else playInvalid();

    setAttempts(nextAttempts);
    setCombo(nextCombo);
    setBestCombo(nextBest);
    setCorrect(nextCorrect);
    setScore(nextScore);
    setFeedback({
      ok,
      text: `${cur.target.word} ${cur.target.ipa ?? ''} = ${cur.target.translation}`,
    });
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      setDone(true);
      onComplete(score, correct, attempts, bestCombo);
      return;
    }
    setIdx((i) => i + 1);
    setTyped('');
    setFeedback(null);
  };

  if (done) {
    return (
      <ResultCard
        title="🎧 Nghe & Phản Xạ Tốc Độ"
        tier={tier}
        subtitle={`${isDictation ? 'Chế độ Nghe-Chép (Dictation)' : 'Chế độ Nghe Chọn Từ'} · Tốc độ ${speechRate}×`}
        score={score}
        accuracy={attempts > 0 ? Math.round((correct / attempts) * 100) : 0}
        bestCombo={bestCombo}
        extraLabel="Nghe chuẩn"
        extraValue={`${correct}/${rounds.length}`}
        settled={settled}
        settling={settling}
        onExit={onExit}
      />
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={onExit} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-black">🎧 Nghe & Phản Xạ Tốc Độ</h1>
            <p className="text-xs text-slate-500">{diffName} · Tốc độ đọc {speechRate}× · {idx + 1}/{rounds.length}</p>
          </div>
        </div>
        <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">⭐ {score} pts</span>
      </header>

      {cur && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => speakWord(cur.target.word, speechRate)}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg transition hover:scale-105 active:scale-95"
            aria-label="Phát lại âm thanh"
          >
            <Volume2 className="h-9 w-9" />
          </button>
          <p className="mt-3 text-xs font-semibold text-slate-500">
            Nhấn loa để nghe lại · Nghĩa gợi ý: <strong className="text-slate-700 dark:text-slate-200">{tier <= 2 ? cur.target.translation : 'Nghe thật kỹ phát âm!'}</strong>
          </p>

          {isDictation ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitAnswer(typed);
              }}
              className="mt-5 flex gap-2"
            >
              <input
                type="text"
                disabled={Boolean(feedback)}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Gõ chính xác từ tiếng Anh bạn vừa nghe..."
                autoFocus
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={Boolean(feedback) || !typed.trim()}
                className="rounded-xl bg-indigo-600 px-5 py-3 text-xs font-black text-white disabled:opacity-40"
              >
                Kiểm tra
              </button>
            </form>
          ) : (
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {cur.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => submitAnswer(opt)}
                  className={`min-h-[48px] rounded-xl border px-4 py-3 font-mono text-sm font-bold transition ${
                    feedback && opt === cur.target.word
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div className={`mt-4 rounded-xl border p-3.5 text-left text-xs ${feedback.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200'}`}>
              <p className="font-bold">{feedback.ok ? '✓ Nghe chuẩn xác!' : `✗ Đáp án: ${cur.target.word}`}</p>
              <p className="mt-1">{feedback.text}</p>
              <button
                type="button"
                onClick={handleNext}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white dark:bg-indigo-600"
              >
                {idx + 1 >= rounds.length ? 'Xem kết quả' : 'Từ tiếp theo'} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ─── Shared Result Card ───────────────────────────────────────────────────────

function ResultCard({
  title,
  tier,
  subtitle,
  score,
  accuracy,
  bestCombo,
  extraLabel,
  extraValue,
  settled,
  settling,
  onExit,
}: {
  title: string;
  tier: DifficultyTier;
  subtitle: string;
  score: number;
  accuracy: number;
  bestCombo: number;
  extraLabel: string;
  extraValue: string;
  settled: SettledArenaResult | null;
  settling: boolean;
  onExit: () => void;
}) {
  const diffCfg = getDifficultyConfig(tier);
  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
        <Trophy size={36} />
      </div>
      <div>
        <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[11px] font-bold ${diffCfg.badgeClass}`}>
          {diffCfg.emoji} Tầng {tier} · {diffCfg.name} (×{diffCfg.apMultiplier} AP)
        </span>
        <h2 className="mt-2.5 text-xl font-black text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          ['Điểm ván', `${score}`],
          [extraLabel, extraValue],
          ['Chính xác', `${accuracy}%`],
          ['Điểm BXH', settling ? '...' : settled ? `+${settled.breakdown.finalArenaPoints} AP` : 'Local'],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="font-mono text-lg font-black text-indigo-600 dark:text-indigo-300">{val}</div>
            <div className="mt-0.5 text-[11px] text-slate-500">{label}</div>
          </div>
        ))}
      </div>

      {settled && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-left text-xs dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> Quy đổi công bằng</span>
            <span className="font-mono">+{settled.breakdown.finalArenaPoints} AP · +{settled.breakdown.xpAwarded} XP (Combo ×{bestCombo})</span>
          </div>
          <ul className="mt-1.5 space-y-1 text-emerald-800/90 dark:text-emerald-300/90">
            {settled.breakdown.notes.map((n, i) => (
              <li key={i}>• {n}</li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={onExit}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
      >
        Quay về Sân chơi
      </button>
    </section>
  );
}
