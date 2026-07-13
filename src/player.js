import * as THREE from 'three';
import { EYE_HEIGHT, PLAYER, WEAPONS } from './config.js';
import { HALF, collideCircle } from './arena.js';
import { moveAxis, turnAxis, firing } from './input.js';

export class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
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
      this.scene.remove(this.viewmodel);
      this.viewmodel.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    const wpn = WEAPONS[this.weaponTier];
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.35, metalness: 0.85 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: wpn.color, emissive: wpn.color, emissiveIntensity: 1.2,
      roughness: 0.25, metalness: 0.8,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.5, metalness: 0.7 });

    // Main barrel — long, prominent
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.8, 10), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.22, -0.12, -0.55);
    g.add(barrel);

    // Barrel tip glow
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), accentMat);
    tip.position.set(0.22, -0.12, -0.96);
    g.add(tip);

    // Upper receiver / housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.45), bodyMat);
    housing.position.set(0.22, -0.10, -0.28);
    g.add(housing);

    // Lower rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.55), darkMat);
    rail.position.set(0.22, -0.20, -0.35);
    g.add(rail);

    // Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), darkMat);
    grip.position.set(0.22, -0.30, -0.12);
    grip.rotation.x = 0.3;
    g.add(grip);

    // Side accent panels
    const panelGeo = new THREE.BoxGeometry(0.02, 0.10, 0.30);
    const panelL = new THREE.Mesh(panelGeo, accentMat);
    const panelR = new THREE.Mesh(panelGeo, accentMat);
    panelL.position.set(0.16, -0.10, -0.28);
    panelR.position.set(0.28, -0.10, -0.28);
    g.add(panelL, panelR);

    // Muzzle energy ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16), accentMat);
    ring.position.set(0.22, -0.12, -0.97);
    g.add(ring);

    // Small point light for weapon glow
    const glow = new THREE.PointLight(wpn.color, 0.6, 2.5);
    glow.position.set(0.22, -0.12, -0.90);
    g.add(glow);

    // Disable frustum culling — the viewmodel follows the camera closely
    g.traverse(o => { o.frustumCulled = false; });

    this.viewmodel = g;
    this.scene.add(g);
    this.syncViewmodel();
  }

  syncViewmodel() {
    if (!this.viewmodel) return;
    // Place the viewmodel at the camera position, rotated by yaw
    this.viewmodel.position.copy(this.camera.position);
    this.viewmodel.rotation.set(0, this.yaw, 0);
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
    this.syncViewmodel();
  }
}
