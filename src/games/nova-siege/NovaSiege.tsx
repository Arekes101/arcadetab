import { useRef } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { useHeldKeys } from '../../hooks/useKeys';
import { audio } from '../../services/audio';
import { seededRng } from '../../utils/random';
import { CanvasStage, useCanvas } from '../shared/CanvasStage';
import { Effects } from '../shared/particles';
import { drawSprite } from '../shared/sprites';
import type { GameProps } from '../shared/types';
import { createNova, HEIGHT, PLAYER_Y, stepNova, WIDTH } from './logic';
import { FLASH, PALETTE, RAIDER_SPRITES, SHIP } from './sprites';

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const FIRE = ['Space', 'ArrowUp', 'KeyW'];
const DEBRIS = { mote: '#A855F7', lancer: '#F472B6', warden: '#FB923C' };

const starRng = seededRng(7);
const STARS = Array.from({ length: 70 }, () => ({
  x: Math.floor(starRng() * WIDTH),
  y: starRng() * HEIGHT,
  depth: 0.3 + starRng() * 0.7,
}));

export function NovaSiege({ difficulty, running, animations, onHud, onFinish }: GameProps) {
  const game = useRef(createNova(difficulty)).current;
  const effects = useRef(new Effects(animations)).current;
  const view = useRef({ time: 0, shake: 0, banner: 1.8 }).current;
  const held = useHeldKeys([...LEFT, ...RIGHT, ...FIRE], running);

  const { canvasRef, paint } = useCanvas((ctx) => {
    ctx.fillStyle = '#08080F';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const s of STARS) {
      ctx.fillStyle = s.depth > 0.75 ? '#64748B' : '#2B2B44';
      const drift = animations ? view.time * 40 * s.depth : 0;
      ctx.fillRect(s.x, Math.floor((s.y + drift) % HEIGHT), s.depth > 0.75 ? 2 : 1, 2);
    }
    ctx.save();
    if (view.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * view.shake, (Math.random() - 0.5) * 10 * view.shake);

    for (const c of game.cells) {
      ctx.fillStyle = c.kind === 'triple' ? '#FACC15' : '#22D3EE';
      ctx.fillRect(c.x - 9, c.y - 9, 18, 18);
      ctx.fillStyle = '#0B0B12';
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.kind === 'triple' ? '3' : 'S', c.x + 1, c.y + 5);
    }
    for (const r of game.raiders) {
      drawSprite(ctx, RAIDER_SPRITES[r.kind], r.flash > 0 ? FLASH : PALETTE, r.x, r.y, r.kind === 'mote' ? 4 : 3);
    }
    ctx.fillStyle = '#22D3EE';
    for (const s of game.shots) ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 8, 4, 14);
    ctx.fillStyle = '#FB7185';
    for (const b of game.bolts) ctx.fillRect(Math.round(b.x) - 4, Math.round(b.y) - 4, 8, 8);

    const { player } = game;
    const blink = player.safeFor > 0 && Math.floor(player.safeFor * 10) % 2 === 1;
    if (!game.over && !blink) {
      drawSprite(ctx, SHIP, PALETTE, player.x, PLAYER_Y, 4);
      if (player.shield) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, PLAYER_Y, 27, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    effects.draw(ctx);
    ctx.restore();

    if (view.banner > 0) {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '20px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`WAVE ${game.wave}`, WIDTH / 2, HEIGHT / 2 + 60);
    }
  });

  useGameLoop((dt) => {
    const down = (codes: string[]) => codes.some((c) => held.current.has(c));
    const events = stepNova(game, { left: down(LEFT), right: down(RIGHT), fire: down(FIRE) }, dt);
    view.time += dt;
    view.shake = Math.max(0, view.shake - dt * 2.5);
    view.banner = Math.max(0, view.banner - dt);
    for (const e of events) {
      if (e.type === 'shoot') audio.play('shoot');
      else if (e.type === 'hit') audio.play('hit');
      else if (e.type === 'power') audio.play('power');
      else if (e.type === 'wave') view.banner = 1.8;
      else if (e.type === 'kill') {
        audio.play('boom');
        effects.burst(e.x, e.y, DEBRIS[e.kind!], 12, 170);
        effects.label(e.x, e.y, `+${e.points}`, '#F8FAFC');
      } else {
        audio.play('hurt');
        effects.burst(e.x, e.y, '#22D3EE', 26, 240);
        if (animations) view.shake = 1;
      }
    }
    effects.update(dt);
    onHud([
      { label: 'Score', value: String(game.score) },
      { label: 'Wave', value: String(game.wave) },
      { label: 'Lives', value: String(game.player.lives) },
    ]);
    paint();
    if (game.over) {
      onFinish({
        headline: 'Ship destroyed',
        score: game.score,
        metrics: { wave: game.wave, kills: game.kills },
        summary: [
          { label: 'Wave reached', value: String(game.wave) },
          { label: 'Raiders destroyed', value: String(game.kills) },
        ],
      });
    }
  }, running);

  return <CanvasStage canvasRef={canvasRef} width={WIDTH} height={HEIGHT} label="Nova Siege battlefield" />;
}
