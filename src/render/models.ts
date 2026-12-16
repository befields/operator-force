import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { hullTextures, type Rng } from './textures';

export type Livery = 'p1' | 'p2';

/** RH-9 Fedora strike fighter. Direct port of reference fighter(). Nose points -Z. */
export function fighter(rnd: Rng, livery: Livery = 'p1'): THREE.Group {
  const g = new THREE.Group();
  const tx = livery === 'p1' ? hullTextures(rnd, '#d9dde2', '#b30000') : hullTextures(rnd, '#59636f', '#c9a227');
  const paint = new THREE.MeshPhysicalMaterial({ ...tx, bumpScale: 0.6, metalness: 0.35, roughness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.25 });
  const dark = metal('#1c2129', 0.4);
  const accent = new THREE.MeshPhysicalMaterial({ color: livery === 'p1' ? '#b80000' : '#b8932a', metalness: 0.4, roughness: 0.35, clearcoat: 1 });

  const prof = [[0, -2.2], [0.12, -2.0], [0.26, -1.6], [0.38, -1.0], [0.44, -0.2], [0.46, 0.6], [0.42, 1.3], [0.34, 1.7], [0.3, 1.85]]
    .map(([r, z]) => new THREE.Vector2(r, z));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), paint);
  fus.rotation.x = Math.PI / 2; fus.scale.set(1, 1, 0.72); g.add(fus);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.2), paint); spine.position.set(0, 0.32, 0.4); g.add(spine);

  for (const s of [1, -1]) {
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.2, 20, 1, true), dark);
    intake.rotation.x = Math.PI / 2; intake.position.set(s * 0.46, -0.04, -0.2); g.add(intake);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), accent); lip.position.set(s * 0.46, -0.04, -0.8); g.add(lip);

    const sh = new THREE.Shape(); sh.moveTo(0, -0.4); sh.lineTo(1.95, 0.75); sh.lineTo(2.05, 1.15); sh.lineTo(1.7, 1.2); sh.lineTo(0, 1.35); sh.closePath();
    const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), paint);
    wing.rotation.x = Math.PI / 2; wing.scale.x = s; wing.position.set(s * 0.32, 0.02, 0); g.add(wing);
    const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), glow(s > 0 ? '#22ff66' : '#ff2222', 6));
    tipLight.position.set(s * 2.08, 0.05, 1.15); g.add(tipLight);

    const cs = new THREE.Shape(); cs.moveTo(0, 0); cs.lineTo(0.7, 0.25); cs.lineTo(0.7, 0.4); cs.lineTo(0, 0.42); cs.closePath();
    const can = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), accent);
    can.rotation.x = Math.PI / 2; can.scale.x = s; can.position.set(s * 0.25, 0.08, -1.2); g.add(can);

    const ts = new THREE.Shape(); ts.moveTo(0, 0); ts.lineTo(0.75, 0); ts.lineTo(0.55, 0.75); ts.lineTo(0.3, 0.78); ts.closePath();
    const tail = new THREE.Mesh(new THREE.ExtrudeGeometry(ts, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), paint);
    tail.rotation.y = -Math.PI / 2; tail.position.set(s * 0.36, 0.18, 1.0); tail.rotation.z = s * 0.35; g.add(tail);
    const tstripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.5), accent);
    tstripe.position.set(s * 0.52, 0.55, 1.3); tstripe.rotation.z = s * -0.35; g.add(tstripe);

    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.42, 24, 1, true), metal('#3a3f47', 0.3, { side: THREE.DoubleSide }));
    noz.rotation.x = Math.PI / 2; noz.position.set(s * 0.24, 0, 1.95); g.add(noz);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), glow(livery === 'p1' ? '#6fd8ff' : '#ffc860', 8));
    core.position.set(s * 0.24, 0, 2.12); g.add(core);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.6, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: livery === 'p1' ? '#5fd0ff' : '#ffbe50', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    plume.rotation.x = -Math.PI / 2; plume.position.set(s * 0.24, 0, 2.9); plume.name = 'plume'; g.add(plume);
  }

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: '#0d1a26', metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }));
  canopy.scale.set(0.9, 0.75, 2.6); canopy.position.set(0, 0.28, -0.85); g.add(canopy);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.018, 8, 24, Math.PI), dark); frame.position.set(0, 0.28, -0.6); g.add(frame);
  shadowAll(g);
  return g;
}

/** Operator Pod: armored segmented shell around a glowing core (reference operatorPod). */
export function operatorPod(color: THREE.ColorRepresentation, withLight = true): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 3), glow(color, 5)));
  const shellMat = metal('#9aa3ae', 0.28, { side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16, i * Math.PI / 2 + 0.12, Math.PI / 2 - 0.24, 0.25, Math.PI - 0.5), shellMat));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 12, 64), metal('#3a3f47', 0.3)); ring.rotation.x = Math.PI / 2; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 8, 64), glow(color, 2)); ring2.rotation.set(1.2, 0.3, 0); g.add(ring2);
  if (withLight) g.add(new THREE.PointLight(color, 5, 5, 2));
  shadowAll(g); return g;
}

/** Small escort/helper drone (reference replica). */
export function replica(color: THREE.ColorRepresentation): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), metal('#b8c0ca', 0.25)); body.scale.set(1, 0.6, 1.3); g.add(body);
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), glow(color, 6)); c.position.y = 0.12; g.add(c);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 48), glow(color, 2.5)); halo.rotation.x = Math.PI / 2; g.add(halo);
  shadowAll(g); return g;
}

/** Branching-vein emissive tissue map used by biomechanical enemies and the cavern. */
export function tissueTexture(rnd: Rng): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  g.shadowColor = '#ff5a1a'; g.shadowBlur = 10; g.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, wd: number, depth: number): void => {
    if (depth <= 0 || wd < 0.4) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    const cx = (x + x2) / 2 + (rnd() - 0.5) * len * 0.6, cy = (y + y2) / 2 + (rnd() - 0.5) * len * 0.6;
    g.strokeStyle = `rgba(255,${70 + Math.floor(rnd() * 60)},30,${0.5 + rnd() * 0.4})`; g.lineWidth = wd;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
    branch(x2, y2, a + (rnd() - 0.5) * 0.9, len * 0.8, wd * 0.7, depth - 1);
    if (rnd() > 0.45) branch(x2, y2, a + (rnd() > 0.5 ? 1 : -1) * (0.5 + rnd() * 0.6), len * 0.7, wd * 0.6, depth - 1);
  };
  for (let i = 0; i < 7; i++) branch(rnd() * 512, rnd() * 512, rnd() * 6.28, 60 + rnd() * 40, 3.2, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Biomechanical drone: tissue core, armor plates, glowing eye slit, claws (reference biomech). */
export function biomech(tissue: THREE.Texture, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const flesh = new THREE.MeshPhysicalMaterial({ color: '#2a0c10', roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.2, emissive: '#ffffff', emissiveMap: tissue, emissiveIntensity: 0.9 });
  const armor = metal('#6a7380', 0.28, { clearcoat: 0.6 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), flesh); core.scale.set(1, 0.7, 1.2); g.add(core);
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.56 - i * 0.02, 24, 6, 0, Math.PI * 2, 0, 0.5), armor); p.rotation.x = -0.5 + i * 0.32; p.scale.set(1, 0.7, 1.2); g.add(p); }
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.06), glow('#ff6a10', 7)); eye.position.set(0, 0.02, 0.6); g.add(eye);
  for (const s of [1, -1]) {
    const pts: THREE.Vector3[] = []; for (let k = 0; k < 6; k++) pts.push(new THREE.Vector3(s * (0.4 + k * 0.2), -0.05 - k * 0.05, 0.3 + k * 0.18 + Math.sin(k) * 0.05));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 6), armor));
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), metal('#c9cfd8', 0.2)); claw.position.copy(pts[5]); claw.rotation.x = Math.PI / 2; g.add(claw);
  }
  g.scale.setScalar(scale); shadowAll(g); return g;
}

/** Local-space bounding box of an object, ignoring additive FX meshes (plumes, halos). */
export function solidBounds(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const box = new THREE.Box3(); const tmp = new THREE.Box3();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.name === 'plume') return;
    const mat = m.material as THREE.Material;
    if (mat.blending === THREE.AdditiveBlending) return;
    m.geometry.computeBoundingBox();
    tmp.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    box.union(tmp);
  });
  return box;
}
