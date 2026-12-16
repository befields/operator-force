import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { canvasTex, smokeTexture } from '../textures';
import { glow, metal } from '../materials';
import type { Env } from './types';

/**
 * Stage 3 "Cloud Storm": above a storm deck. Layered cloud sprites scroll toward the camera,
 * floating cluster islands drift below, rain streaks fall and lightning flashes light the deck.
 * Palette: steel blue and teal with violet lightning.
 */
export function createSkyEnv(envMap: THREE.Texture): Env {
  const rnd = makeRng(303);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.6;
  scene.background = canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1424'); gr.addColorStop(0.55, '#1c3040'); gr.addColorStop(1, '#2a3a48'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new THREE.FogExp2('#24384a', 0.02);
  scene.add(new THREE.HemisphereLight('#a8c8e8', '#18202a', 0.9));
  const sun = new THREE.DirectionalLight('#d8e8ff', 1.6); sun.position.set(-10, 20, -6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 60 }); scene.add(sun);
  const flash = new THREE.PointLight('#c8a0ff', 0, 60, 1.2); flash.position.set(0, -4, -20); scene.add(flash);
  const smoke = smokeTexture(rnd);
  const clouds: THREE.Sprite[] = [];
  const mats = [new THREE.SpriteMaterial({ map: smoke, color: '#8a9ab0', transparent: true, opacity: 0.75, depthWrite: false }), new THREE.SpriteMaterial({ map: smoke, color: '#5a6a80', transparent: true, opacity: 0.85, depthWrite: false }), new THREE.SpriteMaterial({ map: smoke, color: '#b8c4d4', transparent: true, opacity: 0.4, depthWrite: false })];
  for (let i = 0; i < 160; i++) { const layer = i % 3; const s = new THREE.Sprite(mats[layer]); const sz = 8 + rnd() * 12; s.scale.set(sz, sz * 0.5, 1); s.position.set((rnd() - 0.5) * 70, -9 - layer * 2.5 - rnd() * 2, 25 - rnd() * 110); scene.add(s); clouds.push(s); }
  // floating cluster islands (OpenShift-like nodes): rock base, platform, red lights
  const islands: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(); const sz = 1.2 + rnd() * 1.8;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(sz, sz * 1.4, 8), new THREE.MeshStandardMaterial({ color: '#2e333c', roughness: 0.95, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -sz * 0.7; g.add(rock);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(sz * 1.05, sz, 0.25, 8), metal('#6a737e', 0.35)); g.add(deck);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5 + rnd() * 1.2, 0.4), metal('#3a404a', 0.35)); b.position.set(Math.cos(a) * sz * 0.55, 0.5, Math.sin(a) * sz * 0.55); g.add(b);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), glow('#ee0000', 3)); l.position.set(b.position.x, 0.2 + b.geometry.parameters.height + 0.3, b.position.z); g.add(l); }
    g.position.set((rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 9), -5 - rnd() * 3, 20 - i * 11); g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); scene.add(g); islands.push(g);
  }
  // rain streaks
  const rainGeo = new THREE.BufferGeometry(); const N = 600; const rp = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = (rnd() - 0.5) * 40, y = rnd() * 16 - 6, z = 20 - rnd() * 60; rp.set([x, y, z, x + 0.15, y - 0.9, z + 0.2], i * 6); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#a8c0d8', transparent: true, opacity: 0.25 })); scene.add(rain);
  let next = 2, f = 0;
  return {
    scene, bloom: [0.45, 0.5, 0.86],
    update(dt, scroll, t) {
      for (const c of clouds) { c.position.z += scroll * (c.position.y > -11 ? 1.2 : 0.9); if (c.position.z > 26) c.position.z -= 110; }
      for (const g of islands) { g.position.z += scroll * 0.9; g.rotation.y += dt * 0.05; if (g.position.z > 26) g.position.z -= 110; }
      rain.position.y -= dt * 18; rain.position.z += scroll; if (rain.position.y < -6) rain.position.y += 6; if (rain.position.z > 20) rain.position.z -= 20;
      if (t > next) { f = document.documentElement.dataset.reduceFlash === '1' ? 0.25 : 1; next = t + 2.5 + Math.random() * 4; flash.position.set((Math.random() - 0.5) * 30, -6, -10 - Math.random() * 30); }
      f = Math.max(0, f - dt * 5); flash.intensity = f * f * 900;
      for (const m of mats) m.color.setScalar(0); mats[0].color.set('#8a9ab0').offsetHSL(0, 0, f * 0.25); mats[1].color.set('#5a6a80').offsetHSL(0, 0, f * 0.2); mats[2].color.set('#b8c4d4');
    },
  };
}
