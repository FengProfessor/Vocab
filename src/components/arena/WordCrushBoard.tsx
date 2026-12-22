'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Heart,
  Lightbulb,
  Shuffle,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { getDifficultyConfig } from '@/lib/arena/difficulty-engine';
import {
  isSoundMuted,
  playInvalid,
  playTileSelect,
  playWordCrush,
  setSoundMuted,
} from '@/lib/arena/sound-fx';
import type { ArenaWordItem, DifficultyTier, WordCrushBoardState } from '@/lib/arena/types';
import {
  applyWordCrushMove,
  createWordCrushBoard,
  findWordPathOnGrid,
  isAdjacent,
  shuffleWordCrushBoard,
} from '@/lib/arena/wordcrush-engine';
import { ARENA_WORD_BANK, VALID_ENGLISH_WORDS } from '@/lib/arena/word-bank';

interface WordCrushBoardProps {
  seed: number;
  tier: DifficultyTier;
  wordBank?: ReadonlyArray<ArenaWordItem>;
  disabled?: boolean;
  onScoreChange?: (snapshot: {
    score: number;
    wordsCrushed: number;
    bestCombo: number;
    accuracy: number;
    combo: number;
    lastWord?: string;
    lastPoints?: number;
  }) => void;
  onGameOver?: (reason: 'bomb_exploded' | 'out_of_lives', board: WordCrushBoardState) => void;
}

const TIER_TILE_PALETTE: Record<DifficultyTier, string> = {
  1: 'from-emerald-400/20 to-teal-500/20 border-emerald-400/40 text-emerald-50 hover:border-emerald-300',
  2: 'from-sky-400/20 to-blue-500/20 border-sky-400/40 text-sky-50 hover:border-sky-300',
  3: 'from-indigo-400/20 to-violet-500/20 border-indigo-400/40 text-indigo-50 hover:border-indigo-300',
  4: 'from-amber-400/20 to-orange-500/20 border-amber-400/40 text-amber-50 hover:border-amber-300',
  5: 'from-rose-400/20 to-fuchsia-600/20 border-rose-400/40 text-rose-50 hover:border-rose-300',
};

export function WordCrushBoard({
  seed,
  tier,
  wordBank = ARENA_WORD_BANK,
  disabled = false,
  onScoreChange,
  onGameOver,
}: WordCrushBoardProps) {
  const diffCfg = getDifficultyConfig(tier);
  const [board, setBoard] = useState<WordCrushBoardState>(() =>
    createWordCrushBoard(seed, tier, wordBank),
  );
  const [selectedPath, setSelectedPath] = useState<Array<{ row: number; col: number }>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [hintCoords, setHintCoords] = useState<Array<{ row: number; col: number }>>([]);
  const [burstPopup, setBurstPopup] = useState<{ key: number; text: string; isBonus: boolean } | null>(null);
  const [shakeBoard, setShakeBoard] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const gridRef = useRef<HTMLDivElement>(null);
  const lastReportedRef = useRef(0);

  // Reinitialize if seed or tier changes
  useEffect(() => {
    setBoard(createWordCrushBoard(seed, tier, wordBank));
    setSelectedPath([]);
    setHintCoords([]);
    setBurstPopup(null);
  }, [seed, tier, wordBank]);

  const emitProgress = useCallback(
    (nextBoard: WordCrushBoardState, lastWord?: string, lastPoints?: number) => {
      const totalCrushed = nextBoard.solvedWords.length + nextBoard.bonusWords.length;
      const attempts = Math.max(1, nextBoard.moves);
      const accuracy = Math.round(((attempts - nextBoard.invalidMoves) / attempts) * 100);
      if (onScoreChange) {
        onScoreChange({
          score: nextBoard.score,
          wordsCrushed: totalCrushed,
          bestCombo: nextBoard.bestCombo,
          accuracy: Math.max(0, Math.min(100, accuracy)),
          combo: nextBoard.combo,
          lastWord,
          lastPoints,
        });
      }
    },
    [onScoreChange],
  );

  const commitPath = useCallback(
    (pathToCommit: Array<{ row: number; col: number }>) => {
      if (disabled || pathToCommit.length < 3) {
        setSelectedPath([]);
        return;
      }
      const outcome = applyWordCrushMove(board, pathToCommit, VALID_ENGLISH_WORDS, wordBank);
      setBoard(outcome.board);
      setSelectedPath([]);
      setHintCoords([]);

      if (outcome.accepted) {
        playWordCrush(outcome.board.combo, outcome.crushedCoords.length > pathToCommit.length);
        setBurstPopup({
          key: Date.now(),
          text: `${outcome.formedWord} +${outcome.pointsGained}${outcome.board.combo >= 2 ? ` · ×${outcome.board.combo}` : ''}`,
          isBonus: outcome.kind === 'bonus',
        });
        emitProgress(outcome.board, outcome.formedWord, outcome.pointsGained);
      } else {
        playInvalid();
        setShakeBoard(true);
        setTimeout(() => setShakeBoard(false), 320);
        emitProgress(outcome.board);
      }

      if (outcome.board.gameOverReason && onGameOver && lastReportedRef.current !== seed) {
        lastReportedRef.current = seed;
        onGameOver(outcome.board.gameOverReason, outcome.board);
      }
    },
    [board, disabled, emitProgress, onGameOver, seed, wordBank],
  );

  // Global pointerup handler to end drag cleanly even if pointer leaves grid
  useEffect(() => {
    if (!isDragging) return;
    const handleUp = () => {
      setIsDragging(false);
      if (selectedPath.length >= 3) {
        commitPath(selectedPath);
      }
    };
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDragging, selectedPath, commitPath]);

  const tryAddCoord = useCallback(
    (row: number, col: number, isClickMode = false) => {
      if (disabled || board.gameOverReason) return;
      const cell = board.grid[row]?.[col];
      if (!cell) return;
      if (cell.special === 'ice' && (cell.iceHp ?? 1) > 0) return;

      setSelectedPath((prev) => {
        const existingIdx = prev.findIndex((p) => p.row === row && p.col === col);
        if (existingIdx >= 0) {
          // Backtrack if moving back to previous tile, or deselect last on tap
          if (existingIdx === prev.length - 2 && prev.length >= 2) {
            playTileSelect(prev.length - 2);
            return prev.slice(0, -1);
          }
          if (isClickMode && existingIdx === prev.length - 1) {
            return prev.slice(0, -1);
          }
          return prev;
        }
        if (prev.length === 0) {
          playTileSelect(0);
          return [{ row, col }];
        }
        const last = prev[prev.length - 1]!;
        if (!isAdjacent(last, { row, col }, board.allowDiagonal)) {
          return prev;
        }
        playTileSelect(prev.length);
        return [...prev, { row, col }];
      });
    },
    [disabled, board.gameOverReason, board.grid, board.allowDiagonal],
  );

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tileBtn = el?.closest('[data-wc-row]') as HTMLElement | null;
    if (!tileBtn) return;
    const row = Number(tileBtn.dataset.wcRow);
    const col = Number(tileBtn.dataset.wcCol);
    if (Number.isInteger(row) && Number.isInteger(col)) {
      tryAddCoord(row, col, false);
    }
  };

  const handleUseHint = () => {
    if (disabled || board.hintsLeft <= 0 || board.activeTargets.length === 0) return;
    for (const target of board.activeTargets) {
      const path = findWordPathOnGrid(board.grid, target.word, board.allowDiagonal);
      if (path && path.length >= 2) {
        setHintCoords(path.slice(0, 2));
        setBoard((prev) => ({
          ...prev,
          hintsLeft: Math.max(0, prev.hintsLeft - 1),
          lastEventText: `💡 Gợi ý từ "${target.word.slice(0, 2)}..." — các ô phát sáng!`,
        }));
        return;
      }
    }
  };

  const handleShuffle = () => {
    if (disabled || board.gameOverReason) return;
    setSelectedPath([]);
    setHintCoords([]);
    setBoard((prev) => shuffleWordCrushBoard(prev, wordBank));
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const formedWord = useMemo(
    () => selectedPath.map((p) => board.grid[p.row]?.[p.col]?.letter ?? '').join(''),
    [selectedPath, board.grid],
  );

  const isTargetMatch = board.activeTargets.some((t) => t.word === formedWord);
  const isBonusMatch =
    !isTargetMatch &&
    formedWord.length >= 3 &&
    VALID_ENGLISH_WORDS.has(formedWord.toLowerCase()) &&
    !board.bonusWords.includes(formedWord);

  return (
    <div className="space-y-3">
      {/* Clue Strip: Active Target Words */}
      <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-3 shadow-lg backdrop-blur">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span>Mục tiêu cần nghiền ({board.allowDiagonal ? '8 hướng chéo' : '4 hướng ngang/dọc'})</span>
          </div>
          <div className="flex items-center gap-1.5">
            {board.livesLeft !== null && (
              <div className="flex items-center gap-0.5 rounded-lg border border-rose-500/40 bg-rose-950/60 px-2 py-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < (board.livesLeft ?? 0) ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={handleUseHint}
              disabled={disabled || board.hintsLeft <= 0}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-40"
              title="Chiếu sáng 2 chữ cái đầu"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{board.hintsLeft}</span>
            </button>
            <button
              type="button"
              onClick={handleShuffle}
              disabled={disabled}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
              title="Xáo trộn bảng"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-slate-300 hover:bg-slate-700"
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {board.activeTargets.map((clue) => (
            <div
              key={clue.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-950/70 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold leading-snug text-white">{clue.displayClue}</p>
                {clue.subClue && (
                  <p className="mt-0.5 text-[11px] font-medium text-indigo-300">{clue.subClue}</p>
                )}
              </div>
              <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                +{clue.points}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Word Preview & Submit Bar */}
      <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Đang nối:</span>
          {formedWord ? (
            <span
              className={`font-mono text-base font-black tracking-widest ${
                isTargetMatch
                  ? 'text-emerald-400'
                  : isBonusMatch
                    ? 'text-cyan-400'
                    : 'text-amber-300'
              }`}
            >
              {formedWord}
              {isTargetMatch && ' ✓ MỤC TIÊU!'}
              {isBonusMatch && ' ★ TỪ THƯỞNG!'}
            </span>
          ) : (
            <span className="text-xs text-slate-500 truncate">{board.lastEventText}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {selectedPath.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setSelectedPath([])}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={selectedPath.length < 3 || disabled}
                onClick={() => commitPath(selectedPath)}
                className="rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1 text-xs font-black text-white shadow disabled:opacity-40"
              >
                Nghiền ({selectedPath.length})
              </button>
            </>
          )}
          {selectedPath.length === 0 && (
            <div className="flex items-center gap-2 font-mono text-xs font-bold">
              <span className="text-amber-300">⭐ {board.score}</span>
              {board.combo >= 2 && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-500/20 px-1.5 py-0.5 text-orange-300">
                  <Flame className="h-3 w-3" /> ×{board.combo}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Crystalline Grid */}
      <div className="relative flex justify-center">
        {burstPopup && (
          <div
            key={burstPopup.key}
            className={`pointer-events-none absolute -top-3 z-20 rounded-full px-4 py-1 text-xs font-black text-white shadow-xl animate-bounce ${
              burstPopup.isBonus
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600'
                : 'bg-gradient-to-r from-emerald-500 to-amber-500'
            }`}
          >
            {burstPopup.text}
          </div>
        )}

        <div
          ref={gridRef}
          onPointerMove={handleGridPointerMove}
          className={`relative w-full max-w-[460px] touch-none select-none rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/90 p-2.5 shadow-2xl sm:p-3.5 ${
            shakeBoard ? 'animate-pulse ring-2 ring-rose-500/70' : ''
          }`}
        >
          {/* SVG Laser Connector Overlay */}
          {selectedPath.length >= 2 && (
            <svg
              viewBox={`0 0 ${board.cols * 100} ${board.rows * 100}`}
              className="pointer-events-none absolute inset-2.5 h-[calc(100%-1.25rem)] w-[calc(100%-1.25rem)] sm:inset-3.5 sm:h-[calc(100%-1.75rem)] sm:w-[calc(100%-1.75rem)] z-10"
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke={isTargetMatch ? '#34d399' : isBonusMatch ? '#22d3ee' : '#fbbf24'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.65"
                points={selectedPath
                  .map((p) => `${p.col * 100 + 50},${p.row * 100 + 50}`)
                  .join(' ')}
              />
            </svg>
          )}

          <div
            className="relative z-10 grid gap-1.5 sm:gap-2"
            style={{ gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))` }}
          >
            {board.grid.map((rowArr, r) =>
              rowArr.map((cell, c) => {
                const selIdx = selectedPath.findIndex((p) => p.row === r && p.col === c);
                const isSelected = selIdx >= 0;
                const isHinted = hintCoords.some((h) => h.row === r && h.col === c);
                const isIce = cell.special === 'ice' && (cell.iceHp ?? 1) > 0;
                const isBomb = cell.special === 'bomb';
                const isLightning = cell.special === 'lightning';
                const isGold = cell.special === 'gold';

                return (
                  <button
                    key={cell.key}
                    type="button"
                    data-wc-row={r}
                    data-wc-col={c}
                    disabled={disabled || isIce}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                      tryAddCoord(r, c, true);
                    }}
                    className={`relative flex aspect-square items-center justify-center rounded-xl border bg-gradient-to-br font-mono font-black transition-all duration-150 ${
                      board.cols >= 8 ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
                    } ${
                      isIce
                        ? 'border-cyan-300/60 bg-cyan-900/60 text-cyan-200 cursor-not-allowed shadow-inner'
                        : isSelected
                          ? 'scale-95 border-amber-300 bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.65)] ring-2 ring-amber-200'
                          : isHinted
                            ? 'border-emerald-300 bg-emerald-500/30 text-white animate-pulse ring-2 ring-emerald-400'
                            : isBomb
                              ? 'border-rose-400 bg-gradient-to-br from-rose-600/40 to-red-900/60 text-rose-100 shadow-[0_0_10px_rgba(244,63,94,0.4)]'
                              : isLightning
                                ? 'border-sky-300 bg-gradient-to-br from-sky-500/35 to-indigo-700/50 text-sky-100'
                                : isGold
                                  ? 'border-yellow-300/70 bg-gradient-to-br from-yellow-400/30 to-amber-600/40 text-yellow-100'
                                  : TIER_TILE_PALETTE[tier]
                    }`}
                  >
                    <span>{cell.letter}</span>

                    {isSelected && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-950 text-[9px] font-black text-amber-300 ring-1 ring-amber-300">
                        {selIdx + 1}
                      </span>
                    )}

                    {isIce && (
                      <Snowflake className="absolute right-0.5 top-0.5 h-3 w-3 text-cyan-200" />
                    )}

                    {isBomb && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white ring-1 ring-white">
                        💣{cell.bombTimer}
                      </span>
                    )}

                    {isLightning && !isSelected && (
                      <Zap className="absolute right-0.5 top-0.5 h-3 w-3 fill-sky-300 text-sky-300" />
                    )}

                    {isGold && !isSelected && (
                      <span className="absolute left-1 top-0.5 text-[9px] text-yellow-300">★</span>
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      {/* Legend + Crushed Log */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-2.5">
          <span>⚡ Sét: Nổ cả hàng</span>
          <span>★ Vàng: +60đ</span>
          {diffCfg.wordCrushGrid.iceCount > 0 && <span>❄️ Băng: Phá ô bên cạnh để tan</span>}
          {diffCfg.wordCrushGrid.bombCount > 0 && <span>💣 Bom: Nối để gỡ trước khi về 0</span>}
        </div>
        <span className="font-mono text-emerald-400">
          Đã nghiền: {board.solvedWords.length} mục tiêu · {board.bonusWords.length} từ thưởng
        </span>
      </div>
    </div>
  );
}
