import type { Difficulty } from '../../types';
import { shuffle, type Rng } from '../../utils/random';

export const SYMBOL_COUNT = 12;
export const BOARDS: Record<Difficulty, { pairs: number; columns: number }> = {
  easy: { pairs: 6, columns: 4 },
  normal: { pairs: 8, columns: 4 },
  hard: { pairs: 12, columns: 6 },
};

export function deal(difficulty: Difficulty, rng: Rng = Math.random): number[] {
  const symbols = shuffle(Array.from({ length: SYMBOL_COUNT }, (_, i) => i), rng).slice(0, BOARDS[difficulty].pairs);
  return shuffle([...symbols, ...symbols], rng);
}

/** 100 per pair, less 10 for each extra move and 2 for each second beyond 3 seconds per pair. */
export function memoryScore(pairs: number, moves: number, timeMs: number): number {
  const slow = Math.max(0, Math.floor(timeMs / 1000) - pairs * 3);
  return Math.max(pairs * 10, pairs * 100 - (moves - pairs) * 10 - slow * 2);
}
