import { getDifficultyConfig } from './difficulty-engine';
import type {
  ArenaWordItem,
  BotProfile,
  DifficultyTier,
  WordCrushBoardState,
  WordCrushCell,
  WordCrushClue,
} from './types';

export const BOT_ROSTER: Record<DifficultyTier, BotProfile> = {
  1: {
    id: 'bot-tier-1',
    tier: 1,
    name: 'Bé Mầm (AI)',
    title: 'Bot Tân binh',
    avatarEmoji: '🌱',
    mmr: 900,
    wordsPerMinute: 3.4,
    accuracy: 0.78,
    avgWordLength: 4.3,
    comboChance: 0.25,
    attackChance: 0.0,
    tagline: 'Chậm rãi, thân thiện cho người mới làm quen WordCrush.',
  },
  2: {
    id: 'bot-tier-2',
    tier: 2,
    name: 'Minh Anh (AI)',
    title: 'Bot Thông thạo',
    avatarEmoji: '🦊',
    mmr: 1150,
    wordsPerMinute: 5.0,
    accuracy: 0.85,
    avgWordLength: 5.2,
    comboChance: 0.4,
    attackChance: 0.12,
    tagline: 'Tốc độ ổn định, biết giữ chuỗi combo 2–3 từ liên tiếp.',
  },
  3: {
    id: 'bot-tier-3',
    tier: 3,
    name: 'Hoàng Bách (AI)',
    title: 'Bot Chinh phục',
    avatarEmoji: '⚡',
    mmr: 1400,
    wordsPerMinute: 6.8,
    accuracy: 0.9,
    avgWordLength: 6.1,
    comboChance: 0.55,
    attackChance: 0.24,
    tagline: 'Nhạy bén đường chéo B2, hay kích hoạt Sét phá hàng.',
  },
  4: {
    id: 'bot-tier-4',
    tier: 4,
    name: 'Giáo sư Leo (AI)',
    title: 'Bot Học thuật',
    avatarEmoji: '🦉',
    mmr: 1680,
    wordsPerMinute: 8.6,
    accuracy: 0.94,
    avgWordLength: 7.2,
    comboChance: 0.72,
    attackChance: 0.35,
    tagline: 'Săn từ học thuật C1 cực nhanh và ít khi bấm nhầm.',
  },
  5: {
    id: 'bot-tier-5',
    tier: 5,
    name: 'Trạng Nguyên (AI)',
    title: 'Bot Huyền thoại',
    avatarEmoji: '🐉',
    mmr: 1950,
    wordsPerMinute: 10.8,
    accuracy: 0.97,
    avgWordLength: 8.2,
    comboChance: 0.85,
    attackChance: 0.45,
    tagline: 'Đỉnh cao tốc độ C2 — combo dài, phá băng và gây áp lực liên tục.',
  },
};

export function getBotForTier(tier: DifficultyTier): BotProfile {
  return BOT_ROSTER[tier];
}

/** Deterministic Mulberry32 PRNG */
export function createPrng(seed: number): () => number {
  let a = (seed >>> 0) || 1337;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTER_BAG =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

function pickRandomLetter(rng: () => number, biasLetters?: string): string {
  if (biasLetters && biasLetters.length > 0 && rng() < 0.42) {
    return biasLetters[Math.floor(rng() * biasLetters.length)]!;
  }
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)]!;
}

function getNeighbors(
  row: number,
  col: number,
  rows: number,
  cols: number,
  allowDiagonal: boolean,
): Array<{ row: number; col: number }> {
  const dirs = allowDiagonal
    ? [
        [-1, 0], [1, 0], [0, -1], [0, 1],
        [-1, -1], [-1, 1], [1, -1], [1, 1],
      ]
    : [
        [-1, 0], [1, 0], [0, -1], [0, 1],
      ];
  const out: Array<{ row: number; col: number }> = [];
  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      out.push({ row: nr, col: nc });
    }
  }
  return out;
}

export function isAdjacent(
  a: { row: number; col: number },
  b: { row: number; col: number },
  allowDiagonal: boolean,
): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  if (dr === 0 && dc === 0) return false;
  if (allowDiagonal) return dr <= 1 && dc <= 1;
  return dr + dc === 1;
}

function tryPlaceWordOnGrid(
  letters: (string | null)[][],
  word: string,
  allowDiagonal: boolean,
  rng: () => number,
): Array<{ row: number; col: number }> | null {
  const rows = letters.length;
  const cols = letters[0]?.length ?? 0;
  const upper = word.toUpperCase().replace(/[^A-Z]/g, '');
  if (upper.length < 3 || upper.length > rows * cols) return null;

  const starts: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (letters[r][c] === null || letters[r][c] === upper[0]) {
        starts.push({ row: r, col: c });
      }
    }
  }
  // Shuffle starts
  for (let i = starts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [starts[i], starts[j]] = [starts[j], starts[i]];
  }

  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const path: Array<{ row: number; col: number }> = [];

  function dfs(r: number, c: number, idx: number): boolean {
    if (visited[r][c]) return false;
    const existing = letters[r][c];
    if (existing !== null && existing !== upper[idx]) return false;

    visited[r][c] = true;
    path.push({ row: r, col: c });
    if (idx === upper.length - 1) return true;

    const nbrs = getNeighbors(r, c, rows, cols, allowDiagonal);
    for (let i = nbrs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [nbrs[i], nbrs[j]] = [nbrs[j], nbrs[i]];
    }
    for (const nb of nbrs) {
      if (dfs(nb.row, nb.col, idx + 1)) return true;
    }

    path.pop();
    visited[r][c] = false;
    return false;
  }

  for (const st of starts.slice(0, 18)) {
    if (dfs(st.row, st.col, 0)) {
      return [...path];
    }
  }
  return null;
}

export function buildClueForTier(item: ArenaWordItem, tier: DifficultyTier): WordCrushClue {
  const upper = item.word.toUpperCase().replace(/[^A-Z]/g, '');
  const cfg = getDifficultyConfig(tier).wordCrushGrid;
  let displayClue = item.translation;
  let subClue: string | undefined;

  if (cfg.clueMode === 'vi_first_letter') {
    displayClue = item.translation;
    subClue = `${upper[0]}${'_'.repeat(Math.max(0, upper.length - 1))} (${upper.length} chữ)`;
  } else if (cfg.clueMode === 'vi_direct') {
    displayClue = item.translation;
    subClue = `${upper.length} chữ cái${item.pos ? ` · ${item.pos}` : ''}`;
  } else if (cfg.clueMode === 'cloze_vi') {
    if (item.example) {
      const regex = new RegExp(`\\b${item.word}\\w*\\b`, 'i');
      const masked = item.example.replace(regex, '______');
      displayClue = masked !== item.example ? masked : item.translation;
      subClue = `Nghĩa: ${item.translation} (${upper.length} chữ)`;
    } else {
      displayClue = item.translation;
      subClue = `${upper.length} chữ · ${item.topic}`;
    }
  } else if (cfg.clueMode === 'en_def_ipa') {
    if (item.example) {
      const regex = new RegExp(`\\b${item.word}\\w*\\b`, 'i');
      displayClue = item.example.replace(regex, '[ ____ ]');
    } else {
      displayClue = `Topic: ${item.topic} (${item.cefr})`;
    }
    subClue = `${item.ipa ? `${item.ipa} · ` : ''}${upper.length} chữ · ${item.translation}`;
  } else {
    // cryptic_en (Tier 5)
    if (item.example) {
      const regex = new RegExp(`\\b${item.word}\\w*\\b`, 'gi');
      displayClue = item.example.replace(regex, '████');
      subClue = `${item.ipa || item.pos || 'C2'} · ${upper.length} chữ`;
    } else {
      displayClue = `Từ học thuật (${item.cefr}) · ${item.topic}`;
      subClue = `${item.ipa ? `${item.ipa} · ` : ''}${upper.length} chữ`;
    }
  }

  return {
    id: item.id,
    word: upper,
    displayClue,
    subClue,
    translation: item.translation,
    ipa: item.ipa,
    example: item.example,
    points: Math.round((80 + upper.length * 18) * getDifficultyConfig(tier).apMultiplier),
    solved: false,
  };
}

let keyCounter = 0;
function nextCellKey(): string {
  keyCounter = (keyCounter + 1) % 1_000_000_000;
  return `wc-${keyCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function populateEmptyCellsWithWords(
  grid: (WordCrushCell | null)[][],
  candidates: ReadonlyArray<ArenaWordItem>,
  allowDiagonal: boolean,
  rng: () => number,
  tier: DifficultyTier,
  existingTargets: WordCrushClue[],
  desiredTargetCount: number,
  queuedWords: ArenaWordItem[],
): { activeTargets: WordCrushClue[]; remainingQueue: ArenaWordItem[] } {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  // Build mutable letter matrix preserving already-placed cells
  const letterMatrix: (string | null)[][] = grid.map((row) =>
    row.map((cell) => (cell ? cell.letter : null)),
  );

  const activeTargets = [...existingTargets];
  const remainingQueue = [...queuedWords];

  // Try to ensure every active target exists or place new ones up to desiredTargetCount
  const usedWords = new Set(activeTargets.map((t) => t.word));
  const pool = [...remainingQueue, ...candidates];

  for (let i = 0; i < pool.length && activeTargets.length < desiredTargetCount; i++) {
    const item = pool[i]!;
    const upper = item.word.toUpperCase().replace(/[^A-Z]/g, '');
    if (usedWords.has(upper) || upper.length < 3 || upper.length > Math.min(10, rows + cols - 1)) {
      continue;
    }
    const path = tryPlaceWordOnGrid(letterMatrix, upper, allowDiagonal, rng);
    if (path) {
      for (let k = 0; k < path.length; k++) {
        const { row, col } = path[k]!;
        letterMatrix[row][col] = upper[k]!;
      }
      usedWords.add(upper);
      activeTargets.push(buildClueForTier(item, tier));
      const qIdx = remainingQueue.findIndex((q) => q.id === item.id);
      if (qIdx >= 0) remainingQueue.splice(qIdx, 1);
    }
  }

  // Bias decoy letters from active target words on Tier 3+ so board looks deceptive!
  const biasLetters =
    tier >= 3 ? activeTargets.map((t) => t.word).join('') : undefined;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) {
        grid[r][c]!.row = r;
        grid[r][c]!.col = c;
        continue;
      }
      const ch = letterMatrix[r][c] ?? pickRandomLetter(rng, biasLetters);
      const roll = rng();
      const special = roll < 0.05 ? 'lightning' : roll < 0.11 ? 'gold' : 'none';
      grid[r][c] = {
        row: r,
        col: c,
        letter: ch,
        special,
        key: nextCellKey(),
      };
    }
  }

  return { activeTargets, remainingQueue };
}

export function createWordCrushBoard(
  seed: number,
  tier: DifficultyTier,
  wordBank: ReadonlyArray<ArenaWordItem>,
): WordCrushBoardState {
  const cfg = getDifficultyConfig(tier);
  const gCfg = cfg.wordCrushGrid;
  const rng = createPrng(seed);

  // Filter & shuffle words matching tier (+/- 1 for richness)
  const cleanPool = wordBank.filter((w) => /^[a-z]{3,10}$/i.test(w.word));
  const primary = cleanPool.filter((w) => w.tier === tier);
  const secondary = cleanPool.filter((w) => Math.abs(w.tier - tier) === 1);
  const fallback = cleanPool;

  const shuffleWithRng = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const orderedWords = [
    ...shuffleWithRng(primary),
    ...shuffleWithRng(secondary),
    ...shuffleWithRng(fallback),
  ];

  // Deduplicate by uppercase word
  const seen = new Set<string>();
  const uniqueWords: ArenaWordItem[] = [];
  for (const w of orderedWords) {
    const up = w.word.toUpperCase();
    if (!seen.has(up)) {
      seen.add(up);
      uniqueWords.push(w);
    }
  }

  const grid: (WordCrushCell | null)[][] = Array.from({ length: gCfg.rows }, () =>
    Array<WordCrushCell | null>(gCfg.cols).fill(null),
  );

  const { activeTargets, remainingQueue } = populateEmptyCellsWithWords(
    grid,
    uniqueWords,
    gCfg.allowDiagonal,
    rng,
    tier,
    [],
    gCfg.targetCount,
    uniqueWords,
  );

  const finalGrid = grid as WordCrushCell[][];

  // Add Ice tiles (Tier 4–5) & Bomb tiles (Tier 5) on cells not blocking every word
  if (gCfg.iceCount > 0) {
    let placed = 0;
    for (let attempt = 0; attempt < 40 && placed < gCfg.iceCount; attempt++) {
      const r = Math.floor(rng() * gCfg.rows);
      const c = Math.floor(rng() * gCfg.cols);
      const cell = finalGrid[r][c]!;
      if (cell.special === 'none') {
        cell.special = 'ice';
        cell.iceHp = 1;
        placed++;
      }
    }
  }

  if (gCfg.bombCount > 0) {
    let placed = 0;
    for (let attempt = 0; attempt < 40 && placed < gCfg.bombCount; attempt++) {
      const r = Math.floor(rng() * gCfg.rows);
      const c = Math.floor(rng() * gCfg.cols);
      const cell = finalGrid[r][c]!;
      if (cell.special === 'none') {
        cell.special = 'bomb';
        cell.bombTimer = gCfg.bombTurns;
        placed++;
      }
    }
  }

  return {
    seed,
    tier,
    rows: gCfg.rows,
    cols: gCfg.cols,
    allowDiagonal: gCfg.allowDiagonal,
    grid: finalGrid,
    activeTargets,
    queuedWords: remainingQueue.slice(0, 40),
    solvedWords: [],
    bonusWords: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    moves: 0,
    invalidMoves: 0,
    hintsLeft: cfg.hintsAllowed,
    livesLeft: cfg.lives,
    lastEventText: 'Vuốt hoặc chạm nối các chữ cái theo gợi ý để nghiền nát!',
    gameOverReason: null,
  };
}

/** Verify whether a target word can still be traced on the current grid */
export function findWordPathOnGrid(
  grid: WordCrushCell[][],
  word: string,
  allowDiagonal: boolean,
): Array<{ row: number; col: number }> | null {
  const upper = word.toUpperCase();
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const path: Array<{ row: number; col: number }> = [];

  function dfs(r: number, c: number, idx: number): boolean {
    const cell = grid[r]?.[c];
    if (!cell || visited[r][c]) return false;
    if (cell.special === 'ice' && (cell.iceHp ?? 1) > 0) return false;
    if (cell.letter !== upper[idx]) return false;

    visited[r][c] = true;
    path.push({ row: r, col: c });
    if (idx === upper.length - 1) return true;

    for (const nb of getNeighbors(r, c, rows, cols, allowDiagonal)) {
      if (dfs(nb.row, nb.col, idx + 1)) return true;
    }
    path.pop();
    visited[r][c] = false;
    return false;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (dfs(r, c, 0)) return [...path];
    }
  }
  return null;
}

export interface WordCrushMoveOutcome {
  accepted: boolean;
  kind: 'target' | 'bonus' | 'invalid';
  formedWord: string;
  pointsGained: number;
  crushedCoords: Array<{ row: number; col: number }>;
  board: WordCrushBoardState;
}

export function applyWordCrushMove(
  state: WordCrushBoardState,
  path: ReadonlyArray<{ row: number; col: number }>,
  validEnglishWords: ReadonlySet<string>,
  wordBank: ReadonlyArray<ArenaWordItem>,
): WordCrushMoveOutcome {
  if (state.gameOverReason || path.length < 3) {
    return {
      accepted: false,
      kind: 'invalid',
      formedWord: '',
      pointsGained: 0,
      crushedCoords: [],
      board: state,
    };
  }

  // Validate unique, in-bounds, non-iced, adjacent path
  const seen = new Set<string>();
  let formedWord = '';
  for (let i = 0; i < path.length; i++) {
    const pos = path[i]!;
    const cell = state.grid[pos.row]?.[pos.col];
    if (!cell) {
      return { accepted: false, kind: 'invalid', formedWord: '', pointsGained: 0, crushedCoords: [], board: state };
    }
    if (cell.special === 'ice' && (cell.iceHp ?? 1) > 0) {
      return {
        accepted: false,
        kind: 'invalid',
        formedWord: '',
        pointsGained: 0,
        crushedCoords: [],
        board: { ...state, lastEventText: 'Ô đang bị đóng băng! Nối từ cạnh bên để phá băng trước.' },
      };
    }
    const id = `${pos.row},${pos.col}`;
    if (seen.has(id)) {
      return { accepted: false, kind: 'invalid', formedWord: '', pointsGained: 0, crushedCoords: [], board: state };
    }
    if (i > 0 && !isAdjacent(path[i - 1]!, pos, state.allowDiagonal)) {
      return { accepted: false, kind: 'invalid', formedWord: '', pointsGained: 0, crushedCoords: [], board: state };
    }
    seen.add(id);
    formedWord += cell.letter;
  }

  const upper = formedWord.toUpperCase();
  const targetIdx = state.activeTargets.findIndex((t) => t.word === upper);
  const lower = upper.toLowerCase();
  const isBonus =
    targetIdx === -1 &&
    upper.length >= 3 &&
    validEnglishWords.has(lower) &&
    !state.bonusWords.includes(upper) &&
    !state.solvedWords.includes(upper);

  if (targetIdx === -1 && !isBonus) {
    const nextLives = state.livesLeft !== null ? Math.max(0, state.livesLeft - 1) : null;
    const gameOverReason = nextLives === 0 ? 'out_of_lives' : null;
    return {
      accepted: false,
      kind: 'invalid',
      formedWord: upper,
      pointsGained: 0,
      crushedCoords: [],
      board: {
        ...state,
        combo: 0,
        moves: state.moves + 1,
        invalidMoves: state.invalidMoves + 1,
        livesLeft: nextLives,
        gameOverReason,
        lastEventText:
          gameOverReason === 'out_of_lives'
            ? `Sai "${upper}" — hết 3 mạng sinh tử!`
            : `"${upper}" chưa khớp từ mục tiêu${nextLives !== null ? ` · Còn ${nextLives} ❤️` : ''}.`,
      },
    };
  }

  // Accepted crush! Clone grid cleanly
  const nextGrid: (WordCrushCell | null)[][] = state.grid.map((row) =>
    row.map((cell) => ({ ...cell })),
  );

  const crushSet = new Set<string>(path.map((p) => `${p.row},${p.col}`));
  let hasGold = false;
  let hasLightning = false;
  let defusedBombs = 0;

  for (const p of path) {
    const cell = nextGrid[p.row]?.[p.col];
    if (!cell) continue;
    if (cell.special === 'gold') hasGold = true;
    if (cell.special === 'lightning') {
      hasLightning = true;
      for (let c = 0; c < state.cols; c++) crushSet.add(`${p.row},${c}`);
    }
    if (cell.special === 'bomb') defusedBombs++;
  }

  // Melt adjacent ice tiles
  for (const coordStr of [...crushSet]) {
    const [r, c] = coordStr.split(',').map(Number);
    for (const nb of getNeighbors(r!, c!, state.rows, state.cols, false)) {
      const nbCell = nextGrid[nb.row]?.[nb.col];
      if (nbCell && nbCell.special === 'ice') {
        nbCell.special = 'none';
        nbCell.iceHp = 0;
      }
    }
  }

  const crushedCoords: Array<{ row: number; col: number }> = [];
  for (const coordStr of crushSet) {
    const [r, c] = coordStr.split(',').map(Number);
    crushedCoords.push({ row: r!, col: c! });
    nextGrid[r!][c!] = null;
  }

  // Gravity collapse column by column
  for (let c = 0; c < state.cols; c++) {
    let writeRow = state.rows - 1;
    for (let r = state.rows - 1; r >= 0; r--) {
      const cell = nextGrid[r][c];
      if (cell !== null) {
        nextGrid[writeRow][c] = { ...cell, row: writeRow, col: c };
        if (writeRow !== r) nextGrid[r][c] = null;
        writeRow--;
      }
    }
  }

  // Tick remaining bombs on board
  let bombExploded = false;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = nextGrid[r][c];
      if (cell && cell.special === 'bomb') {
        const nextTimer = (cell.bombTimer ?? 5) - 1;
        cell.bombTimer = nextTimer;
        if (nextTimer <= 0) bombExploded = true;
      }
    }
  }

  // Filter active targets: keep unsolved targets whose path is STILL valid on the collapsed grid!
  const remainingTargets: WordCrushClue[] = [];
  const nextSolved = [...state.solvedWords];
  const nextBonus = [...state.bonusWords];

  if (targetIdx >= 0) {
    nextSolved.push(upper);
  } else {
    nextBonus.push(upper);
  }

  for (let i = 0; i < state.activeTargets.length; i++) {
    if (i === targetIdx) continue;
    const clue = state.activeTargets[i]!;
    if (findWordPathOnGrid(nextGrid as WordCrushCell[][], clue.word, state.allowDiagonal)) {
      remainingTargets.push(clue);
    }
  }

  const rng = createPrng(state.seed + state.moves * 7919 + upper.length * 101);
  const desiredCount = getDifficultyConfig(state.tier).wordCrushGrid.targetCount;
  const { activeTargets, remainingQueue } = populateEmptyCellsWithWords(
    nextGrid,
    wordBank,
    state.allowDiagonal,
    rng,
    state.tier,
    remainingTargets,
    desiredCount,
    state.queuedWords,
  );

  // Double-check every active target is actually traceable on final grid
  const verifiedTargets = activeTargets.filter((t) =>
    Boolean(findWordPathOnGrid(nextGrid as WordCrushCell[][], t.word, state.allowDiagonal)),
  );

  const nextCombo = state.combo + 1;
  const nextBestCombo = Math.max(state.bestCombo, nextCombo);
  const baseWordPts =
    targetIdx >= 0
      ? state.activeTargets[targetIdx]!.points
      : Math.round((45 + upper.length * 12) * getDifficultyConfig(state.tier).apMultiplier);

  const comboBonus = Math.min(nextCombo - 1, 6) * 25;
  const specialBonus = (hasGold ? 60 : 0) + (hasLightning ? 80 : 0) + defusedBombs * 90;
  const pointsGained = baseWordPts + comboBonus + specialBonus;

  const eventParts: string[] = [];
  if (targetIdx >= 0) eventParts.push(`Nghiền chuẩn "${upper}" (+${pointsGained})`);
  else eventParts.push(`Từ thưởng "${upper}" (+${pointsGained})`);
  if (nextCombo >= 2) eventParts.push(`COMBO ×${nextCombo}!`);
  if (hasLightning) eventParts.push('⚡ Nổ Sét cả hàng!');
  if (defusedBombs > 0) eventParts.push('💣 Gỡ bom thành công!');

  const finalBoard: WordCrushBoardState = {
    ...state,
    grid: nextGrid as WordCrushCell[][],
    activeTargets: verifiedTargets.length > 0 ? verifiedTargets : activeTargets,
    queuedWords: remainingQueue,
    solvedWords: nextSolved,
    bonusWords: nextBonus,
    score: state.score + pointsGained,
    combo: nextCombo,
    bestCombo: nextBestCombo,
    moves: state.moves + 1,
    gameOverReason: bombExploded ? 'bomb_exploded' : null,
    lastEventText: bombExploded
      ? '💥 Ô Bom đã phát nổ! Ván chơi kết thúc.'
      : eventParts.join(' · '),
  };

  return {
    accepted: true,
    kind: targetIdx >= 0 ? 'target' : 'bonus',
    formedWord: upper,
    pointsGained,
    crushedCoords,
    board: finalBoard,
  };
}

export function shuffleWordCrushBoard(
  state: WordCrushBoardState,
  wordBank: ReadonlyArray<ArenaWordItem>,
): WordCrushBoardState {
  const newSeed = state.seed + state.moves * 997 + 42;
  const fresh = createWordCrushBoard(newSeed, state.tier, wordBank);
  return {
    ...fresh,
    solvedWords: state.solvedWords,
    bonusWords: state.bonusWords,
    score: state.score,
    combo: 0,
    bestCombo: state.bestCombo,
    moves: state.moves + 1,
    invalidMoves: state.invalidMoves,
    hintsLeft: state.hintsLeft,
    livesLeft: state.livesLeft,
    lastEventText: '🔀 Đã xáo trộn bảng chữ cái mới!',
  };
}

/**
 * Deterministic Bot simulation up to `elapsedSec` for a PvP match.
 * Allows server & client to agree on Bot score/words/combo without external timers.
 */
export function simulateBotProgress(
  bot: BotProfile,
  matchSeed: number,
  elapsedSec: number,
  durationSec: number,
): {
  score: number;
  wordsCrushed: number;
  bestCombo: number;
  accuracy: number;
  done: boolean;
  latestEvent: string | null;
} {
  const clampedElapsed = Math.max(0, Math.min(elapsedSec, durationSec));
  const rng = createPrng(matchSeed + bot.tier * 31337);

  let t = 3.5; // Initial reading delay
  let score = 0;
  let wordsCrushed = 0;
  let combo = 0;
  let bestCombo = 0;
  let attempts = 0;
  let latestEvent: string | null = null;

  const avgInterval = 60 / bot.wordsPerMinute;
  const tierMult = getDifficultyConfig(bot.tier).apMultiplier;

  while (t <= clampedElapsed && t < durationSec) {
    attempts++;
    const success = rng() <= bot.accuracy;
    if (success) {
      wordsCrushed++;
      const holdCombo = rng() <= bot.comboChance;
      combo = holdCombo ? combo + 1 : 1;
      bestCombo = Math.max(bestCombo, combo);
      const wordPts = Math.round((85 + bot.avgWordLength * 18) * tierMult + Math.min(combo - 1, 5) * 22);
      const lightning = rng() < bot.attackChance ? 65 : 0;
      score += wordPts + lightning;
      if (lightning > 0) {
        latestEvent = `${bot.avatarEmoji} ${bot.name} vừa tung combo ×${combo} (+${wordPts + lightning}đ)!`;
      }
    } else {
      combo = 0;
    }
    const jitter = 0.65 + rng() * 0.7;
    t += avgInterval * jitter;
  }

  const accuracy = attempts > 0 ? Math.round((wordsCrushed / attempts) * 100) : Math.round(bot.accuracy * 100);
  return {
    score,
    wordsCrushed,
    bestCombo,
    accuracy,
    done: elapsedSec >= durationSec,
    latestEvent,
  };
}
