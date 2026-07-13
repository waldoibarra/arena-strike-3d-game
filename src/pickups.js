import * as THREE from 'three';
import { MEDKIT } from './config.js';
import { playSound } from './audio.js';

// Pickups: medkits drop where each enemy dies; weapon pickups spawn at
// the start of each new level near the player. Both bob and spin until
// collected.

const pickups = []; // {mesh, age, type}

let scene = null;

export function initPickups(s) {
  scene = s;
}

export function spawnMedkit(pos) {
  const mesh = buildMedkitMesh();
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);
  pickups.push({ mesh, age: 0, type: 'medkit' });
}

export function spawnWeaponPickup(pos, color) {
  const mesh = buildWeaponMesh(color);
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);
  pickups.push({ mesh, age: 0, type: 'weapon' });
}

export function clearPickups() {
  for (const p of pickups) scene.remove(p.mesh);
  pickups.length = 0;
}

// Animates pickups and collects any the player walks over.
// Returns { healed, weaponCollected }.
export function updatePickups(dt, playerPos) {
  let healed = 0;
  let weaponCollected = false;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    p.mesh.rotation.y += dt * 2;
    p.mesh.position.y = 0.9 + Math.sin(p.age * 3) * 0.15;

    const dx = p.mesh.position.x - playerPos.x;
    const dz = p.mesh.position.z - playerPos.z;
    if (dx * dx + dz * dz < MEDKIT.RADIUS * MEDKIT.RADIUS) {
      if (p.type === 'medkit') {
        healed += MEDKIT.HEAL;
        playSound('heal');
      } else {
        weaponCollected = true;
        playSound('upgrade');
      }
      scene.remove(p.mesh);
      pickups.splice(i, 1);
    }
  }
  return { healed, weaponCollected };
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

function buildWeaponMesh(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.5, roughness: 0.3, metalness: 0.7 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), mat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.y = 0.15;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.45), mat);
  body.position.y = 0.08;
  const light = new THREE.PointLight(color, 1.5, 5);
  light.position.y = 0.5;
  g.add(barrel, body, light);
  return g;
}
