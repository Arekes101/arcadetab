import type { ArcadeMessage } from '../services/messages';

const WINDOW_KEY = 'arcadeWindowId';
const SIZE = { width: 1120, height: 820 };

/** Service workers are stopped when idle, so the window id lives in session storage, not a variable. */
async function getWindowId(): Promise<number | undefined> {
  const stored = await chrome.storage.session.get(WINDOW_KEY);
  const id = stored[WINDOW_KEY];
  return typeof id === 'number' ? id : undefined;
}

async function focusExisting(route: string): Promise<boolean> {
  const id = await getWindowId();
  if (id === undefined) return false;
  try {
    const existing = await chrome.windows.get(id);
    await chrome.windows.update(id, {
      focused: true,
      ...(existing.state === 'minimized' ? { state: 'normal' as const } : {}),
    });
  } catch {
    return false; // The window is gone.
  }
  // Rejects while the page is still loading; focusing it was the important part.
  await chrome.runtime.sendMessage({ type: 'navigate', route } satisfies ArcadeMessage).catch(() => undefined);
  return true;
}

async function createWindow(route: string): Promise<void> {
  const options: chrome.windows.CreateData = {
    url: chrome.runtime.getURL(`arcade.html#${route}`),
    type: 'popup',
    ...SIZE,
  };
  const anchor = await chrome.windows.getLastFocused().catch(() => undefined);
  let created: chrome.windows.Window | undefined;
  if (anchor?.width && anchor.height && anchor.left !== undefined && anchor.top !== undefined) {
    const left = Math.max(0, Math.round(anchor.left + (anchor.width - SIZE.width) / 2));
    const top = Math.max(0, Math.round(anchor.top + (anchor.height - SIZE.height) / 2));
    // Chrome rejects positions that fall off-screen; fall back to its own placement.
    created = await chrome.windows.create({ ...options, left, top }).catch(() => undefined);
  }
  created ??= await chrome.windows.create(options);
  if (created?.id !== undefined) await chrome.storage.session.set({ [WINDOW_KEY]: created.id });
}

/** Requests run one after another so a double click cannot open two windows. */
let queue: Promise<void> = Promise.resolve();
function openArcade(route: string): Promise<void> {
  const task = queue.then(async () => {
    if (!(await focusExisting(route))) await createWindow(route);
  });
  queue = task.catch((error) => console.warn('ArcadeTab: could not open the arcade window.', error));
  return task;
}

chrome.runtime.onMessage.addListener((message: ArcadeMessage, _sender, respond) => {
  if (message.type !== 'open-arcade') return undefined;
  openArcade(message.route).then(
    () => respond({ ok: true }),
    () => respond({ ok: false }),
  );
  return true; // Keep the channel open for the async response.
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-arcade') void openArcade('/dashboard');
});

chrome.windows.onRemoved.addListener((closedId) => {
  void getWindowId().then((id) => {
    if (id === closedId) return chrome.storage.session.remove(WINDOW_KEY);
  });
});
