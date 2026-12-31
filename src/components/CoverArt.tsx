import { useEffect, useRef } from 'react';
import { useGameLoop } from '../hooks/useGameLoop';
import { PALETTE, RAIDER_SPRITES, SHIP } from '../games/nova-siege/sprites';
import { drawSprite } from '../games/shared/sprites';
import type { GameId } from '../types';
import { C } from '../theme';

const W = 112;
const H = 56;
type Ctx = CanvasRenderingContext2D;
const box = (ctx: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Each cover is a small scene drawn in code; `t` is seconds of hover time. */
const SCENES: Record<GameId, (ctx: Ctx, t: number) => void> = {
  snake(ctx, t) {
    box(ctx, C.tan, 0, 0, W, H);
    for (let y = 0; y < 7; y++) for (let x = y % 2; x < 14; x += 2) box(ctx, '#DCCCB8', x * 8, y * 8, 8, 8);
    for (let i = 13; i >= 0; i--) {
      const p = 78 + ((t * 18) % 40) - i * 5;
      box(ctx, i < 5 ? C.ink : i < 10 ? '#3D342D' : C.brown, p, 27 + Math.round(Math.sin(p / 9) * 10), 7, 7);
      if (i === 0) box(ctx, C.paper, p + 4, 29 + Math.round(Math.sin(p / 9) * 10), 2, 2);
    }
    box(ctx, C.red, 96, 9, 7, 7);
    box(ctx, C.paper, 97, 10, 2, 2);
  },
  'nova-siege'(ctx, t) {
    box(ctx, C.ink, 0, 0, W, H);
    for (let i = 0; i < 26; i++) box(ctx, i % 4 ? '#4A413A' : C.clay, (i * 37) % W, (i * 23 + t * 14) % H, 1, 1);
    const sway = Math.sin(t * 2) * 5;
    drawSprite(ctx, RAIDER_SPRITES.mote, PALETTE, 26 + sway, 13, 1);
    drawSprite(ctx, RAIDER_SPRITES.warden, PALETTE, 56 + sway, 12, 1);
    drawSprite(ctx, RAIDER_SPRITES.mote, PALETTE, 86 + sway, 13, 1);
    drawSprite(ctx, RAIDER_SPRITES.lancer, PALETTE, 41 + sway, 23, 1);
    drawSprite(ctx, RAIDER_SPRITES.lancer, PALETTE, 71 + sway, 23, 1);
    box(ctx, C.paper, 55, 34 - ((t * 40) % 12), 2, 5);
    drawSprite(ctx, SHIP, PALETTE, 56, 46, 1);
  },
  'memory-match'(ctx, t) {
    box(ctx, C.sand, 0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      const x = 18 + (i % 4) * 20;
      const y = 7 + Math.floor(i / 4) * 22;
      const up = i === 1 || i === 6 || (t > 0 && Math.floor(t * 2.5) % 8 === i);
      box(ctx, up ? C.paper : C.ink, x, y, 16, 19);
      if (up) {
        box(ctx, C.red, x + 6, y + 4, 4, 11);
        box(ctx, C.red, x + 3, y + 7, 10, 5);
      } else box(ctx, '#3D342D', x + 4, y + 5, 8, 9);
    }
  },
  'typing-racer'(ctx, t) {
    box(ctx, C.tan, 0, 0, W, H);
    box(ctx, C.tan, 0, 0, W, 17);
    box(ctx, C.red, 78, 6, 13, 11);
    box(ctx, C.brown, 0, 17, W, 39);
    for (let x = -((t * 60) % 16); x < W; x += 16) box(ctx, C.sand, x, 35, 8, 2);
    box(ctx, C.sand, 30, 39, 20, 4);
    box(ctx, C.paper, 22, 42, 42, 6);
    box(ctx, C.ink, 28, 46, 7, 6);
    box(ctx, C.ink, 51, 46, 7, 6);
    for (let i = 0; i < 3; i++) box(ctx, C.clay, 6 - i * 3 + ((t * 30) % 6), 41 + i * 4, 10, 1);
  },
  'aim-trainer'(ctx, t) {
    box(ctx, C.tan, 0, 0, W, H);
    const rings: Array<[number, string]> = [[20, C.ink], [15, C.tan], [10, C.red], [4, C.paper]];
    const pulse = Math.round(Math.sin(t * 5) * 1.5);
    for (const [r, color] of rings) {
      ctx.fillStyle = color;
      for (let y = -r; y < r; y++) {
        const half = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2)) + (r === 20 ? pulse : 0);
        ctx.fillRect(56 - half, 28 + y, half * 2, 1);
      }
    }
    for (const [x, y, w, h] of [[56, 2, 1, 12], [56, 42, 1, 12], [28, 28, 14, 1], [70, 28, 14, 1]] as const) box(ctx, C.ink, x, y, w, h);
  },
};

export function CoverArt({ game, active }: { game: GameId; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);
  const paint = () => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) SCENES[game](ctx, time.current);
  };
  useEffect(paint, [game]);
  useGameLoop((dt) => {
    time.current += dt;
    paint();
  }, active);
  return <canvas ref={ref} className="cover" width={W} height={H} aria-hidden="true" />;
}
