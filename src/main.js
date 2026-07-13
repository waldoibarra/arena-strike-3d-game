// Composition root: wires the modules together and owns game state
// (campaign level, kills, win/death, wave spawning). No other module
// imports this one.

import * as THREE from 'three';
import { PLAYER, ENEMY, MAX_LEVEL, WAVE_SIZES, MAX_ACTIVE_ENEMIES, AIM, WEAPONS, BOSS, NEXT_LEVEL_COUNTDOWN, difficultyFor, bossDifficulty } from './config.js';
import { THEMES } from './themes.js';
import { createScene } from './scene.js';
import { buildArena, applyArenaTheme, HALF, pointInSolid } from './arena.js';
import { initInput, pollGamepads, consumeAnyPadPress, consumeOptionsPress, turnAxis, vibrateGamepad, setMouseLook, getGamepadStatus } from './input.js';
import { initAudio, unlock, playSound, getCtx, setMuted, isMuted } from './audio.js';
import { setMusicLevel, stopMusic, ensureMusic, playFanfare, playDefeat } from './music.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { initBullets, fireBullet, clearBullets, updateBullets } from './bullets.js';
import { initPickups, spawnMedkit, spawnWeaponPickup, clearPickups, updatePickups } from './pickups.js';
import { initFireworks, spawnBurst, updateFireworks, clearFireworks } from './fireworks.js';
import { detectPlatform } from './platform.js';
import * as hud from './hud.js';

const { scene, camera, renderer, setTheme } = createScene();
buildArena(scene);
initBullets(scene);
initPickups(scene);
initFireworks(scene);

const player = new Player(camera, scene);

// Photo mode for screenshots and debugging, driven by query params:
//   ?level=N    start at threat level N
//   ?freeze=1   bots advance but hold fire
//   ?photo=1    bots pose frozen in an arc facing the camera
//   ?win=1      jump straight to the victory celebration
//   ?boss=1     skip straight to the final boss fight, fully armed
const params = new URLSearchParams(location.search);
const HOLD_FIRE = params.get('freeze') === '1';
const PHOTO = params.get('photo') === '1';
const BOSS_MODE = params.get('boss') === '1';
// Photo/win/boss modes drive the automated screenshot script, which expects
// to land straight in play with no menu/pause overlay in frame.
const SHOW_MENU = !PHOTO && !BOSS_MODE && params.get('win') !== '1';

let state = SHOW_MENU ? 'menu' : 'playing'; // 'menu' | 'playing' | 'paused' | 'dead' | 'won'
let level = BOSS_MODE ? MAX_LEVEL : Math.min(Math.max(parseInt(params.get('level'), 10) || 1, 1), MAX_LEVEL);
let kills = 0;
let enemies = [];
let waveDiff = difficultyFor(1);
let waveTimer = 0; // counts down between waves
let orbitAngle = 0;  // victory camera sweep
let burstTimer = 0;  // victory fireworks cadence
let audioUnlocked = false; // true once a real gesture has started the AudioContext
let muted = isMuted();     // global mute state, mirrored into audio.js's master gain
let weaponTier = 0;        // index into WEAPONS — upgrades on pickup
let shield = 0;            // extra health that absorbs damage before HP
let enemiesSpawnedThisLevel = 0;
let totalEnemiesThisLevel = 0;
let pendingSpawns = 0;
let bossActive = false; // true from the boss spawning until it dies
let boss = null;
let bossAddTimer = 0; // counts down to the boss summoning helper enemies
// Guards against the same Enter keydown both starting the game (via
// onAnyKey, which fires before onEnter for every key) and immediately
// pausing it (via onEnter's 'playing' branch) in the same event. Cleared
// on the next tick.
let justStarted = false;

const FIREWORK_COLORS = [0xffd24d, 0xff5c5c, 0x66ff99, 0x5cb8ff, 0xd98cff, 0xffffff];

const SPAWN_SPOTS = [
  // Corners
  new THREE.Vector3(-HALF + 6, 0, -HALF + 6),
  new THREE.Vector3( HALF - 6, 0, -HALF + 6),
  new THREE.Vector3(-HALF + 6, 0,  HALF - 6),
  new THREE.Vector3( HALF - 6, 0,  HALF - 6),
  // Mid-edges
  new THREE.Vector3(0, 0, -HALF + 6),
  new THREE.Vector3(0, 0,  HALF - 6),
  new THREE.Vector3(-HALF + 6, 0, 0),
  new THREE.Vector3( HALF - 6, 0, 0),
  // Inner ring
  new THREE.Vector3(-12, 0, -12),
  new THREE.Vector3( 12, 0, -12),
  new THREE.Vector3(-12, 0,  12),
  new THREE.Vector3( 12, 0,  12),
];

initInput({
  // Any keydown or click unlocks audio at the earliest gesture the browser
  // allows, AND — while on the menu — starts the game (keyboard/mouse path;
  // the gamepad path is polled separately in tick() via consumeAnyPadPress).
  onAnyKey: () => {
    initAudio(); ensureMusic(); audioUnlocked = true; hud.hideSoundHint();
    if (state === 'menu') startGame();
  },
  // Enter routes by state: dead/won restarts (unchanged), paused resumes,
  // playing pauses, menu starts. The `!justStarted` guard exists because
  // onAnyKey (above) already runs for this same Enter keydown and may have
  // just flipped menu -> playing; without it this branch would immediately
  // re-pause the game it just started.
  onEnter: () => {
    if (state === 'dead' || state === 'won') restart();
    else if (state === 'menu') startGame();
    else if (state === 'paused') togglePause();
    else if (state === 'playing' && !justStarted) togglePause();
  },
  // Controller connects: attempt the silent-audio unlock so audio starts
  // without needing a keyboard/mouse gesture (best-effort, browser policy
  // permitting).
  onGamepadConnect: () => {
    unlock().then(() => { audioUnlocked = true; hud.hideSoundHint(); });
  },
  onMouseMove: () => hud.wakeCursor(),
});

hud.initMuteButton(() => {
  muted = !muted;
  setMuted(muted);
  hud.setMuteIcon(muted);
});
hud.setMuteIcon(muted);
// Screenshot auto-modes (photo/win/boss) expect a clean frame with no
// overlay controls in shot — same rule SHOW_MENU already follows.
if (!SHOW_MENU) { hud.setMuteButtonVisible(false); hud.hideControllerIndicator(); }

// Wave is already spawned (see bottom of file) so the arena looks alive
// behind the menu; starting play just un-gates simulation in tick().
function startGame() {
  if (state !== 'menu') return;
  state = 'playing';
  justStarted = true;
  hud.hideMenu();
  hud.announce(`THREAT LEVEL ${level} — ${THEMES[level - 1].name.toUpperCase()}`);
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    stopMusic();
    hud.showPause();
  } else if (state === 'paused') {
    state = 'playing';
    setMusicLevel(level);
    hud.hidePause();
  }
}

function spawnWave() {
  for (const e of enemies) e.dispose();
  enemies = [];
  pendingSpawns = 0;
  waveDiff = difficultyFor(level);
  const theme = THEMES[level - 1];
  setTheme(theme);
  applyArenaTheme(theme);
  totalEnemiesThisLevel = WAVE_SIZES[level - 1];
  enemiesSpawnedThisLevel = 0;
  spawnBatch();
  hud.setThreat(level, MAX_LEVEL);
  hud.setEnemyCount(totalEnemiesThisLevel);
  hud.announce(`THREAT LEVEL ${level} — ${theme.name.toUpperCase()}`);
  setMusicLevel(level);
}

const MIN_SPAWN_DIST = 15;

function spawnBatch() {
  const remaining = totalEnemiesThisLevel - enemiesSpawnedThisLevel;
  if (remaining <= 0) return;
  const toSpawn = Math.min(remaining, MAX_ACTIVE_ENEMIES - aliveEnemies().length);
  if (toSpawn <= 0) return;
  const theme = THEMES[level - 1];
  const spots = [...SPAWN_SPOTS]
    .filter(s => s.distanceTo(player.pos) >= MIN_SPAWN_DIST)
    .sort((a, b) => b.distanceTo(player.pos) - a.distanceTo(player.pos))
    .slice(0, toSpawn);
  for (let i = 0; i < spots.length; i++) {
    enemies.push(new Enemy(scene, waveDiff, theme.enemy, spots[i], 1.5 + i * 0.6));
  }
  enemiesSpawnedThisLevel += spots.length;
}

const aliveEnemies = () => enemies.filter(e => e.alive);

// After the MAX_LEVEL wave is cleared, a huge boss spawns instead of
// win() running directly. It stays inside the 'playing' state (via the
// bossActive flag) so pause/HUD/simulation keep working unmodified.
function spawnBoss() {
  bossActive = true;
  bossAddTimer = BOSS.ADD_INTERVAL;
  const theme = THEMES[level - 1];
  const spot = new THREE.Vector3(0, 0, -(HALF - 10));
  boss = new Enemy(scene, bossDifficulty(), theme.boss, spot, 2.0);
  enemies.push(boss);
  hud.setEnemyCount(0);
  hud.showBossBar('FINAL BOSS');
  hud.setBossHealth(1);
  hud.announce('FINAL BOSS');
  // Reached via normal progression, this is a harmless re-set (spawnWave()
  // already set the level-5 track playing); reached via ?boss=1, spawnWave()
  // never ran, so this is the only thing that starts the music at all.
  setMusicLevel(level);
}

// The boss periodically calls in reinforcements at the current level's
// difficulty, spawned far from the player like a normal wave.
function spawnBossAdds() {
  const theme = THEMES[level - 1];
  const room = MAX_ACTIVE_ENEMIES - aliveEnemies().length;
  if (room <= 0) return;
  const spots = [...SPAWN_SPOTS]
    .filter(s => s.distanceTo(player.pos) >= MIN_SPAWN_DIST)
    .sort((a, b) => b.distanceTo(player.pos) - a.distanceTo(player.pos))
    .slice(0, Math.min(BOSS.ADD_COUNT, room));
  for (let i = 0; i < spots.length; i++) {
    enemies.push(new Enemy(scene, waveDiff, theme.enemy, spots[i], 1.0 + i * 0.5));
  }
  hud.setEnemyCount(aliveEnemies().filter(e => !e.isBoss).length);
}

function restart() {
  state = 'playing';
  level = 1;
  kills = 0;
  weaponTier = 0;
  shield = 0;
  enemiesSpawnedThisLevel = 0;
  totalEnemiesThisLevel = 0;
  pendingSpawns = 0;
  bossActive = false;
  boss = null;
  bossAddTimer = 0;
  aimAssistTarget = null;
  assistTargetEnemy = null;
  player.reset();
  clearBullets();
  clearPickups();
  clearFireworks();
  hud.hideOverlays();
  hud.hideBossBar();
  hud.setKills(kills);
  spawnWave();
}

function win() {
  state = 'won';
  bossActive = false;
  hud.hideBossBar();
  clearBullets();
  stopMusic();
  playFanfare();
  orbitAngle = Math.atan2(player.pos.x, player.pos.z);
  burstTimer = 0;
  hud.showVictory(kills);
  vibrateGamepad(1.0, 2000);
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
  enemy.updateHealthBar();
  playSound('hit');
  if (enemy.isBoss) hud.setBossHealth(Math.max(0, enemy.hp) / enemy.maxHp);
  if (enemy.hp <= 0) {
    enemy.die();
    kills++;
    hud.setKills(kills);
    playSound('kill');

    if (enemy.isBoss) {
      win();
      return;
    }

    spawnMedkit(enemy.pos);

    if (bossActive) {
      hud.setEnemyCount(aliveEnemies().filter(e => !e.isBoss).length);
      return;
    }

    const alive = aliveEnemies().length;
    const remaining = totalEnemiesThisLevel - enemiesSpawnedThisLevel;
    hud.setEnemyCount(alive + remaining);
    // Queue replacement spawn if more enemies remain for this level
    if (remaining > 0) pendingSpawns++;
    if (alive === 0 && remaining === 0) {
      if (level >= MAX_LEVEL) {
        spawnBoss();
      } else {
        level++;
        // Spawn weapon pickup at a clear spot near the center
        if (weaponTier < WEAPONS.length - 1) {
          const nextWpn = WEAPONS[weaponTier + 1];
          let dropPos;
          for (let tries = 0; tries < 20; tries++) {
            dropPos = new THREE.Vector3(
              (Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 12
            );
            if (!pointInSolid(dropPos.x, dropPos.z)) break;
          }
          spawnWeaponPickup(dropPos, nextWpn.color, nextWpn.name);
          hud.announce(`${nextWpn.name.toUpperCase()} DROPPED — GO COLLECT IT`);
        }
        waveTimer = NEXT_LEVEL_COUNTDOWN;
      }
    }
  }
}

function onPlayerHit(damage) {
  // Shield absorbs damage first
  if (shield > 0) {
    const absorbed = Math.min(shield, damage);
    shield -= absorbed;
    damage -= absorbed;
    playSound('hit');
  }
  player.hp -= damage;
  hud.flashDamage();
  vibrateGamepad(0.6, 150);
  if (damage > 0) playSound('hurt');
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
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      const minDist = (a.radius + b.radius) * 1.05;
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

// Aim aid: highlights the crosshair red when a live enemy sits within a narrow
// cone (LOCK_ANGLE) and gently pulls yaw toward one enemy within a wider
// assist cone (ASSIST_ANGLE). Both angles are measured in the horizontal
// (XZ) plane — yaw-only, enemies live at y=0 in the 2D collision model.
const aimForward = new THREE.Vector3();
let aimAssistTarget = null;   // {dx, dz, angle} of the enemy currently pulling yaw
let assistTargetEnemy = null; // sticky reference, see the comment below

// Angle from camera-forward to enemy e, plus the XZ offset needed to face
// it; null if e is out of range. Angle alone can't tell left from right
// (acos loses sign), which is fine here — it's only ever used as a cone
// membership test / "how centered is this" comparison, never for turn
// direction (that comes from atan2(-dx, -dz) at the call site).
function angleAndOffsetTo(e) {
  const dx = e.pos.x - camera.position.x;
  const dz = e.pos.z - camera.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist === 0 || dist > AIM.LOCK_RANGE) return null;
  const cos = (aimForward.x * dx + aimForward.z * dz) / dist;
  return { dx, dz, angle: Math.acos(Math.min(1, cos)) };
}

function updateAimAid(dt) {
  camera.getWorldDirection(aimForward);
  aimForward.y = 0;
  aimForward.normalize();
  let locked = false;
  aimAssistTarget = null;

  // Stick with the same enemy as long as it's still a valid assist target.
  // Enemies bunched into a tight cluster sit at nearly identical angles, so
  // re-picking "the best candidate" from scratch every frame (the previous
  // behavior: nearest by raw distance) flickers between them as their
  // distances jostle slightly frame to frame — each flip yanks yaw toward a
  // *different* bot, which looks like the aim sliding off to one side of
  // the whole group rather than settling on any of them.
  if (assistTargetEnemy?.alive) {
    const info = angleAndOffsetTo(assistTargetEnemy);
    if (info && info.angle <= AIM.ASSIST_ANGLE) aimAssistTarget = info;
    else assistTargetEnemy = null;
  } else {
    assistTargetEnemy = null;
  }

  let bestAngle = aimAssistTarget ? aimAssistTarget.angle : Infinity;
  for (const e of aliveEnemies()) {
    const info = angleAndOffsetTo(e);
    if (!info) continue;
    if (info.angle <= AIM.LOCK_ANGLE) locked = true;
    if (e === assistTargetEnemy) continue; // already the sticky pick above
    // Only acquire a new target when there isn't one yet, and prefer the
    // most centered candidate (smallest angle) — not the nearest by
    // distance, which has nothing to do with where the player is looking.
    if (!assistTargetEnemy && info.angle <= AIM.ASSIST_ANGLE && info.angle < bestAngle) {
      bestAngle = info.angle;
      aimAssistTarget = info;
      assistTargetEnemy = e;
    }
  }

  hud.setCrosshairTarget(locked);
  // Skip aim assist when the player is actively turning — don't fight their input.
  if (aimAssistTarget && Math.abs(turnAxis()) < 0.1) {
    const targetYaw = Math.atan2(-aimAssistTarget.dx, -aimAssistTarget.dz);
    player.applyAimAssist(targetYaw, AIM.ASSIST_STRENGTH, dt);
  }
}

const playerFire = (origin, dir) => {
  const wpn = WEAPONS[weaponTier];
  fireBullet(origin, dir, true, wpn.damage, wpn.bulletSpeed, wpn.bulletColor, wpn.bulletSize, wpn.fireSound);
};
// damage/bulletSize come from the firing enemy's own diff (Enemy._fireAt),
// not the level's waveDiff — needed once the boss and its adds, which have
// different stats, can be shooting in the same frame.
const enemyFire = HOLD_FIRE
  ? () => {}
  : (origin, dir, damage, bulletSize) => fireBullet(origin, dir, false, damage, undefined, undefined, bulletSize);

const clock = new THREE.Clock();

// Reflects reality every frame: shows the nudge only while the AudioContext
// is suspended (no gesture yet) AND we're past the menu, where the "press
// any key to start" prompt already covers that messaging. Gated on SHOW_MENU
// too, matching the mute button / controller indicator screenshot-cleanliness
// convention — photo/win/boss auto-modes never get a gesture, so the hint
// would otherwise sit in every automated shot.
function syncSoundHint() {
  if (SHOW_MENU && getCtx()?.state === 'suspended' && state !== 'menu') hud.showSoundHint();
  else hud.hideSoundHint();
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  justStarted = false;

  pollGamepads();
  // Reflects controller-connected state as a HUD badge — suppressed outright
  // in photo/win/boss screenshot modes (see the hideControllerIndicator()
  // call above) so it can never appear in an automated screenshot.
  if (SHOW_MENU) hud.setControllerIndicator(getGamepadStatus());
  // Any newly pressed pad button starts the game from the menu, or
  // restarts after game over — mapping agnostic (any button, not a fixed
  // index), so it works no matter how the controller enumerates buttons.
  if (consumeAnyPadPress()) {
    if (state === 'menu') startGame();
    else if (state === 'dead' || state === 'won') restart();
    unlock().then(() => { audioUnlocked = true; ensureMusic(); hud.hideSoundHint(); });
  }
  // Options (buttons[9], standard mapping) toggles pause during play.
  if ((state === 'playing' || state === 'paused') && consumeOptionsPress()) togglePause();

  // Periodic best-effort resume: some browsers relax the gesture requirement
  // after the page has been active for a moment.  Cheap and idempotent.
  try { const c = getCtx(); if (c && c.state === 'suspended') c.resume(); } catch {}

  syncSoundHint();
  hud.setCursorAutoHide(state === 'playing');
  // Mouse-look is only ever armed during actual play — menu/paused/dead/won
  // release any active Pointer Lock. Photo/win/boss auto-modes also pass
  // through 'playing', but since they never receive a real user click,
  // enabling here can't itself trigger a lock request (see input.js's
  // pointerdown handler) — it only makes lock possible if the player clicks.
  setMouseLook(state === 'playing');

  if (state === 'playing') {
    player.update(dt, playerFire);
    if (!PHOTO) {
      for (const e of enemies) e.update(dt, player.pos, enemyFire);
      separateEnemies();
    }
    // Process queued spawns — batches up to the active cap per frame
    while (pendingSpawns > 0 && aliveEnemies().length < MAX_ACTIVE_ENEMIES) {
      pendingSpawns--;
      spawnBatch();
    }
    // Inter-level breather: counts down to the next wave unless the player
    // skips it by grabbing the dropped weapon (see weaponCollected below).
    // Never during the boss fight — that's a straight-through fight, no gap.
    if (aliveEnemies().length === 0 && waveTimer > 0 && !bossActive) {
      waveTimer -= dt;
      if (waveTimer <= 0) {
        spawnWave();
        hud.hideCountdown();
      } else {
        hud.setCountdown(Math.ceil(waveTimer));
      }
    } else {
      hud.hideCountdown();
    }
    if (bossActive) {
      bossAddTimer -= dt;
      if (bossAddTimer <= 0) {
        bossAddTimer = BOSS.ADD_INTERVAL;
        spawnBossAdds();
      }
    }
    const { healed, weaponCollected } = updatePickups(dt, player.pos);
    if (healed > 0) {
      if (player.hp < PLAYER.MAX_HP) {
        player.hp = Math.min(PLAYER.MAX_HP, player.hp + healed);
      } else {
        shield = Math.min(PLAYER.MAX_SHIELD, shield + healed);
      }
      vibrateGamepad(0.5, 100);
    }
    if (weaponCollected) {
      weaponTier = Math.min(weaponTier + 1, WEAPONS.length - 1);
      player.upgradeWeapon(weaponTier);
      hud.announce(`WEAPON UPGRADED — ${weaponCollected.toUpperCase()}`);
      vibrateGamepad(0.8, 150);
      // Reward for grabbing the weapon during the inter-level countdown:
      // start the next wave right now instead of waiting it out. Zero
      // waveTimer immediately so the countdown block above — which already
      // ran earlier this tick — can't also spawn a wave; next tick its
      // guard is false anyway since aliveEnemies() is now > 0.
      if (waveTimer > 0 && aliveEnemies().length === 0 && !bossActive) {
        waveTimer = 0;
        spawnWave();
        hud.hideCountdown();
      }
    }
    updateAimAid(dt);
  } else if (state === 'won') {
    updateVictory(dt);
  }

  updateBullets(dt, { enemies, player, playerVulnerable: state === 'playing', onEnemyHit, onPlayerHit });
  updateFireworks(dt);

  hud.updateBars(player.hp / PLAYER.MAX_HP, shield / PLAYER.MAX_SHIELD);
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

if (BOSS_MODE) {
  // Skip straight to the final boss, fully armed, as if the first four
  // waves were already cleared — the only practical way to reach and
  // verify the boss fight without playing the whole campaign.
  kills = WAVE_SIZES.slice(0, MAX_LEVEL - 1).reduce((a, b) => a + b, 0);
  weaponTier = WEAPONS.length - 1;
  player.upgradeWeapon(weaponTier);
  waveDiff = difficultyFor(level);
  const theme = THEMES[level - 1];
  setTheme(theme);
  applyArenaTheme(theme);
  hud.setThreat(level, MAX_LEVEL);
  spawnBoss();
} else {
  spawnWave();
}
hud.setKills(kills);
initAudio(); // eager unlock attempt; harmless no-op once already running
// Wave spawns immediately so the arena looks alive behind the menu, but
// tick() gates all simulation on state === 'playing' until startGame() runs.
// #menu defaults to visible via CSS, so photo/win/boss mode must hide it
// explicitly — startGame() (which normally hides it) never runs there.
if (SHOW_MENU) hud.showMenu(); else hud.hideMenu();
// Real-load-only platform notices: never shown in photo/win/boss screenshot
// modes, and checked once at boot (not every tick) since the answer can't
// change during a session. Mobile takes priority — a mobile visitor has no
// keyboard and essentially can't play at all, which is a bigger problem
// than "wrong browser".
if (SHOW_MENU) {
  const { isChromiumBased, isMobile } = detectPlatform();
  if (isMobile) hud.showMobileNotice();
  else if (!isChromiumBased) hud.showBrowserNotice();
}
if (PHOTO) posePhotoShot();
if (params.get('win') === '1') {
  kills = WAVE_SIZES.reduce((a, b) => a + b, 0);
  enemies.forEach(e => e.die()); // a real win has no bots left standing
  win();
}
tick();
