import * as THREE from 'three';
import { EYE_HEIGHT, PLAYER } from './config.js';
import { HALF, collideCircle } from './arena.js';
import { moveAxis, turnAxis, firing } from './input.js';

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.pos.set(0, EYE_HEIGHT, HALF - 6);
    this.yaw = 0;
    this.hp = PLAYER.MAX_HP;
    this.cooldown = 0;
    this.syncCamera();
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

    this.cooldown -= dt;
    if (firing() && this.cooldown <= 0) {
      this.cooldown = PLAYER.FIRE_COOLDOWN;
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      const origin = this.pos.clone().addScaledVector(dir, 0.8);
      origin.y -= 0.15;
      fire(origin, dir);
    }

    this.syncCamera();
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
