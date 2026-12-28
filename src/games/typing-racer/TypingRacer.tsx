import { memo, useMemo, useRef, useState } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { useKeyDown } from '../../hooks/useKeys';
import { audio } from '../../services/audio';
import { formatClock } from '../../utils/format';
import { CanvasStage, useCanvas } from '../shared/CanvasStage';
import { drawSprite } from '../shared/sprites';
import type { GameProps } from '../shared/types';
import { accuracy, correctChars, createPassage, createTyping, isComplete, PACE_WPM, typeKey, wpm } from './logic';

const WIDTH = 720;
const HEIGHT = 130;
const RACER = [
  '....wwww......',
  '.p.wccccw.....',
  'pppppppppppp..',
  'pPPPpppppPPPpy',
  '.kKk....kKk...',
  '..k......k....',
];
const COLORS = { w: '#F8FAFC', c: '#22D3EE', p: '#A855F7', P: '#6B21A8', y: '#FACC15', k: '#94A3B8', K: '#0B0B12' };
const PACER = { ...COLORS, p: '#475569', P: '#334155', c: '#94A3B8', w: '#94A3B8', y: '#94A3B8' };

type Mark = 'ok' | 'bad' | 'next' | 'todo';
const Word = memo(function Word({ chars, marks }: { chars: string; marks: string }) {
  const list = marks.split(',') as Mark[];
  return (
    <span className="typing-word">
      {[...chars].map((c, i) => (
        <span key={i} className={`char-${list[i]}`}>
          {c}
        </span>
      ))}
    </span>
  );
});

export function TypingRacer({ difficulty, running, animations, onHud, onFinish }: GameProps) {
  const race = useRef(createTyping(useMemo(() => createPassage(difficulty), [difficulty]))).current;
  const clock = useRef({ started: false, seconds: 0 }).current;
  const [typed, setTyped] = useState('');
  const pace = PACE_WPM[difficulty];

  // Split after each space, so lines only wrap between words.
  const words = useMemo(() => {
    let start = 0;
    return (race.text.match(/\S+\s?/g) ?? []).map((chars) => {
      const word = { chars, start };
      start += chars.length;
      return word;
    });
  }, [race]);

  const { canvasRef, paint } = useCanvas((ctx) => {
    ctx.fillStyle = '#0E0E18';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const start = 50;
    const finish = WIDTH - 60;
    ctx.fillStyle = '#1C1C2E';
    ctx.fillRect(0, 14, WIDTH, 102);
    const scroll = animations ? (clock.seconds * wpm(race, clock.seconds) * 3) % 40 : 0;
    ctx.fillStyle = '#3B3B58';
    for (let x = -scroll; x < WIDTH; x += 40) ctx.fillRect(x, 64, 20, 3);
    for (let i = 0; i < 17; i++) {
      ctx.fillStyle = i % 2 ? '#F8FAFC' : '#0B0B12';
      ctx.fillRect(finish + 24, 14 + i * 6, 6, 6);
      ctx.fillStyle = i % 2 ? '#0B0B12' : '#F8FAFC';
      ctx.fillRect(finish + 30, 14 + i * 6, 6, 6);
    }
    const lane = (progress: number) => start + Math.min(1, progress) * (finish - start);
    const pacerX = lane((clock.seconds * pace * 5) / 60 / race.text.length);
    drawSprite(ctx, RACER, PACER, pacerX, 40, 4);
    drawSprite(ctx, RACER, COLORS, lane(correctChars(race) / race.text.length), 92, 4);
    ctx.fillStyle = '#A3A3BD';
    ctx.font = '600 12px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Pace car: ${pace} WPM`, 8, 11);
  });

  useKeyDown((e) => {
    const outcome = typeKey(race, e.key);
    if (!outcome) return false;
    clock.started = true;
    audio.play(outcome === 'mistake' ? 'error' : 'key');
    setTyped(race.typed);
    return true;
  }, running);

  useGameLoop((dt) => {
    if (clock.started) clock.seconds += dt;
    const speed = wpm(race, clock.seconds);
    onHud([
      { label: 'WPM', value: String(clock.seconds > 1 ? Math.round(speed) : 0) },
      { label: 'Accuracy', value: `${Math.floor(accuracy(race))}%` },
      { label: 'Mistakes', value: String(race.mistakes) },
      { label: 'Time', value: formatClock(clock.seconds * 1000) },
    ]);
    paint();
    if (isComplete(race)) {
      const finalWpm = Math.round(speed);
      const finalAccuracy = Math.round(accuracy(race) * 10) / 10;
      audio.play('win');
      onFinish({
        headline: finalWpm >= pace ? 'You beat the pace car!' : 'Race finished',
        score: finalWpm,
        metrics: { wpm: finalWpm, accuracy: finalAccuracy, mistakes: race.mistakes },
        summary: [
          { label: 'Accuracy', value: `${finalAccuracy}%` },
          { label: 'Mistakes', value: String(race.mistakes) },
          { label: 'Time', value: formatClock(clock.seconds * 1000) },
        ],
      });
    }
  }, running);

  const markFor = (i: number): Mark =>
    i < typed.length ? (typed[i] === race.text[i] ? 'ok' : 'bad') : i === typed.length ? 'next' : 'todo';

  return (
    <div className="typing">
      <CanvasStage canvasRef={canvasRef} width={WIDTH} height={HEIGHT} label="Race track showing your car and the pace car" />
      <p className="typing-text" data-testid="passage" aria-label={race.text}>
        {words.map(({ chars, start }) => (
          <Word key={start} chars={chars} marks={[...chars].map((_, i) => markFor(start + i)).join(',')} />
        ))}
      </p>
      <p className="typing-hint">{typed ? 'Backspace fixes a mistake. Only correct characters count toward WPM.' : 'The clock starts on your first key.'}</p>
    </div>
  );
}
