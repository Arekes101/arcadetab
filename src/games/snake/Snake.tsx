import { useRef } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { useKeyDown } from '../../hooks/useKeys';
import { audio } from '../../services/audio';
import { CanvasStage, useCanvas } from '../shared/CanvasStage';
import { Effects } from '../shared/particles';
import type { GameProps } from '../shared/types';
import { advance, BONUS_POINTS, COLS, createSnake, FOOD_POINTS, ROWS, steer, stepInterval, type Cell, type Direction } from './logic';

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
    ctx.fillStyle = '#0E0E18';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#131320';
    for (let y = 0; y < ROWS; y++) {
      for (let x = y % 2; x < COLS; x += 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }

    if (game.food) {
      const { x, y } = center(game.food);
      const bob = animations ? Math.round(Math.sin(clock.total * 5) * 2) : 0;
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(x - 9, y - 6 + bob, 18, 12);
      ctx.fillRect(x - 6, y - 9 + bob, 12, 18);
      ctx.fillStyle = '#FECDD3';
      ctx.fillRect(x - 5, y - 5 + bob, 4, 4);
    }
    if (game.bonus && (game.bonus.steps > 12 || game.bonus.steps % 2 === 0)) {
      const { x, y } = center(game.bonus);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(x - 3, y - 12, 6, 24);
      ctx.fillRect(x - 12, y - 3, 24, 6);
      ctx.fillRect(x - 7, y - 7, 14, 14);
      ctx.fillStyle = '#0B0B12';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    // Segments shrink toward the tail and shift from cyan to violet.
    const n = game.body.length;
    for (let i = n - 1; i >= 0; i--) {
      const cell = game.body[i]!;
      const t = n > 1 ? i / (n - 1) : 0;
      const inset = Math.round(2 + t * 4);
      ctx.fillStyle = game.status === 'dead' ? '#64748B' : `hsl(${188 + t * 83} 86% ${58 + t * 4}%)`;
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
    ctx.fillStyle = '#0B0B12';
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
        effects.burst(at.x, at.y, '#F43F5E');
        effects.label(at.x, at.y - 14, `+${FOOD_POINTS}`, '#F8FAFC');
      } else if (event === 'bonus') {
        audio.play('bonus');
        effects.burst(at.x, at.y, '#FACC15', 18, 200);
        effects.label(at.x, at.y - 14, `+${BONUS_POINTS}`, '#FACC15');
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
