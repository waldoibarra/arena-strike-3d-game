import * as THREE from 'three';

// Victory fireworks: each burst is one THREE.Points cloud whose
// particles fly outward under gravity and fade with the burst's life.

const BURST_PARTICLES = 60;
const BURST_LIFE = 1.6;
const GRAVITY = 6;

const bursts = []; // {points, velocities, life}

let scene = null;

export function initFireworks(s) {
  scene = s;
}

export function spawnBurst(pos, color) {
  const positions = new Float32Array(BURST_PARTICLES * 3);
  const velocities = new Float32Array(BURST_PARTICLES * 3);
  for (let i = 0; i < BURST_PARTICLES; i++) {
    positions[i * 3] = pos.x;
    positions[i * 3 + 1] = pos.y;
    positions[i * 3 + 2] = pos.z;
    // Random direction, random speed — a spherical shell of sparks
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 6 + Math.random() * 5;
    velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
    velocities[i * 3 + 1] = Math.cos(phi) * speed;
    velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: 0.35,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  bursts.push({ points, velocities, life: BURST_LIFE });
}

export function updateFireworks(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life -= dt;
    if (b.life <= 0) {
      removeBurst(b);
      bursts.splice(i, 1);
      continue;
    }
    const pos = b.points.geometry.attributes.position;
    for (let j = 0; j < BURST_PARTICLES; j++) {
      b.velocities[j * 3 + 1] -= GRAVITY * dt;
      pos.array[j * 3] += b.velocities[j * 3] * dt;
      pos.array[j * 3 + 1] += b.velocities[j * 3 + 1] * dt;
      pos.array[j * 3 + 2] += b.velocities[j * 3 + 2] * dt;
    }
    pos.needsUpdate = true;
    b.points.material.opacity = b.life / BURST_LIFE;
  }
}

export function clearFireworks() {
  for (const b of bursts) removeBurst(b);
  bursts.length = 0;
}

function removeBurst(b) {
  scene.remove(b.points);
  b.points.geometry.dispose();
  b.points.material.dispose();
}
