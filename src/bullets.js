import * as THREE from 'three';
import { BULLET, PLAYER } from './config.js';
import { pointInSolid } from './arena.js';
import { playSound } from './audio.js';

const bullets = []; // {mesh, vel, life, fromPlayer, damage}

const bulletGeo = new THREE.SphereGeometry(0.12, 8, 6);
const playerBulletMat = new THREE.MeshStandardMaterial({ color: 0x66ffcc, emissive: 0x33ffaa, emissiveIntensity: 3 });
const enemyBulletMat  = new THREE.MeshStandardMaterial({ color: 0xff6644, emissive: 0xff3311, emissiveIntensity: 3 });

let scene = null;

export function initBullets(s) {
  scene = s;
}

export function fireBullet(origin, dir, fromPlayer, damage, speed) {
  const mesh = new THREE.Mesh(bulletGeo, fromPlayer ? playerBulletMat : enemyBulletMat);
  mesh.position.copy(origin);
  scene.add(mesh);
  bullets.push({
    mesh,
    vel: dir.clone().normalize().multiplyScalar(speed ?? BULLET.SPEED),
    life: BULLET.LIFETIME,
    fromPlayer,
    damage,
  });
  playSound(fromPlayer ? 'shoot' : 'enemyShoot');
}

export function clearBullets() {
  for (const b of bullets) scene.remove(b.mesh);
  bullets.length = 0;
}

// Moves bullets, resolves wall/body impacts. Damage consequences are the
// composition root's business, reported via onEnemyHit/onPlayerHit.
export function updateBullets(dt, { enemies, player, playerVulnerable, onEnemyHit, onPlayerHit }) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    b.mesh.position.addScaledVector(b.vel, dt);
    const p = b.mesh.position;

    let dead = b.life <= 0 || pointInSolid(p.x, p.z) !== null;

    if (!dead && b.fromPlayer) {
      for (const e of enemies) {
        if (e.hitTest(p)) {
          dead = true;
          onEnemyHit(e, b.damage);
          break;
        }
      }
    }

    if (!dead && !b.fromPlayer && playerVulnerable) {
      if (p.distanceToSquared(player.pos) < PLAYER.RADIUS * PLAYER.RADIUS * 2) {
        dead = true;
        onPlayerHit(b.damage);
      }
    }

    if (dead) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
    }
  }
}
