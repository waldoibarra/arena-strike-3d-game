# CLAUDE.md

## Project

Arena Strike — a browser 3D FPS in vanilla JS + Three.js. No build step, no
framework, no runtime npm dependencies. Three.js loads from a CDN through the
import map in `index.html` (version pinned there).

## Run and verify

- `just run` → serves at <http://localhost:8642>. The game MUST be served;
  ES modules do not load from `file://` pages.
- `just test` → headless smoke test (`test/smoke.js`) that plays the game in
  headless Chrome, screenshots it, and fails on console errors. Requires
  `just install` once, and Google Chrome at the default macOS path.
- After changing any game logic, run `just test` and inspect the screenshots
  it writes (`test/shot*.png`, gitignored).

## Architecture

`src/main.js` is the composition root: it wires modules together and owns all
game state (kills, game over, respawn timer). No other module imports main.

Dependency direction: `main → (player, enemy, bullets, pickups) →
(config, arena, input, audio) → three`. `hud.js` is the ONLY module that
touches the DOM; feature modules report state changes to main via callbacks
(`onEnemyHit`, `onPlayerHit`, injected `fire` functions).

| File            | Responsibility                                            |
| --------------- | --------------------------------------------------------- |
| `src/config.js` | Every tuning constant + `difficultyFor(level)`            |
| `src/scene.js`  | Renderer, camera, lights — nothing game-specific          |
| `src/arena.js`  | World geometry, `collideCircle`, `pointInSolid`, `lineBlocked` |
| `src/player.js` | First-person movement/firing (WASD + arrow turn)          |
| `src/enemy.js`  | Bot mesh + AI (chase, strafe, line-of-sight shooting)     |
| `src/bullets.js`| Projectile sim; reports hits, never applies damage itself |
| `src/pickups.js`| Medkit drops; returns HP collected per frame              |
| `src/input.js`  | Keyboard adapter; game code only calls `isDown(code)`     |
| `src/audio.js`  | Web Audio synth presets; no asset files                   |
| `src/hud.js`    | DOM updates (bars, kills, threat level, game over)        |

## Conventions and gotchas

- **Camera convention:** `yaw` IS `camera.rotation.y`. Forward is
  `(-sin yaw, 0, -cos yaw)` because Three.js cameras look down local −Z.
  Do not introduce offsets like `yaw + π` — derive every direction from
  this one convention.
- **Collision is 2D** (top-down): circles vs axis-aligned boxes registered in
  `arena.js`. Height only matters in `Enemy.hitTest`. There is no physics
  engine; do not add one for small features.
- **Balance changes go in `config.js` only** — especially `difficultyFor()`,
  which computes all per-threat-level enemy stats. Never hardcode stats in
  `enemy.js`.
- **Threat level = kills + 1.** Enemy respawn is driven by `respawnTimer`
  in main's tick, not `setTimeout` (survives pause/game-over cleanly).
- All sounds are synthesized presets in `audio.js`; never add audio files.
- Keep modules DOM-free except `hud.js`; keep `main.js` free of Three.js
  scene construction.
