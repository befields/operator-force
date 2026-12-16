import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { canvasTex, smokeTexture } from '../textures';
import { glow, metal } from '../materials';
import type { Env } from './types';

/**
 * Stage 5 "Supply Chain Gauntlet": a night container yard and assembly line seen from above.
 * Stacked shipping containers, conveyor belts with moving crates, gantry cranes, sodium lights
 * and green "verified" lamps. Palette: amber and rust with green accents.
 */
export function createFactoryEnv(envMap: THREE.Texture, shadowSize = 2048): Env {
  const rnd = makeRng(505);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.45;
  scene.background = new THREE.Color('#07060a');
  scene.fog = new THREE.FogExp2('#1a1410', 0.024);
  scene.add(new THREE.HemisphereLight('#ffd0a0', '#0a0604', 0.45));
  const key = new THREE.DirectionalLight('#ffd8a8', 2.0); key.position.set(10, 22, -8); key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 }); key.shadow.bias = -0.0004; scene.add(key);
  const ribTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); g.fillStyle = '#555'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h); g.fillStyle = '#ddd'; g.fillRect(4, 4, 18, 8); }, [1, 1]);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const COLORS = ['#8a2a1a', '#1a4a6a', '#2a5a3a', '#6a5a2a', '#4a4a52', '#7a3a10'];
  const contMat = new THREE.MeshStandardMaterial({ map: ribTex, roughness: 0.6, metalness: 0.5 });
  const L = 80; const tiles: THREE.Group[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const belts: THREE.InstancedMesh[] = [];
  const beltMat = metal('#c8902a', 0.5);
  for (let t = 0; t < 2; t++) {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, L), new THREE.MeshStandardMaterial({ color: '#15130f', roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -14, -L / 2); ground.receiveShadow = true; g.add(ground);
    const cont = new THREE.InstancedMesh(box, contMat, 900); let n = 0;
    for (let row = 0; row < L; row += 3.2) for (let x = -40; x <= 40; x += 2.8) {
      if (Math.abs(x) < 4.5 || rnd() < 0.3) continue; const stack = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < stack && n < 900; k++) { m4.compose(v.set(x, -14 + 0.65 + k * 1.3, -row), q, sc.set(2.5, 1.25, 1.2 + rnd() * 1.6)); cont.setMatrixAt(n, m4); cont.setColorAt(n, col.set(COLORS[Math.floor(rnd() * COLORS.length)]).multiplyScalar(0.7 + rnd() * 0.5)); n++; }
    }
    cont.count = n; cont.castShadow = true; cont.receiveShadow = true; g.add(cont);
    // central assembly line: two belts with crates, rails and green verification gates
    for (const bx of [-2.2, 2.2]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, L), metal('#2a2f37', 0.5)); rail.position.set(bx, -13.8, -L / 2); rail.receiveShadow = true; g.add(rail); }
    const crates = new THREE.InstancedMesh(box, beltMat, 60); let c = 0;
    for (let z = 0; z < L; z += 2.6) for (const bx of [-2.2, 2.2]) if (rnd() > 0.35 && c < 60) { m4.compose(v.set(bx, -13.2, -z), q, sc.set(0.9, 0.8, 0.9)); crates.setMatrixAt(c++, m4); }
    crates.count = c; crates.castShadow = true; g.add(crates); belts.push(crates);
    for (let z = 6; z < L; z += 16) {
      const gate = new THREE.Group(); gate.position.set(0, -14, -z);
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), metal('#6a737e', 0.35)); p.position.set(s * 4, 2, 0); gate.add(p); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.35, 0.4), metal('#6a737e', 0.35)); top.position.y = 4; gate.add(top);
      for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.42), glow('#3aff8a', 4)); l.position.set(-3 + i * 1.5, 3.8, 0); gate.add(l); }
      gate.traverse((o) => { o.castShadow = true; }); g.add(gate);
    }
    // gantry cranes and sodium lamps
    for (let z = 10; z < L; z += 26) {
      const cr = new THREE.Group(); cr.position.set((rnd() - 0.5) * 30, -14, -z);
      for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5), metal('#c8902a', 0.5)); leg.position.set(s * 5, 4.5, 0); cr.add(leg); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(11, 0.8, 0.9), metal('#c8902a', 0.5)); beam.position.y = 9; cr.add(beam);
      cr.traverse((o) => { o.castShadow = true; }); g.add(cr);
    }
    for (let z = 4; z < L; z += 9) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), glow('#ffb050', 6)); lamp.position.set((rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 20), -9, -z); g.add(lamp); }
    scene.add(g); tiles.push(g);
  }
  const smoke = smokeTexture(rnd); const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, color: '#6a5a4a', transparent: true, opacity: 0.25, depthWrite: false })); const sz = 6 + rnd() * 8; s.scale.set(sz, sz * 0.5, 1); s.position.set((rnd() - 0.5) * 50, -6 - rnd() * 4, 20 - rnd() * 90); scene.add(s); puffs.push(s); }
  const NEAR = 30; tiles[0].position.z = NEAR; tiles[1].position.z = NEAR - L;
  let beltOff = 0;
  return {
    scene, bloom: [0.55, 0.5, 0.82],
    update(dt, scroll) {
      for (const t of tiles) { t.position.z += scroll; if (t.position.z - L > NEAR) t.position.z -= 2 * L; }
      for (const p of puffs) { p.position.z += scroll * 1.1; if (p.position.z > 26) p.position.z -= 100; }
      beltOff = (beltOff + dt * 1.5) % 2.6; for (const b of belts) b.position.z = -beltOff;
    },
  };
}
