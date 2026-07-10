import * as THREE from 'three';
import { ARENA_SIZE, WALL_HEIGHT } from './config.js';

export const HALF = ARENA_SIZE / 2;

// Static world geometry as 2D AABBs: {minX, maxX, minZ, maxZ}.
// All collision in the game is 2D (top-down) — height only matters
// for bullet-vs-body checks, which the combatants handle themselves.
const solids = [];

export function buildArena(scene) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_SIZE, ARENA_SIZE),
    new THREE.MeshStandardMaterial({ map: makeGridTexture(), roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x39456e, roughness: 0.8 });
  const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x5a6ea6, roughness: 0.7 });

  const addBox = (cx, cz, sx, sz, sy, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    mesh.position.set(cx, sy / 2, cz);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    solids.push({ minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 });
  };

  // Boundary walls
  addBox(0, -HALF - 0.5, ARENA_SIZE + 2, 1, WALL_HEIGHT, wallMat);
  addBox(0,  HALF + 0.5, ARENA_SIZE + 2, 1, WALL_HEIGHT, wallMat);
  addBox(-HALF - 0.5, 0, 1, ARENA_SIZE + 2, WALL_HEIGHT, wallMat);
  addBox( HALF + 0.5, 0, 1, ARENA_SIZE + 2, WALL_HEIGHT, wallMat);

  // Cover obstacles
  addBox(-12,  -8, 6, 3, 2.5, obstacleMat);
  addBox( 12,   8, 6, 3, 2.5, obstacleMat);
  addBox( -8,  14, 3, 6, 3.0, obstacleMat);
  addBox(  8, -14, 3, 6, 3.0, obstacleMat);
  addBox(  0,   0, 4, 4, 3.5, obstacleMat);
  addBox(-20,  16, 4, 4, 2.0, obstacleMat);
  addBox( 20, -16, 4, 4, 2.0, obstacleMat);
}

function makeGridTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#1c2440';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#2e3a66';
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(ARENA_SIZE / 8, ARENA_SIZE / 8);
  return tex;
}

// Push a circle at `pos` out of any solid it overlaps (mutates pos).
export function collideCircle(pos, radius) {
  for (const s of solids) {
    const closestX = Math.max(s.minX, Math.min(pos.x, s.maxX));
    const closestZ = Math.max(s.minZ, Math.min(pos.z, s.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    }
  }
}

export function pointInSolid(x, z) {
  for (const s of solids) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) return s;
  }
  return null;
}

// Walk the segment in small steps; cheap and good enough at these scales.
export function lineBlocked(a, b) {
  const steps = Math.ceil(a.distanceTo(b) / 0.5);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (pointInSolid(x, z)) return true;
  }
  return false;
}
