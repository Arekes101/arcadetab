import { BarChart, LineChart } from '../components/Charts';
import { Button, EmptyState, Panel, StatTile } from '../components/ui';
import { bestMemoryTime, bestScoreLabel, GAMES } from '../games/registry';
import { useArcade } from '../hooks/useArcade';
import { navigate } from '../hooks/useRoute';
import { averageReactionMs, averageWpm, bestAccuracy, recentDays, totalGames, totalPlayMs } from '../services/stats';
import { formatNumber, formatPlaytime } from '../utils/format';

const SHORT = new Intl.DateTimeFormat('en-US', { day: 'numeric' });
const FULL = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const DAYS = 14;

export function Statistics() {
  const { state } = useArcade();
  const games = totalGames(state);
  if (games === 0) {
    return (
      <>
        <h1 className="page-title">Statistics</h1>
        <EmptyState title="Nothing to chart yet">Every number here comes from games you finish. Play one and it will show up.</EmptyState>
        <div className="center"><Button variant="primary" onClick={() => navigate('/dashboard')}>Pick a game</Button></div>
      </>
    );
  }

  const days = recentDays(state, DAYS);
  const activeDays = Object.values(state.stats.days).filter((d) => d.games > 0).length;
  const series = (key: 'games' | 'xp') => days.map((d) => ({ label: SHORT.format(d.date), full: FULL.format(d.date), value: d[key] }));
  const wpm = averageWpm(state);
  const reaction = averageReactionMs(state);
  const accuracy = bestAccuracy(state);
  const { recentWpm, bestWpm } = state.stats.typing;
  const { bestReactionMs } = state.stats.aim;

  return (
    <>
      <h1 className="page-title">Statistics</h1>
      <div className="stat-grid">
        <StatTile label="Games played" value={formatNumber(games)} note={`${(games / activeDays).toFixed(1)} per active day`} />
        <StatTile label="Playtime" value={formatPlaytime(totalPlayMs(state))} />
        <StatTile label="XP earned" value={formatNumber(state.player.xp)} note={`Level ${state.player.level}`} />
        <StatTile label="Average WPM" value={wpm === null ? '–' : String(Math.round(wpm))} note={wpm === null ? 'Play Typing Racer' : `Best ${bestWpm}`} />
        <StatTile label="Average reaction" value={reaction === null ? '–' : `${Math.round(reaction)} ms`} note={reaction === null ? 'Play Aim Trainer' : bestReactionMs ? `Best round ${Math.round(bestReactionMs)} ms` : undefined} />
        <StatTile label="Best accuracy" value={accuracy === null ? '–' : `${accuracy}%`} note="Typing or aim" />
      </div>
      <div className="chart-grid">
        <Panel title="Games per day"><BarChart data={series('games')} unit="games" tone="violet" label={`Games played on each of the last ${DAYS} days`} /></Panel>
        <Panel title="XP per day"><BarChart data={series('xp')} unit="XP" tone="cyan" label={`XP earned on each of the last ${DAYS} days`} /></Panel>
        <Panel title="Recent typing speed">
          {recentWpm.length === 0 ? (
            <EmptyState title="No races yet">Your last 20 Typing Racer results will be plotted here.</EmptyState>
          ) : (
            <LineChart data={recentWpm.map((value, i) => ({ label: String(i + 1), full: i === recentWpm.length - 1 ? 'Latest race' : `${recentWpm.length - 1 - i} before latest`, value }))} unit="WPM" label="Words per minute in recent races" />
          )}
        </Panel>
        <Panel title="By game">
          <div className="table-scroll">
            <table className="stat-table">
              <thead><tr><th scope="col">Game</th><th scope="col">Plays</th><th scope="col">Time</th><th scope="col">XP</th><th scope="col">Best</th></tr></thead>
              <tbody>
                {GAMES.map((g) => {
                  const s = state.stats.perGame[g.id];
                  return <tr key={g.id}><th scope="row">{g.name}</th><td>{formatNumber(s.plays)}</td><td>{formatPlaytime(s.playMs)}</td><td>{formatNumber(s.xp)}</td><td>{bestScoreLabel(state, g) ?? '–'}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
          <p className="panel-foot">
            Memory Match best times: {(['easy', 'normal', 'hard'] as const).map((d) => `${d} ${bestMemoryTime(state, d) ?? '–'}`).join(', ')}
          </p>
        </Panel>
      </div>
    </>
  );
}
