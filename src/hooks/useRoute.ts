import { useSyncExternalStore } from 'react';
import type { ArcadeMessage } from '../services/messages';
import type { GameId } from '../types';

export const isPopup = document.documentElement.dataset.surface === 'popup';

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};
const read = () => window.location.hash.slice(1) || '/dashboard';

export const useRoute = (): string => useSyncExternalStore(subscribe, read);

export const navigate = (route: string): void => {
  window.location.hash = route;
};

/** From the popup this opens or focuses the arcade window; inside the window it is ordinary navigation. */
export async function openInArcade(route: string): Promise<void> {
  if (!isPopup) return navigate(route);
  if (globalThis.chrome?.runtime?.id) {
    const reply = await chrome.runtime
      .sendMessage({ type: 'open-arcade', route } satisfies ArcadeMessage)
      .catch(() => null);
    if (reply?.ok) return window.close();
  }
  // Dev server, or the service worker could not open a window: use a normal tab.
  window.open(`arcade.html#${route}`, '_blank');
}

export const playGame = (id: GameId): Promise<void> => openInArcade(`/play/${id}`);
