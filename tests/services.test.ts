import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getChallenge, pickChallenges, rollDaily } from '../src/services/challenges';
import { levelFromXp, levelProgress, xpAtLevel, xpToAdvance } from '../src/services/levels';
import { applyGameResult, computeXp } from '../src/services/progression';
import { createDefaultState, normalizeState } from '../src/services/state';
import { averageReactionMs, averageWpm, currentStreak, totalGames } from '../src/services/stats';
import type { ArcadeState, GameResult } from '../src/types';
import { addDays, dateKey, msUntilMidnight } from '../src/utils/dates';

const NOON = new Date(2026, 4, 10, 12);
const run = (patch: Partial<GameResult> = {}): GameResult => ({
  game: 'snake', difficulty: 'normal', score: 0, durationMs: 10_000, metrics: {}, ...patch,
});
const play = (s: ArcadeState, r: GameResult, at = NOON) => applyGameResult(s, r, at);

describe('levels', () => {
  it('has consistent thresholds', () => {
    for (let l = 1; l < 40; l++) {
      expect(xpAtLevel(l + 1) - xpAtLevel(l)).toBe(xpToAdvance(l));
      expect(levelFromXp(xpAtLevel(l))).toBe(l);
      expect(levelFromXp(xpAtLevel(l + 1) - 1)).toBe(l);
    }
    expect(levelProgress(100)).toMatchObject({ level: 2, into: 0, needed: 150 });
  });
});

describe('progression', () => {
  it('rewards performance and difficulty', () => {
    expect(computeXp(run({ score: 0 }))).toBe(5);
    expect(computeXp(run({ score: 200 }))).toBe(60);
    expect(computeXp(run({ score: 200, difficulty: 'hard' }))).toBe(78);
    expect(computeXp(run({ game: 'typing-racer', metrics: { wpm: 50, accuracy: 100 } }))).toBe(40);
    expect(computeXp(run({ game: 'aim-trainer', metrics: { hits: 0, clicks: 0, accuracy: 0 } }))).toBe(5);
  });

  it('adds up XP from run, challenges and achievements, without mutating its input', () => {
    const before = createDefaultState(NOON);
    before.daily.challenges[0] = { id: 'snake-50', progress: 0, completed: false };
    const copy = structuredClone(before);
    const { state, rewards } = play(before, run({ score: 100 }));
    expect(before).toEqual(copy);
    // 30 run + 40 challenge + 25 First Blood + 50 Snake Master
    expect(rewards.challenges).toContain('snake-50');
    expect(rewards.achievements).toEqual(['first-blood', 'snake-master']);
    const others = rewards.challenges.filter((c) => c !== 'snake-50').reduce((n, c) => n + getChallenge(c).xp, 0);
    expect(state.player.xp).toBe(145 + others);
    expect(rewards.totalXp).toBe(state.player.xp);
    expect(state.player.level).toBe(levelFromXp(state.player.xp));
    expect(state.stats.days[dateKey(NOON)]).toEqual({ games: 1, xp: state.player.xp, playMs: 10_000 });
  });

  it('unlocks an achievement only once and only at its threshold', () => {
    let s = play(createDefaultState(NOON), run({ score: 90 })).state;
    expect(s.achievements['snake-master']).toBeUndefined();
    const second = play(s, run({ score: 100 }));
    expect(second.rewards.achievements).toEqual(['snake-master']);
    s = second.state;
    expect(play(s, run({ score: 300 })).rewards.achievements).toEqual([]);
  });

  it('covers every requested achievement condition', () => {
    let s = createDefaultState(NOON);
    s = play(s, run({ game: 'aim-trainer', metrics: { hits: 30, clicks: 40, accuracy: 75, avgReactionMs: 500 } })).state;
    expect(s.achievements.sharpshooter).toBeUndefined();
    s = play(s, run({ game: 'aim-trainer', metrics: { hits: 20, clicks: 20, accuracy: 100, avgReactionMs: 400 } })).state;
    expect(s.achievements.sharpshooter).toBeDefined();
    expect(averageReactionMs(s)).toBe(460);
    s = play(s, run({ game: 'typing-racer', metrics: { wpm: 69, accuracy: 98 } })).state;
    expect(s.achievements['speed-demon']).toBeUndefined();
    s = play(s, run({ game: 'typing-racer', metrics: { wpm: 71, accuracy: 98 } })).state;
    expect(s.achievements['speed-demon']).toBeDefined();
    expect(averageWpm(s)).toBe(70);
    s = play(s, run({ game: 'memory-match', metrics: { pairs: 8, moves: 20, timeMs: 40_000 } })).state;
    expect(s.achievements['memory-genius']).toBeDefined();
    while (totalGames(s) < 49) s = play(s, run()).state;
    expect(s.achievements['arcade-addict']).toBeUndefined();
    s = play(s, run()).state;
    expect(s.achievements['arcade-addict']).toBeDefined();
    for (let d = 1; d <= 6; d++) s = play(s, run(), addDays(NOON, d)).state;
    expect(s.achievements.dedicated).toBeDefined();
  });

  it('keeps the fastest memory time per difficulty', () => {
    let s = createDefaultState(NOON);
    for (const timeMs of [40_000, 30_000, 50_000]) s = play(s, run({ game: 'memory-match', metrics: { pairs: 8, moves: 9, timeMs } })).state;
    expect(s.stats.memory.bestTimeMs).toEqual({ easy: null, normal: 30_000, hard: null });
  });

  it('extends, holds and breaks streaks', () => {
    let s = play(createDefaultState(NOON), run()).state;
    s = play(s, run()).state;
    expect(s.streak.current).toBe(1);
    s = play(s, run(), addDays(NOON, 1)).state;
    expect(s.streak.current).toBe(2);
    expect(currentStreak(s, addDays(NOON, 2))).toBe(2);
    expect(currentStreak(s, addDays(NOON, 3))).toBe(0);
    s = play(s, run(), addDays(NOON, 5)).state;
    expect(s.streak).toMatchObject({ current: 1, best: 2 });
  });
});

describe('daily challenges', () => {
  it('picks three different games, the same way all day', () => {
    for (let d = 0; d < 200; d++) {
      const key = dateKey(addDays(NOON, d));
      const picked = pickChallenges(key);
      expect(new Set(picked.map((c) => c.game)).size).toBe(3);
      expect(pickChallenges(key).map((c) => c.id)).toEqual(picked.map((c) => c.id));
    }
  });

  it('resets on a new date only', () => {
    const s = createDefaultState(NOON);
    s.daily.challenges[0]!.completed = true;
    expect(rollDaily(s, dateKey(NOON))).toBe(s);
    const next = rollDaily(s, dateKey(addDays(NOON, 1)));
    expect(next.daily.challenges.every((c) => !c.completed && c.progress === 0)).toBe(true);
  });

  it('accumulates "sum" challenges, keeps the best for "best", and pays once', () => {
    let s = createDefaultState(NOON);
    s.daily.challenges = ['aim-80-total', 'snake-50', 'memory-1'].map((id) => ({ id, progress: 0, completed: false }));
    const aim = run({ game: 'aim-trainer', metrics: { hits: 45, clicks: 50, accuracy: 90, avgReactionMs: 500 } });
    s = play(s, aim).state;
    expect(s.daily.challenges[0]).toMatchObject({ progress: 45, completed: false });
    const r = play(s, aim);
    expect(r.rewards.challenges).toEqual(['aim-80-total']);
    expect(play(r.state, aim).rewards.challenges).toEqual([]);
    s = play(play(r.state, run({ score: 40 })).state, run({ score: 30 })).state;
    expect(s.daily.challenges[1]).toMatchObject({ progress: 40, completed: false });
    s = play(s, run({ score: 60 })).state;
    const last = play(s, run({ game: 'memory-match', metrics: { pairs: 6, moves: 9, timeMs: 1000 } }));
    expect(last.state.stats.dailySweeps).toBe(1);
    expect(last.rewards.achievements).toContain('clean-sweep');
  });

  it('measures midnight in local time', () => {
    expect(msUntilMidnight(new Date(2026, 4, 10, 23, 59, 0))).toBe(60_000);
  });
});

describe('normalizeState', () => {
  it('survives junk and keeps valid fields beside damaged ones', () => {
    for (const junk of [null, undefined, 5, 'x', [], {}]) expect(normalizeState(junk).player.level).toBe(1);
    const s = normalizeState({ player: { xp: 260, level: 99, name: 7 }, stats: { perGame: { snake: { plays: 3, bestScore: 'NaN' } }, days: { nope: 1 } }, settings: { sound: 'yes', difficulty: 'hard' } });
    expect(s.player).toMatchObject({ xp: 260, level: 3, name: 'Player One' });
    expect(s.stats.perGame.snake).toMatchObject({ plays: 3, bestScore: 0 });
    expect(s.stats.days).toEqual({});
    expect(s.settings).toMatchObject({ sound: true, difficulty: 'hard' });
  });
  it('round-trips a real state', () => {
    const s = play(createDefaultState(NOON), run({ score: 120 })).state;
    expect(normalizeState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('storage', () => {
  let store: Record<string, unknown>;
  let failGet = false;
  let failSet = false;
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    store = {};
    failGet = failSet = false;
    vi.stubGlobal('chrome', { storage: { local: {
      get: async (k: string) => { if (failGet) throw new Error('read'); return structuredClone({ [k]: store[k] }); },
      set: async (v: object) => { if (failSet) throw new Error('quota'); Object.assign(store, structuredClone(v)); },
    } } });
  });
  afterEach(() => vi.unstubAllGlobals());
  const addXp = (n: number) => (s: ArcadeState) => ({ ...s, player: { ...s.player, xp: s.player.xp + n } });
  const savedXp = () => (store['arcadetab.state'] as ArcadeState).player.xp;

  it('does not lose concurrent updates', async () => {
    const { updateState } = await import('../src/services/storage');
    await Promise.all(Array.from({ length: 20 }, () => updateState(addXp(1))));
    expect(savedXp()).toBe(20);
  });
  it('keeps progress in memory after a failed write, and saves it on the next one', async () => {
    const { updateState } = await import('../src/services/storage');
    await updateState(addXp(10));
    failSet = true;
    const failed = await updateState(addXp(5));
    expect(failed).toMatchObject({ error: 'quota', state: { player: { xp: 15 } } });
    failSet = false;
    expect((await updateState(addXp(1))).error).toBeNull();
    expect(savedXp()).toBe(16);
  });
  it('never overwrites saved data it could not read', async () => {
    const { updateState, loadState } = await import('../src/services/storage');
    await updateState(addXp(500));
    vi.resetModules();
    const fresh = await import('../src/services/storage');
    failGet = true;
    expect((await fresh.loadState()).error).toBe('read');
    await fresh.updateState(addXp(1));
    expect(savedXp()).toBe(500);
    void loadState;
  });
});
