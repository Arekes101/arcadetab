import { useRef } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { useKeyDown } from '../../hooks/useKeys';
import { audio } from '../../services/audio';
import { CanvasStage, useCanvas } from '../shared/CanvasStage';
import { Effects } from '../shared/particles';
import type { GameProps } from '../shared/types';
import { advance, BONUS_POINTS, COLS, createSnake, FOOD_POINTS, ROWS, steer, stepInterval, type Cell, type Direction } from './logic';
import { C } from '../../theme';

const CELL = 30;
const WIDTH = COLS * CELL;
const HEIGHT = ROWS * CELL;
const KEYS: Record<string, Direction> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const center = (c: Cell) => ({ x: (c.x + 0.5) * CELL, y: (c.y + 0.5) * CELL });

export function Snake({ difficulty, running, animations, onHud, onFinish }: GameProps) {
  const game = useRef(createSnake(difficulty)).current;
  const effects = useRef(new Effects(animations)).current;
  const clock = useRef({ sinceStep: 0, total: 0 }).current;

  const { canvasRef, paint } = useCanvas((ctx) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#EFE4D6';
    for (let y = 0; y < ROWS; y++) {
      for (let x = y % 2; x < COLS; x += 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }

    if (game.food) {
      const { x, y } = center(game.food);
      const bob = animations ? Math.round(Math.sin(clock.total * 5) * 2) : 0;
      ctx.fillStyle = C.red;
      ctx.fillRect(x - 9, y - 6 + bob, 18, 12);
      ctx.fillRect(x - 6, y - 9 + bob, 12, 18);
      ctx.fillStyle = C.paper;
      ctx.fillRect(x - 5, y - 5 + bob, 4, 4);
    }
    if (game.bonus && (game.bonus.steps > 12 || game.bonus.steps % 2 === 0)) {
      const { x, y } = center(game.bonus);
      ctx.fillStyle = C.ink;
      ctx.fillRect(x - 3, y - 12, 6, 24);
      ctx.fillRect(x - 12, y - 3, 24, 6);
      ctx.fillRect(x - 7, y - 7, 14, 14);
      ctx.fillStyle = C.red;
      ctx.fillRect(x - 4, y - 4, 8, 8);
    }

    // Segments shrink toward the tail and fade from black to brown.
    const n = game.body.length;
    for (let i = n - 1; i >= 0; i--) {
      const cell = game.body[i]!;
      const t = n > 1 ? i / (n - 1) : 0;
      const inset = Math.round(2 + t * 4);
      ctx.fillStyle = game.status === 'dead' ? C.clay : `hsl(27 ${4 + t * 16}% ${9 + t * 33}%)`;
      ctx.fillRect(cell.x * CELL + inset, cell.y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
      const ahead = game.body[i - 1];
      if (ahead) {
        ctx.fillRect(
          ((cell.x + ahead.x) / 2) * CELL + inset,
          ((cell.y + ahead.y) / 2) * CELL + inset,
          CELL - inset * 2,
          CELL - inset * 2,
        );
      }
    }
    const head = center(game.body[0]!);
    const vertical = game.heading === 'up' || game.heading === 'down';
    const forward = game.heading === 'right' || game.heading === 'down' ? 5 : -5;
    ctx.fillStyle = C.paper;
    for (const side of [-6, 6]) {
      const ex = head.x + (vertical ? side : forward);
      const ey = head.y + (vertical ? forward : side);
      ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
    }
    effects.draw(ctx);
  });

  useKeyDown((e) => {
    const direction = KEYS[e.code];
    if (direction) steer(game, direction);
    return Boolean(direction);
  }, running);

  useGameLoop((dt) => {
    clock.total += dt;
    clock.sinceStep += dt;
    effects.update(dt);
    while (game.status === 'alive' && clock.sinceStep >= stepInterval(game)) {
      clock.sinceStep -= stepInterval(game);
      const event = advance(game);
      const at = center(game.body[0]!);
      if (event === 'ate') {
        audio.play('eat');
        effects.burst(at.x, at.y, C.red);
        effects.label(at.x, at.y - 14, `+${FOOD_POINTS}`, C.ink);
      } else if (event === 'bonus') {
        audio.play('bonus');
        effects.burst(at.x, at.y, C.ink, 18, 200);
        effects.label(at.x, at.y - 14, `+${BONUS_POINTS}`, C.ink);
      }
    }
    onHud([
      { label: 'Score', value: String(game.score) },
      { label: 'Length', value: String(game.body.length) },
      { label: 'Speed', value: `${(1 / stepInterval(game)).toFixed(1)}/s` },
    ]);
    paint();
    if (game.status !== 'alive') {
      audio.play(game.status === 'dead' ? 'die' : 'win');
      onFinish({
        headline: game.status === 'dead' ? 'Game over' : 'Board cleared!',
        score: game.score,
        metrics: {},
        summary: [
          { label: 'Orbs eaten', value: String(game.eaten) },
          { label: 'Final length', value: String(game.body.length) },
        ],
      });
    }
  }, running);

  return <CanvasStage canvasRef={canvasRef} width={WIDTH} height={HEIGHT} label="Snake playing field" />;
}
