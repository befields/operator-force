import * as THREE from 'three';
import { makeRng } from '../core/rng';
import { canvasTex, smokeTexture, type Rng } from './textures';
import { fighter } from './models';

/**
 * Title backdrop: the Stage 1 night city (instanced, from the reference) with
 * the two RH-9 Fedora fighters cruising. Lighting matches reference scene 'a'.
 */
export function createTitleScene(envMap: THREE.Texture) {
  const rnd: Rng = makeRng(11);
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color('#05070d');
  scene.fog = new THREE.FogExp2('#0b1220', 0.022);

  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 300);

  scene.add(new THREE.HemisphereLight('#7f9cc8', '#0a0604', 0.35));
  const moon = new THREE.DirectionalLight('#cfe0ff', 2.2);
  moon.position.set(-14, 22, -10); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 });
  moon.shadow.bias = -0.0004; scene.add(moon);
  const warm = new THREE.DirectionalLight('#ff9a5a', 0.6); warm.position.set(12, 4, 10); scene.add(warm);

  // Instanced night city.
  const winTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#05070b'; g.fillRect(0, 0, w, h);
    for (let y = 3; y < h; y += 6) for (let x = 3; x < w; x += 6) if (rnd() > 0.62) {
      const c = rnd(); g.fillStyle = c > 0.9 ? '#9fdcff' : c > 0.5 ? '#ffcf8a' : '#ffa860';
      g.globalAlpha = 0.5 + rnd() * 0.5; g.fillRect(x, y, 3, 3);
    }
    g.globalAlpha = 1;
  });
  const bMat = new THREE.MeshStandardMaterial({ color: '#1a1e26', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.3, roughness: 0.6, metalness: 0.4 });
  const city = new THREE.Group(); scene.add(city);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(200, 260), new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.9 }));
  base.rotation.x = -Math.PI / 2; base.position.set(0, -14, -30); city.add(base);
  const MAX = 3200;
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, MAX);
  let n = 0; const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion();
  for (let i = -38; i <= 38; i++) for (let j = -84; j <= 14; j++) {
    if (i % 6 === 0 || j % 7 === 0) continue; if (rnd() < 0.3 || n >= MAX) continue;
    const dC = Math.hypot(i * 0.6, (j + 20) * 0.5); const hgt = 0.4 + rnd() * rnd() * (dC < 10 ? 9 : 3.5);
    m4.compose(new THREE.Vector3(i * 1.1, -14 + hgt / 2, j * 1.1), q, new THREE.Vector3(0.85, hgt, 0.85)); inst.setMatrixAt(n++, m4);
  }
  inst.count = n; city.add(inst);
  const roadMat = new THREE.MeshBasicMaterial({ color: '#ff9440' });
  for (let i = -36; i <= 36; i += 6) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 120), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(i * 1.1, -13.98, -35); city.add(r); }
  for (let j = -84; j <= 14; j += 7) { const r = new THREE.Mesh(new THREE.PlaneGeometry(90, 0.12), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(0, -13.98, j * 1.1); city.add(r); }

  const smokeTex = smokeTexture(rnd);
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#8fa2c0', transparent: true, opacity: 0.22 + rnd() * 0.25, depthWrite: false }));
    const size = 6 + rnd() * 10; s.scale.set(size, size * 0.45, 1);
    s.position.set((rnd() - 0.5) * 50, -5 - rnd() * 4, -40 + rnd() * 52); scene.add(s);
  }

  const p1 = fighter(rnd, 'p1'); p1.scale.setScalar(0.5); scene.add(p1);
  const p2 = fighter(rnd, 'p2'); p2.scale.setScalar(0.5); scene.add(p2);

  const look = new THREE.Vector3();
  function update(t: number, aspect: number) {
    // Slow drift: city scrolls toward camera, ships bank gently.
    city.position.z = (t * 1.6) % (7 * 1.1);
    p1.position.set(-1.6 + Math.sin(t * 0.5) * 0.25, 1.2 + Math.sin(t * 0.9) * 0.12, 4.2);
    p1.rotation.z = Math.sin(t * 0.5) * 0.12;
    p2.position.set(1.8 + Math.sin(t * 0.45 + 1) * 0.25, 1.0 + Math.sin(t * 0.8 + 2) * 0.12, 5.0);
    p2.rotation.z = -Math.sin(t * 0.45 + 1) * 0.12;
    camera.aspect = aspect;
    // Pull back on portrait screens so both ships stay in frame.
    const pull = aspect < 1 ? 1 + (1 - aspect) * 1.1 : 1;
    camera.position.set(Math.sin(t * 0.07) * 1.2, 12 * pull, 17 * pull);
    look.set(0, 0, -2.4); camera.lookAt(look);
    camera.updateProjectionMatrix();
  }
  return { scene, camera, update };
}
