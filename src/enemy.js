import * as THREE from 'three';
import { ENEMY } from './config.js';
import { HALF, collideCircle, pointInSolid, lineBlocked } from './arena.js';

const tmpDir = new THREE.Vector3();

export class Enemy {
  constructor(scene) {
    this.group = buildEnemyMesh();
    scene.add(this.group);
    this.pos = new THREE.Vector3();
    this.hp = ENEMY.MAX_HP;
    this.alive = false;
    this.cooldown = 0;
    this.strafeDir = 1;
    this.strafeTimer = 0;
    this.group.visible = false;
  }

  spawn(playerPos) {
    const spots = [
      new THREE.Vector3(-HALF + 6, 0, -HALF + 6),
      new THREE.Vector3( HALF - 6, 0, -HALF + 6),
      new THREE.Vector3(-HALF + 6, 0,  HALF - 6),
      new THREE.Vector3( HALF - 6, 0,  HALF - 6),
    ];
    // Pick the spawn furthest from the player so it never appears on top of them
    spots.sort((a, b) => b.distanceTo(playerPos) - a.distanceTo(playerPos));
    this.pos.copy(spots[0]);
    this.hp = ENEMY.MAX_HP;
    this.alive = true;
    this.cooldown = 1.5;
    this.group.visible = true;
  }

  die() {
    this.alive = false;
    this.group.visible = false;
  }

  // fire(origin, dir) injected by the composition root, as with Player.
  update(dt, playerPos, fire) {
    if (!this.alive) return;

    const toPlayer = tmpDir.copy(playerPos).sub(this.pos);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    toPlayer.normalize();

    const eyeA = this.pos.clone(); eyeA.y = 0;
    const eyeB = playerPos.clone(); eyeB.y = 0;
    const hasLineOfSight = !lineBlocked(eyeA, eyeB);

    // Movement: close distance, then strafe at preferred range
    const moveDir = new THREE.Vector3();
    if (!hasLineOfSight || dist > ENEMY.PREFERRED_RANGE) {
      moveDir.copy(toPlayer);
    } else {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir *= -1;
        this.strafeTimer = 1.2 + Math.random() * 1.6;
      }
      moveDir.set(-toPlayer.z * this.strafeDir, 0, toPlayer.x * this.strafeDir);
      if (dist < ENEMY.PREFERRED_RANGE * 0.5) moveDir.addScaledVector(toPlayer, -0.7);
    }

    // Crude obstacle avoidance: if the spot just ahead is inside a solid, slide sideways
    const ahead = this.pos.clone().addScaledVector(moveDir, ENEMY.RADIUS + 1.2);
    if (pointInSolid(ahead.x, ahead.z)) {
      moveDir.set(-moveDir.z, 0, moveDir.x);
    }

    this.pos.addScaledVector(moveDir.normalize(), ENEMY.SPEED * dt);
    collideCircle(this.pos, ENEMY.RADIUS);

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);

    // Shooting
    this.cooldown -= dt;
    if (hasLineOfSight && this.cooldown <= 0 && dist < ENEMY.MAX_SHOOT_RANGE) {
      this.cooldown = ENEMY.FIRE_COOLDOWN;
      const origin = this.pos.clone();
      origin.y = 1.6;
      const aim = playerPos.clone().sub(origin).normalize();
      aim.x += (Math.random() - 0.5) * ENEMY.AIM_SPREAD * 2;
      aim.y += (Math.random() - 0.5) * ENEMY.AIM_SPREAD;
      aim.z += (Math.random() - 0.5) * ENEMY.AIM_SPREAD * 2;
      fire(origin, aim);
    }
  }

  // Does a bullet at point p hit this enemy's body cylinder?
  hitTest(p) {
    if (!this.alive) return false;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    return dx * dx + dz * dz < ENEMY.RADIUS * ENEMY.RADIUS && p.y > 0 && p.y < ENEMY.HIT_HEIGHT;
  }
}

function buildEnemyMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd8342a, roughness: 0.5, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x551511, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.1, 6, 14), bodyMat);
  body.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), darkMat);
  head.position.y = 2.25;
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffee55, emissive: 0xffcc00, emissiveIntensity: 2 })
  );
  eye.position.set(0, 2.3, 0.32);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.9), darkMat);
  gun.position.set(0.45, 1.4, 0.4);

  [body, head, eye, gun].forEach(m => { m.castShadow = true; g.add(m); });
  return g;
}
