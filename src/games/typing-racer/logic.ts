import type { Difficulty } from '../../types';
import { pick, shuffle, type Rng } from '../../utils/random';

const WHO = ['The night mechanic', 'A patient courier', 'Our youngest pilot', 'The quiet engineer', 'A retired champion', 'The harbor crew', 'My neighbor', 'The late shift', 'A nervous rookie', 'The map maker', 'One stubborn robot', 'The street musician'];
const DID = ['rebuilt', 'painted', 'raced', 'borrowed', 'polished', 'traded', 'measured', 'repaired', 'photographed', 'followed', 'tested', 'recorded'];
const WHAT = ['a silver engine', 'the longest bridge', 'an old scoreboard', 'seven paper kites', 'the loudest radio', 'a broken compass', 'the corner arcade', 'a crooked antenna', 'the winning ticket', 'a box of spare lights', 'the midnight train', 'a tiny weather station'];
const WHEN = ['before the rain arrived', 'while the city slept', 'after a long dinner', 'without asking anyone', 'during the final lap', 'as the lights came on', 'on the coldest morning', 'just in time for the show', 'with one hand on the rail', 'under a bright orange sky'];
const LINK = ['and', 'but', 'so', 'while'];
const THEN = ['nobody noticed the difference', 'the crowd asked for more', 'everything ran on time', 'the numbers finally made sense', 'the whole street cheered', 'it only worked twice', 'the clock kept ticking', 'we wrote down every step'];

export const PACE_WPM: Record<Difficulty, number> = { easy: 25, normal: 40, hard: 60 };

/** Builds a passage from word banks. Each phrase is used at most once per race. */
export function createPassage(difficulty: Difficulty, rng: Rng = Math.random): string {
  const count = { easy: 2, normal: 3, hard: 4 }[difficulty];
  const [who, did, what, when, then] = [WHO, DID, WHAT, WHEN, THEN].map((bank) => shuffle(bank, rng)) as [string[], string[], string[], string[], string[]];
  const sentences = Array.from({ length: count }, (_, i) => {
    const core = `${who[i]} ${did[i]} ${what[i]}`;
    if (difficulty === 'easy') return `${core} ${when[i]}`.toLowerCase();
    if (difficulty === 'hard' && i % 2 === 1) return `At ${1 + Math.floor(rng() * 12)}:${10 + Math.floor(rng() * 50)}, ${core.charAt(0).toLowerCase()}${core.slice(1)}; ${then[i]}.`;
    return i % 2 === 0 ? `${core} ${when[i]}.` : `${core}, ${pick(LINK, rng)} ${then[i]}.`;
  });
  return sentences.join(' ');
}

export interface TypingState {
  text: string;
  typed: string;
  keystrokes: number;
  mistakes: number;
}

export const createTyping = (text: string): TypingState => ({ text, typed: '', keystrokes: 0, mistakes: 0 });

/** Applies one key. Returns null for keys the race does not use. */
export function typeKey(state: TypingState, key: string): 'ok' | 'mistake' | 'erased' | null {
  if (key === 'Backspace') {
    state.typed = state.typed.slice(0, -1);
    return 'erased';
  }
  if (key.length !== 1 || isComplete(state)) return null;
  const ok = key === state.text[state.typed.length];
  state.typed += key;
  state.keystrokes += 1;
  if (!ok) state.mistakes += 1;
  return ok ? 'ok' : 'mistake';
}

export const isComplete = (s: TypingState): boolean => s.typed.length >= s.text.length;

export const correctChars = (s: TypingState): number => {
  let n = 0;
  for (let i = 0; i < s.typed.length; i++) if (s.typed[i] === s.text[i]) n++;
  return n;
};

/** Standard measure: five correct characters count as one word. */
export const wpm = (s: TypingState, seconds: number): number => (seconds > 0 ? (correctChars(s) / 5) * (60 / seconds) : 0);

/** Share of keystrokes that were right the first time. Corrections do not erase a mistake. */
export const accuracy = (s: TypingState): number => (s.keystrokes ? ((s.keystrokes - s.mistakes) / s.keystrokes) * 100 : 100);
