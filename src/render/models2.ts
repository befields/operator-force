import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { canvasTex, type Rng } from './textures';

/**
 * Stage 2 "Data Center Run" families (original designs): unpatched hardware gone rogue.
 * Models face +X at scale 1, about 1 unit across.
 */

/** Server face texture: drive bays and status LEDs (emissive). */
export function serverFace(rnd: Rng, warn = false) {
  return canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#0b0f14'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h - 4; y += 10) {
      g.fillStyle = '#151b23'; g.fillRect(4, y, w - 8, 8);
      for (let x = 8; x < w - 10; x += 9) { const r = rnd(); g.fillStyle = r > 0.85 ? (warn ? '#ff7a1a' : '#ffb040') : r > 0.4 ? '#30ff9a' : '#2a7aff'; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(x, y + 3, 3, 2); }
      g.globalAlpha = 1;
    }
  });
}

/** Stale node: a 1U server sled with thruster fins and a warning eye (small air enemy). */
export function staleNode(rnd: Rng, red = false): THREE.Group {
  const g = new THREE.Group();
  const face = serverFace(rnd, true);
  const shell = new THREE.MeshPhysicalMaterial({ color: red ? '#6a1a1a' : '#4a525e', metalness: 0.85, roughness: 0.3, clearcoat: 0.6 });
  const front = new THREE.MeshStandardMaterial({ color: '#222', map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 1.4, metalness: 0.5, roughness: 0.4 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.6), [shell, front, shell, shell, shell, shell]); g.add(box);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.32), metal('#1a1e25', 0.4)); fin.position.set(-0.1, s * 0.16, 0); fin.rotation.z = s * 0.25; g.add(fin);
  }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow(red ? '#ff2a2a' : '#ff8a1a', 8)); eye.position.set(0.47, 0, 0); g.add(eye);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.18, 10), glow(red ? '#ff4a3a' : '#3ab0ff', 5)); jet.rotation.z = Math.PI / 2; jet.position.x = -0.5; g.add(jet);
  if (red) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 32), glow('#ff3a2a', 3)); ring.rotation.y = Math.PI / 2; g.add(ring); }
  shadowAll(g); return g;
}

/** Legacy mainframe: chunky tower with tape reels and a gun slit (tough air unit). */
export function mainframe(rnd: Rng): THREE.Group {
  const g = new THREE.Group();
  const face = serverFace(rnd, true);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.6), [metal('#3a404a', 0.35), new THREE.MeshStandardMaterial({ color: '#222', map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 1.2 }), metal('#3a404a', 0.35), metal('#3a404a', 0.35), metal('#3a404a', 0.35), metal('#3a404a', 0.35)]);
  g.add(body);
  for (const y of [0.22, -0.12]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), metal('#9aa3ae', 0.25)); reel.rotation.z = Math.PI / 2; reel.position.set(0.37, y, 0.12); g.add(reel); }
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.44), glow('#ff3ad0', 6)); slit.position.set(0.36, -0.34, 0); g.add(slit);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.68), metal('#1a1e25', 0.4)); cap.position.y = 0.49; g.add(cap);
  shadowAll(g); return g;
}

/** Cooling fan hazard: a floor or ceiling housing with spinning blades and an air column. */
export function coolingFan(): { root: THREE.Group; blades: THREE.Group; column: THREE.Mesh } {
  const root = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.22, 32, 1, true), metal('#8a939e', 0.3, { side: THREE.DoubleSide })); root.add(housing);
  const grill = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 40), metal('#c9cfd8', 0.2)); grill.rotation.x = Math.PI / 2; grill.position.y = 0.11; root.add(grill);
  const blades = new THREE.Group(); root.add(blades);
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.16), metal('#5a636e', 0.35)); b.position.x = 0.28; b.rotation.x = 0.4; const h = new THREE.Group(); h.rotation.y = i / 7 * Math.PI * 2; h.add(b); blades.add(h); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16), glow('#7fe0ff', 3)); root.add(hub);
  const colMat = new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 4, 24, 1, true), colMat); column.position.y = 2.1; root.add(column);
  shadowAll(housing); return { root, blades, column };
}

/** Rack turret: floor/ceiling mounted, a server stack with a swivel gun (faces +X, stands on +Y). */
export function rackTurret(rnd: Rng): THREE.Group {
  const g = new THREE.Group(); const face = serverFace(rnd);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.6), [metal('#2b3038', 0.4), metal('#2b3038', 0.4), metal('#2b3038', 0.4), metal('#2b3038', 0.4), new THREE.MeshStandardMaterial({ color: '#222', map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 1.2 }), metal('#2b3038', 0.4)]);
  base.position.y = 0.22; g.add(base);
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.y = 0.55; g.add(gun);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal('#8a939e', 0.3)); gun.add(dome);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 8), metal('#1a1e25', 0.4)); barrel.rotation.z = -Math.PI / 2; barrel.position.set(0.25, 0.06, 0); gun.add(barrel);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glow('#ff7a1a', 6)); tip.position.set(0.48, 0.06, 0); gun.add(tip);
  shadowAll(g); return g;
}

/** Capsule item (Meter kit): orange glass capsule in a ring (shape: pill). */
export function capsuleItem(): THREE.Group {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 8, 20), new THREE.MeshPhysicalMaterial({ color: '#ff8a1a', emissive: '#ff5a00', emissiveIntensity: 1.4, roughness: 0.15, clearcoat: 1, transmission: 0 }));
  c.rotation.z = Math.PI / 2; g.add(c);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 32), metal('#e0e5ea', 0.2)); band.rotation.y = Math.PI / 2; g.add(band);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 6, 40), glow('#ffb040', 3)); g.add(halo);
  shadowAll(g); return g;
}

/** Thermal Runaway mid-boss: an overheating rack cabinet with three vents. */
export function thermalRack(rnd: Rng): { root: THREE.Group; vents: THREE.Mesh[]; heat: THREE.PointLight } {
  const root = new THREE.Group(); const face = serverFace(rnd, true);
  const fm = new THREE.MeshStandardMaterial({ color: '#222', map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 1.1 });
  const shell = metal('#2a2f37', 0.35, { clearcoat: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1.2), [shell, fm, shell, shell, shell, shell]); root.add(body);
  for (const y of [1.36, -1.36]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.35), metal('#5a636e', 0.3)); t.position.y = y; root.add(t); }
  const vents: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.9), glow('#ff5a1a', 1)); v.position.set(-0.72, 0.8 - i * 0.8, 0); root.add(v); vents.push(v);
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.96), metal('#8a939e', 0.3)); louver.name = 'louver'; louver.position.set(-0.76, 0.8 - i * 0.8, 0); v.userData.louver = louver; root.add(louver);
  }
  for (let i = 0; i < 6; i++) { const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.4 + i * 0.05, 0.035, 8, 24, Math.PI), metal('#c08a3a', 0.3)); pipe.position.set(0.5, -1.1 + i * 0.45, 0.62); pipe.rotation.y = Math.PI / 2; root.add(pipe); }
  const heat = new THREE.PointLight('#ff5a1a', 30, 8, 2); heat.position.set(-1.2, 0, 0.6); root.add(heat);
  shadowAll(root); return { root, vents, heat };
}

/** The Drift Engine: a turbine core ringed by six armour plates that drift out of alignment. */
export function driftEngine(rnd: Rng): { root: THREE.Group; core: THREE.Mesh; plates: THREE.Group[]; rotor: THREE.Group; glowMat: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  const glowMat = glow('#4ab0ff', 6);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 4), new THREE.MeshPhysicalMaterial({ color: '#0a1420', emissive: '#2a8aff', emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.6, clearcoat: 1 }));
  root.add(core);
  const rotor = new THREE.Group(); root.add(rotor);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.25, 0.05, 8, 64), i === 1 ? glowMat : metal('#9aa3ae', 0.25)); r.rotation.set(i * 0.6, 0.4 + i * 0.3, 0); rotor.add(r); }
  const plates: THREE.Group[] = [];
  const face = serverFace(rnd, true);
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group(); h.rotation.z = (i / 6) * Math.PI * 2; root.add(h);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 1.4, 24, 1, true, -0.42, 0.84), metal('#4a525e', 0.28, { side: THREE.DoubleSide, clearcoat: 0.7 }));
    p.rotation.x = Math.PI / 2; h.add(p);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: '#111', map: face, emissive: '#fff', emissiveMap: face, emissiveIntensity: 1.3 }));
    strip.position.set(2.5, 0, 0); h.add(strip);
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowMat); bolt.position.set(2.55, 0.55, 0.62); h.add(bolt);
    plates.push(h);
  }
  const frame = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.14, 10, 6), metal('#2a2f37', 0.35)); root.add(frame);
  for (let i = 0; i < 4; i++) { const strut = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.4), metal('#2a2f37', 0.35)); const a = i / 4 * Math.PI * 2 + Math.PI / 4; strut.position.set(Math.cos(a) * 3.6, Math.sin(a) * 3.6, -0.3); strut.rotation.z = a + Math.PI / 2; root.add(strut); }
  shadowAll(root); return { root, core, plates, rotor, glowMat };
}
