import { Check, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FinishPayload } from '../games/shared/types';
import type { GameMeta } from '../games/registry';
import { getAchievement } from '../services/achievements';
import { audio } from '../services/audio';
import { getChallenge } from '../services/challenges';
import type { Rewards } from '../types';
import { formatNumber } from '../utils/format';
import { Button, XpBar } from './ui';

interface Props { game: GameMeta; payload: FinishPayload; rewards: Rewards | null; onRestart: () => void; onExit: () => void }

export function ResultScreen({ game, payload, rewards, onRestart, onExit }: Props) {
  // Start the bar at the old total, then move to the new one so CSS can animate the gain.
  const [filled, setFilled] = useState(false);
  const leveledUp = rewards !== null && rewards.levelAfter > rewards.levelBefore;
  useEffect(() => {
    if (!rewards) return;
    const timer = setTimeout(() => {
      setFilled(true);
      if (leveledUp) audio.play('levelup');
    }, 450);
    return () => clearTimeout(timer);
  }, [rewards, leveledUp]);

  return (
    <div className="overlay result" role="dialog" aria-label="Results">
      <h2>{payload.headline}</h2>
      <p className="result-score">
        <strong>{formatNumber(payload.score)}</strong> {game.scoreUnit}
      </p>
      {rewards?.newBest && <p className="result-best"><Trophy size={14} aria-hidden /> New personal best</p>}
      <dl className="result-summary">
        {payload.summary.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
      {rewards ? (
        <div className="result-rewards">
          <p className="result-xp">+{rewards.totalXp} XP</p>
          <XpBar xp={filled ? rewards.xpAfter : rewards.xpBefore} />
          {leveledUp && filled && <p className="level-up" role="status">Level up! You are now level {rewards.levelAfter}</p>}
          {(rewards.challenges.length > 0 || rewards.achievements.length > 0) && (
            <ul className="unlocks">
              {rewards.challenges.map((id) => (
                <li key={id}><Check size={14} aria-hidden /> Challenge: {getChallenge(id).text} <b>+{getChallenge(id).xp}</b></li>
              ))}
              {rewards.achievements.map((id) => (
                <li key={id}><Trophy size={14} aria-hidden /> Achievement: {getAchievement(id)?.name} <b>+{getAchievement(id)?.xp}</b></li>
              ))}
            </ul>
          )}
        </div>
      ) : <p>Saving your run…</p>}
      <div className="overlay-actions">
        <Button variant="primary" onClick={onRestart}><RotateCcw size={14} aria-hidden /> Play again</Button>
        <Button onClick={onExit}>Back to arcade</Button>
      </div>
      <p className="overlay-hint">Enter to play again</p>
    </div>
  );
}
