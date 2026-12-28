// Captures the README pages from the production build, using clearly made-up demo progress in a temporary profile.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const root = resolve(import.meta.dirname, '..');
const profile = mkdtempSync(join(tmpdir(), 'arcadetab-shots-'));
const executablePath = process.env.CHROME_PATH ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync);
const browser = await puppeteer.launch({ executablePath, headless: true, pipe: true, enableExtensions: [join(root, 'dist')], userDataDir: profile });
const worker = await browser.waitForTarget((t) => t.type() === 'service_worker');
const base = `chrome-extension://${new URL(worker.url()).host}`;
const page = await browser.newPage();
await page.setViewport({ width: 1104, height: 780 });
// A new profile stores nothing until something changes, so pick an avatar first.
await page.goto(`${base}/arcade.html#/settings`);
await page.waitForSelector('[aria-label="Night cat"]');
await page.click('[aria-label="Night cat"]');
await new Promise((r) => setTimeout(r, 300));
await page.evaluate(async () => {
  const k = 'arcadetab.state';
  const s = (await chrome.storage.local.get(k))[k];
  const games = [2, 0, 4, 3, 5, 0, 1, 6, 3, 4, 2, 7, 5, 4];
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  games.forEach((g, i) => {
    if (g) s.stats.days[key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13 + i))] = { games: g, xp: g * 34 + (i % 3) * 12, playMs: g * 95_000 };
  });
  s.player = { ...s.player, name: 'Demo Player', xp: Object.values(s.stats.days).reduce((n, d) => n + d.xp, 0) };
  const per = { snake: [14, 230, 460], 'nova-siege': [11, 1460, 520], 'memory-match': [7, 710, 250], 'typing-racer': [8, 64, 330], 'aim-trainer': [6, 748, 200] };
  for (const [id, [plays, bestScore, xp]] of Object.entries(per)) s.stats.perGame[id] = { plays, bestScore, xp, playMs: plays * 95_000 };
  s.stats.typing = { wpmSum: 0, bestWpm: 64, bestAccuracy: 98.4, recentWpm: [44, 49, 47, 55, 58, 53, 60, 64] };
  s.stats.typing.wpmSum = s.stats.typing.recentWpm.reduce((a, b) => a + b, 0);
  s.stats.aim = { hits: 204, clicks: 231, reactionSumMs: 204 * 548, bestReactionMs: 496, bestAccuracy: 93.1 };
  s.stats.memory = { bestTimeMs: { easy: 21_400, normal: 38_900, hard: null }, sharpWins: 0 };
  s.stats.nova = { bestWave: 5, kills: 390 };
  s.streak = { current: 8, best: 8, lastPlayed: key(now) };
  for (const id of ['first-blood', 'snake-master', 'sharpshooter', 'memory-genius', 'siege-breaker', 'full-circuit', 'dedicated']) s.achievements[id] = Date.now();
  s.daily.challenges = [{ id: 'snake-50', progress: 50, completed: true }, { id: 'memory-3', progress: 1, completed: false }, { id: 'aim-30', progress: 24, completed: false }];
  await chrome.storage.local.set({ [k]: s });
});
const capture = async (name) => {
  await new Promise((r) => setTimeout(r, 900));
  await page.screenshot({ path: join(root, `docs/screenshots/${name}.png`) });
};
for (const name of ['dashboard', 'statistics', 'achievements', 'settings']) {
  await page.goto(`${base}/arcade.html#/${name}`);
  await capture(name);
}
await page.goto(`${base}/arcade.html#/play/snake`);
await page.waitForSelector('.btn-large');
await page.click('.btn-large');
await page.waitForSelector('[data-phase="playing"]');
await page.keyboard.press('ArrowUp');
await capture('snake');
await page.goto(`${base}/popup.html`);
await page.setViewport({ width: 420, height: 600 });
await capture('popup');
await browser.close();
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* temp folder */ }
