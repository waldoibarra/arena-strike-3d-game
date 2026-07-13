# Arena Strike

A browser-based 3D first-person shooter. Fight through a five-level campaign
of combat bots in a walled arena that turns hostile with you: the world starts
as a sunny meadow with a curious one-eyed bot and descends, level by level,
into an inferno crawling with horned war machines. Clear all five waves, then
survive the final boss, to win.

Built with vanilla JavaScript and [Three.js](https://threejs.org/). No build
step, no framework, no runtime npm dependencies.

![Main menu](docs/menu.png)

![Threat level 1 — a friendly bot in the Meadow](docs/level-1-meadow.png)

| The world turns with the threat | Level 5 — Inferno |
| --- | --- |
| ![Threat level 3 — Storm](docs/level-3-storm.png) | ![Threat level 5 — Inferno](docs/level-5-inferno.png) |

![The final boss](docs/boss.png)

![Victory fireworks](docs/victory.png)

## Quick start

```sh
mise install      # node, python, just (or bring your own)
just run          # serves at http://localhost:8642
```

> The game must be served over HTTP — browsers refuse to load ES modules from
> `file://` pages.

Play in a Chromium-based browser (Chrome) for the full experience, including
working sound — the game will show a gentle notice otherwise. It's built for
desktop with a keyboard, mouse, or gamepad; mobile isn't supported.

## Controls

| Input                | Action                                        |
| --------------------- | --------------------------------------------- |
| `W` / `S`             | Move forward / back                            |
| `A` / `D`             | Strafe left / right                            |
| `←` / `→`             | Turn the camera                                |
| Mouse                 | Turn/aim (optional) — click to engage Pointer Lock, `Esc` to release |
| `Space`               | Shoot                                          |
| `Enter`               | Pause / resume, or restart after death or victory |
| Mute button           | Toggle sound (top-right of the HUD)            |

A gamepad (DualSense/PlayStation) is also supported: left stick to move,
right stick to aim, R2 to shoot, Options to pause, and any button to
start/restart from the menu or game-over screen. A small "controller
connected" badge appears in the HUD once one is detected.

## Gameplay

- **A five-level campaign, then a boss.** Wave sizes are 2 / 3 / 5 / 8 / 12
  (30 bots total) across the five threat levels, followed by a single huge
  final boss. Each threat level raises the bots' speed, fire rate, accuracy,
  damage, and HP (see `difficultyFor` in `src/config.js`).
- **The world escalates with you.** Every level restyles the arena (sky, fog,
  lighting, floor) and the bots themselves — the meadow cyclops grows a second
  eye, horns, spikes, and black armor by the final level.
- **Weapon progression.** You start with the Pistol and upgrade through the
  Pulse Rifle, Plasma Cannon, Rail Gun, and finally the Nova Blaster — one
  drop after each level clear, each tier faster and harder-hitting than the
  last.
- **A breather between levels.** Clearing a level starts a skippable 10-second
  countdown before the next wave spawns — grab the dropped weapon upgrade
  early to start the next wave immediately instead of waiting it out.
- **Medkits and shields.** Each killed bot drops a glowing medkit (+35 HP)
  where it died. Collect one at full HP and it converts into shield instead,
  which absorbs damage before your health does.
- **Aim assist.** A live enemy near your crosshair turns it red, and a wider
  cone gently nudges your aim toward the target — enough help to feel fair
  without aiming for you.
- **Per-enemy health bars.** Every bot (and the boss) shows its own HP above
  its head, plus a screen-fixed bar during the boss fight.
- **Cover matters.** Bots only shoot with line of sight, and so do you.
- **A soundtrack that keeps pace.** Each level plays its own synthesized loop,
  from a bright major-key stroll to fast, dark phrygian sawtooth.
- **The final boss.** A huge, tanky enemy with burst fire that periodically
  summons helper bots — its HP bar stays fixed on screen since its on-screen
  model is too large to bar-overlay directly.
- **Win it.** Defeat the boss and the arena throws you a fireworks show.

## Project structure

```
index.html         HUD markup + Three.js import map
styles.css         All HUD styling and animations
mise.toml          Toolchain (node, python, just)
src/
  main.js          Composition root: wires modules, owns campaign state
  config.js        Every tuning constant + difficulty scaling
  themes.js        Per-level look for the arena and the bots
  scene.js         Renderer, camera, lights
  arena.js         World geometry + collision queries
  player.js        First-person movement and firing
  enemy.js         Bot mesh construction and combat AI
  bullets.js       Projectile simulation and impact detection
  pickups.js       Medkit and weapon-upgrade drops
  fireworks.js     Victory particle bursts
  input.js         Keyboard, gamepad, and optional mouse-look adapter
  platform.js      Browser/device detection (Chromium check, mobile check)
  audio.js         Synthesized sound effects (no asset files)
  music.js         Per-level soundtrack sequencer
  hud.js           The only module that touches the DOM — owns the menu,
                   mute button, controller badge, and other HUD chrome
```

## Development

```sh
just install      # Playwright + its bundled Chromium (no system browser needed)
just test         # headless Playwright smoke test — plays the game, fails on console errors
just screenshots  # regenerates the README images in docs/
```

The test harness is [Playwright](https://playwright.dev/)-based and capable
of running against other browser engines, but defaults to Chromium.
