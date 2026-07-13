// Composition root: wires the modules together and owns game state
// (campaign level, kills, win/death, wave spawning). No other module
// imports this one.

import * as THREE from 'three';
import { PLAYER, ENEMY, MAX_LEVEL, WAVE_SIZES, AIM, difficultyFor } from './config.js';
import { THEMES } from './themes.js';
import { createScene } from './scene.js';
import { buildArena, applyArenaTheme, HALF } from './arena.js';
import { initInput, pollGamepads, consumeAnyPadPress } from './input.js';
import { initAudio, playSound, getCtx } from './audio.js';
import { setMusicLevel, stopMusic, ensureMusic, playFanfare, playDefeat } from './music.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { initBullets, fireBullet, clearBullets, updateBullets } from './bullets.js';
import { initPickups, spawnMedkit, clearPickups, updatePickups } from './pickups.js';
import { initFireworks, spawnBurst, updateFireworks, clearFireworks } from './fireworks.js';
import * as hud from './hud.js';

const { scene, camera, renderer, setTheme } = createScene();
buildArena(scene);
initBullets(scene);
initPickups(scene);
initFireworks(scene);

const player = new Player(camera);

// Photo mode for screenshots and debugging, driven by query params:
//   ?level=N    start at threat level N
//   ?freeze=1   bots advance but hold fire
//   ?photo=1    bots pose frozen in an arc facing the camera
//   ?win=1      jump straight to the victory celebration
const params = new URLSearchParams(location.search);
const HOLD_FIRE = params.get('freeze') === '1';
const PHOTO = params.get('photo') === '1';

let state = 'playing'; // 'playing' | 'dead' | 'won'
let level = Math.min(Math.max(parseInt(params.get('level'), 10) || 1, 1), MAX_LEVEL);
let kills = 0;
let enemies = [];
let waveDiff = difficultyFor(1);
let waveTimer = 0; // counts down between waves
let orbitAngle = 0;  // victory camera sweep
let burstTimer = 0;  // victory fireworks cadence
let audioUnlocked = false; // true once a real gesture has started the AudioContext

const FIREWORK_COLORS = [0xffd24d, 0xff5c5c, 0x66ff99, 0x5cb8ff, 0xd98cff, 0xffffff];

const SPAWN_SPOTS = [
  new THREE.Vector3(-HALF + 6, 0, -HALF + 6),
  new THREE.Vector3( HALF - 6, 0, -HALF + 6),
  new THREE.Vector3(-HALF + 6, 0,  HALF - 6),
  new THREE.Vector3( HALF - 6, 0,  HALF - 6),
];

initInput({
  onAnyKey: () => { initAudio(); ensureMusic(); audioUnlocked = true; hud.hideSoundHint(); },
  onEnter: () => { if (state === 'dead' || state === 'won') restart(); },
});

function spawnWave() {
  for (const e of enemies) e.dispose();
  waveDiff = difficultyFor(level);
  const theme = THEMES[level - 1];
  setTheme(theme);
  applyArenaTheme(theme);
  const count = WAVE_SIZES[level - 1];
  // Spawn at the corners furthest from the player, staggering the
  // first shots so a wave never fires a single synchronized volley.
  const spots = [...SPAWN_SPOTS]
    .sort((a, b) => b.distanceTo(player.pos) - a.distanceTo(player.pos))
    .slice(0, count);
  enemies = spots.map((spot, i) => new Enemy(scene, waveDiff, theme.enemy, spot, 1.5 + i * 0.6));
  hud.setThreat(level, MAX_LEVEL);
  hud.setEnemyCount(count);
  hud.announce(`THREAT LEVEL ${level} — ${theme.name.toUpperCase()}`);
  setMusicLevel(level);
}

const aliveEnemies = () => enemies.filter(e => e.alive);

function restart() {
  state = 'playing';
  level = 1;
  kills = 0;
  player.reset();
  clearBullets();
  clearPickups();
  clearFireworks();
  hud.hideOverlays();
  hud.setKills(kills);
  spawnWave();
}

function win() {
  state = 'won';
  clearBullets();
  stopMusic();
  playFanfare();
  orbitAngle = Math.atan2(player.pos.x, player.pos.z);
  burstTimer = 0;
  hud.showVictory(kills);
}

// Victory lap: the camera sweeps around the arena while fireworks pop.
function updateVictory(dt) {
  orbitAngle += dt * 0.35;
  camera.position.set(Math.sin(orbitAngle) * 26, 13, Math.cos(orbitAngle) * 26);
  camera.lookAt(0, 2, 0);

  burstTimer -= dt;
  if (burstTimer <= 0) {
    burstTimer = 0.35 + Math.random() * 0.25;
    const pos = new THREE.Vector3(
      (Math.random() - 0.5) * 36,
      7 + Math.random() * 9,
      (Math.random() - 0.5) * 36
    );
    const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    spawnBurst(pos, color);
    playSound('pop');
  }
}

function onEnemyHit(enemy, damage) {
  enemy.hp -= damage;
  playSound('hit');
  if (enemy.hp <= 0) {
    enemy.die();
    kills++;
    hud.setKills(kills);
    spawnMedkit(enemy.pos);
    playSound('kill');
    const alive = aliveEnemies().length;
    hud.setEnemyCount(alive);
    if (alive === 0) {
      if (level >= MAX_LEVEL) {
        win();
      } else {
        level++;
        waveTimer = ENEMY.WAVE_DELAY;
      }
    }
  }
}

function onPlayerHit(damage) {
  player.hp -= damage;
  hud.flashDamage();
  playSound('hurt');
  if (player.hp <= 0) {
    state = 'dead';
    stopMusic();
    playDefeat();
    hud.showGameOver();
  }
}

// Bots in a wave must not clip through each other while converging on
// the same target; push overlapping pairs apart.
function separateEnemies() {
  const alive = aliveEnemies();
  const minDist = ENEMY.RADIUS * 2.1;
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const push = (minDist - dist) / 2;
        a.pos.x -= (dx / dist) * push; a.pos.z -= (dz / dist) * push;
        b.pos.x += (dx / dist) * push; b.pos.z += (dz / dist) * push;
      }
    }
  }
}

// Aim aid: highlights the crosshair when a live enemy sits within a narrow
// cone of where the player is aiming — a visual cue only, no effect on
// aim or bullets. The angle is measured in the horizontal (XZ) plane: aim
// is yaw-only and enemies live at y=0 in the 2D collision model, so a 3D
// angle would carry a constant eye-height offset that never closes at
// normal combat range.
const aimForward = new THREE.Vector3();
function updateAimAid() {
  camera.getWorldDirection(aimForward);
  aimForward.y = 0;
  aimForward.normalize();
  let locked = false;
  for (const e of aliveEnemies()) {
    const dx = e.pos.x - camera.position.x;
    const dz = e.pos.z - camera.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist === 0 || dist > AIM.LOCK_RANGE) continue;
    const cos = (aimForward.x * dx + aimForward.z * dz) / dist;
    if (Math.acos(Math.min(1, cos)) <= AIM.LOCK_ANGLE) { locked = true; break; }
  }
  hud.setCrosshairTarget(locked);
}

const playerFire = (origin, dir) => fireBullet(origin, dir, true, PLAYER.BULLET_DAMAGE);
const enemyFire = HOLD_FIRE
  ? () => {}
  : (origin, dir) => fireBullet(origin, dir, false, waveDiff.bulletDamage);

const clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  pollGamepads();
  // Any newly pressed pad button restarts after game over — mapping
  // agnostic, so it works no matter how the controller's buttons are indexed.
  if ((state === 'dead' || state === 'won') && consumeAnyPadPress()) restart();

  if (state === 'playing') {
    player.update(dt, playerFire);
    if (!PHOTO) {
      for (const e of enemies) e.update(dt, player.pos, enemyFire);
      separateEnemies();
    }
    if (aliveEnemies().length === 0) {
      waveTimer -= dt;
      if (waveTimer <= 0) spawnWave();
    }
    const healed = updatePickups(dt, player.pos);
    if (healed > 0) player.hp = Math.min(PLAYER.MAX_HP, player.hp + healed);
    updateAimAid();
  } else if (state === 'won') {
    updateVictory(dt);
  }

  updateBullets(dt, { enemies, player, playerVulnerable: state === 'playing', onEnemyHit, onPlayerHit });
  updateFireworks(dt);

  const alive = aliveEnemies();
  const waveFrac = alive.length
    ? alive.reduce((sum, e) => sum + e.hp, 0) / (alive.length * waveDiff.maxHp)
    : 0;
  hud.updateBars(player.hp / PLAYER.MAX_HP, waveFrac);
  renderer.render(scene, camera);
}

// Pose the wave in an arc in front of the camera for screenshots —
// framing must not depend on where the AI happens to wander.
function posePhotoShot() {
  const up = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const alive = aliveEnemies();
  alive.forEach((e, i) => {
    const spread = (i - (alive.length - 1) / 2) * 0.55;
    const dist = 7 + i * 2;
    const dir = forward.clone().applyAxisAngle(up, spread);
    e.pos.copy(player.pos).addScaledVector(dir, dist);
    e.pos.y = 0;
    e.group.position.set(e.pos.x, 0, e.pos.z);
    const toPlayer = player.pos.clone().sub(e.pos);
    e.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
  });
}

spawnWave();
hud.setKills(kills);
initAudio(); // eager unlock attempt; harmless no-op once already running
if (getCtx()?.state === 'suspended') hud.showSoundHint();
if (PHOTO) posePhotoShot();
if (params.get('win') === '1') {
  kills = WAVE_SIZES.reduce((a, b) => a + b, 0);
  enemies.forEach(e => e.die()); // a real win has no bots left standing
  win();
}
tick();
