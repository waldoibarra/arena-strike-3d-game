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

export function spawnWeaponPickup(pos, color, name) {
  const mesh = buildWeaponMesh(color);
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);
  pickups.push({ mesh, age: 0, type: 'weapon', name });
}

export function clearPickups() {
  for (const p of pickups) scene.remove(p.mesh);
  pickups.length = 0;
}

// Animates pickups and collects any the player walks over.
// Returns { healed, weaponCollected } where weaponCollected is the weapon
// name string or null.
export function updatePickups(dt, playerPos) {
  let healed = 0;
  let weaponCollected = null;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    // Spin the crystal on top and the energy rings
    if (p.type === 'weapon') {
      p.mesh.children[1].rotation.z += dt * 2.5;  // ring 1
      p.mesh.children[2].rotation.z -= dt * 1.8;  // ring 2
      p.mesh.children[3].rotation.y += dt * 3;    // crystal
    }
    p.mesh.rotation.y += dt * (p.type === 'weapon' ? 0.5 : 2);
    p.mesh.position.y = 0.9 + Math.sin(p.age * 3) * 0.15;

    const dx = p.mesh.position.x - playerPos.x;
    const dz = p.mesh.position.z - playerPos.z;
    if (dx * dx + dz * dz < MEDKIT.RADIUS * MEDKIT.RADIUS) {
      if (p.type === 'medkit') {
        healed += MEDKIT.HEAL;
        playSound('heal');
      } else {
        weaponCollected = p.name;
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
  const mat = new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 2.0,
    roughness: 0.25, metalness: 0.8,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: color, emissiveIntensity: 1.0,
    roughness: 0.3, metalness: 0.9,
  });

  // Hexagonal prism body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 6), mat);
  body.position.y = 0.1;
  g.add(body);

  // Spinning energy ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 8, 24), frameMat);
  ring.position.y = 0.1;
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // Second ring, perpendicular
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.02, 8, 24), frameMat);
  ring2.position.y = 0.1;
  ring2.rotation.x = Math.PI / 2;
  ring2.rotation.y = Math.PI / 2;
  g.add(ring2);

  // Top crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), mat);
  crystal.position.y = 0.55;
  g.add(crystal);

  // Point light
  const light = new THREE.PointLight(color, 1.8, 6);
  light.position.y = 0.5;
  g.add(light);

  // Base glow disc
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 24),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, transparent: true, opacity: 0.35 })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  g.add(disc);

  return g;
}
