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

  // diff: the stat block from difficultyFor() for the current threat level
  spawn(diff, playerPos) {
    const spots = [
      new THREE.Vector3(-HALF + 6, 0, -HALF + 6),
      new THREE.Vector3( HALF - 6, 0, -HALF + 6),
      new THREE.Vector3(-HALF + 6, 0,  HALF - 6),
      new THREE.Vector3( HALF - 6, 0,  HALF - 6),
    ];
    // Pick the spawn furthest from the player so it never appears on top of them
    spots.sort((a, b) => b.distanceTo(playerPos) - a.distanceTo(playerPos));
    this.pos.copy(spots[0]);
    this.diff = diff;
    this.hp = diff.maxHp;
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

    this.pos.addScaledVector(moveDir.normalize(), this.diff.speed * dt);
    collideCircle(this.pos, ENEMY.RADIUS);

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);

    // Shooting
    this.cooldown -= dt;
    if (hasLineOfSight && this.cooldown <= 0 && dist < ENEMY.MAX_SHOOT_RANGE) {
      this.cooldown = this.diff.fireCooldown;
      const origin = this.pos.clone();
      origin.y = 1.6;
      const aim = playerPos.clone().sub(origin).normalize();
      aim.x += (Math.random() - 0.5) * this.diff.aimSpread * 2;
      aim.y += (Math.random() - 0.5) * this.diff.aimSpread;
      aim.z += (Math.random() - 0.5) * this.diff.aimSpread * 2;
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

// Menace comes from silhouette and contrast: black angular armor,
// horns and spikes, twin glowing red eyes, an exposed red core, and a
// red glow the bot casts on the floor around it.
function buildEnemyMesh() {
  const g = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.35, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.6, metalness: 0.5 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1500, emissiveIntensity: 3.5 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 1.2, 6, 14), armorMat);
  body.position.y = 1.25;

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glowMat);
  core.position.set(0, 1.55, 0.52);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 6), darkMat);
  head.position.y = 2.45;
  head.rotation.y = Math.PI / 6;

  const eyeGeo = new THREE.SphereGeometry(0.09, 10, 8);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat);
  const eyeR = new THREE.Mesh(eyeGeo, glowMat);
  eyeL.position.set(-0.16, 2.3, 0.34);
  eyeR.position.set( 0.16, 2.3, 0.34);

  const hornGeo = new THREE.ConeGeometry(0.09, 0.55, 6);
  const hornL = new THREE.Mesh(hornGeo, armorMat);
  const hornR = new THREE.Mesh(hornGeo, armorMat);
  hornL.position.set(-0.3, 2.75, 0); hornL.rotation.z =  0.5;
  hornR.position.set( 0.3, 2.75, 0); hornR.rotation.z = -0.5;

  const spikeGeo = new THREE.ConeGeometry(0.14, 0.6, 6);
  const spikeL = new THREE.Mesh(spikeGeo, armorMat);
  const spikeR = new THREE.Mesh(spikeGeo, armorMat);
  spikeL.position.set(-0.8, 2.0, 0); spikeL.rotation.z =  Math.PI / 2.3;
  spikeR.position.set( 0.8, 2.0, 0); spikeR.rotation.z = -Math.PI / 2.3;

  const barrelGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8);
  const barrelTop = new THREE.Mesh(barrelGeo, darkMat);
  const barrelBot = new THREE.Mesh(barrelGeo, darkMat);
  barrelTop.rotation.x = Math.PI / 2;
  barrelBot.rotation.x = Math.PI / 2;
  barrelTop.position.set(0.55, 1.62, 0.45);
  barrelBot.position.set(0.55, 1.44, 0.45);
  const gunHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.7), armorMat);
  gunHousing.position.set(0.55, 1.53, 0.05);

  const glowLight = new THREE.PointLight(0xff2200, 2.5, 7);
  glowLight.position.set(0, 1.6, 0.4);
  g.add(glowLight);

  [body, core, head, eyeL, eyeR, hornL, hornR, spikeL, spikeR, barrelTop, barrelBot, gunHousing]
    .forEach(m => { m.castShadow = true; g.add(m); });
  return g;
}
