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
- `just install` → npm dev deps + Playwright's bundled Chromium (postinstall
  runs `npx playwright install chromium`; no system browser needed).
- `just test` → headless smoke test (`test/smoke.js`) via Playwright,
  driving headless Chromium: plays the game, screenshots it (`test/shot*.png`,
  gitignored), fails on console errors. Run it after changing any game logic
  and inspect the screenshots. Playwright can also drive Firefox/WebKit, but
  the smoke test and `scripts/screenshots.js` only launch Chromium, headless
  with `--use-angle=swiftshader` (the old `--use-gl=swiftshader` arg caused
  headless screenshot hangs).
- `just screenshots` → regenerates the README images in `docs/` via
  `scripts/screenshots.js`. Rerun after visual changes.
- Photo-mode query params (also useful for manual testing):
  `?level=N` start at threat level N • `?freeze=1` bots hold fire •
  `?photo=1` bots pose frozen facing the camera • `?win=1` jump to victory •
  `?boss=1` skip straight to the final boss, fully armed (combine with
  `?freeze=1` to hold fire) • `?gpdebug=1` logs newly-pressed gamepad button
  indices and cursor auto-hide transitions.

## Architecture

`src/main.js` is the composition root: it wires modules together and owns all
campaign state (level, kills, `state` = playing/dead/won, wave spawning). No
other module imports main.

Dependency direction: `main → (player, enemy, bullets, pickups, fireworks) →
(config, themes, arena, input, audio, music) → three`. `src/platform.js` is a
leaf read only by `main` (pure `navigator` checks, no Three.js, no DOM).
`hud.js` is the ONLY module that touches the DOM; feature modules report to
main via callbacks (`onEnemyHit`, `onPlayerHit`, injected `fire` functions).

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
| `src/platform.js` | Pure browser/device detection (`navigator` only, never DOM); returns `{ isChromiumBased, isMobile }` |
| `src/input.js`    | Keyboard + gamepad (DualSense/PlayStation detection via `getGamepadStatus()`) + optional mouse look via Pointer Lock (`setMouseLook`, `consumeLookDelta`) and the cursor-wake hook; ONLY module reading `navigator.getGamepads`/pointer-lock/mouse input |
| `src/audio.js`    | Web Audio one-shot presets routed through a master GainNode (global mute via `setMuted`/`isMuted`); owns the AudioContext |
| `src/music.js`    | Per-level 16-step loop sequencer + fanfare/defeat stings; routes through `audio.js`'s `getDestination()` |
| `src/hud.js`      | DOM updates: bars, kills, threat, announce, overlays, mute button, controller indicator, browser/mobile notices, inter-level countdown, boss bar, cursor auto-hide — the ONLY DOM module |

## Conventions and gotchas

- **Camera convention:** `yaw` IS `camera.rotation.y`. Forward is
  `(-sin yaw, 0, -cos yaw)` because Three.js cameras look down local −Z.
  Do not introduce offsets like `yaw + π` — derive every direction from
  this one convention. Optional mouse look (Pointer Lock, opt-in during
  play) adds raw `movementX * MOUSE.SENSITIVITY` straight to yaw as a
  displacement, NOT `* dt` — it coexists with the keyboard/gamepad turn
  rates, which do multiply by `dt`.
- **Collision is 2D** (top-down): circles vs axis-aligned boxes registered in
  `arena.js`. Height only matters in `Enemy.hitTest`. No physics engine.
- **Balance changes go in `config.js` only** — especially `difficultyFor()`
  and `WAVE_SIZES`. Never hardcode stats in `enemy.js`. The campaign is
  finite (`MAX_LEVEL`), so difficulty formulas need no caps.
- **Look changes go in `themes.js`** — arena palette and enemy style are
  data; `enemy.js` and `arena.js` just render whatever the theme says.
- Wave/respawn timing runs on `waveTimer` inside main's tick, not
  `setTimeout` (survives pause/game-over cleanly). The inter-level breather
  (`NEXT_LEVEL_COUNTDOWN` in `config.js`) follows the same rule — it counts
  down on `waveTimer` too, and is skippable by grabbing the dropped weapon
  pickup, which starts the next wave immediately.
- All audio is synthesized (`audio.js` presets, `music.js` sequencer);
  never add asset files. Music can only start after a user gesture — 
  `ensureMusic()` is called from the first keydown. Mute is global via
  `audio.js`'s master `GainNode` — sound producers must connect through
  `getDestination()`, never straight to `ctx.destination`, or they bypass
  the mute.
- **Screenshot cleanliness:** overlays/chrome (menu, mute button, controller
  indicator, browser/mobile notices, sound hint, countdown) must be
  suppressed in the photo/win/boss auto-modes, gated in `main.js` by the
  `SHOW_MENU` flag. `scripts/screenshots.js` relies on this to get a clean
  frame with no overlay in shot.
- Keep modules DOM-free except `hud.js`; keep `main.js` free of Three.js
  scene construction.
