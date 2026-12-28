import type { ArcadeState } from '../types';
import { createDefaultState, normalizeState } from './state';

const KEY = 'arcadetab.state';

interface Backend {
  read(): Promise<unknown>;
  write(value: ArcadeState): Promise<void>;
  subscribe(listener: (value: unknown) => void): () => void;
}

const chromeBackend: Backend = {
  read: async () => (await chrome.storage.local.get(KEY))[KEY],
  write: (value) => chrome.storage.local.set({ [KEY]: value }),
  subscribe(listener) {
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes[KEY]) listener(changes[KEY].newValue);
    };
    chrome.storage.local.onChanged.addListener(onChanged);
    return () => chrome.storage.local.onChanged.removeListener(onChanged);
  },
};

/** Used only by `npm run dev`, where the pages run outside the extension. */
const devBackend: Backend = {
  read: async () => JSON.parse(localStorage.getItem(KEY) ?? 'null'),
  write: async (value) => localStorage.setItem(KEY, JSON.stringify(value)),
  subscribe(listener) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) listener(JSON.parse(e.newValue ?? 'null'));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  },
};

const backend = (): Backend => (globalThis.chrome?.storage?.local ? chromeBackend : devBackend);

export interface StorageOutcome {
  state: ArcadeState;
  /** Set when the state could not be read or saved; the session continues in memory. */
  error: string | null;
}

/** Last state this page knows to be good. */
let known: ArcadeState | null = null;
/** True while `known` holds progress that a failed write left out of storage. */
let unsaved = false;

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export async function loadState(): Promise<StorageOutcome> {
  try {
    known = normalizeState(await backend().read());
    return { state: known, error: null };
  } catch (error) {
    console.warn('ArcadeTab: could not read saved data.', error);
    return { state: known ?? createDefaultState(), error: describe(error) };
  }
}

/** The popup and the arcade window share one origin, so a Web Lock keeps their writes from interleaving. */
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  if (globalThis.navigator?.locks) return navigator.locks.request(KEY, task) as Promise<T>;
  // Without Web Locks, at least keep this page's own updates in order.
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

/** Read, change and write back in one step. Never rejects. */
export function updateState(change: (state: ArcadeState) => ArcadeState): Promise<StorageOutcome> {
  return exclusive(async () => {
    let current: ArcadeState;
    try {
      // After a failed write, memory is ahead of storage, so it is the one to build on.
      current = unsaved && known ? known : normalizeState(await backend().read());
    } catch (error) {
      // Storage is unreadable: keep going in memory, and leave whatever is stored alone.
      known = change(known ?? createDefaultState());
      return { state: known, error: describe(error) };
    }
    const next = change(current);
    if (next === current && !unsaved) return { state: current, error: null };
    known = next;
    try {
      await backend().write(next);
      unsaved = false;
      return { state: next, error: null };
    } catch (error) {
      unsaved = true;
      console.warn('ArcadeTab: could not save data.', error);
      return { state: next, error: describe(error) };
    }
  });
}

/** Follow changes made by other ArcadeTab pages. */
export const subscribe = (listener: (state: ArcadeState) => void): (() => void) =>
  backend().subscribe((value) => {
    if (unsaved) return;
    known = normalizeState(value);
    listener(known);
  });

/** Clears progress but keeps the player's identity and preferences. */
export const resetProgress = (state: ArcadeState): ArcadeState => {
  const fresh = createDefaultState();
  return {
    ...fresh,
    player: { ...fresh.player, name: state.player.name, avatar: state.player.avatar },
    settings: state.settings,
  };
};
