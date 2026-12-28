import { Clock, Flame, Gamepad2 } from 'lucide-react';
import { DailyChallenges } from '../components/DailyChallenges';
import { GameCard } from '../components/GameCard';
import { Avatar } from '../components/PixelArt';
import { EmptyState, Panel, XpBar } from '../components/ui';
import { bestMemoryTime, bestScoreLabel, GAMES } from '../games/registry';
import { useArcade } from '../hooks/useArcade';
import { currentStreak, totalGames, totalPlayMs } from '../services/stats';
import { formatNumber, formatPlaytime, plural } from '../utils/format';

export function Dashboard() {
  const { state } = useArcade();
  const { player } = state;
  const played = GAMES.filter((g) => state.stats.perGame[g.id].plays > 0);
  return (
    <div className="dashboard">
      <section className="player" aria-label="Player profile">
        <div className="player-avatar"><Avatar index={player.avatar} size={60} /></div>
        <div className="player-main">
          <h1>{player.name}</h1>
          <p><b className="level">Level {player.level}</b> {formatNumber(player.xp)} XP total</p>
          <XpBar xp={player.xp} />
        </div>
        <ul className="player-stats">
          <li><Flame size={18} aria-hidden /><strong>{plural(currentStreak(state), 'day')}</strong><span>Streak</span></li>
          <li><Gamepad2 size={18} aria-hidden /><strong>{formatNumber(totalGames(state))}</strong><span>Games played</span></li>
          <li><Clock size={18} aria-hidden /><strong>{formatPlaytime(totalPlayMs(state))}</strong><span>Playtime</span></li>
        </ul>
      </section>
      <div className="dash-columns">
        <section aria-label="Games" className="games">
          {GAMES.map((game) => <GameCard key={game.id} game={game} />)}
        </section>
        <aside className="dash-side">
          <DailyChallenges />
          <Panel title="High scores">
            {played.length === 0 ? (
              <EmptyState title="No scores yet">Finish any game to put your first score on the board.</EmptyState>
            ) : (
              <ol className="scores">
                {played.map((g) => <li key={g.id}><span>{g.name}</span><b>{bestScoreLabel(state, g)}</b></li>)}
                {bestMemoryTime(state) && <li><span>Fastest match</span><b>{bestMemoryTime(state)}</b></li>}
              </ol>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
