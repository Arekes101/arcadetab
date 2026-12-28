import { Play } from 'lucide-react';
import { useState } from 'react';
import { bestMemoryTime, bestScoreLabel, RATING_LABEL, type GameMeta } from '../games/registry';
import { useArcade } from '../hooks/useArcade';
import { playGame } from '../hooks/useRoute';
import { CoverArt } from './CoverArt';
import { Button } from './ui';

export function GameCard({ game }: { game: GameMeta }) {
  const { state } = useArcade();
  const [hovered, setHovered] = useState(false);
  const best = bestScoreLabel(state, game);
  const time = game.id === 'memory-match' ? bestMemoryTime(state) : null;
  return (
    <article className="game-card" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
      <CoverArt game={game.id} active={hovered && state.settings.animations} />
      <div className="game-body">
        <h3>{game.name}</h3>
        <p>{game.description}</p>
        <dl>
          <div>
            <dt>Best</dt>
            <dd>{best ? `${best}${time ? ` in ${time}` : ''}` : 'Not played'}</dd>
          </div>
          <div>
            <dt>Difficulty</dt>
            <dd>
              <span className="pips" aria-hidden="true">
                {[1, 2, 3].map((n) => <i key={n} className={n <= game.rating ? 'on' : ''} />)}
              </span>
              {RATING_LABEL[game.rating]}
            </dd>
          </div>
        </dl>
      </div>
      <Button variant="primary" className="game-play" aria-label={`Play ${game.name}`} onClick={() => void playGame(game.id)}>
        <Play size={14} fill="currentColor" aria-hidden /> Play
      </Button>
    </article>
  );
}
