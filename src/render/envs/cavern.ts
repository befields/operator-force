import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { makeNoise } from '../noise';
import { flareTexture, smokeTexture } from '../textures';
import { metal, glow } from '../materials';
import type { Env } from './types';

/**
 * Stage 4 "Inside the Sprawl": displaced fbm tissue walls, ribs, hanging cables
 * (reference scene b). Displacement is made periodic over the tile length, so identical
 * tiles butt together without a seam (no mirroring).
 */
export function createCavernEnv(envMap: THREE.Texture, tissue: THREE.Texture, shadowSize = 2048): Env {
  const rnd = makeRng(23);
  const { fbm } = makeNoise(rnd);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.12;
  scene.background = new THREE.Color('#050204');
  scene.fog = new THREE.FogExp2('#2a0a10', 0.03);
  scene.add(new THREE.HemisphereLight('#ff9a8a', '#1a0204', 0.7));
  const key = new THREE.DirectionalLight('#ffd8c8', 1.6); key.position.set(-10, 12, 14); key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 14, bottom: -14, far: 70 }); scene.add(key);

  const wallMat = new THREE.MeshPhysicalMaterial({ color: '#5a1a1e', roughness: 0.5, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.9 });
  const em = tissue.clone(); em.wrapS = em.wrapT = THREE.RepeatWrapping; em.repeat.set(6, 2); em.needsUpdate = true; wallMat.emissiveMap = em;
  const backMat = wallMat.clone(); const em2 = tissue.clone(); em2.wrapS = em2.wrapT = THREE.RepeatWrapping; em2.repeat.set(5, 3); em2.needsUpdate = true; backMat.emissiveMap = em2;
  const ribMat = metal('#3a3f48', 0.3, { clearcoat: 0.6 });
  const L = 60;

  /** Blend f(x) with f(x - L) across the tile so h(-L/2) === h(L/2): tiles repeat seamlessly. */
  const periodic = (f: (x: number, y: number) => number) => (x: number, y: number) => { const u = (x + L / 2) / L; return f(x, y) * (1 - u) + f(x - L, y) * u; };
  function wallGeo(side: number) {
    const geo = new THREE.PlaneGeometry(L, 14, 200, 50); const pos = geo.attributes.position;
    const h = periodic((x, y) => { const nn = fbm(x * 0.18 + side * 10, y * 0.3); return nn * 4.2 + Math.abs(Math.sin(x * 0.5 + nn * 3)) * 0.8; });
    for (let i = 0; i < pos.count; i++) pos.setZ(i, h(pos.getX(i), pos.getY(i)));
    geo.computeVertexNormals(); return geo;
  }
  const topGeo = wallGeo(1), botGeo = wallGeo(-1);
  const bgeo = new THREE.PlaneGeometry(L, 30, 150, 70); const bp = bgeo.attributes.position;
  const bh = periodic((x, y) => fbm(x * 0.12, y * 0.18) * 5);
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bh(bp.getX(i), bp.getY(i)));
  bgeo.computeVertexNormals();

  const tiles: THREE.Group[] = [];
  for (let t = 0; t < 4; t++) {
    const g = new THREE.Group();
    const inner = new THREE.Group(); g.add(inner);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(side > 0 ? topGeo : botGeo, wallMat);
      m.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(0, side * 8.6, -2); m.receiveShadow = true; inner.add(m);
    }
    const back = new THREE.Mesh(bgeo, backMat); back.position.set(0, 0, -14); inner.add(back);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.28, 10, 48, Math.PI * 0.9), ribMat);
      rib.position.set(-L / 2 + 5 + i * 10, 0, -10); rib.rotation.set(0, Math.PI / 2 + 0.2, Math.PI * 0.05); inner.add(rib);
    }
    for (let i = 0; i < 12; i++) {
      const x = -L / 2 + 2 + i * 4.8 + rnd(); const side = rnd() < 0.4 ? -1 : 1; const len = 2.5 + rnd() * 3; const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(x + Math.sin(k * 0.7 + i) * 0.35, side * (7.5 - (k / 8) * len), -2.5 + Math.cos(k + i) * 0.3));
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.13, 8), ribMat); cable.castShadow = true; inner.add(cable);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glow('#8a2a18', 1.2)); tip.scale.set(0.8, 1.7, 0.8); tip.position.copy(pts[8]); inner.add(tip);
    }
    g.position.x = -L * 1.5 + t * L;
    scene.add(g); tiles.push(g);
  }
  // floating spores and haze
  const flare = flareTexture(), smoke = smokeTexture(rnd);
  const motes: THREE.Sprite[] = [];
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, color: rnd() > 0.7 ? '#8a6a72' : '#6a4a5a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    const sz = 0.06 + rnd() * 0.15; s.scale.set(sz, sz, 1); s.position.set(-20 + rnd() * 40, -6 + rnd() * 12, -8 + rnd() * 12); scene.add(s); motes.push(s);
  }
  for (let i = 0; i < 24; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, color: '#5a2a3a', transparent: true, opacity: 0.25, depthWrite: false }));
    const sz = 4 + rnd() * 6; s.scale.set(sz, sz, 1); s.position.set(-20 + rnd() * 40, -5 + rnd() * 10, -9 + rnd() * 5); scene.add(s); motes.push(s);
  }
  return {
    scene, bloom: [0.5, 0.55, 0.84],
    update(_dt, scroll) {
      for (const t of tiles) { t.position.x -= scroll; if (t.position.x < -L * 2) t.position.x += 4 * L; }
      for (const m of motes) { m.position.x -= scroll * (m.position.z > -4 ? 1.2 : 0.7); if (m.position.x < -21) m.position.x += 42; }
    },
  };
}
