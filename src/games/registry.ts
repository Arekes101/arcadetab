import type { ArcadeState, GameId } from '../types';
import { formatClock, formatNumber } from '../utils/format';

export interface GameMeta {
  id: GameId;
  name: string;
  description: string;
  rating: 1 | 2 | 3;
  scoreUnit: string;
  controls: Array<{ keys: string; action: string }>;
  tip: string;
  /** Real-time games get a 3-2-1 before play starts or resumes. */
  countdown: boolean;
  /** P pauses, except where P is a letter you need to type. */
  pauseWithP: boolean;
}

export const RATING_LABEL = { 1: 'Easy', 2: 'Medium', 3: 'Hard' } as const;

export const GAMES: GameMeta[] = [
  {
    id: 'snake', name: 'Snake', description: 'Eat, grow, and stay out of your own way.', rating: 1, scoreUnit: 'pts',
    controls: [{ keys: 'Arrows / WASD', action: 'Steer' }],
    tip: 'A gold spark worth 30 appears after every fifth orb. It does not wait around.',
    countdown: true, pauseWithP: true,
  },
  {
    id: 'nova-siege', name: 'Nova Siege', description: 'Hold the line against shape-shifting raider squads.', rating: 3, scoreUnit: 'pts',
    controls: [{ keys: 'Left / Right or A / D', action: 'Move' }, { keys: 'Space (hold)', action: 'Fire' }],
    tip: 'Catch power cells: 3 fires a triple shot, S blocks one hit.',
    countdown: true, pauseWithP: true,
  },
  {
    id: 'memory-match', name: 'Memory Match', description: 'Turn two cards at a time and find every pair.', rating: 1, scoreUnit: 'pts',
    controls: [{ keys: 'Click', action: 'Flip a card' }, { keys: 'Arrows + Enter', action: 'Play by keyboard' }],
    tip: 'Difficulty sets the board: 6, 8 or 12 pairs. Fewer moves and less time score higher.',
    countdown: false, pauseWithP: true,
  },
  {
    id: 'typing-racer', name: 'Typing Racer', description: 'Type clean and fast to outrun the pace car.', rating: 2, scoreUnit: 'WPM',
    controls: [{ keys: 'Keyboard', action: 'Type the passage' }, { keys: 'Backspace', action: 'Fix a mistake' }],
    tip: 'The clock starts on your first key, so read ahead before you go.',
    countdown: false, pauseWithP: false,
  },
  {
    id: 'aim-trainer', name: 'Aim Trainer', description: 'Thirty seconds of targets that shrink and slip away.', rating: 2, scoreUnit: 'pts',
    controls: [{ keys: 'Click', action: 'Hit the target' }],
    tip: 'Quick hits and unbroken combos are worth up to three times as much.',
    countdown: true, pauseWithP: true,
  },
];

export const getGame = (id: string): GameMeta | undefined => GAMES.find((g) => g.id === id);

export function bestScoreLabel(state: ArcadeState, game: GameMeta): string | null {
  const { plays, bestScore } = state.stats.perGame[game.id];
  return plays ? `${formatNumber(bestScore)} ${game.scoreUnit}` : null;
}

/** Fastest Memory Match clear across all board sizes, or for one of them. */
export function bestMemoryTime(state: ArcadeState, difficulty?: keyof ArcadeState['stats']['memory']['bestTimeMs']): string | null {
  const times = state.stats.memory.bestTimeMs;
  const values = (difficulty ? [times[difficulty]] : Object.values(times)).filter((t): t is number => t !== null);
  return values.length ? formatClock(Math.min(...values)) : null;
}
