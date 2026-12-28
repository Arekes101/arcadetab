import type { Difficulty } from '../../types';
import type { Rng } from '../../utils/random';

export const WIDTH = 720;
export const HEIGHT = 480;
export const PLAYER_Y = HEIGHT - 36;
const PLAYER_SPEED = 340;
const SHOT_SPEED = 540;
const FIRE_INTERVAL = 0.25;
const POWER_SECONDS = 7;

export type RaiderKind = 'mote' | 'lancer' | 'warden';
type Pattern = 'ring' | 'chevron' | 'helix' | 'wings';
const PATTERNS: Pattern[] = ['chevron', 'ring', 'wings', 'helix'];

export const RAIDERS: Record<RaiderKind, { hp: number; points: number; radius: number }> = {
  mote: { hp: 1, points: 10, radius: 14 },
  lancer: { hp: 2, points: 25, radius: 15 },
  warden: { hp: 4, points: 50, radius: 18 },
};
const TUNING: Record<Difficulty, { lives: number; aggression: number; bolt: number }> = {
  easy: { lives: 4, aggression: 0.7, bolt: 140 },
  normal: { lives: 3, aggression: 1, bolt: 175 },
  hard: { lives: 3, aggression: 1.4, bolt: 215 },
};

interface Point { x: number; y: number }
export interface Raider extends Point { slot: number; kind: RaiderKind; hp: number; mode: 'formation' | 'dive'; vx: number; flash: number }
interface Shot extends Point { vx: number; vy: number }
export interface Cell extends Point { kind: 'triple' | 'shield' }

export interface NovaEvent extends Point {
  type: 'shoot' | 'hit' | 'kill' | 'hurt' | 'blocked' | 'power' | 'wave';
  kind?: RaiderKind;
  points?: number;
}

export interface NovaState {
  difficulty: Difficulty;
  player: { x: number; lives: number; safeFor: number; cooldown: number; triple: number; shield: boolean };
  raiders: Raider[];
  waveSize: number;
  pattern: Pattern;
  shots: Shot[];
  bolts: Shot[];
  cells: Cell[];
  wave: number;
  waveTime: number;
  /** Counts down between waves; the next wave arrives at zero. */
  breather: number;
  diveIn: number;
  fireIn: number;
  score: number;
  kills: number;
  over: boolean;
}

export interface NovaInput { left: boolean; right: boolean; fire: boolean }

/** Where a raider belongs right now. Formations are functions of time, so the whole squad keeps moving. */
export function slotPosition(pattern: Pattern, slot: number, count: number, t: number): Point {
  let x = 0;
  let y = 0;
  switch (pattern) {
    case 'ring': {
      const inner = Math.floor(count / 3);
      const isInner = slot < inner;
      const i = isInner ? slot : slot - inner;
      const angle = (i / (isInner ? inner : count - inner)) * Math.PI * 2 + t * (isInner ? -0.9 : 0.5);
      x = Math.cos(angle) * (isInner ? 80 : 180);
      y = Math.sin(angle) * (isInner ? 32 : 82);
      break;
    }
    case 'chevron': {
      const col = slot % 9;
      const spread = Math.abs(col - 4);
      x = (col - 4) * 46;
      y = 30 - spread * 16 + Math.floor(slot / 9) * 36 - 24;
      break;
    }
    case 'helix': {
      const pairs = Math.ceil(count / 2);
      const k = Math.floor(slot / 2);
      x = (k - (pairs - 1) / 2) * 38;
      y = Math.sin(t * 1.6 + k * 0.6) * 62 * (slot % 2 ? 1 : -1);
      break;
    }
    case 'wings': {
      const side = slot % 2 ? 1 : -1;
      const i = Math.floor(slot / 2);
      x = side * (70 + (i % 4) * 38 + Math.sin(t * 1.2) * 22);
      y = Math.floor(i / 4) * 38 - 40 + (i % 4) * 9;
      break;
    }
  }
  return { x: WIDTH / 2 + Math.sin(t * 0.55) * 120 + x, y: 125 + Math.min(60, t * 1.6) + y };
}

function raiderKind(slot: number, wave: number): RaiderKind {
  if (wave >= 3 && slot % 7 === 3) return 'warden';
  if (wave >= 2 ? slot % 3 === 1 : slot % 5 === 2) return 'lancer';
  return 'mote';
}

function startWave(state: NovaState): void {
  state.wave += 1;
  state.waveTime = 0;
  state.waveSize = Math.min(22, 8 + state.wave * 2);
  state.pattern = PATTERNS[(state.wave - 1) % PATTERNS.length]!;
  state.diveIn = 3;
  state.fireIn = 1.5;
  state.raiders = Array.from({ length: state.waveSize }, (_, slot) => {
    const kind = raiderKind(slot, state.wave);
    return { slot, kind, hp: RAIDERS[kind].hp, mode: 'formation' as const, vx: 0, flash: 0, x: slot % 2 ? WIDTH + 40 : -40, y: -20 - slot * 14 };
  });
}

export function createNova(difficulty: Difficulty): NovaState {
  const state: NovaState = {
    difficulty,
    player: { x: WIDTH / 2, lives: TUNING[difficulty].lives, safeFor: 0, cooldown: 0, triple: 0, shield: false },
    raiders: [], waveSize: 0, pattern: 'chevron', shots: [], bolts: [], cells: [],
    wave: 0, waveTime: 0, breather: 0, diveIn: 0, fireIn: 0, score: 0, kills: 0, over: false,
  };
  startWave(state);
  return state;
}

const near = (a: Point, b: Point, radius: number) => Math.hypot(a.x - b.x, a.y - b.y) < radius;

function damagePlayer(state: NovaState, events: NovaEvent[]): void {
  const { player } = state;
  if (player.safeFor > 0) return;
  const at = { x: player.x, y: PLAYER_Y };
  player.safeFor = 1.6;
  if (player.shield) {
    player.shield = false;
    events.push({ type: 'blocked', ...at });
    return;
  }
  player.lives -= 1;
  events.push({ type: 'hurt', ...at });
  if (player.lives <= 0) state.over = true;
}

export function stepNova(state: NovaState, input: NovaInput, dt: number, rng: Rng = Math.random): NovaEvent[] {
  const events: NovaEvent[] = [];
  if (state.over) return events;
  const { player } = state;
  const { aggression, bolt } = TUNING[state.difficulty];
  const heat = aggression * (1 + state.wave * 0.12);

  const direction = Number(input.right) - Number(input.left);
  player.x = Math.min(WIDTH - 24, Math.max(24, player.x + direction * PLAYER_SPEED * dt));
  player.safeFor = Math.max(0, player.safeFor - dt);
  player.triple = Math.max(0, player.triple - dt);
  player.cooldown -= dt;
  if (input.fire && player.cooldown <= 0) {
    player.cooldown = FIRE_INTERVAL;
    for (const vx of player.triple > 0 ? [-110, 0, 110] : [0]) {
      state.shots.push({ x: player.x, y: PLAYER_Y - 20, vx, vy: -SHOT_SPEED });
    }
    events.push({ type: 'shoot', x: player.x, y: PLAYER_Y });
  }

  if (state.raiders.length === 0) {
    state.breather -= dt;
    if (state.breather <= 0) {
      startWave(state);
      events.push({ type: 'wave', x: WIDTH / 2, y: HEIGHT / 2 });
    }
  } else {
    state.waveTime += dt;
    state.diveIn -= dt;
    state.fireIn -= dt;
    const formed = state.raiders.filter((r) => r.mode === 'formation' && r.y > 0);
    if (state.diveIn <= 0 && formed.length > 0) {
      const diver = formed[Math.floor(rng() * formed.length)]!;
      diver.mode = 'dive';
      state.diveIn = 2.6 / heat;
    }
    if (state.fireIn <= 0) {
      const gunners = state.raiders.filter((r) => r.kind !== 'mote' && r.y > 0 && r.y < HEIGHT * 0.65);
      const gunner = gunners[Math.floor(rng() * gunners.length)];
      if (gunner) {
        const angle = Math.atan2(PLAYER_Y - gunner.y, player.x - gunner.x) + (rng() - 0.5) * 0.3;
        state.bolts.push({ x: gunner.x, y: gunner.y + 10, vx: Math.cos(angle) * bolt, vy: Math.sin(angle) * bolt });
      }
      state.fireIn = 1.3 / heat;
    }
  }

  for (const r of state.raiders) {
    r.flash = Math.max(0, r.flash - dt);
    if (r.mode === 'dive') {
      r.vx += Math.sign(player.x - r.x) * 260 * dt;
      r.vx = Math.max(-170, Math.min(170, r.vx));
      r.x = Math.min(WIDTH - 12, Math.max(12, r.x + r.vx * dt));
      r.y += (170 + 60 * aggression) * dt;
      if (r.y > HEIGHT + 24) Object.assign(r, { mode: 'formation', vx: 0, y: -30 });
    } else {
      const target = slotPosition(state.pattern, r.slot, state.waveSize, state.waveTime);
      const pull = Math.min(1, dt * 3);
      r.x += (target.x - r.x) * pull;
      r.y += (target.y - r.y) * pull;
    }
    if (player.safeFor <= 0 && near(r, { x: player.x, y: PLAYER_Y }, RAIDERS[r.kind].radius + 13)) {
      r.hp = 0;
      damagePlayer(state, events);
    }
  }

  for (const s of [...state.shots, ...state.bolts, ...state.cells.map((c) => Object.assign(c, { vx: 0, vy: 90 }))]) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }

  state.shots = state.shots.filter((shot) => {
    const target = state.raiders.find((r) => r.hp > 0 && near(r, shot, RAIDERS[r.kind].radius + 3));
    if (!target) return shot.y > -10;
    target.hp -= 1;
    target.flash = 0.08;
    if (target.hp > 0) {
      events.push({ type: 'hit', x: shot.x, y: shot.y });
    } else {
      const { points } = RAIDERS[target.kind];
      state.score += points;
      state.kills += 1;
      events.push({ type: 'kill', x: target.x, y: target.y, kind: target.kind, points });
      if (rng() < 0.09) state.cells.push({ x: target.x, y: target.y, kind: rng() < 0.6 ? 'triple' : 'shield' });
    }
    return false;
  });

  state.bolts = state.bolts.filter((b) => {
    if (player.safeFor <= 0 && near(b, { x: player.x, y: PLAYER_Y }, 15)) {
      damagePlayer(state, events);
      return false;
    }
    return b.y < HEIGHT + 10 && b.y > -20 && b.x > -10 && b.x < WIDTH + 10;
  });

  state.cells = state.cells.filter((c) => {
    if (!near(c, { x: player.x, y: PLAYER_Y }, 28)) return c.y < HEIGHT + 20;
    if (c.kind === 'triple') player.triple = POWER_SECONDS;
    else player.shield = true;
    events.push({ type: 'power', x: c.x, y: c.y });
    return false;
  });

  const before = state.raiders.length;
  state.raiders = state.raiders.filter((r) => r.hp > 0);
  if (before > 0 && state.raiders.length === 0) {
    state.score += 50 * state.wave;
    state.breather = 1.6;
    state.bolts = [];
  }
  return events;
}
