import { Check } from 'lucide-react';
import { getGame } from '../games/registry';
import { useArcade } from '../hooks/useArcade';
import { playGame } from '../hooks/useRoute';
import { getChallenge } from '../services/challenges';
import { Button, Meter, Panel } from './ui';

export function DailyChallenges() {
  const { state } = useArcade();
  const done = state.daily.challenges.filter((c) => c.completed).length;
  return (
    <Panel title="Daily challenges" aside={<span className="panel-note">{done}/3 done</span>}>
      <ul className="challenges">
        {state.daily.challenges.map(({ id, progress, completed }) => {
          const def = getChallenge(id);
          return (
            <li key={id} className={completed ? 'is-done' : ''}>
              <span className="challenge-check">{completed && <Check size={14} strokeWidth={4} aria-label="Completed" />}</span>
              <div>
                <span className="challenge-text">{def.text}</span>
                <Meter value={progress} max={def.target} label={def.text} />
                <span className="challenge-meta">{Math.floor(progress)}/{def.target} · {def.xp} XP</span>
              </div>
              {!completed && (
                <Button aria-label={`Play ${getGame(def.game)!.name} for this challenge`} onClick={() => void playGame(def.game)}>Go</Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="panel-foot">{done === 3 ? 'All clear. ' : ''}New challenges at midnight.</p>
    </Panel>
  );
}
