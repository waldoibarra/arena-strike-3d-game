# Arena Strike

A browser-based 3D first-person shooter. Fight through a five-level campaign
of combat bots in a walled arena that turns hostile with you: the world starts
as a sunny meadow with a curious one-eyed bot and descends, level by level,
into an inferno crawling with horned war machines. Clear all five waves to win.

Built with vanilla JavaScript and [Three.js](https://threejs.org/). No build
step, no framework, no runtime npm dependencies.

![Threat level 1 — a friendly bot in the Meadow](docs/level-1-meadow.png)

| The world turns with the threat | Level 5 — Inferno |
| --- | --- |
| ![Threat level 3 — Storm](docs/level-3-storm.png) | ![Threat level 5 — Inferno](docs/level-5-inferno.png) |

![Victory fireworks](docs/victory.png)

## Quick start

```sh
mise install      # node, python, just (or bring your own)
just run          # serves at http://localhost:8642
```

> The game must be served over HTTP — browsers refuse to load ES modules from
> `file://` pages.

## Controls

| Key            | Action              |
| -------------- | ------------------- |
| `W` / `S`      | Move forward / back |
| `A` / `D`      | Strafe left / right |
| `←` / `→`      | Turn the camera     |
| `Space`        | Shoot               |
| `Enter`        | Restart after death or victory |

## Gameplay

- **A five-level campaign.** Wave sizes are 1 / 1 / 2 / 2 / 3 — nine bots
  stand between you and victory. Each threat level raises the bots' speed,
  fire rate, accuracy, damage, and HP.
- **The world escalates with you.** Every level restyles the arena (sky, fog,
  lighting, floor) and the bots themselves — the meadow cyclops grows a second
  eye, horns, spikes, and black armor by the final level.
- **A soundtrack that keeps pace.** Each level plays its own synthesized loop,
  from a bright major-key stroll to fast, dark phrygian sawtooth.
- **Medkits.** Each killed bot drops a glowing medkit (+35 HP) where it died.
  It stays until you walk over it — but the next wave is already spawning.
- **Cover matters.** Bots only shoot with line of sight, and so do you.
- **Win it.** Clear level 5 and the arena throws you a fireworks show.

## Project structure

```
index.html        HUD markup + Three.js import map
styles.css        All HUD styling and animations
mise.toml         Toolchain (node, python, just)
src/
  main.js         Composition root: wires modules, owns campaign state
  config.js       Every tuning constant + difficulty scaling
  themes.js       Per-level look for the arena and the bots
  scene.js        Renderer, camera, lights
  arena.js        World geometry + collision queries
  player.js       First-person movement and firing
  enemy.js        Bot mesh construction and combat AI
  bullets.js      Projectile simulation and impact detection
  pickups.js      Medkit drops
  fireworks.js    Victory particle bursts
  input.js        Keyboard adapter
  audio.js        Synthesized sound effects (no asset files)
  music.js        Per-level soundtrack sequencer
  hud.js          The only module that touches the DOM
```

## Development

```sh
just install      # dev tooling: puppeteer + its bundled Chrome
just test         # plays the game headless, fails on console errors
just screenshots  # regenerates the README images in docs/
```

No system browser is required — puppeteer downloads its own Chrome.
