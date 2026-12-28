// Loads the production build into the installed Chrome and plays it like a player would.
// Each scenario gets its own browser and temporary profile, so they can run side by side.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const dist = resolve(import.meta.dirname, '../dist');
const shots = resolve(import.meta.dirname, '../docs/screenshots');
const chromePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(existsSync);
assert(chromePath, 'Chrome not found; set CHROME_PATH');
mkdirSync(shots, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];

function watch(page, name) {
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  // willReadFrequently is about this script reading the Aim Trainer canvas to find targets, not about the app.
  page.on('console', (m) => !m.text().includes('willReadFrequently') && ['error', 'warn'].includes(m.type()) && problems.push(`${name} console: ${m.text()}`));
  page.on('requestfailed', (r) => problems.push(`${name} request: ${r.url()}`));
}

async function open(name, profile) {
  const browser = await puppeteer.launch({
    executablePath: chromePath, headless: true, pipe: true, enableExtensions: [dist], userDataDir: profile,
    defaultViewport: null, args: ['--window-size=1120,820', '--mute-audio', '--no-first-run'],
  });
  const target = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('/background.js'), { timeout: 15_000 });
  const id = new URL(target.url()).host;
  const visit = async (path, size = { width: 1104, height: 780 }) => {
    const page = await browser.newPage();
    watch(page, name);
    await page.setViewport(size);
    await page.goto(`chrome-extension://${id}/${path}`);
    await page.waitForSelector('.page, .play');
    return page;
  };
  return { browser, target, id, visit };
}

const state = (page) => page.evaluate(async () => (await chrome.storage.local.get('arcadetab.state'))['arcadetab.state']);
const patch = (page, fn) => page.evaluate(`(async () => { const k='arcadetab.state'; const s=(await chrome.storage.local.get(k))[k]; (${fn})(s); await chrome.storage.local.set({[k]:s}); })()`);
const phase = (page, p, timeout = 10_000) => page.waitForSelector(`.play[data-phase="${p}"]`, { timeout });
const text = (page, sel) => page.$eval(sel, (e) => e.textContent);
const hud = (page) => page.$$eval('.hud div', (d) => Object.fromEntries(d.map((x) => [x.children[0].textContent, x.children[1].textContent])));
const button = (page, label) => page.locator(`::-p-aria([name="${label}"][role="button"])`);
const shot = (page, name) => page.screenshot({ path: join(shots, `${name}.png`) });
const start = async (page, difficulty) => {
  if (difficulty) await page.click(`input[value="${difficulty}"]`);
  await page.click('.btn-large');
};
const saved = async (page) => {
  await page.waitForSelector('.result-xp', { timeout: 5000 });
  return state(page);
};

const scenarios = {
  async shell(profile, check) {
    let { browser, target, visit } = await open('shell', profile);
    const popup = await visit('popup.html', { width: 420, height: 600 });
    await sleep(400);
    check('popup fits 420px without sideways scroll', await popup.evaluate(() => [...document.querySelectorAll('.page')].every((e) => e.scrollWidth <= e.clientWidth)));
    check('five game cards', (await popup.$$('.game-card')).length === 5);

    // The real toolbar popup, not just its page in a tab
    const worker = await target.worker();
    const real = browser.waitForTarget((t) => t.url().endsWith('popup.html') && t !== popup.target(), { timeout: 5000 }).catch(() => null);
    await worker.evaluate(() => chrome.action.openPopup()).catch(() => null);
    check('toolbar action opens the popup', (await real) !== null);

    // Two fast requests must end in one window
    const arcade = browser.waitForTarget((t) => t.url().includes('arcade.html'), { timeout: 8000 });
    await popup.evaluate(() => Promise.all(['/play/snake', '/play/snake'].map((route) => chrome.runtime.sendMessage({ type: 'open-arcade', route }))));
    const page = await (await arcade).page();
    watch(page, 'arcade window');
    await phase(page, 'ready');
    const windows = () => worker.evaluate(async () => (await chrome.windows.getAll()).filter((w) => w.type === 'popup').length);
    check('one arcade window, opened on the game', (await windows()) === 1 && page.url().endsWith('#/play/snake'));
    const other = await visit('popup.html', { width: 420, height: 600 });
    await other.evaluate(() => { window.close = () => { window.closed_ = true; }; });
    await other.click('[aria-label="Play Aim Trainer"]');
    await page.waitForFunction(() => location.hash === '#/play/aim-trainer', { timeout: 5000 });
    check('popup Play button reuses the window and closes itself', (await windows()) === 1 && (await other.evaluate(() => window.closed_ === true)));
    await page.evaluate(() => { location.hash = '#/play/snake'; });

    // Snake: keyboard, pause, restart, game over
    await page.bringToFront();
    await page.waitForFunction(() => document.querySelector('.play-bar h1')?.textContent === 'Snake');
    await start(page, 'hard');
    await phase(page, 'playing');
    await page.keyboard.press('KeyP');
    await phase(page, 'paused');
    const frozen = await page.evaluate(() => document.querySelector('canvas').toDataURL());
    await sleep(400);
    check('pause freezes the game', frozen === (await page.evaluate(() => document.querySelector('canvas').toDataURL())));
    await page.evaluate(() => chrome.runtime.sendMessage({ type: 'open-arcade', route: '/play/aim-trainer' }));
    check('a run is not thrown away by the popup', page.url().endsWith('#/play/snake'));
    await page.keyboard.press('KeyR');
    await phase(page, 'playing');
    await page.keyboard.press('ArrowUp');
    await phase(page, 'over');
    let s = await saved(page);
    check('snake run saved', s.stats.perGame.snake.plays === 1 && s.stats.perGame.snake.playMs > 300 && s.stats.perGame.snake.playMs < 5000);
    check('First Blood unlocked with XP', s.achievements['first-blood'] > 0 && s.player.xp >= 30);
    check('streak started', s.streak.current === 1);
    await sleep(700);
    await page.keyboard.press('Enter');
    await phase(page, 'playing');
    await page.keyboard.press('KeyW');
    await phase(page, 'over');
    s = await saved(page);
    check('restart after game over, second run saved', s.stats.perGame.snake.plays === 2);
    const rafs = await page.evaluate(async () => {
      let n = 0;
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = (f) => { n++; return raf.call(window, f); };
      location.hash = '#/statistics';
      await new Promise((r) => setTimeout(r, 300));
      n = 0;
      await new Promise((r) => setTimeout(r, 500));
      window.requestAnimationFrame = raf;
      return n;
    });
    check('no animation loop left after leaving a game', rafs === 0);
    check('statistics match storage', (await text(page, '.stat-value')) === '2');

    // Popup follows changes made in the window
    await popup.bringToFront();
    check('popup shows the new XP live', (await text(popup, '.player-main p')).includes(`${s.player.xp} XP`));

    // Settings
    const set = await visit('arcade.html#/settings');
    for (const l of ['Sound effects', 'Music', 'Animations']) await set.click(`[aria-label="${l}"]`);
    await set.click('input[value="hard"]');
    await set.click('[aria-label="Player name"]', { count: 3 });
    await set.keyboard.type('Test Pilot');
    await set.keyboard.press('Enter');
    await set.click('[aria-label="Ember"]');
    await sleep(300);
    s = await state(set);
    assert.deepEqual(s.settings, { sound: false, music: false, animations: false, difficulty: 'hard' });
    check('settings and profile saved', s.player.name === 'Test Pilot' && s.player.avatar === 4);
    check('animation setting applies', (await set.evaluate(() => document.documentElement.dataset.motion)) === 'off');

    // Restart Chrome on the same profile
    const xp = s.player.xp;
    await browser.close();
    ({ browser, visit } = await open('restart', profile));
    const again = await visit('arcade.html#/settings');
    s = await state(again);
    check('data survives a browser restart', s.player.xp === xp && s.settings.difficulty === 'hard' && s.stats.perGame.snake.plays === 2);

    // Reset: cancel, then confirm
    await button(again, 'Reset data').click();
    await again.waitForSelector('dialog[open]');
    await button(again, 'Cancel').click();
    await sleep(150);
    check('cancel keeps data', (await state(again)).player.xp === xp);
    await button(again, 'Reset data').click();
    await again.waitForSelector('dialog[open]');
    await again.click('dialog .btn-danger');
    await sleep(300);
    s = await state(again);
    check('reset clears progress, keeps settings', s.player.xp === 0 && s.player.level === 1 && Object.keys(s.achievements).length === 0 && s.settings.difficulty === 'hard' && s.player.name === 'Test Pilot');

    // A day later
    await patch(again, `(s) => { s.daily.date = '2020-01-01'; s.daily.challenges.forEach((c) => { c.completed = true; }); }`);
    await again.reload();
    await again.waitForSelector('.page');
    await sleep(300);
    s = await state(again);
    check('challenges reset on a new date', s.daily.date !== '2020-01-01' && s.daily.challenges.every((c) => !c.completed));
    await browser.close();
  },

  async nova(profile, check) {
    const { browser, visit } = await open('nova', profile);
    const page = await visit('arcade.html#/play/nova-siege');
    await sleep(300);
    await shot(page, 'game-start');
    await start(page, 'hard');
    await phase(page, 'playing');
    await page.keyboard.down('Space');
    const begin = Date.now();
    let best = 0;
    let captured = false;
    while (!(await page.$('.play[data-phase="over"]')) && Date.now() - begin < 75_000) {
      const key = (Date.now() - begin) % 2400 < 1200 ? 'ArrowLeft' : 'KeyD';
      await page.keyboard.down(key);
      await sleep(350);
      await page.keyboard.up(key);
      best = Math.max(best, Number((await hud(page)).Score ?? 0));
      if (!captured && Date.now() - begin > 5000) { captured = true; await shot(page, 'nova-siege'); }
    }
    await page.keyboard.up('Space');
    await phase(page, 'over', 1000);
    const s = await saved(page);
    const g = s.stats.perGame['nova-siege'];
    check('nova siege plays to the end and saves its score', g.plays === 1 && g.bestScore >= best && best > 0);
    check('kills and wave recorded', s.stats.nova.kills > 0 && s.stats.nova.bestWave >= 1);
    await browser.close();
  },

  async aim(profile, check) {
    const { browser, visit } = await open('aim', profile);
    const page = await visit('arcade.html#/play/aim-trainer');
    await start(page, 'easy');
    await phase(page, 'playing');
    let n = 0;
    while (await page.$('.play[data-phase="playing"]')) {
      // Find the target the way a player does: by its yellow centre on the canvas.
      const at = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) return null;
        const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
        let sx = 0, sy = 0, k = 0;
        for (let i = 0; i < data.length; i += 16) if (data[i] === 0xfa && data[i + 1] === 0xcc && data[i + 2] === 0x15) { const p = i / 4; const y = Math.floor(p / c.width); sx += p - y * c.width; sy += y; k++; }
        const b = c.getBoundingClientRect();
        return k > 15 ? { x: b.left + (sx / k / c.width) * b.width, y: b.top + (sy / k / c.height) * b.height, l: b.left, t: b.top } : null;
      });
      if (at) await page.mouse.click(at.x, at.y);
      if (++n === 12) await page.mouse.click(at?.l + 4, at?.t + 4);
      if (n === 8) await shot(page, 'aim-trainer');
      await sleep(330);
    }
    await phase(page, 'over');
    const s = await saved(page);
    const { hits, clicks, reactionSumMs } = s.stats.aim;
    check(`aim round ends and records ${hits} hits / ${clicks} clicks`, hits >= 20 && clicks > hits);
    check('reaction time is plausible', reactionSumMs / hits > 100 && reactionSumMs / hits < 1500);
    check('round lasted about 30 s', Math.abs(s.stats.perGame['aim-trainer'].playMs - 30_000) < 2500);
    await browser.close();
  },

  async mind(profile, check) {
    const { browser, visit } = await open('mind', profile);
    const page = await visit('arcade.html#/play/memory-match');
    await start(page, 'normal');
    await page.waitForSelector('.memory-card');
    check('hidden cards do not reveal themselves', (await page.$$eval('.memory-card svg', (e) => e.length)) === 0);
    const cards = await page.$$('.memory-card');
    const seen = new Map();
    const flip = async (i) => { await cards[i].click(); return (await cards[i].evaluate((e) => e.getAttribute('aria-label'))).split(': ')[1].split(',')[0]; };
    const isDone = (i) => cards[i].evaluate((e) => e.classList.contains('is-matched'));
    for (let i = 0; i < cards.length; i++) {
      if (await isDone(i)) continue;
      const a = await flip(i);
      let j = seen.get(a);
      seen.set(a, i);
      if (j === undefined || j === i) {
        j = undefined;
        for (let k = i + 1; k < cards.length; k++) if (!(await isDone(k))) { j = k; break; }
      }
      const b = await flip(j);
      if (i === 4) await shot(page, 'memory-match');
      if (a !== b) {
        if (!seen.has(b)) seen.set(b, j);
        await page.waitForFunction(() => !document.querySelector('.is-wrong'));
        i--;
        // Remember where the partner is once it has been seen.
        if (seen.get(b) !== j) seen.set(b, j);
        if ([...seen.values()].filter((v) => v === i + 1).length) seen.set(a, i + 1);
        for (let k = i + 2; k < cards.length; k++) {
          if (await isDone(k) || k === j) continue;
          const x = await flip(i + 1); const y = await flip(k);
          if (x === y) break;
          await page.waitForFunction(() => !document.querySelector('.is-wrong'));
        }
      }
    }
    await phase(page, 'over');
    let s = await saved(page);
    check('memory match completes, best time and achievement saved', s.stats.memory.bestTimeMs.normal > 1000 && s.achievements['memory-genius'] > 0);

    await page.evaluate(() => { location.hash = '#/play/typing-racer'; });
    await page.waitForFunction(() => document.querySelector('.play-bar h1')?.textContent === 'Typing Racer');
    await start(page, 'normal');
    const passage = await page.$eval('[data-testid="passage"]', (e) => e.getAttribute('aria-label'));
    await page.keyboard.type('~');
    await page.keyboard.press('Backspace');
    for (let i = 0; i < passage.length; i++) {
      await page.keyboard.type(passage[i]);
      if (i === 60) { await page.keyboard.press('Escape'); await phase(page, 'paused'); await sleep(500); await page.keyboard.press('Enter'); await phase(page, 'playing'); await shot(page, 'typing-racer'); }
      await sleep(70);
    }
    await phase(page, 'over');
    s = await saved(page);
    const t = s.stats.typing;
    check(`typing race measured ${t.bestWpm} WPM at ${t.bestAccuracy}%`, t.bestWpm > 60 && t.bestWpm < 200 && t.bestAccuracy > 98 && t.bestAccuracy < 100);
    await sleep(1200);
    await shot(page, 'results');

    await page.evaluate(() => { location.hash = '#/achievements'; });
    await page.waitForSelector('.achievements');
    check('achievements page matches storage', (await page.$$('.is-unlocked')).length === Object.keys(s.achievements).length);
    await browser.close();
  },

  async failures(profile, check) {
    const { browser, visit } = await open('failures', profile);
    const page = await visit('arcade.html#/settings');
    const before = problems.length;
    await page.evaluate(() => { chrome.storage.local.set = () => Promise.reject(new Error('disk full')); });
    await page.click('[aria-label="Music"]');
    await page.waitForSelector('.banner');
    check('a failed save shows a warning and the app carries on', (await page.$eval('[aria-label="Music"]', (e) => e.checked)) === false);
    // The warning logged for this deliberate failure is expected.
    problems.splice(before, problems.length, ...problems.slice(before).filter((p) => !p.includes('could not save')));
    const small = await visit('arcade.html', { width: 640, height: 560 });
    for (const r of ['dashboard', 'statistics', 'achievements', 'settings']) {
      await small.evaluate((x) => { location.hash = `#/${x}`; }, r);
      await sleep(150);
      check(`${r} has no sideways scroll at 640px`, await small.$eval('.page', (e) => e.scrollWidth <= e.clientWidth));
    }
    for (const g of ['snake', 'memory-match', 'typing-racer']) {
      await small.evaluate((x) => { location.hash = `#/play/${x}`; }, g);
      await phase(small, 'ready');
      await sleep(100);
      await small.evaluate(() => document.querySelector('.btn-large').click());
      await phase(small, 'playing');
      check(`${g} fits a 640x560 window`, await small.$eval('.stage', (e) => { const c = e.firstElementChild.getBoundingClientRect(); const b = e.getBoundingClientRect(); return c.bottom <= b.bottom + 1 && c.right <= b.right + 1 && c.top >= b.top - 1; }));
      await small.evaluate(() => { location.hash = '#/dashboard'; });
      await small.waitForSelector('.dashboard');
    }
    await browser.close();
  },
};

const only = process.argv.slice(2);
const results = await Promise.all(
  Object.entries(scenarios).filter(([n]) => !only.length || only.includes(n)).map(async ([name, scenario]) => {
    const profile = mkdtempSync(join(tmpdir(), 'arcadetab-e2e-'));
    const lines = [];
    let ok = true;
    try {
      await scenario(profile, (label, pass) => { lines.push(`  ${pass ? 'ok  ' : 'FAIL'} ${label}`); ok &&= Boolean(pass); });
    } catch (error) {
      ok = false;
      lines.push(`  FAIL ${error.stack}`);
    }
    console.log(`${name}\n${lines.join('\n')}`);
    await sleep(500);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Chrome may still hold a file; it is only a temp folder. */ }
    return ok;
  }),
);
console.log(problems.length ? `Runtime problems:\n  ${problems.join('\n  ')}` : 'No console errors, page errors or failed requests.');
process.exit(results.every(Boolean) && problems.length === 0 ? 0 : 1);
