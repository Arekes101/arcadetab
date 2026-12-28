import type { ArcadeState, GameId, GameResult } from '../types';
import { hashString, seededRng, shuffle } from '../utils/random';

export interface ChallengeDef {
  id: string;
  game: GameId;
  text: string;
  target: number;
  xp: number;
  /** "best": reach the target in one run. "sum": add up over the day's runs. */
  mode: 'best' | 'sum';
  measure: (result: GameResult) => number;
}

const CHALLENGES: ChallengeDef[] = [
  { id: 'snake-50', game: 'snake', text: 'Score 50 in Snake', target: 50, xp: 40, mode: 'best', measure: (r) => r.score },
  { id: 'snake-150', game: 'snake', text: 'Score 150 in Snake', target: 150, xp: 70, mode: 'best', measure: (r) => r.score },
  { id: 'snake-3-runs', game: 'snake', text: 'Play 3 rounds of Snake', target: 3, xp: 40, mode: 'sum', measure: () => 1 },
  { id: 'nova-wave-3', game: 'nova-siege', text: 'Reach wave 3 in Nova Siege', target: 3, xp: 50, mode: 'best', measure: (r) => r.metrics.wave ?? 0 },
  { id: 'nova-kills-40', game: 'nova-siege', text: 'Destroy 40 raiders in Nova Siege', target: 40, xp: 60, mode: 'sum', measure: (r) => r.metrics.kills ?? 0 },
  { id: 'memory-1', game: 'memory-match', text: 'Complete a Memory Match game', target: 1, xp: 30, mode: 'sum', measure: () => 1 },
  { id: 'memory-3', game: 'memory-match', text: 'Complete 3 Memory Match games', target: 3, xp: 60, mode: 'sum', measure: () => 1 },
  { id: 'typing-40', game: 'typing-racer', text: 'Reach 40 WPM in Typing Racer', target: 40, xp: 50, mode: 'best', measure: (r) => r.metrics.wpm ?? 0 },
  { id: 'typing-95', game: 'typing-racer', text: 'Finish a race with 95% accuracy', target: 95, xp: 50, mode: 'best', measure: (r) => r.metrics.accuracy ?? 0 },
  { id: 'aim-30', game: 'aim-trainer', text: 'Hit 30 targets in one Aim Trainer round', target: 30, xp: 50, mode: 'best', measure: (r) => r.metrics.hits ?? 0 },
  { id: 'aim-80-total', game: 'aim-trainer', text: 'Hit 80 targets in Aim Trainer today', target: 80, xp: 60, mode: 'sum', measure: (r) => r.metrics.hits ?? 0 },
];

const byId = new Map(CHALLENGES.map((c) => [c.id, c]));
export const isChallengeId = (id: string): boolean => byId.has(id);
export function getChallenge(id: string): ChallengeDef {
  const def = byId.get(id);
  if (!def) throw new Error(`Unknown challenge: ${id}`);
  return def;
}

/** Three challenges from three different games, fixed for a given calendar date. */
export function pickChallenges(date: string): ChallengeDef[] {
  const rng = seededRng(hashString(`arcadetab:${date}`));
  const games = shuffle([...new Set(CHALLENGES.map((c) => c.game))], rng).slice(0, 3);
  return games.map((game) => shuffle(CHALLENGES.filter((c) => c.game === game), rng)[0]!);
}

export function createDaily(date: string): ArcadeState['daily'] {
  return { date, challenges: pickChallenges(date).map((c) => ({ id: c.id, progress: 0, completed: false })) };
}

/** Returns the same object when today's challenges are already in place. */
export function rollDaily(state: ArcadeState, today: string): ArcadeState {
  return state.daily.date === today ? state : { ...state, daily: createDaily(today) };
}
