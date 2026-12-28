import { ChartColumn, Gamepad2, Maximize2, Settings as SettingsIcon, Trophy } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Logo } from './components/PixelArt';
import { Button } from './components/ui';
import { getGame } from './games/registry';
import { useArcade } from './hooks/useArcade';
import { isPopup, navigate, openInArcade, useRoute } from './hooks/useRoute';
import { Achievements } from './pages/Achievements';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';
import { Statistics } from './pages/Statistics';
import type { ArcadeMessage } from './services/messages';

// The popup never plays games, so it never downloads them.
const Play = lazy(() => import('./pages/Play'));

const PAGES = [
  { route: '/dashboard', label: 'Arcade', Icon: Gamepad2, Page: Dashboard },
  { route: '/statistics', label: 'Stats', Icon: ChartColumn, Page: Statistics },
  { route: '/achievements', label: 'Awards', Icon: Trophy, Page: Achievements },
  { route: '/settings', label: 'Settings', Icon: SettingsIcon, Page: Settings },
];

export const Splash = () => <div className="splash" role="status"><Logo size={64} /><strong>Loading</strong></div>;

const runInProgress = () => document.querySelector('.play[data-phase="playing"], .play[data-phase="paused"], .play[data-phase="countdown"]') !== null;

export function App() {
  const { storageError } = useArcade();
  const route = useRoute();
  const [blocked, setBlocked] = useState(false);
  const game = route.startsWith('/play/') ? getGame(route.slice(6)) : undefined;
  const current = PAGES.find((p) => p.route === route) ?? PAGES[0]!;

  // The popup may ask an open arcade window to switch games. Never throw away a run to do it.
  useEffect(() => {
    if (isPopup || !globalThis.chrome?.runtime?.onMessage) return;
    const onMessage = (message: ArcadeMessage) => {
      if (message.type !== 'navigate') return;
      if (runInProgress()) setBlocked(true);
      else navigate(message.route);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, []);
  useEffect(() => {
    if (!blocked) return;
    const timer = setTimeout(() => setBlocked(false), 4000);
    return () => clearTimeout(timer);
  }, [blocked]);

  const banner = storageError && (
    <p className="banner" role="alert">Chrome could not access saved data. You can keep playing, but new progress may be lost when you close ArcadeTab.</p>
  );

  if (game && !isPopup) {
    return (
      <>
        {banner}
        {blocked && <p className="toast" role="status">Finish or quit this run before switching games.</p>}
        <Suspense fallback={<Splash />}><Play key={game.id} game={game} /></Suspense>
      </>
    );
  }
  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/dashboard"><Logo size={isPopup ? 26 : 32} /><span>Arcade<b>Tab</b></span></a>
        <nav aria-label="Main">
          {PAGES.map(({ route: to, label, Icon }) => (
            <a key={to} href={`#${to}`} aria-current={to === current.route ? 'page' : undefined}><Icon size={18} aria-hidden /><span>{label}</span></a>
          ))}
        </nav>
        {isPopup && <Button variant="icon" aria-label="Open arcade window" title="Open arcade window" onClick={() => void openInArcade(current.route)}><Maximize2 size={16} aria-hidden /></Button>}
      </header>
      {banner}
      <main className="page" key={current.route}><current.Page /></main>
    </div>
  );
}
