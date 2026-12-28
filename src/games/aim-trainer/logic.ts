import type { Difficulty } from '../../types';
import type { Rng } from '../../utils/random';

export const WIDTH = 720;
export const HEIGHT = 480;
export const ROUND_SECONDS = 30;

const TUNING: Record<Difficulty, { radius: [number, number]; life: [number, number]; drift: number }> = {
  easy: { radius: [40, 28], life: [2.4, 1.6], drift: 0 },
  normal: { radius: [34, 20], life: [1.9, 1.1], drift: 40 },
  hard: { radius: [28, 15], life: [1.5, 0.85], drift: 90 },
};

export interface Target { x: number; y: number; vx: number; vy: number; radius: number; bornAt: number; life: number }
export interface AimState {
  difficulty: Difficulty;
  time: number;
  target: Target;
  hits: number;
  clicks: number;
  expired: number;
  combo: number;
  score: number;
  reactionSumMs: number;
}

const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

/** Targets shrink, vanish sooner and (from the halfway point) start to drift as the round goes on. */
function spawn(difficulty: Difficulty, time: number, rng: Rng, previous?: Target): Target {
  const tuning = TUNING[difficulty];
  const t = Math.min(1, time / ROUND_SECONDS);
  const radius = lerp(tuning.radius, t);
  const margin = radius + 12;
  let x = 0;
  let y = 0;
  // Keep away from the last target, so every hit needs a fresh aim.
  for (let tries = 0; tries < 12; tries++) {
    x = margin + rng() * (WIDTH - margin * 2);
    y = margin + rng() * (HEIGHT - margin * 2);
    if (!previous || Math.hypot(x - previous.x, y - previous.y) > 130) break;
  }
  const angle = rng() * Math.PI * 2;
  const speed = t > 0.5 ? tuning.drift : 0;
  return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, bornAt: time, life: lerp(tuning.life, t) };
}

export function createAim(difficulty: Difficulty, rng: Rng = Math.random): AimState {
  return { difficulty, time: 0, target: spawn(difficulty, 0, rng), hits: 0, clicks: 0, expired: 0, combo: 0, score: 0, reactionSumMs: 0 };
}

export const isOver = (s: AimState): boolean => s.time >= ROUND_SECONDS;

export function stepAim(state: AimState, dt: number, rng: Rng = Math.random): 'expired' | null {
  state.time += dt;
  const { target } = state;
  target.x += target.vx * dt;
  target.y += target.vy * dt;
  if (target.x < target.radius || target.x > WIDTH - target.radius) target.vx *= -1;
  if (target.y < target.radius || target.y > HEIGHT - target.radius) target.vy *= -1;
  target.x = Math.min(WIDTH - target.radius, Math.max(target.radius, target.x));
  target.y = Math.min(HEIGHT - target.radius, Math.max(target.radius, target.y));
  if (isOver(state) || state.time - target.bornAt < target.life) return null;
  state.expired += 1;
  state.combo = 0;
  state.target = spawn(state.difficulty, state.time, rng, target);
  return 'expired';
}

/** Up to 10 for the hit, 10 for speed and 10 for the combo. `lag` is the time since the last frame. */
export function shoot(state: AimState, x: number, y: number, lag = 0, rng: Rng = Math.random): { hit: boolean; points: number } {
  state.clicks += 1;
  const { target } = state;
  if (Math.hypot(x - target.x, y - target.y) > target.radius) {
    state.combo = 0;
    return { hit: false, points: 0 };
  }
  const reaction = state.time + lag - target.bornAt;
  const speed = Math.round(10 * Math.max(0, 1 - reaction / target.life));
  const points = 10 + speed + Math.min(10, state.combo);
  state.hits += 1;
  state.combo += 1;
  state.score += points;
  state.reactionSumMs += reaction * 1000;
  state.target = spawn(state.difficulty, state.time, rng, target);
  return { hit: true, points };
}

export const aimAccuracy = (s: AimState): number => (s.clicks ? (s.hits / s.clicks) * 100 : 0);
export const avgReactionMs = (s: AimState): number => (s.hits ? s.reactionSumMs / s.hits : 0);
