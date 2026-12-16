import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { flareTexture } from '../textures';
import { glow, metal } from '../materials';
import type { Env } from './types';

/**
 * Stage 6 "The Core": a void inside an unmanaged AI system. Half-rings of light form a
 * tunnel behind the playfield, glowing lattice planes run along the floor and ceiling,
 * data streams race past in the distance and dark monoliths stand in the haze.
 * Palette: black, signal red, white and cyan (unlike every earlier stage).
 */
export function createCoreEnv(envMap: THREE.Texture, shadowSize = 2048): Env {
  const rnd = makeRng(606);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.45;
  scene.background = new THREE.Color('#020206');
  scene.fog = new THREE.FogExp2('#06030a', 0.03);
  scene.add(new THREE.HemisphereLight('#bcd8ff', '#140208', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(-6, 12, 14); key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -22, right: 22, top: 12, bottom: -12, far: 60 }); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff2a3a', 1.1); rim.position.set(10, -4, -8); scene.add(rim);
  const fill = new THREE.DirectionalLight('#3ad8ff', 0.5); fill.position.set(-10, -6, 6); scene.add(fill);

  const L = 40; const tiles: THREE.Group[] = [];
  const ringCols = ['#ff2a3a', '#f2f4f8', '#3ad8ff'];
  const ringMats = ringCols.map((c, i) => glow(c, i === 1 ? 0.8 : 1.3));
  const ringGeo = new THREE.TorusGeometry(7.5, 0.12, 8, 96);
  const latticeMat = new THREE.LineBasicMaterial({ color: '#1a8aa8', transparent: true, opacity: 0.75 });
  const latticeRed = new THREE.LineBasicMaterial({ color: '#a8142a', transparent: true, opacity: 0.8 });
  const slabMat = metal('#06070c', 0.35, { clearcoat: 0.9 });
  const monoMat = new THREE.MeshPhysicalMaterial({ color: '#05050a', metalness: 0.5, roughness: 0.2, clearcoat: 1 });
  for (let t = 0; t < 4; t++) {
    const g = new THREE.Group();
    // gate rings far back, facing the camera (they frame the play without crossing it)
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(ringGeo, ringMats[(t + i) % 3]); r.position.set(-L / 2 + i * 13 + 6, 0, -16); r.scale.setScalar(0.85 + (i % 2) * 0.2); g.add(r);
      const r2 = new THREE.Mesh(ringGeo, ringMats[(t + i + 1) % 3]); r2.position.copy(r.position); r2.position.z -= 0.6; r2.scale.setScalar(r.scale.x * 0.82); g.add(r2);
    }
    // lattice floor and ceiling
    for (const side of [-1, 1]) {
      const pts: number[] = [], y = side * 6.4;
      for (let z = 1.5; z >= -18; z -= 1.5) pts.push(-L / 2, y, z, L / 2, y, z);
      for (let x = -L / 2; x <= L / 2; x += 1.5) pts.push(x, y, 1.5, x, y, -18);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.add(new THREE.LineSegments(geo, side < 0 ? latticeMat : latticeRed));
      const slab = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, 3.2), slabMat); slab.position.set(0, side * 6.3, 0.2); slab.receiveShadow = true; g.add(slab);
      for (let x = -L / 2 + 1; x < L / 2; x += 4) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.12), glow(rnd() > 0.5 ? '#ff2a3a' : '#3ad8ff', 3)); s.position.set(x, side * 6.13, 1.7); g.add(s); }
    }
    // monoliths in the haze
    for (let i = 0; i < 6; i++) {
      const h = 6 + rnd() * 10; const m = new THREE.Mesh(new THREE.BoxGeometry(1.2 + rnd(), h, 1.2), monoMat);
      m.position.set(-L / 2 + rnd() * L, -7 + h / 2 - rnd() * 4, -10 - rnd() * 10); g.add(m);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, h * 0.8, 0.06), glow(rnd() > 0.3 ? '#ff2a3a' : '#f2f4f8', 1.2)); line.position.copy(m.position); line.position.z += 0.63; g.add(line);
    }
    g.position.x = -L * 1.5 + t * L; scene.add(g); tiles.push(g);
  }
  // data streams: fast streaks far back (parallax)
  const streams: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.5 + rnd() * 3, 0.04, 0.04), glow(ringCols[i % 3], 0.9 + rnd()));
    s.position.set(-20 + rnd() * 40, -5 + rnd() * 10, -9 - rnd() * 8); s.userData.v = 1.6 + rnd() * 1.4; scene.add(s); streams.push(s);
  }
  const flare = flareTexture(); const motes: THREE.Sprite[] = [];
  for (let i = 0; i < 90; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, color: rnd() > 0.6 ? '#6a7aa0' : '#5a8aa0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    const sz = 0.05 + rnd() * 0.1; sp.scale.set(sz, sz, 1); sp.position.set(-20 + rnd() * 40, -6 + rnd() * 12, -8 + rnd() * 10); scene.add(sp); motes.push(sp);
  }
  return {
    scene, bloom: [0.45, 0.45, 0.86],
    update(_dt, scroll) {
      for (const t of tiles) { t.position.x -= scroll; if (t.position.x < -L * 2) t.position.x += 4 * L; }
      for (const s of streams) { s.position.x -= scroll * (s.userData.v as number) * 2.2; if (s.position.x < -22) s.position.x += 44; }
      for (const m of motes) { m.position.x -= scroll * 1.1; if (m.position.x < -21) m.position.x += 42; }
    },
  };
}
