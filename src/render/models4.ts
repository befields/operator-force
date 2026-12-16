import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { canvasTex, type Rng } from './textures';
import { makeNoise } from './noise';

/**
 * Stage 4 "Inside the Sprawl" families (original designs): legacy VM sprawl grown
 * into biomechanical tissue. Unless noted, models face +X at scale 1, ~1 unit across.
 */

const capsuleLabel = (bg: string, fg: string, glyph: string) => canvasTex(128, 64, (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = '900 42px Red Hat Display, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(glyph, w / 4, h / 2 + 2); c.fillText(glyph, w * 3 / 4, h / 2 + 2);
});

/** Pickup capsule with a letter band (shape: capsule; colour and letter differ per item). */
function capsule(bg: string, emissive: string, glyph: string, ring = '#e0e5ea'): THREE.Group {
  const g = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 8, 20), new THREE.MeshPhysicalMaterial({ map: capsuleLabel(bg, '#ffffff', glyph), emissive, emissiveIntensity: 0.7, clearcoat: 1, roughness: 0.22 }));
  cap.rotation.z = Math.PI / 2; g.add(cap);
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 32), metal(ring, 0.2)); r.rotation.y = Math.PI / 2; g.add(r);
  shadowAll(g); return g;
}
/** Crystal: faceted gem inside a cage ring (shape: diamond). */
export function crystalItem(color: string): THREE.Group {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.08, metalness: 0.1, clearcoat: 1, flatShading: true }));
  gem.scale.set(0.8, 1.25, 0.8); g.add(gem);
  // colour-independent shape code: red = triangle cage, blue = square cage, gold = round cage
  const sides = color === '#ff3a2a' ? 3 : color === '#3a9aff' ? 4 : 32;
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, sides), metal('#d8dde3', 0.2)); if (sides === 4) cage.rotation.z = Math.PI / 4; if (sides === 3) cage.rotation.z = Math.PI / 2; g.add(cage);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 6, 40), glow(color, 3)); halo.rotation.x = Math.PI / 2; g.add(halo);
  shadowAll(g); return g;
}
export const bitItem = () => capsule('#0a6f8a', '#1ab0d0', 'S');
export const missileItem = () => capsule('#2a3a8a', '#3a6aff', 'M');
export const speedItem = () => capsule('#1a7a3a', '#20c060', 'Q');

/** Sprawl drone: small biomech swimmer with armour fins and a hot eye (faces +X). */
export function sprawlDrone(tissue: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const flesh = new THREE.MeshPhysicalMaterial({ color: '#2a0c10', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2, emissive: '#ffffff', emissiveMap: tissue, emissiveIntensity: 1.0 });
  const armor = metal('#5f6873', 0.28, { clearcoat: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), flesh); body.scale.set(1.35, 0.7, 0.8); g.add(body);
  for (let i = 0; i < 3; i++) { const fin = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 6, 0, Math.PI * 2, 0, 0.55), armor); fin.rotation.z = Math.PI / 2 + (i - 1) * 0.45; fin.scale.set(0.8, 1.3, 0.85); fin.position.x = -0.1 - i * 0.08; g.add(fin); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), glow('#ff6a10', 7)); eye.position.set(0.5, 0.02, 0); g.add(eye);
  for (const s of [1, -1]) {
    const pts: THREE.Vector3[] = []; for (let k = 0; k < 5; k++) pts.push(new THREE.Vector3(-0.3 - k * 0.16, s * (0.18 + k * 0.08), Math.sin(k) * 0.05));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.035, 6), armor));
  }
  shadowAll(g); return g;
}

/** Zombie VM: an old rack server overgrown with tissue, status LEDs still blinking (faces +X). */
export function zombieVm(tissue: THREE.Texture, rnd: Rng): THREE.Group {
  const g = new THREE.Group();
  const face = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = '#1b1e24'; c.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 12) { c.fillStyle = '#2c3139'; c.fillRect(6, y, w - 12, 7); }
    for (let i = 0; i < 10; i++) { c.fillStyle = rnd() > 0.5 ? '#ff3a1a' : '#ffb020'; c.fillRect(10 + i * 11, 8 + Math.floor(rnd() * 4) * 12, 4, 3); }
  });
  const shell = metal('#3a3f48', 0.35, { clearcoat: 0.3 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.7), [new THREE.MeshStandardMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.6, roughness: 0.5 }), shell, shell, shell, shell, shell]);
  g.add(box);
  const flesh = new THREE.MeshPhysicalMaterial({ color: '#4a1218', roughness: 0.35, clearcoat: 1, emissive: '#ffffff', emissiveMap: tissue, emissiveIntensity: 1.1 });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + rnd() * 0.12, 12, 10), flesh); b.position.set(-0.45 + rnd() * 0.9, (rnd() > 0.5 ? 1 : -1) * 0.3, -0.35 + rnd() * 0.7); g.add(b); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), glow('#ff4a10', 6)); eye.position.set(0.52, 0, 0); g.add(eye);
  shadowAll(g); return g;
}

/** Snapshot crawler: armoured dome on four legs with a swivel gun; walks floor or ceiling (up = +Y). */
export function snapshotCrawler(): { root: THREE.Group; gun: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const armor = metal('#59626e', 0.3, { clearcoat: 0.5 }), dark = metal('#262a31', 0.4);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), armor); dome.scale.set(1.2, 0.7, 0.9); dome.position.y = 0.12; root.add(dome);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 8, 32), glow('#ff5a1a', 3)); band.rotation.x = Math.PI / 2; band.position.y = 0.13; band.scale.set(1.2, 0.9, 1); root.add(band);
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.y = 0.34; root.add(gun);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 10), dark); barrel.rotation.z = Math.PI / 2; barrel.position.x = 0.22; gun.add(barrel);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glow('#ff7a2a', 5)); muzzle.position.x = 0.48; gun.add(muzzle);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[0.35, 0.3], [-0.35, 0.3], [0.35, -0.3], [-0.35, -0.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.36, 6), dark); leg.position.set(x, -0.04, z); leg.rotation.z = -Math.sign(x) * 0.5; root.add(leg); legs.push(leg);
  }
  shadowAll(root); return { root, gun, legs };
}

/** Patch Courier: friendly-looking walking supply drone carrying a glowing parcel (up = +Y). */
export function patchCourier(): { root: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const hull = metal('#c9ced6', 0.25, { clearcoat: 0.8 }), dark = metal('#2c3038', 0.4);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 6, 16), hull); body.rotation.z = Math.PI / 2; body.position.y = 0.3; root.add(body);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.3), new THREE.MeshPhysicalMaterial({ color: '#ff9a2a', emissive: '#ff6a00', emissiveIntensity: 1.2, clearcoat: 1, roughness: 0.2 })); parcel.position.y = 0.56; root.add(parcel);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24), metal('#eef1f4', 0.2)); strap.position.y = 0.56; strap.rotation.y = Math.PI / 2; root.add(strap);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.26), glow('#7fe0ff', 4)); visor.position.set(0.44, 0.32, 0); root.add(visor);
  const legs: THREE.Mesh[] = [];
  for (const x of [0.22, -0.22]) for (const z of [0.16, -0.16]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), dark); leg.position.set(x, 0.05, z); root.add(leg); legs.push(leg); }
  shadowAll(root); return { root, legs };
}

/**
 * Boss "The Tangle": a tissue heart in an armoured rib cage with one eye (reference scene b).
 * Returns handles for the breakable armour plates, the eyelid shutters and the eye.
 * Faces -X (toward the player) once placed with rotation.y = -0.35 by the caller.
 */
export function tangle(tissue: THREE.Texture, rnd: Rng): {
  root: THREE.Group; heart: THREE.Mesh; plates: THREE.Mesh[]; lids: THREE.Mesh[]; eye: THREE.Mesh; pupil: THREE.Mesh; ribs: THREE.Group; tendrils: THREE.Mesh[]; light: THREE.PointLight;
} {
  const { fbm } = makeNoise(rnd);
  const root = new THREE.Group();
  const heartGeo = new THREE.SphereGeometry(2.4, 56, 40); const hp = heartGeo.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < hp.count; i++) { v.set(hp.getX(i), hp.getY(i), hp.getZ(i)); const nn = fbm(v.x * 0.9 + 3, v.y * 0.9 + v.z * 0.7); v.multiplyScalar(1 + (nn - 0.5) * 0.35); hp.setXYZ(i, v.x, v.y, v.z); }
  heartGeo.computeVertexNormals();
  const heartMat = new THREE.MeshPhysicalMaterial({ color: '#7a1a20', roughness: 0.35, clearcoat: 1, emissive: '#ffffff', emissiveMap: tissue, emissiveIntensity: 2.2 });
  const heart = new THREE.Mesh(heartGeo, heartMat); root.add(heart);
  const plateMat = metal('#4a1a1c', 0.38, { clearcoat: 0.6, emissive: new THREE.Color('#3a0804'), side: THREE.DoubleSide });
  const plates: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(2.75, 40, 12, 1.4 + i * 1.1, 0.75, 0.3, 2.4), plateMat.clone()); root.add(p); plates.push(p); }
  const ribMat = metal('#3a3f48', 0.3, { clearcoat: 0.6 });
  const ribs = new THREE.Group(); root.add(ribs);
  for (let i = 0; i < 6; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.16, 10, 40, Math.PI * 1.1), ribMat); rib.rotation.set(0, i * 0.5, Math.PI * 0.95); ribs.add(rib); }
  // the eye sits on the side facing the player (-X in local space)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.9, 36, 28), new THREE.MeshPhysicalMaterial({ color: '#ffb070', emissive: '#ff3a0a', emissiveIntensity: 4, roughness: 0.1, clearcoat: 1 })); eye.position.set(-2.1, 0.2, 0.6); root.add(eye);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: '#050000' })); pupil.scale.set(0.35, 1.1, 0.6); pupil.position.set(-2.85, 0.2, 0.75); root.add(pupil);
  // eyelid shutters: two armoured half-shells that close over the eye
  const lids: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const lid = new THREE.Mesh(new THREE.SphereGeometry(1.08, 28, 14, 0, Math.PI, 0, Math.PI / 2), metal('#3a404a', 0.28, { clearcoat: 0.7, side: THREE.DoubleSide }));
    lid.position.copy(eye.position); lid.rotation.set(s > 0 ? 0 : Math.PI, -Math.PI / 2, 0); root.add(lid); lids.push(lid);
  }
  // hanging tendril cables with glowing tips
  const tendrils: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(Math.cos(a) * (2.6 + k * 0.35) - k * 0.15, Math.sin(a) * (2.6 + k * 0.35) + Math.sin(k * 0.9 + i) * 0.3, Math.cos(k + i) * 0.4));
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.12, 8), ribMat); root.add(t); tendrils.push(t);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glow('#b8341a', 1.6)); tip.scale.set(0.8, 1.7, 0.8); tip.position.copy(pts[8]); t.add(tip);
  }
  const light = new THREE.PointLight('#ff4a1a', 50, 12, 2); light.position.set(-3.1, 0.5, 2.5); root.add(light);
  shadowAll(root);
  return { root, heart, plates, lids, eye, pupil, ribs, tendrils, light };
}
