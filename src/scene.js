import * as THREE from 'three';

// Renderer, camera, and lighting. Nothing game-specific belongs here;
// setTheme retints sky, fog, and lights from a theme object.
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1026);
  scene.fog = new THREE.Fog(0x0b1026, 40, 90);

  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 200);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0x8899ff, 0x223344, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeedd, 1.4);
  sun.position.set(20, 35, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;   sun.shadow.camera.bottom = -40;
  scene.add(sun);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const setTheme = theme => {
    scene.background.set(theme.sky);
    scene.fog.color.set(theme.sky);
    scene.fog.near = theme.fogNear;
    scene.fog.far = theme.fogFar;
    hemi.color.set(theme.hemiSky);
    hemi.groundColor.set(theme.hemiGround);
    hemi.intensity = theme.hemiIntensity;
    sun.color.set(theme.sun);
    sun.intensity = theme.sunIntensity;
  };

  return { scene, camera, renderer, setTheme };
}
