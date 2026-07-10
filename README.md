# Arena Strike

A browser-based 3D first-person shooter. You fight an endless series of armored
combat bots in a walled arena — every kill raises the threat level, and every
dead bot drops a medkit where it fell.

Built with vanilla JavaScript and [Three.js](https://threejs.org/). No build
step, no framework, no runtime npm dependencies.

## Quick start

```sh
just run          # or: python3 -m http.server 8642
```

Then open <http://localhost:8642>.

> The game must be served over HTTP — browsers refuse to load ES modules from
> `file://` pages.

## Controls

| Key            | Action              |
| -------------- | ------------------- |
| `W` / `S`      | Move forward / back |
| `A` / `D`      | Strafe left / right |
| `←` / `→`      | Turn the camera     |
| `Space`        | Shoot               |
| `Enter`        | Restart after death |

## Gameplay

- **Threat levels.** The bot's speed, fire rate, accuracy, damage, and max HP
  all rise with each kill (each capped). The current threat level is shown at
  the top of the screen, shifting from yellow to red.
- **Medkits.** Each killed bot drops a glowing medkit (+35 HP) where it died.
  It stays until you walk over it — but the next bot is already spawning.
- **Cover matters.** The bot only shoots with line of sight, and so do you.

## Project structure

```
index.html      HUD markup + Three.js import map
styles.css      All HUD styling
src/
  main.js       Composition root: wires modules, owns game state
  config.js     Every tuning constant + difficulty scaling
  scene.js      Renderer, camera, lights
  arena.js      World geometry + collision queries
  player.js     First-person movement and firing
  enemy.js      Bot mesh and combat AI
  bullets.js    Projectile simulation and impact detection
  pickups.js    Medkit drops
  input.js      Keyboard adapter
  audio.js      Synthesized sound effects (no asset files)
  hud.js        The only module that touches the DOM
```

## Development

```sh
just install      # dev tooling only (headless smoke test)
just test         # runs the game in headless Chrome and screenshots it
```

The smoke test requires Google Chrome installed at the default macOS location.
