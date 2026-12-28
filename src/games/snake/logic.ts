import type { Difficulty } from '../../types';
import type { Rng } from '../../utils/random';

export const COLS = 24;
export const ROWS = 16;
export interface Cell { x: number; y: number }
export type Direction = 'up' | 'down' | 'left' | 'right';

const VECTOR: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const PACE: Record<Difficulty, { start: number; min: number }> = {
  easy: { start: 0.17, min: 0.095 },
  normal: { start: 0.135, min: 0.07 },
  hard: { start: 0.105, min: 0.052 },
};
export const FOOD_POINTS = 10;
export const BONUS_POINTS = 30;
const BONUS_EVERY = 5;
const BONUS_STEPS = 45;

export interface SnakeState {
  difficulty: Difficulty;
  body: Cell[]; // head first
  heading: Direction;
  queued: Direction[];
  food: Cell | null;
  bonus: (Cell & { steps: number }) | null;
  eaten: number;
  score: number;
  status: 'alive' | 'dead' | 'cleared';
}
export type SnakeEvent = 'moved' | 'ate' | 'bonus' | 'died' | 'cleared';

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

function freeCell(state: Pick<SnakeState, 'body' | 'food' | 'bonus'>, rng: Rng): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = { x, y };
      const taken =
        state.body.some((b) => same(b, cell)) ||
        (state.food && same(state.food, cell)) ||
        (state.bonus && same(state.bonus, cell));
      if (!taken) free.push(cell);
    }
  }
  return free[Math.floor(rng() * free.length)] ?? null;
}

export function createSnake(difficulty: Difficulty, rng: Rng = Math.random): SnakeState {
  const y = Math.floor(ROWS / 2);
  const body = [7, 6, 5, 4].map((x) => ({ x, y }));
  return {
    difficulty,
    body,
    heading: 'right',
    queued: [],
    food: freeCell({ body, food: null, bonus: null }, rng),
    bonus: null,
    eaten: 0,
    score: 0,
    status: 'alive',
  };
}

/** Seconds between moves; every orb eaten makes the snake a little faster. */
export function stepInterval({ difficulty, eaten }: SnakeState): number {
  const { start, min } = PACE[difficulty];
  return Math.max(min, start * 0.975 ** eaten);
}

/** Queues up to two turns so quick corner inputs are not lost. Reversals are ignored. */
export function steer(state: SnakeState, direction: Direction): void {
  const from = VECTOR[state.queued.at(-1) ?? state.heading];
  const to = VECTOR[direction];
  const parallel = from.x === to.x || from.y === to.y;
  if (!parallel && state.queued.length < 2) state.queued.push(direction);
}

export function advance(state: SnakeState, rng: Rng = Math.random): SnakeEvent {
  state.heading = state.queued.shift() ?? state.heading;
  const v = VECTOR[state.heading];
  const head = { x: state.body[0]!.x + v.x, y: state.body[0]!.y + v.y };
  const eats = state.food !== null && same(head, state.food);
  // The tail moves out of the way this step, unless the snake is growing.
  const solid = eats ? state.body : state.body.slice(0, -1);
  const outside = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
  if (outside || solid.some((c) => same(c, head))) {
    state.status = 'dead';
    return 'died';
  }

  state.body.unshift(head);
  if (!eats) state.body.pop();

  let event: SnakeEvent = 'moved';
  if (state.bonus) {
    if (same(head, state.bonus)) {
      state.score += BONUS_POINTS;
      state.bonus = null;
      event = 'bonus';
    } else if (--state.bonus.steps <= 0) {
      state.bonus = null;
    }
  }
  if (eats) {
    state.eaten += 1;
    state.score += FOOD_POINTS;
    state.food = null;
    state.food = freeCell(state, rng);
    if (!state.food && state.bonus) {
      // The spark holds the last free cell: it gives way to the final orb.
      state.bonus = null;
      state.food = freeCell(state, rng);
    }
    if (!state.food) {
      state.status = 'cleared';
      return 'cleared';
    }
    if (state.eaten % BONUS_EVERY === 0 && !state.bonus) {
      const cell = freeCell(state, rng);
      if (cell) state.bonus = { ...cell, steps: BONUS_STEPS };
    }
    event = 'ate';
  }
  return event;
}
