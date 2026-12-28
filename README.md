# ArcadeTab

A personal mini-game arcade that lives in your Chrome toolbar. Five games, one shared progression system, daily challenges and real statistics, all stored on your own device.

![Dashboard](docs/screenshots/dashboard.png)

## Features

**Games**

| Game | What it is | Controls |
| --- | --- | --- |
| Snake | Grid snake with a timed bonus spark and rising speed | Arrows or WASD |
| Nova Siege | Original wave shooter: moving formations, diving raiders, three enemy types, power cells | Left/Right or A/D, hold Space |
| Memory Match | 6, 8 or 12 pairs, with a move counter and timer | Mouse, or arrows + Enter |
| Typing Racer | Type generated passages against a pace car | Keyboard |
| Aim Trainer | 30 seconds of shrinking, drifting targets | Mouse |

Every game has three difficulty levels, pause (Esc, or P where P is not something you type), restart, a results screen and saved bests. Games pause by themselves when the window loses focus.

**Progression**

- XP based on performance, with its own formula per game and a difficulty multiplier
- Levels: going from level L to L+1 costs `100 + 50 × (L − 1)` XP
- 13 achievements that unlock from recorded gameplay
- Three daily challenges from three different games, reset at local midnight
- Daily streak, counting calendar days with at least one finished game

**Statistics**: games and XP per day, recent typing speed, average WPM and reaction time, best accuracy, and a per-game breakdown. Each chart has a table view.

**Settings**: sound, music, animations, default difficulty, player name and avatar, and a confirmed data reset. The system "reduce motion" preference is respected for interface transitions.

## Screenshots

The dashboard, popup, statistics, achievements and settings images use made-up demo progress.

| | |
| --- | --- |
| ![Popup](docs/screenshots/popup.png) | ![Statistics](docs/screenshots/statistics.png) |
| ![Nova Siege](docs/screenshots/nova-siege.png) | ![Typing Racer](docs/screenshots/typing-racer.png) |
| ![Memory Match](docs/screenshots/memory-match.png) | ![Aim Trainer](docs/screenshots/aim-trainer.png) |
| ![Results](docs/screenshots/results.png) | ![Achievements](docs/screenshots/achievements.png) |

## Technology

React, TypeScript, Vite, HTML Canvas, Web Audio, Chrome Extension Manifest V3 and the Chrome Storage API. Icons are from Lucide. Fonts (Press Start 2P, Chakra Petch) are bundled. All sprites, sounds and music are generated in code.

## Install and load into Chrome

Needs Node.js 22.12 or later, and Chrome 116 or later.

1. Install and build:
   ```sh
   npm install
   npm run build
   ```
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `dist` folder.
5. Pin ArcadeTab from the puzzle-piece menu.

Click the icon for the dashboard. Pressing Play opens the arcade window. `Alt+Shift+A` opens it directly; change the shortcut at `chrome://extensions/shortcuts`.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server. Open `/arcade.html` or `/popup.html`; data goes to `localStorage` here |
| `npm run build` | Type-check, then build to `dist/` |
| `npm test` | Unit tests for game rules, progression, challenges and storage |
| `npm run test:e2e` | Loads `dist/` into your installed Chrome (headless, temporary profile) and plays every game. Takes about a minute |
| `npm run icons` | Regenerate the PNG icons from `src/assets/logo.json` |
| `npm run screenshots` | Recapture the page screenshots |

Set `CHROME_PATH` if Chrome is not in its usual location.

## Architecture

```
public/            manifest.json and icons
popup.html         toolbar popup      } same React app;
arcade.html        dedicated window   } games load only in the window
src/
  background/      service worker: opens, reuses and focuses the arcade window
  components/      shared UI, charts, cover art, results screen
  games/
    registry.ts    names, descriptions and controls for each game
    shared/        canvas stage, particles, sprites, the GameProps contract
    <game>/        logic.ts (pure rules) + a React component (input, drawing)
  hooks/           state provider, router, game loop, keyboard
  pages/           Dashboard, Statistics, Achievements, Settings, Play
  services/        storage, state schema, progression, achievements, challenges, stats, audio
  utils/           dates, formatting, seeded random
tests/             unit tests and the end-to-end script
```

Design decisions worth knowing:

- **Game rules are separate from rendering.** Each `logic.ts` has no DOM access and takes its random source as an argument, so rules are tested directly.
- **A restart is a fresh mount.** `Play.tsx` owns the phases (ready, countdown, playing, paused, over) and remounts the game per run. Loops and listeners exist only while playing, and are removed by effect cleanup.
- **One reducer for progress.** `applyGameResult` turns a finished run into the next state plus its rewards.
- **Storage is defensive.** Reads are validated field by field. Updates are read-modify-write under a Web Lock, because the popup and window can both write. A failed save keeps the session in memory, shows a warning and retries on the next change.

### Permissions

Only `storage`. ArcadeTab has no host access, no content scripts, and makes no network requests.

## Known limitations

- A run counts only once it is finished. Quitting part-way records nothing.
- Data is local to one Chrome profile. It does not sync, and removing the extension deletes it.
- Streaks and daily resets trust the computer's clock.
- Typing Racer passages are in English and suit Latin keyboard layouts.
- Games need a keyboard or mouse; there are no touch controls for Snake or Nova Siege.

## Future improvements

- Export and import of progress
- Weekly challenges and more achievements
- Gamepad support
- Selectable colour themes
- More languages for Typing Racer

## Licence

[MIT](LICENSE). The bundled fonts are under the SIL Open Font License, and Lucide icons are under the ISC licence.
