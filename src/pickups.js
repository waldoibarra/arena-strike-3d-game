import * as THREE from 'three';
import { MEDKIT } from './config.js';
import { playSound } from './audio.js';

// Health pickups. One medkit drops where each enemy dies and stays
// until collected — grabbing it is a positioning decision, not a
// freebie, because the next (meaner) bot is already spawning.

const pickups = []; // {mesh, age}

let scene = null;

export function initPickups(s) {
  scene = s;
}

export function spawnMedkit(pos) {
  const mesh = buildMedkitMesh();
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);
  pickups.push({ mesh, age: 0 });
}

export function clearPickups() {
  for (const p of pickups) scene.remove(p.mesh);
  pickups.length = 0;
}

// Animates medkits and collects any the player walks over.
// Returns total HP restored this frame.
export function updatePickups(dt, playerPos) {
  let healed = 0;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    p.mesh.rotation.y += dt * 2;
    p.mesh.position.y = 0.9 + Math.sin(p.age * 3) * 0.15;

    const dx = p.mesh.position.x - playerPos.x;
    const dz = p.mesh.position.z - playerPos.z;
    if (dx * dx + dz * dz < MEDKIT.RADIUS * MEDKIT.RADIUS) {
      healed += MEDKIT.HEAL;
      playSound('heal');
      scene.remove(p.mesh);
      pickups.splice(i, 1);
    }
  }
  return healed;
}

function buildMedkitMesh() {
  const g = new THREE.Group();
  const crossMat = new THREE.MeshStandardMaterial({ color: 0x2bff88, emissive: 0x11cc55, emissiveIntensity: 2 });
  const armH = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.18), crossMat);
  const armV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), crossMat);
  const light = new THREE.PointLight(0x22ff77, 1.2, 4);
  g.add(armH, armV, light);
  return g;
}
