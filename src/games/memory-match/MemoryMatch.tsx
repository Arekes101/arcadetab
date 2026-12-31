import { Anchor, Bell, Bomb, Crown, Flame, Gem, Heart, Key, Leaf, Moon, Star, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useGameLoop } from '../../hooks/useGameLoop';
import { audio } from '../../services/audio';
import { formatClock } from '../../utils/format';
import type { GameProps } from '../shared/types';
import { BOARDS, deal, memoryScore } from './logic';

const SYMBOLS = [
  { name: 'anchor', Icon: Anchor },
  { name: 'bell', Icon: Bell },
  { name: 'bomb', Icon: Bomb },
  { name: 'crown', Icon: Crown },
  { name: 'flame', Icon: Flame },
  { name: 'gem', Icon: Gem },
  { name: 'heart', Icon: Heart },
  { name: 'key', Icon: Key },
  { name: 'leaf', Icon: Leaf },
  { name: 'moon', Icon: Moon },
  { name: 'star', Icon: Star },
  { name: 'bolt', Icon: Zap },
];
const HIDE_AFTER = 0.75;

export function MemoryMatch({ difficulty, running, onHud, onFinish }: GameProps) {
  const { pairs, columns } = BOARDS[difficulty];
  const [cards] = useState(() => deal(difficulty));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<ReadonlySet<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const time = useRef({ started: false, elapsed: 0, hideIn: 0, finishIn: 0 }).current;

  const mismatch = open.length === 2;

  useEffect(() => {
    if (running) board.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, [running]);

  const flip = (index: number) => {
    if (!running || mismatch || open.includes(index) || matched.has(index)) return;
    time.started = true;
    audio.play('flip');
    const first = open[0];
    if (first === undefined) {
      setOpen([index]);
      return;
    }
    setMoves(moves + 1);
    if (cards[first] === cards[index]) {
      const next = new Set([...matched, first, index]);
      setMatched(next);
      setOpen([]);
      audio.play('match');
      // Let the last flip land before the results appear.
      if (next.size === cards.length) time.finishIn = 0.7;
    } else {
      setOpen([first, index]);
      time.hideIn = HIDE_AFTER;
    }
  };

  // All delays run on the game loop, so pausing or leaving the game stops them too.
  useGameLoop((dt) => {
    if (time.finishIn > 0) {
      time.finishIn -= dt;
      if (time.finishIn <= 0) {
        const timeMs = Math.round(time.elapsed * 1000);
        audio.play('win');
        onFinish({
          headline: 'All pairs found!',
          score: memoryScore(pairs, moves, timeMs),
          metrics: { timeMs, moves, pairs },
          summary: [
            { label: 'Time', value: formatClock(timeMs) },
            { label: 'Moves', value: String(moves) },
          ],
        });
      }
      return;
    }
    if (time.started) time.elapsed += dt;
    if (time.hideIn > 0) {
      time.hideIn -= dt;
      if (time.hideIn <= 0) {
        setOpen([]);
        audio.play('miss');
      }
    }
    onHud([
      { label: 'Time', value: formatClock(time.elapsed * 1000) },
      { label: 'Moves', value: String(moves) },
      { label: 'Pairs', value: `${matched.size / 2}/${pairs}` },
    ]);
  }, running);

  const moveFocus = (e: KeyboardEvent, index: number) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    board.current?.querySelectorAll<HTMLElement>('button')[index + step]?.focus();
  };

  return (
    <div className="memory-board" ref={board} style={{ '--columns': columns, '--rows': cards.length / columns } as React.CSSProperties}>
      {cards.map((symbolIndex, index) => {
        const { name, Icon } = SYMBOLS[symbolIndex]!;
        const isMatched = matched.has(index);
        const faceUp = isMatched || open.includes(index);
        return (
          <button
            key={index}
            type="button"
            className={`memory-card${faceUp ? ' is-up' : ''}${isMatched ? ' is-matched' : ''}${mismatch && faceUp && !isMatched ? ' is-wrong' : ''}`}
            aria-label={`Card ${index + 1}: ${faceUp ? name : 'face down'}${isMatched ? ', matched' : ''}`}
            onClick={() => flip(index)}
            onKeyDown={(e) => moveFocus(e, index)}
          >
            <span className="memory-inner">
              <span className="memory-face memory-back" aria-hidden="true" />
              <span className="memory-face memory-front" aria-hidden="true">
                {/* Hidden symbols stay out of the DOM until the card is turned. */}
                {faceUp && <Icon fill="currentColor" fillOpacity={0.12} strokeWidth={2} />}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
