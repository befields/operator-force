import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { canvasTex, smokeTexture } from '../textures';
import type { Env } from './types';

/** Stage 1 "Edge Skies": instanced night city below the gameplay plane (reference scene a), scrolling toward the camera. */
export function createCityEnv(envMap: THREE.Texture, shadowSize = 2048): Env {
  const rnd = makeRng(11);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color('#05070d');
  scene.fog = new THREE.FogExp2('#0b1220', 0.022);
  scene.add(new THREE.HemisphereLight('#7f9cc8', '#0a0604', 0.35));
  const moon = new THREE.DirectionalLight('#cfe0ff', 2.2);
  moon.position.set(-14, 22, -10); moon.castShadow = true; moon.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 });
  moon.shadow.bias = -0.0004; scene.add(moon);
  const warm = new THREE.DirectionalLight('#ff9a5a', 0.6); warm.position.set(12, 4, 10); scene.add(warm);

  const winTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#05070b'; g.fillRect(0, 0, w, h);
    for (let y = 3; y < h; y += 6) for (let x = 3; x < w; x += 6) if (rnd() > 0.62) {
      const c = rnd(); g.fillStyle = c > 0.9 ? '#9fdcff' : c > 0.5 ? '#ffcf8a' : '#ffa860';
      g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(x, y, 3, 3);
    }
    g.globalAlpha = 1;
  });
  const bMat = new THREE.MeshStandardMaterial({ color: '#1a1e26', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.3, roughness: 0.6, metalness: 0.4 });
  const roadMat = new THREE.MeshBasicMaterial({ color: '#ff9440' });
  const groundMat = new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.9 });
  const CELL = 1.1, ROWS = 84; // tile length = 84 cells (multiple of 7 so roads tile)
  const TILE = ROWS * CELL;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const tiles: THREE.Group[] = [];
  for (let t = 0; t < 2; t++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.PlaneGeometry(110, TILE), groundMat); base.rotation.x = -Math.PI / 2; base.position.set(0, -14, -TILE / 2); base.receiveShadow = true; g.add(base);
    const MAX = 3600; const inst = new THREE.InstancedMesh(box, bMat, MAX);
    let n = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    // a few dense downtown clusters per tile
    const hubs = [0, 1, 2].map(() => [(rnd() - 0.5) * 30, -rnd() * ROWS]);
    for (let i = -44; i <= 44; i++) for (let j = 0; j > -ROWS; j--) {
      if (i % 6 === 0 || j % 7 === 0 || rnd() < 0.3 || n >= MAX) continue;
      let tall = 3.5; for (const [hx, hj] of hubs) if (Math.hypot(i - hx, (j - hj) * 0.8) < 9) tall = 9;
      const hgt = 0.4 + rnd() * rnd() * tall;
      m4.compose(new THREE.Vector3(i * CELL, -14 + hgt / 2, j * CELL), q, new THREE.Vector3(0.85, hgt, 0.85)); inst.setMatrixAt(n++, m4);
    }
    inst.count = n; inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
    for (let i = -42; i <= 42; i += 6) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.12, TILE), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(i * CELL, -13.98, -TILE / 2); g.add(r); }
    for (let j = 0; j > -ROWS; j -= 7) { const r = new THREE.Mesh(new THREE.PlaneGeometry(110, 0.12), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(0, -13.98, j * CELL); g.add(r); }
    scene.add(g); tiles.push(g);
  }
  // low cloud layer
  const smokeTex = smokeTexture(rnd);
  const clouds: THREE.Sprite[] = [];
  for (let i = 0; i < 70; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#8fa2c0', transparent: true, opacity: 0.22 + rnd() * 0.25, depthWrite: false }));
    const size = 6 + rnd() * 10; s.scale.set(size, size * 0.45, 1);
    s.position.set((rnd() - 0.5) * 56, -5 - rnd() * 4, 20 - rnd() * 90); scene.add(s); clouds.push(s);
  }
  const NEAR = 30; // a tile is recycled once its far edge passes this z (behind the camera)
  tiles[0].position.z = NEAR; tiles[1].position.z = NEAR - TILE;
  return {
    scene, bloom: [0.6, 0.5, 0.8],
    update(_dt, scroll) {
      for (const t of tiles) { t.position.z += scroll; if (t.position.z - TILE > NEAR) t.position.z -= 2 * TILE; }
      for (const c of clouds) { c.position.z += scroll * 1.15; if (c.position.z > 26) c.position.z -= 100; }
    },
  };
}
