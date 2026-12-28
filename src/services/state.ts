import {
  DIFFICULTIES,
  GAME_IDS,
  type ArcadeState,
  type DayStats,
  type Difficulty,
  type GameId,
  type PerGameStats,
} from '../types';
import { dateKey } from '../utils/dates';
import { createDaily, isChallengeId } from './challenges';
import { levelFromXp } from './levels';

export const DEFAULT_NAME = 'Player One';
export const NAME_MAX = 16;
export const AVATAR_COUNT = 6;
const MAX_DAYS_KEPT = 400;

export function createDefaultState(now: Date = new Date()): ArcadeState {
  return {
    version: 1,
    player: { name: DEFAULT_NAME, avatar: 0, level: 1, xp: 0 },
    achievements: {},
    stats: {
      perGame: Object.fromEntries(
        GAME_IDS.map((id): [GameId, PerGameStats] => [id, { plays: 0, playMs: 0, xp: 0, bestScore: 0 }]),
      ) as Record<GameId, PerGameStats>,
      days: {},
      typing: { wpmSum: 0, bestWpm: 0, bestAccuracy: 0, recentWpm: [] },
      aim: { hits: 0, clicks: 0, reactionSumMs: 0, bestReactionMs: null, bestAccuracy: 0 },
      memory: { bestTimeMs: { easy: null, normal: null, hard: null }, sharpWins: 0 },
      nova: { bestWave: 0, kills: 0 },
      dailySweeps: 0,
    },
    daily: createDaily(dateKey(now)),
    streak: { current: 0, best: 0, lastPlayed: null },
    settings: { sound: true, music: true, animations: true, difficulty: 'normal' },
  };
}

type Dict = Record<string, unknown>;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dict = (v: unknown): Dict => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {});
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

/**
 * Turns whatever is in storage into a valid state. Every field is checked on its own, so data from an
 * older version, or one damaged field, never costs the player the rest of their progress.
 */
export function normalizeState(raw: unknown, now: Date = new Date()): ArcadeState {
  const base = createDefaultState(now);
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Dict;
  const player = dict(src.player);
  const stats = dict(src.stats);
  const typing = dict(stats.typing);
  const aim = dict(stats.aim);
  const memory = dict(stats.memory);
  const nova = dict(stats.nova);
  const settings = dict(src.settings);
  const streak = dict(src.streak);
  const daily = dict(src.daily);
  const xp = Math.floor(num(player.xp));

  for (const id of GAME_IDS) {
    const g = dict(dict(stats.perGame)[id]);
    base.stats.perGame[id] = {
      plays: num(g.plays),
      playMs: num(g.playMs),
      xp: num(g.xp),
      bestScore: num(g.bestScore),
    };
  }

  const days = Object.entries(dict(stats.days))
    .filter(([key]) => DATE.test(key))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MAX_DAYS_KEPT)
    .map(([key, value]): [string, DayStats] => {
      const d = dict(value);
      return [key, { games: num(d.games), xp: num(d.xp), playMs: num(d.playMs) }];
    });

  const savedDaily = Array.isArray(daily.challenges) ? daily.challenges.map(dict) : [];
  const dailyIsValid =
    typeof daily.date === 'string' &&
    DATE.test(daily.date) &&
    savedDaily.length === 3 &&
    savedDaily.every((c) => typeof c.id === 'string' && isChallengeId(c.id));

  return {
    version: 1,
    player: {
      name: typeof player.name === 'string' && player.name.trim() ? player.name.trim().slice(0, NAME_MAX) : DEFAULT_NAME,
      avatar: Math.floor(num(player.avatar)) % AVATAR_COUNT,
      level: levelFromXp(xp),
      xp,
    },
    achievements: Object.fromEntries(
      Object.entries(dict(src.achievements)).filter((e): e is [string, number] => num(e[1]) > 0),
    ),
    stats: {
      perGame: base.stats.perGame,
      days: Object.fromEntries(days),
      typing: {
        wpmSum: num(typing.wpmSum),
        bestWpm: num(typing.bestWpm),
        bestAccuracy: num(typing.bestAccuracy),
        recentWpm: Array.isArray(typing.recentWpm) ? typing.recentWpm.map(num).slice(-20) : [],
      },
      aim: {
        hits: num(aim.hits),
        clicks: num(aim.clicks),
        reactionSumMs: num(aim.reactionSumMs),
        bestReactionMs: numOrNull(aim.bestReactionMs),
        bestAccuracy: num(aim.bestAccuracy),
      },
      memory: {
        bestTimeMs: Object.fromEntries(
          DIFFICULTIES.map((d) => [d, numOrNull(dict(memory.bestTimeMs)[d])]),
        ) as Record<Difficulty, number | null>,
        sharpWins: num(memory.sharpWins),
      },
      nova: { bestWave: num(nova.bestWave), kills: num(nova.kills) },
      dailySweeps: num(stats.dailySweeps),
    },
    daily: dailyIsValid
      ? {
          date: daily.date as string,
          challenges: savedDaily.map((c) => ({
            id: c.id as string,
            progress: num(c.progress),
            completed: c.completed === true,
          })),
        }
      : base.daily,
    streak: {
      current: num(streak.current),
      best: num(streak.best),
      lastPlayed: typeof streak.lastPlayed === 'string' && DATE.test(streak.lastPlayed) ? streak.lastPlayed : null,
    },
    settings: {
      sound: bool(settings.sound, true),
      music: bool(settings.music, true),
      animations: bool(settings.animations, true),
      difficulty: DIFFICULTIES.find((d) => d === settings.difficulty) ?? 'normal',
    },
  };
}
