import type { ArcadeState, Difficulty, GameResult, Rewards } from '../types';
import { addDays, dateKey } from '../utils/dates';
import { findNewlyUnlocked } from './achievements';
import { getChallenge, rollDaily } from './challenges';
import { levelFromXp } from './levels';

const DIFFICULTY_XP: Record<Difficulty, number> = { easy: 0.8, normal: 1, hard: 1.3 };
const MIN_XP = 5;
/** Below this many hits, an accuracy figure says more about luck than aim. */
const MIN_HITS_FOR_ACCURACY = 10;

/** XP for one run. Each game rewards the thing it is about. */
export function computeXp({ game, score, difficulty, metrics: m }: GameResult): number {
  let xp = 0;
  switch (game) {
    case 'snake':
      xp = score * 0.3;
      break;
    case 'nova-siege':
      xp = score * 0.04 + (m.wave ?? 1) * 5;
      break;
    case 'memory-match': {
      const pairs = m.pairs ?? 0;
      xp = pairs * 3 + 20 * (pairs / Math.max(m.moves ?? pairs, pairs, 1));
      break;
    }
    case 'typing-racer':
      xp = (m.wpm ?? 0) * 0.8 * ((m.accuracy ?? 0) / 100);
      break;
    case 'aim-trainer':
      xp = (m.hits ?? 0) * 0.8 + ((m.hits ?? 0) >= MIN_HITS_FOR_ACCURACY ? (m.accuracy ?? 0) * 0.15 : 0);
      break;
  }
  return Math.max(MIN_XP, Math.round(xp * DIFFICULTY_XP[difficulty]));
}

/** Folds one finished run into the state. Pure: the input state is left untouched. */
export function applyGameResult(
  previous: ArcadeState,
  result: GameResult,
  now: Date = new Date(),
): { state: ArcadeState; rewards: Rewards } {
  const today = dateKey(now);
  const state = structuredClone(rollDaily(previous, today));
  const { stats, player, streak } = state;
  const { metrics: m } = result;
  const game = stats.perGame[result.game];
  const xpBefore = player.xp;
  const levelBefore = player.level;
  const runXp = computeXp(result);
  const newBest = result.score > game.bestScore;

  game.plays += 1;
  game.playMs += result.durationMs;
  game.bestScore = Math.max(game.bestScore, result.score);

  switch (result.game) {
    case 'typing-racer': {
      const wpm = m.wpm ?? 0;
      stats.typing.wpmSum += wpm;
      stats.typing.bestWpm = Math.max(stats.typing.bestWpm, wpm);
      stats.typing.bestAccuracy = Math.max(stats.typing.bestAccuracy, m.accuracy ?? 0);
      stats.typing.recentWpm = [...stats.typing.recentWpm, wpm].slice(-20);
      break;
    }
    case 'aim-trainer': {
      const hits = m.hits ?? 0;
      stats.aim.hits += hits;
      stats.aim.clicks += m.clicks ?? 0;
      stats.aim.reactionSumMs += hits * (m.avgReactionMs ?? 0);
      if (hits >= MIN_HITS_FOR_ACCURACY) {
        stats.aim.bestAccuracy = Math.max(stats.aim.bestAccuracy, m.accuracy ?? 0);
        stats.aim.bestReactionMs = Math.min(stats.aim.bestReactionMs ?? Infinity, m.avgReactionMs ?? Infinity);
      }
      break;
    }
    case 'memory-match': {
      const best = stats.memory.bestTimeMs[result.difficulty];
      const time = m.timeMs ?? 0;
      if (time > 0 && (best === null || time < best)) stats.memory.bestTimeMs[result.difficulty] = time;
      if (result.difficulty !== 'easy' && (m.moves ?? Infinity) < (m.pairs ?? 0) * 2) stats.memory.sharpWins += 1;
      break;
    }
    case 'nova-siege':
      stats.nova.bestWave = Math.max(stats.nova.bestWave, m.wave ?? 0);
      stats.nova.kills += m.kills ?? 0;
      break;
    case 'snake':
      break;
  }

  if (streak.lastPlayed !== today) {
    streak.current = streak.lastPlayed === dateKey(addDays(now, -1)) ? streak.current + 1 : 1;
    streak.lastPlayed = today;
    streak.best = Math.max(streak.best, streak.current);
  }

  const addXp = (amount: number) => {
    player.xp += amount;
    player.level = levelFromXp(player.xp);
  };
  addXp(runXp);

  const finished: string[] = [];
  for (const entry of state.daily.challenges) {
    const def = getChallenge(entry.id);
    if (entry.completed || def.game !== result.game) continue;
    const value = def.measure(result);
    entry.progress = Math.min(def.target, def.mode === 'sum' ? entry.progress + value : Math.max(entry.progress, value));
    if (entry.progress >= def.target) {
      entry.completed = true;
      finished.push(def.id);
      addXp(def.xp);
    }
  }
  if (finished.length > 0 && state.daily.challenges.every((c) => c.completed)) stats.dailySweeps += 1;

  // Achievement XP can lift the level, which can itself unlock another achievement.
  const unlocked: string[] = [];
  for (let found = findNewlyUnlocked(state); found.length > 0; found = findNewlyUnlocked(state)) {
    for (const def of found) {
      state.achievements[def.id] = now.getTime();
      unlocked.push(def.id);
      addXp(def.xp);
    }
  }

  const totalXp = player.xp - xpBefore;
  game.xp += totalXp;
  const day = stats.days[today] ?? { games: 0, xp: 0, playMs: 0 };
  stats.days[today] = {
    games: day.games + 1,
    xp: day.xp + totalXp,
    playMs: day.playMs + result.durationMs,
  };

  return {
    state,
    rewards: {
      runXp,
      totalXp,
      xpBefore,
      xpAfter: player.xp,
      levelBefore,
      levelAfter: player.level,
      newBest,
      achievements: unlocked,
      challenges: finished,
    },
  };
}
