import * as THREE from 'three';
import { EYE_HEIGHT, PLAYER, WEAPONS, MOUSE } from './config.js';
import { HALF, collideCircle } from './arena.js';
import { moveAxis, turnAxis, firing, consumeLookDelta } from './input.js';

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
    // Optional mouse-look, additive to keyboard/stick turn above. Camera
    // forward is (-sin yaw, 0, -cos yaw) (see the comment in the move block
    // below), and ArrowLeft (turnAxis +1) turns LEFT by INCREASING yaw.
    // So turning the view RIGHT means DECREASING yaw — moving the mouse
    // right (positive movementX) must therefore subtract from yaw. This is
    // a raw pixel displacement, not a rate, so it is NOT multiplied by dt.
    this.yaw -= consumeLookDelta() * MOUSE.SENSITIVITY;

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

    switch (this.weaponTier) {
      case 0: this._buildPistol(g, bodyMat, accentMat, darkMat); break;
      case 1: this._buildPulseRifle(g, bodyMat, accentMat, darkMat); break;
      case 2: this._buildPlasmaCannon(g, bodyMat, accentMat, darkMat); break;
      case 3: this._buildRailGun(g, bodyMat, accentMat, darkMat); break;
      case 4: this._buildNovaBlaster(g, bodyMat, accentMat, darkMat); break;
      default: this._buildPistol(g, bodyMat, accentMat, darkMat); break;
    }

    g.traverse(o => { o.frustumCulled = false; });
    this.viewmodel = g;
    this.scene.add(g);
    this.syncViewmodel();
  }

  _buildPistol(g, bodyMat, accentMat, darkMat) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.30, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.18, -0.30);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.18), bodyMat);
    housing.position.set(0.18, -0.17, -0.16);
    g.add(housing);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.04), darkMat);
    grip.position.set(0.18, -0.24, -0.10);
    grip.rotation.x = 0.3;
    g.add(grip);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), accentMat);
    tip.position.set(0.18, -0.18, -0.46);
    g.add(tip);

    const glow = new THREE.PointLight(accentMat.color.getHex(), 0.3, 1.2);
    glow.position.set(0.18, -0.18, -0.42);
    g.add(glow);
  }

  _buildPulseRifle(g, bodyMat, accentMat, darkMat) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.030, 0.40, 10), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.16, -0.35);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.22), bodyMat);
    housing.position.set(0.18, -0.15, -0.18);
    g.add(housing);

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.03, 0.30), accentMat);
    railL.position.set(0.13, -0.15, -0.30);
    g.add(railL);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.03, 0.30), accentMat);
    railR.position.set(0.23, -0.15, -0.30);
    g.add(railR);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.05), darkMat);
    grip.position.set(0.18, -0.24, -0.10);
    grip.rotation.x = 0.3;
    g.add(grip);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), accentMat);
    tip.position.set(0.18, -0.16, -0.56);
    g.add(tip);

    const glow = new THREE.PointLight(accentMat.color.getHex(), 0.4, 1.5);
    glow.position.set(0.18, -0.16, -0.50);
    g.add(glow);
  }

  _buildPlasmaCannon(g, bodyMat, accentMat, darkMat) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.35, 12), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.15, -0.32);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.20), bodyMat);
    housing.position.set(0.18, -0.14, -0.16);
    g.add(housing);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), accentMat);
    core.position.set(0.18, -0.15, -0.50);
    g.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 16), accentMat);
    ring.position.set(0.18, -0.15, -0.48);
    g.add(ring);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.05), darkMat);
    grip.position.set(0.18, -0.24, -0.10);
    grip.rotation.x = 0.3;
    g.add(grip);

    const glow = new THREE.PointLight(accentMat.color.getHex(), 0.6, 1.8);
    glow.position.set(0.18, -0.15, -0.50);
    g.add(glow);
  }

  _buildRailGun(g, bodyMat, accentMat, darkMat) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.55, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.17, -0.42);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.16), bodyMat);
    housing.position.set(0.18, -0.16, -0.14);
    g.add(housing);

    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0.18, -0.12, -0.18);
    g.add(scope);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.04), darkMat);
    grip.position.set(0.18, -0.23, -0.10);
    grip.rotation.x = 0.3;
    g.add(grip);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 6), accentMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0.18, -0.17, -0.72);
    g.add(tip);

    const glow = new THREE.PointLight(accentMat.color.getHex(), 0.5, 1.5);
    glow.position.set(0.18, -0.17, -0.68);
    g.add(glow);
  }

  _buildNovaBlaster(g, bodyMat, accentMat, darkMat) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.040, 0.30, 12), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.18, -0.15, -0.30);
    g.add(barrel);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.22), bodyMat);
    housing.position.set(0.18, -0.14, -0.15);
    g.add(housing);

    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), accentMat);
    muzzle.position.set(0.18, -0.15, -0.46);
    g.add(muzzle);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), accentMat);
    core.position.set(0.18, -0.15, -0.46);
    g.add(core);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 8, 16), accentMat);
    ring2.position.set(0.18, -0.15, -0.44);
    g.add(ring2);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.05), darkMat);
    grip.position.set(0.18, -0.25, -0.10);
    grip.rotation.x = 0.3;
    g.add(grip);

    const glow = new THREE.PointLight(accentMat.color.getHex(), 0.7, 2.0);
    glow.position.set(0.18, -0.15, -0.48);
    g.add(glow);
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
  // Clamps the per-frame correction to avoid jarring camera jumps.
  applyAimAssist(targetYaw, strength, dt) {
    let delta = targetYaw - this.yaw;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    const maxDelta = 0.04; // ~2.3 degrees per frame cap
    let correction = delta * strength * dt;
    if (correction > maxDelta) correction = maxDelta;
    if (correction < -maxDelta) correction = -maxDelta;
    this.yaw += correction;
  }

  syncCamera() {
    this.camera.position.copy(this.pos);
    this.camera.rotation.set(0, this.yaw, 0);
    this.syncViewmodel();
  }
}
