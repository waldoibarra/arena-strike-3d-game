import * as THREE from 'three';
import { EYE_HEIGHT, PLAYER, WEAPONS } from './config.js';
import { HALF, collideCircle } from './arena.js';
import { moveAxis, turnAxis, firing } from './input.js';

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.weaponTier = 0;
    this.viewmodel = null;
    this.reset();
  }

  reset() {
    this.pos.set(0, EYE_HEIGHT, HALF - 6);
    this.yaw = 0;
    this.hp = PLAYER.MAX_HP;
    this.cooldown = 0;
    this.weaponTier = 0;
    this.syncCamera();
    this.buildViewmodel();
  }

  // fire(origin, dir) is injected by the composition root so this module
  // stays ignorant of how bullets are managed.
  update(dt, fire) {
    this.yaw += turnAxis() * PLAYER.TURN_SPEED * dt;

    const { forward: forwardInput, strafe: strafeInput } = moveAxis();
    if (forwardInput !== 0 || strafeInput !== 0) {
      // Camera looks down -Z rotated by yaw, so forward is (-sin, 0, -cos)
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = forward.multiplyScalar(forwardInput).addScaledVector(right, strafeInput);
      // Clamp to unit length (not normalize): keyboard diagonals (length
      // sqrt(2)) must not be faster, but analog partial-tilt must still
      // walk slower than a full push.
      const len = move.length();
      if (len > 1) move.divideScalar(len);
      this.pos.addScaledVector(move, PLAYER.SPEED * dt);
      collideCircle(this.pos, PLAYER.RADIUS);
    }

    const wpn = WEAPONS[this.weaponTier];
    this.cooldown -= dt;
    if (firing() && this.cooldown <= 0) {
      this.cooldown = wpn.fireCooldown;
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      const origin = this.pos.clone().addScaledVector(dir, 0.8);
      origin.y -= 0.15;
      fire(origin, dir);
    }

    this.syncCamera();
  }

  buildViewmodel() {
    if (this.viewmodel) {
      this.camera.remove(this.viewmodel);
      this.viewmodel.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    const wpn = WEAPONS[this.weaponTier];
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x333344, roughness: 0.4, metalness: 0.8 });
    const accentMat = new THREE.MeshStandardMaterial({ color: wpn.color, emissive: wpn.color, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.7 });

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.55, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.15, -0.45);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.3), bodyMat);
    housing.position.set(0.18, -0.14, -0.22);
    g.add(housing);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), bodyMat);
    grip.position.set(0.18, -0.24, -0.12);
    grip.rotation.x = 0.3;
    g.add(grip);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), accentMat);
    tip.position.set(0.18, -0.15, -0.73);
    g.add(tip);

    this.viewmodel = g;
    this.camera.add(g);
  }

  upgradeWeapon(tier) {
    this.weaponTier = Math.min(tier, WEAPONS.length - 1);
    this.buildViewmodel();
  }

  // Nudge yaw toward targetYaw by a fraction of the angular error.
  // Keeps the delta in [-PI, PI] so it takes the shortest path.
  applyAimAssist(targetYaw, strength, dt) {
    let delta = targetYaw - this.yaw;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    this.yaw += delta * strength * dt;
  }

  syncCamera() {
    this.camera.position.copy(this.pos);
    this.camera.rotation.set(0, this.yaw, 0);
  }
}
