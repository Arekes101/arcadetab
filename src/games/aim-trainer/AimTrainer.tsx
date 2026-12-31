import { useRef } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { audio } from '../../services/audio';
import { CanvasStage, useCanvas } from '../shared/CanvasStage';
import { Effects } from '../shared/particles';
import type { GameProps } from '../shared/types';
import { aimAccuracy, avgReactionMs, createAim, HEIGHT, isOver, ROUND_SECONDS, shoot, stepAim, WIDTH } from './logic';
import { C } from '../../theme';

export function AimTrainer({ difficulty, running, animations, onHud, onFinish }: GameProps) {
  const game = useRef(createAim(difficulty)).current;
  const effects = useRef(new Effects(animations)).current;
  const lastFrame = useRef(0);

  const { canvasRef, paint } = useCanvas((ctx) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#E9DDCD';
    for (let x = 0; x <= WIDTH; x += 40) ctx.fillRect(x, 0, 1, HEIGHT);
    for (let y = 0; y <= HEIGHT; y += 40) ctx.fillRect(0, y, WIDTH, 1);
    if (!isOver(game)) {
      const { x, y, radius, bornAt, life } = game.target;
      const rings: Array<[number, string]> = [[1, C.ink], [0.72, C.paper], [0.5, C.red], [0.2, C.paper]];
      for (const [scale, color] of rings) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      // The outer arc drains as the target's time runs out.
      ctx.strokeStyle = C.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const left = Math.max(0, 1 - (game.time - bornAt) / life);
      ctx.arc(x, y, radius + 6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
      ctx.stroke();
    }
    effects.draw(ctx);
  });

  const press = (x: number, y: number) => {
    if (!running || isOver(game)) return;
    const lag = Math.min(0.05, (performance.now() - lastFrame.current) / 1000);
    const { hit, points } = shoot(game, x, y, lag);
    audio.play(hit ? 'match' : 'error');
    if (hit) effects.burst(x, y, C.red, 12, 190);
    effects.label(x, y - 12, hit ? `+${points}` : 'MISS', hit ? C.brown : C.red);
  };

  useGameLoop((dt) => {
    lastFrame.current = performance.now();
    if (stepAim(game, dt) === 'expired') audio.play('miss');
    effects.update(dt);
    onHud([
      { label: 'Time', value: `${Math.max(0, Math.ceil(ROUND_SECONDS - game.time))}s` },
      { label: 'Score', value: String(game.score) },
      { label: 'Hits', value: String(game.hits) },
      { label: 'Accuracy', value: game.clicks ? `${Math.round(aimAccuracy(game))}%` : '–' },
    ]);
    paint();
    if (isOver(game)) {
      const accuracy = Math.round(aimAccuracy(game) * 10) / 10;
      const reaction = Math.round(avgReactionMs(game));
      audio.play('win');
      onFinish({
        headline: 'Time!',
        score: game.score,
        metrics: { hits: game.hits, clicks: game.clicks, accuracy, avgReactionMs: reaction },
        summary: [
          { label: 'Targets hit', value: String(game.hits) },
          { label: 'Accuracy', value: game.clicks ? `${accuracy}%` : '–' },
          { label: 'Avg reaction', value: game.hits ? `${reaction} ms` : '–' },
          { label: 'Got away', value: String(game.expired) },
        ],
      });
    }
  }, running);

  return <CanvasStage canvasRef={canvasRef} width={WIDTH} height={HEIGHT} label="Aim Trainer range" className="is-aim" onPress={press} />;
}
