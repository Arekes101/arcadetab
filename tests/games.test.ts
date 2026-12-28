import { describe, expect, it } from 'vitest';
import { aimAccuracy, avgReactionMs, createAim, HEIGHT, isOver, shoot, stepAim, WIDTH } from '../src/games/aim-trainer/logic';
import { BOARDS, deal, memoryScore } from '../src/games/memory-match/logic';
import { createNova, stepNova, WIDTH as NOVA_W } from '../src/games/nova-siege/logic';
import { advance, COLS, createSnake, ROWS, steer, stepInterval, type Direction } from '../src/games/snake/logic';
import { accuracy, createPassage, createTyping, isComplete, typeKey, wpm } from '../src/games/typing-racer/logic';
import { DIFFICULTIES } from '../src/types';
import { seededRng } from '../src/utils/random';

describe('snake', () => {
  it('dies at a wall', () => {
    const s = createSnake('normal', seededRng(1));
    s.food = { x: 0, y: 0 };
    let moves = 0;
    while (s.status === 'alive') { advance(s); moves++; }
    expect(moves).toBe(COLS - 7);
  });
  it('ignores reversals and buffers a quick corner', () => {
    const s = createSnake('normal', seededRng(1));
    s.food = { x: 0, y: 0 };
    steer(s, 'left');
    expect(s.queued).toEqual([]);
    steer(s, 'up'); steer(s, 'left');
    advance(s); advance(s);
    expect(s.body[0]).toEqual({ x: 6, y: ROWS / 2 - 1 });
    expect(s.status).toBe('alive');
  });
  it('may follow its own tail but not hit its body', () => {
    const s = createSnake('normal', seededRng(1));
    s.food = { x: 20, y: 0 };
    s.body = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }];
    s.heading = 'up';
    steer(s, 'right');
    advance(s);
    expect(s.status).toBe('alive');
    s.body = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }];
    s.heading = 'up';
    steer(s, 'right');
    advance(s);
    expect(s.status).toBe('dead');
  });
  it('grows, scores and speeds up; a simple bot can fill much of the board', () => {
    const rng = seededRng(3);
    const s = createSnake('hard', rng);
    const slow = stepInterval(s);
    // Sweep every row in a cycle, keeping column 0 as the way back up.
    const next = (x: number, y: number): Direction => {
      if (x === 0) return y === 0 ? 'right' : 'up';
      if (y % 2 === 0) return x < COLS - 1 ? 'right' : 'down';
      if (y === ROWS - 1) return 'left';
      return x > 1 ? 'left' : 'down';
    };
    for (let i = 0; i < 200_000 && s.status === 'alive'; i++) {
      const head = s.body[0]!;
      const direction = next(head.x, head.y);
      if (direction !== s.heading) steer(s, direction);
      advance(s, rng);
    }
    expect(s.status).toBe('cleared');
    expect(s.body.length).toBe(COLS * ROWS);
    expect(s.score).toBeGreaterThanOrEqual(s.eaten * 10);
    expect(stepInterval(s)).toBeLessThan(slow);
  });
});

describe('nova siege', () => {
  it.each(DIFFICULTIES)('an idle player loses all lives on %s', (d) => {
    const s = createNova(d);
    const rng = seededRng(5);
    let t = 0;
    while (!s.over && t < 600) { stepNova(s, { left: false, right: false, fire: false }, 1 / 60, rng); t += 1 / 60; }
    expect(s.over).toBe(true);
    expect(s.player.lives).toBe(0);
    expect(t).toBeGreaterThan(5);
  });
  it('a shooting player clears waves that get bigger, and scores for kills', () => {
    const s = createNova('easy');
    const rng = seededRng(9);
    const first = s.waveSize;
    let t = 0;
    while (!s.over && s.wave < 6 && t < 900) {
      s.player.lives = 4; // survive long enough to see several waves
      const target = s.raiders[0];
      const dx = (target?.x ?? NOVA_W / 2) - s.player.x;
      stepNova(s, { left: dx < -6, right: dx > 6, fire: true }, 1 / 60, rng);
      t += 1 / 60;
      for (const r of s.raiders) expect(Number.isFinite(r.x + r.y)).toBe(true);
    }
    expect(s.wave).toBe(6);
    expect(s.waveSize).toBeGreaterThan(first);
    expect(s.score).toBeGreaterThan(s.kills * 10);
  });
  it('a shield absorbs one hit', () => {
    const s = createNova('normal');
    s.player.shield = true;
    s.bolts = [{ x: s.player.x, y: 444, vx: 0, vy: 0 }];
    expect(stepNova(s, { left: false, right: false, fire: false }, 0.016).map((e) => e.type)).toContain('blocked');
    expect(s.player).toMatchObject({ lives: 3, shield: false });
  });
});

describe('memory match', () => {
  it.each(DIFFICULTIES)('deals exact pairs on %s', (d) => {
    const cards = deal(d);
    expect(cards).toHaveLength(BOARDS[d].pairs * 2);
    for (const c of cards) expect(cards.filter((x) => x === c)).toHaveLength(2);
    expect(cards.length % BOARDS[d].columns).toBe(0);
  });
  it('scores fewer moves and less time higher', () => {
    expect(memoryScore(8, 8, 10_000)).toBe(800);
    expect(memoryScore(8, 12, 34_000)).toBe(740);
    expect(memoryScore(8, 500, 1e6)).toBe(80);
  });
});

describe('typing racer', () => {
  it.each(DIFFICULTIES)('writes varied, typeable passages on %s', (d) => {
    const texts = new Set(Array.from({ length: 50 }, () => createPassage(d)));
    expect(texts.size).toBeGreaterThan(45);
    for (const t of texts) {
      expect(t).toMatch(/^[ -~]+$/);
      expect(t).not.toMatch(/undefined| {2}/);
    }
  });
  it('measures WPM and accuracy', () => {
    const s = createTyping('hello world');
    for (const k of 'hellp') typeKey(s, k);
    expect(typeKey(s, 'Backspace')).toBe('erased');
    expect(typeKey(s, 'Shift')).toBeNull();
    for (const k of 'o world') typeKey(s, k);
    expect(isComplete(s)).toBe(true);
    expect(s).toMatchObject({ mistakes: 1, keystrokes: 12 });
    expect(accuracy(s)).toBeCloseTo((11 / 12) * 100);
    expect(wpm(s, 12)).toBeCloseTo(11);
  });
});

describe('aim trainer', () => {
  it('counts hits, misses, reaction and combos', () => {
    const s = createAim('normal', seededRng(2));
    stepAim(s, 0.5);
    expect(shoot(s, s.target.x, s.target.y).hit).toBe(true);
    stepAim(s, 0.3);
    expect(shoot(s, s.target.x, s.target.y).hit).toBe(true);
    expect(shoot(s, -99, -99).hit).toBe(false);
    expect(s.combo).toBe(0);
    expect(avgReactionMs(s)).toBeCloseTo(400);
    expect(aimAccuracy(s)).toBeCloseTo(66.67, 1);
  });
  it.each(DIFFICULTIES)('ends at 30 s, with targets in bounds and shrinking, on %s', (d) => {
    const rng = seededRng(4);
    const s = createAim(d, rng);
    const first = s.target.radius;
    while (!isOver(s)) {
      stepAim(s, 1 / 60, rng);
      const { x, y, radius } = s.target;
      expect(x >= radius && x <= WIDTH - radius && y >= radius && y <= HEIGHT - radius).toBe(true);
    }
    expect(s.time).toBeCloseTo(30, 1);
    expect(s.target.radius).toBeLessThan(first);
    expect(s.expired).toBeGreaterThan(10);
  });
});
