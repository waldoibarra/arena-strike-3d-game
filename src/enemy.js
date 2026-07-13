import * as THREE from 'three';
import { ENEMY } from './config.js';
import { collideCircle, pointInSolid, lineBlocked } from './arena.js';

const tmpDir = new THREE.Vector3();

const BAR_W = 128, BAR_H = 14;

function makeHealthBarSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = BAR_W;
  canvas.height = BAR_H;
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.8, 0.12, 1);
  sprite._barCtx = canvas.getContext('2d');
  sprite._barTex = tex;
  return sprite;
}

function updateHealthBarSprite(sprite, frac) {
  const ctx = sprite._barCtx;
  const tex = sprite._barTex;
  ctx.clearRect(0, 0, BAR_W, BAR_H);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, BAR_W, BAR_H);
  ctx.fillStyle = frac > 0.5 ? '#2ecc40' : frac > 0.25 ? '#ff851b' : '#ff4136';
  ctx.fillRect(1, 1, (BAR_W - 2) * Math.max(0, frac), BAR_H - 2);
  tex.needsUpdate = true;
}

// One bot in a wave. Instances are created per wave and disposed when
// the next wave spawns; the composition root owns the collection.
export class Enemy {
  // diff: stat block from difficultyFor(); style: the theme's enemy
  // look; spot: spawn position; initialCooldown staggers the wave's
  // first volley.
  constructor(scene, diff, style, spot, initialCooldown) {
    this.group = buildEnemyMesh(style);
    scene.add(this.group);
    this.pos = new THREE.Vector3().copy(spot);
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.diff = diff;
    this.hp = diff.maxHp;
    this.maxHp = diff.maxHp;
    this.alive = true;
    this.cooldown = initialCooldown;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 0;

    // A boss overrides its hitbox/range via `diff` (see config.js
    // bossDifficulty()); normal enemies fall back to the shared constants.
    this.isBoss = !!diff.isBoss;
    this.radius = diff.radius ?? ENEMY.RADIUS;
    this.hitHeight = diff.hitHeight ?? ENEMY.HIT_HEIGHT;
    this.preferredRange = diff.preferredRange ?? ENEMY.PREFERRED_RANGE;
    this.maxShootRange = diff.maxShootRange ?? ENEMY.MAX_SHOOT_RANGE;
    this.burstRemaining = 0;
    this.burstTimer = 0;

    // Per-enemy health bar sprite above the bot.
    this.barSprite = makeHealthBarSprite();
    this.barSprite.position.y = ENEMY.HIT_HEIGHT + 0.3;
    this.group.add(this.barSprite);
    updateHealthBarSprite(this.barSprite, 1);
  }

  die() {
    this.alive = false;
    this.group.visible = false;
  }

  updateHealthBar() {
    if (this.barSprite) updateHealthBarSprite(this.barSprite, this.hp / this.maxHp);
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.group.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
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
    if (!hasLineOfSight || dist > this.preferredRange) {
      moveDir.copy(toPlayer);
    } else {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir *= -1;
        this.strafeTimer = 1.2 + Math.random() * 1.6;
      }
      moveDir.set(-toPlayer.z * this.strafeDir, 0, toPlayer.x * this.strafeDir);
      if (dist < this.preferredRange * 0.5) moveDir.addScaledVector(toPlayer, -0.7);
    }

    // Crude obstacle avoidance: if the spot just ahead is inside a solid, slide sideways
    const ahead = this.pos.clone().addScaledVector(moveDir, this.radius + 1.2);
    if (pointInSolid(ahead.x, ahead.z)) {
      moveDir.set(-moveDir.z, 0, moveDir.x);
    }

    this.pos.addScaledVector(moveDir.normalize(), this.diff.speed * dt);
    collideCircle(this.pos, this.radius);

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);

    // Shooting. A boss fires a burst (burstShots at burstGap spacing) each
    // time its cooldown lapses; a normal enemy just fires once.
    this.cooldown -= dt;
    if (this.isBoss && this.burstRemaining > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstTimer = this.diff.burstGap;
        this.burstRemaining--;
        this._fireAt(playerPos, fire);
      }
    } else if (hasLineOfSight && this.cooldown <= 0 && dist < this.maxShootRange) {
      this.cooldown = this.diff.fireCooldown;
      if (this.isBoss) {
        this.burstRemaining = this.diff.burstShots - 1;
        this.burstTimer = this.diff.burstGap;
      }
      this._fireAt(playerPos, fire);
    }
  }

  _fireAt(playerPos, fire) {
    const origin = this.pos.clone();
    origin.y = 1.6;
    const aim = playerPos.clone().sub(origin).normalize();
    aim.x += (Math.random() - 0.5) * this.diff.aimSpread * 2;
    aim.y += (Math.random() - 0.5) * this.diff.aimSpread;
    aim.z += (Math.random() - 0.5) * this.diff.aimSpread * 2;
    fire(origin, aim, this.diff.bulletDamage, this.diff.bulletSize);
  }

  // Does a bullet at point p hit this enemy's body cylinder?
  hitTest(p) {
    if (!this.alive) return false;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    return dx * dx + dz * dz < this.radius * this.radius && p.y > 0 && p.y < this.hitHeight;
  }
}

// The bot's look is driven entirely by the theme's enemy style: round
// pastel cyclops at low threat, black horned demon at high threat.
// Menace comes from silhouette and contrast — angular shapes, spikes,
// paired glowing eyes — so accessories accrue level by level.
function buildEnemyMesh(style) {
  const g = new THREE.Group();
  const parts = [];
  const bodyMat = new THREE.MeshStandardMaterial({
    color: style.body, roughness: style.round ? 0.55 : 0.35, metalness: style.round ? 0.25 : 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: style.accent, roughness: 0.6, metalness: 0.5 });
  const weaponMat = new THREE.MeshStandardMaterial({
    color: style.weaponColor ?? style.accent, roughness: 0.4, metalness: 0.8,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: style.eyeColor, emissive: style.eyeColor, emissiveIntensity: 3,
  });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 1.2, 6, 14), bodyMat);
  body.position.y = 1.25;
  parts.push(body);

  const head = style.round
    ? new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), accentMat)
    : new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 6), accentMat);
  head.position.y = style.round ? 2.3 : 2.45;
  if (!style.round) head.rotation.y = Math.PI / 6;
  parts.push(head);

  if (style.eyes === 1) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glowMat);
    eye.position.set(0, 2.33, 0.35);
    parts.push(eye);
  } else {
    const eyeGeo = new THREE.SphereGeometry(0.09, 10, 8);
    const eyeL = new THREE.Mesh(eyeGeo, glowMat);
    const eyeR = new THREE.Mesh(eyeGeo, glowMat);
    eyeL.position.set(-0.16, 2.3, 0.34);
    eyeR.position.set( 0.16, 2.3, 0.34);
    parts.push(eyeL, eyeR);
  }

  if (style.horns) {
    const hornGeo = new THREE.ConeGeometry(0.09, 0.55, 6);
    const hornL = new THREE.Mesh(hornGeo, bodyMat);
    const hornR = new THREE.Mesh(hornGeo, bodyMat);
    hornL.position.set(-0.3, 2.75, 0); hornL.rotation.z =  0.5;
    hornR.position.set( 0.3, 2.75, 0); hornR.rotation.z = -0.5;
    parts.push(hornL, hornR);
  }

  if (style.spikes) {
    const spikeGeo = new THREE.ConeGeometry(0.14, 0.6, 6);
    const spikeL = new THREE.Mesh(spikeGeo, bodyMat);
    const spikeR = new THREE.Mesh(spikeGeo, bodyMat);
    spikeL.position.set(-0.8, 2.0, 0); spikeL.rotation.z =  Math.PI / 2.3;
    spikeR.position.set( 0.8, 2.0, 0); spikeR.rotation.z = -Math.PI / 2.3;
    parts.push(spikeL, spikeR);
  }

  if (style.core) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glowMat);
    core.position.set(0, 1.55, 0.52);
    parts.push(core);
  }

  const barrelGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8);
  for (let i = 0; i < style.barrels; i++) {
    const barrel = new THREE.Mesh(barrelGeo, weaponMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.55, 1.53 + (style.barrels === 1 ? 0 : i === 0 ? 0.09 : -0.09), 0.45);
    parts.push(barrel);
  }
  const gunHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.7), weaponMat);
  gunHousing.position.set(0.55, 1.53, 0.05);
  parts.push(gunHousing);

  const glowLight = new THREE.PointLight(style.glow, style.round ? 1.2 : 2.5, 7);
  glowLight.position.set(0, 1.6, 0.4);
  g.add(glowLight);

  parts.forEach(m => { m.castShadow = true; g.add(m); });
  g.scale.setScalar(style.scale);
  return g;
}
