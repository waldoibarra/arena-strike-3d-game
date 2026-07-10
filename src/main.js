// Composition root: wires the modules together and owns game state
// (kills, game over, enemy respawn). No other module imports this one.

import * as THREE from 'three';
import { PLAYER, ENEMY, difficultyFor } from './config.js';
import { createScene } from './scene.js';
import { buildArena } from './arena.js';
import { initInput } from './input.js';
import { initAudio, playSound } from './audio.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { initBullets, fireBullet, clearBullets, updateBullets } from './bullets.js';
import { initPickups, spawnMedkit, clearPickups, updatePickups } from './pickups.js';
import * as hud from './hud.js';

const { scene, camera, renderer } = createScene();
buildArena(scene);
initBullets(scene);
initPickups(scene);

const player = new Player(camera);
const enemy = new Enemy(scene);

let kills = 0;
let gameOver = false;
let respawnTimer = 0;

initInput({
  onAnyKey: initAudio,
  onEnter: () => { if (gameOver) restart(); },
});

// Threat level rises with every kill; the next bot spawns meaner.
function spawnEnemy() {
  const level = kills + 1;
  enemy.spawn(difficultyFor(level), player.pos);
  hud.setThreat(level);
}

function restart() {
  gameOver = false;
  kills = 0;
  player.reset();
  clearBullets();
  clearPickups();
  hud.hideGameOver();
  hud.setKills(kills);
  spawnEnemy();
}

function onEnemyHit(damage) {
  enemy.hp -= damage;
  playSound('hit');
  if (enemy.hp <= 0) {
    enemy.die();
    kills++;
    hud.setKills(kills);
    spawnMedkit(enemy.pos);
    playSound('kill');
    respawnTimer = ENEMY.RESPAWN_DELAY;
  }
}

function onPlayerHit(damage) {
  player.hp -= damage;
  hud.flashDamage();
  playSound('hurt');
  if (player.hp <= 0) {
    gameOver = true;
    hud.showGameOver();
  }
}

const playerFire = (origin, dir) => fireBullet(origin, dir, true, PLAYER.BULLET_DAMAGE);
const enemyFire = (origin, dir) => fireBullet(origin, dir, false, enemy.diff.bulletDamage);

const clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!gameOver) {
    player.update(dt, playerFire);
    enemy.update(dt, player.pos, enemyFire);
    if (!enemy.alive) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) spawnEnemy();
    }
    const healed = updatePickups(dt, player.pos);
    if (healed > 0) player.hp = Math.min(PLAYER.MAX_HP, player.hp + healed);
  }

  updateBullets(dt, { enemy, player, playerVulnerable: !gameOver, onEnemyHit, onPlayerHit });
  hud.updateBars(player.hp / PLAYER.MAX_HP, enemy.alive ? enemy.hp / enemy.diff.maxHp : 0);
  renderer.render(scene, camera);
}

spawnEnemy();
hud.setKills(kills);
tick();
