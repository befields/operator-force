import * as THREE from 'three';
import { makeRng } from '../../core/rng';
import { canvasTex, flareTexture } from '../textures';
import { glow, metal } from '../materials';
import type { Env } from './types';

/**
 * Stage 2 "Data Center Run": a long rack corridor. Rack rows form the floor and ceiling,
 * a deep server hall fills the back, cable trays and cold light strips run overhead.
 * Palette: cold blue-white with green/amber status LEDs (clearly unlike the red cavern).
 */
export function createDataCenterEnv(envMap: THREE.Texture, shadowSize = 2048): Env {
  const rnd = makeRng(202);
  const scene = new THREE.Scene();
  scene.environment = envMap; scene.environmentIntensity = 0.5;
  scene.background = new THREE.Color('#02060c');
  scene.fog = new THREE.FogExp2('#081a2c', 0.034);
  scene.add(new THREE.HemisphereLight('#9fc8ff', '#02040a', 0.55));
  const key = new THREE.DirectionalLight('#e8f4ff', 1.5); key.position.set(-8, 14, 12); key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -22, right: 22, top: 12, bottom: -12, far: 60 }); scene.add(key);
  const under = new THREE.DirectionalLight('#3ab0ff', 0.6); under.position.set(4, -10, 8); scene.add(under);

  const ledTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#06090d'; g.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 8) {
      g.fillStyle = '#0e141b'; g.fillRect(2, y, w - 4, 6);
      for (let x = 6; x < w - 6; x += 7) { const r = rnd(); if (r < 0.45) continue; g.fillStyle = r > 0.94 ? '#ffb040' : r > 0.7 ? '#2a7aff' : '#30ff9a'; g.globalAlpha = 0.35 + rnd() * 0.65; g.fillRect(x, y + 2, 2, 2); }
      g.globalAlpha = 1;
    }
  }, [1, 1]);
  const rackMat = new THREE.MeshStandardMaterial({ color: '#1a2028', map: ledTex, emissive: '#ffffff', emissiveMap: ledTex, emissiveIntensity: 1.25, metalness: 0.6, roughness: 0.45 });
  const sideMat = metal('#20262e', 0.5);
  const hallMat = rackMat.clone(); hallMat.emissiveIntensity = 0.42; hallMat.color.set('#0c1016');
  const box = new THREE.BoxGeometry(1, 1, 1);
  const L = 40;
  const tiles: THREE.Group[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let t = 0; t < 4; t++) {
    const g = new THREE.Group();
    const racks = new THREE.InstancedMesh(box, [sideMat, sideMat, sideMat, sideMat, rackMat, sideMat], 420);
    let n = 0;
    const put = (x: number, y: number, z: number, w: number, h: number, d: number) => { m4.compose(v.set(x, y, z), q, sc.set(w, h, d)); racks.setMatrixAt(n++, m4); };
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
      const z = -0.9 - row * 2.6; let x = -L / 2;
      while (x < L / 2 - 1) {
        const w = 1.4 + rnd() * 0.8, h = 1.6 + rnd() * 1.4 + row * 0.6;
        if (rnd() > 0.08) put(x + w / 2, side * (6.55 + h / 2), z, w - 0.08, h, 1.6);
        x += w;
      }
    }
    racks.count = n; racks.castShadow = true; racks.receiveShadow = true; g.add(racks);
    // back hall: tall racks in aisles with gaps, dimmer, fading into fog
    const hall = new THREE.InstancedMesh(box, [sideMat, sideMat, sideMat, sideMat, hallMat, sideMat], 120); const n0 = n; n = 0;
    const putH = (x: number, z: number, h: number) => { m4.compose(v.set(x, -1, z), q, sc.set(1.1, h, 1.4)); hall.setMatrixAt(n++, m4); };
    for (let a = 0; a < 2; a++) { const z = -13 - a * 6; for (let x = -L / 2; x < L / 2; x += 1.2) { if ((Math.floor((x + L) / 1.2) % 7) === 3) { x += 2.4; continue; } putH(x + 0.6, z, 12 + rnd() * 2); } }
    hall.count = n; n = n0; g.add(hall);
    // cable trays and light strips overhead, floor tiles below
    for (const z of [-1.2, -3.6, -6.2]) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 0.7), metal('#8a939e', 0.35)); tray.position.set(0, 6.45, z); g.add(tray);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L, 0.04, 0.08), glow('#cfe8ff', 2.4)); strip.position.set(0, 6.38, z + 0.45); g.add(strip);
    }
    for (let i = 0; i < 10; i++) {
      const x = -L / 2 + 2 + i * 4 + rnd(); const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) pts.push(new THREE.Vector3(x + k * 0.35, 6.4 - Math.sin(k / 6 * Math.PI) * (0.7 + rnd() * 0.5), -2 - (i % 3)));
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 6), metal(i % 3 ? '#1a3a6a' : '#c03a2a', 0.5)); g.add(cable);
    }
    const grate = new THREE.Mesh(new THREE.PlaneGeometry(L, 12), metal('#141a22', 0.6)); grate.rotation.x = -Math.PI / 2; grate.position.set(0, -9.2, -5); g.add(grate);
    g.position.x = -L * 1.5 + t * L; scene.add(g); tiles.push(g);
  }
  // cold air haze and dust
  const flare = flareTexture(); const motes: THREE.Sprite[] = [];
  for (let i = 0; i < 120; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, color: rnd() > 0.8 ? '#9fffd0' : '#7fc8ff', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    const sz = 0.05 + rnd() * 0.1; s.scale.set(sz, sz, 1); s.position.set(-20 + rnd() * 40, -6 + rnd() * 12, -9 + rnd() * 12); scene.add(s); motes.push(s);
  }
  return {
    scene, bloom: [0.5, 0.5, 0.84],
    update(_dt, scroll) {
      for (const t of tiles) { t.position.x -= scroll; if (t.position.x < -L * 2) t.position.x += 4 * L; }
      for (const m of motes) { m.position.x -= scroll * (m.position.z > -4 ? 1.3 : 0.8); if (m.position.x < -21) m.position.x += 42; }
    },
  };
}
