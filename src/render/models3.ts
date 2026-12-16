import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { canvasTex, type Rng } from './textures';
import { makeNoise } from './noise';

/** Stage 3 "Cloud Storm" families (original designs). Vertical: models face -Z (up the screen) at scale 1. */

/** Rogue cluster fighter: forward-swept jet; red livery marks a POW squadron. */
export function stormJet(red: boolean): THREE.Group {
  const g = new THREE.Group();
  const hull = metal(red ? '#a01a1a' : '#5a6270', 0.3, { clearcoat: 0.7 });
  const sh = new THREE.Shape(); sh.moveTo(0, -0.5); sh.lineTo(0.12, -0.1); sh.lineTo(0.5, 0.15); sh.lineTo(0.48, 0.28); sh.lineTo(0.1, 0.2); sh.lineTo(0, 0.42); sh.lineTo(-0.1, 0.2); sh.lineTo(-0.48, 0.28); sh.lineTo(-0.5, 0.15); sh.lineTo(-0.12, -0.1); sh.closePath();
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), hull);
  wing.rotation.x = -Math.PI / 2; g.add(wing);
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#0a1018', roughness: 0.05, clearcoat: 1, emissive: red ? '#ff2a10' : '#2a8aff', emissiveIntensity: 0.4 }));
  can.scale.set(1, 0.7, 2); can.position.set(0, 0.07, 0.12); g.add(can);
  for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), glow(red ? '#ff3a2a' : '#7fe0ff', 6)); tip.position.set(s * 0.49, 0.04, -0.22); g.add(tip); }
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 10), glow(red ? '#ff6a2a' : '#5ab8ff', 5)); jet.rotation.x = Math.PI / 2; jet.position.z = -0.44; g.add(jet);
  const o = new THREE.Group(); o.add(g); shadowAll(o); return o;
}

/** Storm pod: a floating cloud-wrapped orb with a lightning core (tough air unit). */
export function stormPod(rnd: Rng): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), glow('#b07aff', 5)); g.add(core);
  const shell = metal('#4a5260', 0.35, { clearcoat: 0.5 });
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.34 + i * 0.04, 0.035, 8, 32), shell); r.rotation.set(rnd() * 3, rnd() * 3, 0); g.add(r); }
  const puffMat = new THREE.MeshStandardMaterial({ color: '#c8d0e0', roughness: 1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.15 + rnd() * 0.1, 12, 8), puffMat); const a = i / 6 * Math.PI * 2; p.position.set(Math.cos(a) * 0.42, -0.05, Math.sin(a) * 0.42); g.add(p); }
  shadowAll(g); return g;
}

/** Island turret: a small floating cluster platform with a gun (structure; drops gold). */
export function islandTurret(): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 7), new THREE.MeshStandardMaterial({ color: '#3a3f4a', roughness: 0.9, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -0.35; g.add(rock);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.55, 0.1, 7), metal('#5a636e', 0.35)); g.add(deck);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const t = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3 + i * 0.1, 0.14), metal('#2a2f37', 0.4)); t.position.set(Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.35); g.add(t);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.15), glow('#ee0000', 4)); l.position.set(Math.cos(a) * 0.35, 0.37 + i * 0.05, Math.sin(a) * 0.35); g.add(l); }
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), metal('#1a1e25', 0.4)); gun.position.set(0, 0.18, 0.15); gun.rotation.x = Math.PI / 2; g.add(gun);
  shadowAll(g); return g;
}

/** POW item variants: 0 POW, 1 Shotgun, 2 3-Way, 3 Auto, 4 Shell, 5 Uptime Tank (shape: hex token with a label). */
const POW_STYLE: [string, string, string][] = [['#c01a1a', '#ff3a2a', 'POW'], ['#b08a10', '#ffc23a', 'SG'], ['#1a5aa0', '#3a9aff', '3W'], ['#a04a10', '#ff8a2a', 'AU'], ['#3a7a1a', '#8aff4a', 'SH'], ['#d0d6de', '#ffffff', 'UP']];
export function powItem(variant: number): THREE.Group {
  const [bg, em, txt] = POW_STYLE[variant] ?? POW_STYLE[0];
  const tex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = variant === 5 ? '#1a1a1a' : '#fff'; c.font = `900 ${txt.length > 2 ? 44 : 60}px Red Hat Display, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 + 3); });
  const g = new THREE.Group();
  const face = new THREE.MeshPhysicalMaterial({ map: tex, emissive: em, emissiveIntensity: 0.35, emissiveMap: tex, roughness: 0.3, clearcoat: 1 });
  const edge = metal('#d8dde3', 0.2);
  const token = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 6), [edge, face, face]); token.rotation.x = Math.PI / 2; g.add(token);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 6, 6), glow(em, 3)); g.add(halo);
  shadowAll(g); return g;
}
/** Side Fighters item (ACM): twin-chevron token. */
export function sideItem(): THREE.Group {
  const g = powItem(2); const s = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.03, 6, 32), glow('#9fe8ff', 4)); g.add(s); return g;
}

/** Cloud cell for Split Brain and Storm Cell: displaced cloud mass with a glowing eye. */
export function cloudCell(rnd: Rng, color: string, size = 1): { root: THREE.Group; eye: THREE.Mesh; shell: THREE.Mesh; ring: THREE.Mesh } {
  const { fbm } = makeNoise(rnd);
  const root = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(size, 5); const pos = geo.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const n = fbm(v.x * 1.6 + 3, v.y * 1.6 + v.z * 1.3); v.multiplyScalar(1 + n * 0.35); pos.setXYZ(i, v.x, v.y * 0.8, v.z); }
  geo.computeVertexNormals();
  const shell = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#5a6478', roughness: 0.85, metalness: 0, emissive: color, emissiveIntensity: 0.18, sheen: 1, sheenColor: new THREE.Color('#c8d8ff') }));
  root.add(shell);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(size * 0.38, 24, 16), glow(color, 6)); eye.position.set(0, size * 0.2, size * 0.75); root.add(eye);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 1.25, size * 0.04, 8, 64), glow(color, 3)); ring.rotation.x = Math.PI / 2; root.add(ring);
  shadowAll(root); return { root, eye, shell, ring };
}
