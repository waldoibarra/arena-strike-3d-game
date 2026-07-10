# CLAUDE.md

## Project

Arena Strike — a browser 3D FPS in vanilla JS + Three.js: a five-level
campaign of bot waves, themed from friendly meadow to inferno, ending in a
fireworks victory. No build step, no framework, no runtime npm dependencies.
Three.js loads from a CDN through the import map in `index.html` (version
pinned there). Toolchain (node, python, just) is pinned in `mise.toml`.

## Run and verify

- `just run` → serves at <http://localhost:8642>. The game MUST be served;
  ES modules do not load from `file://` pages.
- `just install` → npm dev deps + puppeteer's bundled Chrome (no system
  browser needed).
- `just test` → headless smoke test (`test/smoke.js`): plays the game,
  screenshots it (`test/shot*.png`, gitignored), fails on console errors.
  Run it after changing any game logic and inspect the screenshots.
- `just screenshots` → regenerates the README images in `docs/` via
  `scripts/screenshots.js`. Rerun after visual changes.
- Photo-mode query params (also useful for manual testing):
  `?level=N` start at threat level N • `?freeze=1` bots hold fire •
  `?photo=1` bots pose frozen facing the camera • `?win=1` jump to victory.

## Architecture

`src/main.js` is the composition root: it wires modules together and owns all
campaign state (level, kills, `state` = playing/dead/won, wave spawning). No
other module imports main.

Dependency direction: `main → (player, enemy, bullets, pickups, fireworks) →
(config, themes, arena, input, audio, music) → three`. `hud.js` is the ONLY
module that touches the DOM; feature modules report to main via callbacks
(`onEnemyHit`, `onPlayerHit`, injected `fire` functions).

| File              | Responsibility                                           |
| ----------------- | -------------------------------------------------------- |
| `src/config.js`   | Every tuning constant, `MAX_LEVEL`, `WAVE_SIZES`, `difficultyFor(level)` |
| `src/themes.js`   | Per-level arena palette + enemy style (eyes, horns, spikes, colors) |
| `src/scene.js`    | Renderer, camera, lights; `setTheme` retints sky/fog/lights |
| `src/arena.js`    | World geometry, `applyArenaTheme`, `collideCircle`, `pointInSolid`, `lineBlocked` |
| `src/player.js`   | First-person movement/firing (WASD + arrow turn)         |
| `src/enemy.js`    | Bot mesh from a theme style + AI (chase, strafe, LOS shooting); one instance per bot |
| `src/bullets.js`  | Projectile sim; reports hits, never applies damage itself |
| `src/pickups.js`  | Medkit drops; returns HP collected per frame             |
| `src/fireworks.js`| Victory particle bursts (THREE.Points, additive)         |
| `src/input.js`    | Keyboard adapter; game code only calls `isDown(code)`    |
| `src/audio.js`    | Web Audio one-shot presets; owns the AudioContext        |
| `src/music.js`    | Per-level 16-step loop sequencer + fanfare/defeat stings |
| `src/hud.js`      | DOM updates (bars, kills, threat, announce, overlays)    |

## Conventions and gotchas

- **Camera convention:** `yaw` IS `camera.rotation.y`. Forward is
  `(-sin yaw, 0, -cos yaw)` because Three.js cameras look down local −Z.
  Do not introduce offsets like `yaw + π` — derive every direction from
  this one convention.
- **Collision is 2D** (top-down): circles vs axis-aligned boxes registered in
  `arena.js`. Height only matters in `Enemy.hitTest`. No physics engine.
- **Balance changes go in `config.js` only** — especially `difficultyFor()`
  and `WAVE_SIZES`. Never hardcode stats in `enemy.js`. The campaign is
  finite (`MAX_LEVEL`), so difficulty formulas need no caps.
- **Look changes go in `themes.js`** — arena palette and enemy style are
  data; `enemy.js` and `arena.js` just render whatever the theme says.
- Wave/respawn timing runs on `waveTimer` inside main's tick, not
  `setTimeout` (survives pause/game-over cleanly).
- All audio is synthesized (`audio.js` presets, `music.js` sequencer);
  never add asset files. Music can only start after a user gesture — 
  `ensureMusic()` is called from the first keydown.
- Keep modules DOM-free except `hud.js`; keep `main.js` free of Three.js
  scene construction.
