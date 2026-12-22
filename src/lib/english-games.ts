import { DETECTIVE_PUZZLES, GRAMMAR_PUZZLES, SENTENCE_PUZZLES, type GameMode, type GameWord } from '../data/english-games';
import { getDifficultyConfig, selectTieredDistractors } from './arena/difficulty-engine';
import type { ArenaWordItem, DifficultyTier } from './arena/types';
import {
  ARENA_WORD_BANK,
  getWordsForTier,
  TIERED_DETECTIVE_BANK,
  TIERED_GRAMMAR_BANK,
  TIERED_SENTENCE_BANK,
} from './arena/word-bank';

export interface GameRound {
  id: string;
  prompt: string;
  subPrompt?: string;
  answer: string;
  explanation: string;
  tiles: string[];
  options: string[];
  wrongIndex?: number;
  requiredLength?: number;
}

export function shuffleGame<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Tránh câu đố hiện sẵn đáp án, kể cả khi bộ sinh ngẫu nhiên trả lại thứ tự cũ. */
export function scrambleTiles(items: string[]): string[] {
  const result = shuffleGame(items);
  if (result.join(' ') === items.join(' ')) {
    const different = result.findIndex((item) => item !== result[0]);
    if (different > 0) [result[0], result[different]] = [result[different], result[0]];
  }
  return result;
}

export function normalizeGameAnswer(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();
}

/** Loại dữ liệu rỗng/trùng nghĩa để câu hỏi chọn từ không có hai đáp án cùng đúng. */
export function cleanGameWords(value: unknown): GameWord[] {
  if (!Array.isArray(value)) return [];
  const words = new Set<string>();
  const meanings = new Set<string>();
  const result: GameWord[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.word !== 'string' || typeof row.translation !== 'string') continue;
    const word = row.word.trim();
    const translation = row.translation.trim();
    const key = normalizeGameAnswer(word);
    const meaning = normalizeGameAnswer(translation);
    if (!word || !translation || !/[a-z]/i.test(word) || word.length > 80 || translation.length > 200 || words.has(key) || meanings.has(meaning)) continue;
    words.add(key);
    meanings.add(meaning);
    result.push({ id: `word-${result.length}`, word, translation, example: typeof row.example === 'string' ? row.example : undefined });
  }
  return result;
}

export function playableWords(mode: GameMode, words: GameWord[]): GameWord[] {
  const clean = cleanGameWords(words);
  return mode === 'scramble' ? clean.filter((w) => /^[a-z]{3,14}$/i.test(w.word) && new Set(w.word.toLowerCase()).size > 1) : clean;
}

function toArenaWordItems(words: GameWord[], tier: DifficultyTier): ArenaWordItem[] {
  return words.map((w, idx) => ({
    id: w.id || `custom-${idx}`,
    word: w.word,
    displayWord: w.word,
    translation: w.translation,
    example: w.example,
    topic: 'Custom',
    cefr: getDifficultyConfig(tier).cefr,
    tier,
  }));
}

function buildScrambleTilesWithDecoys(word: string, decoyCount: number): string[] {
  const base = word.toLowerCase().split('');
  if (decoyCount <= 0) return scrambleTiles(base);
  const alphabet = 'eariotnslcudpmhgbfywkvxz';
  const decoys: string[] = [];
  for (let i = 0; i < decoyCount; i++) {
    // Pick plausible vowel/consonant decoys not dominating too weirdly
    const pick = alphabet[Math.floor(Math.random() * 14)]!;
    decoys.push(pick);
  }
  return scrambleTiles([...base, ...decoys]);
}

function formatTieredPrompt(w: ArenaWordItem, tier: DifficultyTier): { prompt: string; subPrompt?: string } {
  if (tier === 1) {
    return {
      prompt: w.translation,
      subPrompt: `Gợi ý chữ đầu: "${w.word[0]?.toUpperCase()}" (${w.word.length} chữ cái)`,
    };
  }
  if (tier === 2) {
    return {
      prompt: w.translation,
      subPrompt: w.pos ? `Từ loại: ${w.pos}` : undefined,
    };
  }
  if (tier === 3 && w.example) {
    const masked = w.example.replace(new RegExp(`\\b${w.word}\\w*\\b`, 'i'), '______');
    return {
      prompt: masked !== w.example ? masked : w.translation,
      subPrompt: `Nghĩa: ${w.translation}`,
    };
  }
  if (tier >= 4 && w.example) {
    const masked = w.example.replace(new RegExp(`\\b${w.word}\\w*\\b`, 'gi'), '[ ____ ]');
    return {
      prompt: masked !== w.example ? masked : `(${w.cefr}) ${w.translation}`,
      subPrompt: tier === 4 ? `${w.ipa ? `${w.ipa} · ` : ''}${w.translation}` : `${w.ipa || w.cefr} · Chọn từ học thuật chuẩn nhất`,
    };
  }
  return { prompt: w.translation };
}

export function makeGameRounds(
  mode: GameMode,
  words: GameWord[],
  tier: DifficultyTier = 2,
  useCustomOnly = false,
): GameRound[] {
  const diffCfg = getDifficultyConfig(tier);

  if (mode === 'grammar') {
    const tiered = TIERED_GRAMMAR_BANK.filter((q) => q.tier === tier);
    const near = TIERED_GRAMMAR_BANK.filter((q) => Math.abs(q.tier - tier) <= 1);
    const legacy = GRAMMAR_PUZZLES.map((g) => ({ ...g, tier: 3 as DifficultyTier }));
    const combined = shuffleGame(tiered.length >= 4 ? [...tiered, ...near] : [...near, ...legacy]);
    const unique = combined.filter((q, idx, arr) => arr.findIndex((x) => x.id === q.id) === idx).slice(0, 8);
    return unique.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      subPrompt: `Độ khó ${diffCfg.name} (${diffCfg.cefr})`,
      answer: q.answer,
      explanation: q.explanation,
      tiles: [],
      options: shuffleGame(q.options),
    }));
  }

  if (mode === 'sentence') {
    const tiered = TIERED_SENTENCE_BANK.filter((q) => q.tier === tier);
    const near = TIERED_SENTENCE_BANK.filter((q) => Math.abs(q.tier - tier) <= 1);
    const legacy = SENTENCE_PUZZLES.map((s) => ({ ...s, tier: 4 as DifficultyTier, decoy: undefined as string | undefined }));
    const combined = shuffleGame(tiered.length >= 2 ? [...tiered, ...near] : [...near, ...legacy]);
    const unique = combined.filter((q, idx, arr) => arr.findIndex((x) => x.id === q.id) === idx).slice(0, 6);
    return unique.map((q) => {
      const answerWords = q.answer.split(' ');
      const tiles =
        tier === 5 && q.decoy
          ? scrambleTiles([...answerWords, q.decoy])
          : scrambleTiles(answerWords);
      return {
        id: q.id,
        prompt: q.prompt,
        subPrompt: tier === 5 && q.decoy ? '⚠️ Cảnh báo: Có 1 mảnh ghép nhiễu!' : undefined,
        answer: q.answer,
        explanation: q.explanation,
        tiles,
        options: [],
        requiredLength: answerWords.length,
      };
    });
  }

  if (mode === 'detective') {
    const tiered = TIERED_DETECTIVE_BANK.filter((q) => q.tier === tier);
    const near = TIERED_DETECTIVE_BANK.filter((q) => Math.abs(q.tier - tier) <= 1);
    const legacy = DETECTIVE_PUZZLES.map((d) => ({ ...d, tier: 4 as DifficultyTier }));
    const combined = shuffleGame(tiered.length >= 2 ? [...tiered, ...near] : [...near, ...legacy]);
    const unique = combined.filter((q, idx, arr) => arr.findIndex((x) => x.id === q.id) === idx).slice(0, 6);
    return unique.map((q) => {
      const tiles = q.sentence.split(' ');
      const corrected = [...tiles];
      corrected[q.wrongIndex] = q.replacement;
      return {
        id: q.id,
        prompt: q.sentence,
        subPrompt: `Tầng ${tier} · Tìm từ sai ngữ pháp trong câu`,
        answer: corrected.join(' '),
        explanation: `${tiles[q.wrongIndex]} → ${q.replacement}. ${q.explanation}`,
        tiles,
        options: [],
        wrongIndex: q.wrongIndex,
      };
    });
  }

  // Vocabulary modes (sprint, scramble, memory)
  const cleanCustom = playableWords(mode, words);
  const arenaPool: ArenaWordItem[] = useCustomOnly && cleanCustom.length >= 6
    ? toArenaWordItems(cleanCustom, tier)
    : cleanCustom.length >= 8 && words.length > 0 && tier <= 2
      ? [...toArenaWordItems(cleanCustom, tier), ...getWordsForTier(tier, 24)]
      : getWordsForTier(tier, 28);

  const validForMode =
    mode === 'scramble'
      ? arenaPool.filter((w) => /^[a-z]{3,12}$/i.test(w.word) && new Set(w.word.toLowerCase()).size > 1)
      : arenaPool;

  const fallbackPool = validForMode.length >= 6 ? validForMode : ARENA_WORD_BANK.filter((w) => /^[a-z]{3,12}$/i.test(w.word));
  const roundCount = mode === 'sprint' ? 20 : 8;
  const picked = shuffleGame(fallbackPool).slice(0, roundCount);

  return picked.map((w) => {
    const formatted = formatTieredPrompt(w, tier);
    const distractors =
      mode === 'sprint'
        ? selectTieredDistractors(w, fallbackPool, tier, 3).map((d) => d.word)
        : [];
    return {
      id: w.id,
      prompt: formatted.prompt,
      subPrompt: formatted.subPrompt,
      answer: w.word,
      explanation: `${w.word}${w.ipa ? ` ${w.ipa}` : ''} = ${w.translation}.${w.example ? ` Ví dụ: ${w.example}` : ''}`,
      tiles:
        mode === 'scramble'
          ? buildScrambleTilesWithDecoys(w.word, diffCfg.scrambleDecoyCount)
          : [],
      options: mode === 'sprint' ? shuffleGame([w.word, ...distractors]) : [],
      requiredLength: w.word.length,
    };
  });
}

export interface GameResult {
  score: number;
  correct: number;
  attempts: number;
  combo: number;
  bestCombo: number;
}

export const EMPTY_GAME_RESULT: GameResult = { score: 0, correct: 0, attempts: 0, combo: 0, bestCombo: 0 };

export function scoreGameAnswer(previous: GameResult, correct: boolean): GameResult {
  const combo = correct ? previous.combo + 1 : 0;
  return {
    score: previous.score + (correct ? 100 + Math.min(combo - 1, 5) * 20 : 0),
    correct: previous.correct + Number(correct), attempts: previous.attempts + 1,
    combo, bestCombo: Math.max(previous.bestCombo, combo),
  };
}

const ALL_MODES: readonly GameMode[] = [
  'wordcrush_solo',
  'memory',
  'sprint',
  'scramble',
  'word_chain',
  'synonym_clash',
  'audio_blitz',
  'detective',
  'grammar',
  'sentence',
];

export function parseGameRecords(raw: string | null): Partial<Record<GameMode, number>> {
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const records: Partial<Record<GameMode, number>> = {};
    for (const mode of ALL_MODES) {
      const score = (parsed as Record<string, unknown>)[mode];
      if (typeof score === 'number' && Number.isFinite(score) && score >= 0) records[mode] = score;
    }
    return records;
  } catch { return {}; }
}
