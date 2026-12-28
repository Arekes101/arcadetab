import { Brain, CalendarCheck, Crosshair, Crown, Flame, Gamepad2, Gauge, LayoutGrid, Lock, Rocket, Sparkles, Swords, Target, Worm, type LucideIcon } from 'lucide-react';
import { Meter } from '../components/ui';
import { useArcade } from '../hooks/useArcade';
import { ACHIEVEMENTS } from '../services/achievements';
import { formatNumber } from '../utils/format';

const ICONS: Record<string, LucideIcon> = {
  swords: Swords, worm: Worm, crosshair: Crosshair, gauge: Gauge, brain: Brain, gamepad: Gamepad2, flame: Flame,
  rocket: Rocket, sparkles: Sparkles, target: Target, grid: LayoutGrid, calendar: CalendarCheck, crown: Crown,
};
const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function Achievements() {
  const { state } = useArcade();
  const count = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  return (
    <>
      <h1 className="page-title">Achievements <small>{count} of {ACHIEVEMENTS.length} unlocked</small></h1>
      <ul className="achievements">
        {ACHIEVEMENTS.map((a) => {
          const at = state.achievements[a.id];
          const Icon = at ? (ICONS[a.icon] ?? Sparkles) : Lock;
          const value = Math.min(a.target, Math.floor(a.value(state)));
          return (
            <li key={a.id} className={at ? 'is-unlocked' : ''} data-achievement={a.id}>
              <span className="achievement-icon"><Icon size={22} aria-hidden /></span>
              <div>
                <h2>{a.name}</h2>
                <p>{a.description}</p>
                {at ? <span className="achievement-meta">Unlocked {DATE.format(at)} · {a.xp} XP</span> : (
                  <>
                    {a.target > 1 && <Meter value={value} max={a.target} label={`${a.name} progress`} />}
                    <span className="achievement-meta">{a.target > 1 && `${formatNumber(value)}/${formatNumber(a.target)} · `}{a.xp} XP</span>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
