import { GAME_IDS, type ArcadeState, type DayStats } from '../types';
import { addDays, dateKey, lastDays } from '../utils/dates';

export const totalGames = (s: ArcadeState): number =>
  GAME_IDS.reduce((sum, id) => sum + s.stats.perGame[id].plays, 0);

export const totalPlayMs = (s: ArcadeState): number =>
  GAME_IDS.reduce((sum, id) => sum + s.stats.perGame[id].playMs, 0);

/** null means "not measured yet", which the UI shows as a dash rather than a zero. */
export function averageWpm(s: ArcadeState): number | null {
  const runs = s.stats.perGame['typing-racer'].plays;
  return runs ? s.stats.typing.wpmSum / runs : null;
}

export const averageReactionMs = (s: ArcadeState): number | null =>
  s.stats.aim.hits ? s.stats.aim.reactionSumMs / s.stats.aim.hits : null;

export const bestAccuracy = (s: ArcadeState): number | null =>
  Math.max(s.stats.typing.bestAccuracy, s.stats.aim.bestAccuracy) || null;

/** A streak stays alive until a full calendar day passes without a finished game. */
export function currentStreak(s: ArcadeState, now: Date = new Date()): number {
  const { lastPlayed, current } = s.streak;
  return lastPlayed === dateKey(now) || lastPlayed === dateKey(addDays(now, -1)) ? current : 0;
}

export function recentDays(s: ArcadeState, count: number, now: Date = new Date()): Array<DayStats & { date: Date }> {
  return lastDays(count, now).map((date) => ({
    date,
    ...(s.stats.days[dateKey(date)] ?? { games: 0, xp: 0, playMs: 0 }),
  }));
}
