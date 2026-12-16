import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { canvasTex, type Rng } from './textures';

/**
 * Stage 1 "Edge Skies" families (original designs): hijacked edge hardware.
 * All models face -Z (toward the top of a vertical playfield) at scale 1, ~1 unit across.
 */

/** Drift drone: compact quad-rotor edge device with a hijacked red sensor eye. */
export function driftDrone(): THREE.Group {
  const g = new THREE.Group();
  const shell = metal('#3a414c', 0.32, { clearcoat: 0.6 });
  const dark = metal('#15191f', 0.5);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 12), shell); body.scale.set(1, 0.45, 1.1); g.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#0d1218', roughness: 0.08, metalness: 0.3, clearcoat: 1, emissive: '#ff2a10', emissiveIntensity: 0.12 })); cap.position.y = 0.1; g.add(cap);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), glow('#ff4a10', 7)); eye.position.set(0, 0.02, -0.34); g.add(eye);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.07), dark); arm.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32); arm.rotation.y = -a; g.add(arm);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), shell); pod.position.set(Math.cos(a) * 0.52, 0.02, Math.sin(a) * 0.52); g.add(pod);
    const rotor = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: '#9fb0c4', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    rotor.rotation.x = -Math.PI / 2; rotor.position.set(Math.cos(a) * 0.52, 0.09, Math.sin(a) * 0.52); g.add(rotor);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), glow(i < 2 ? '#ff3a20' : '#ffb040', 6)); tip.position.set(Math.cos(a) * 0.52, 0.06, Math.sin(a) * 0.52); g.add(tip);
  }
  shadowAll(g); return g;
}

/** Relay gunship: swept delta with a pylon-like antenna spine. Mid-weight shooter. */
export function relayGunship(): THREE.Group {
  const g = new THREE.Group();
  const hull = metal('#4a525e', 0.3, { clearcoat: 0.5 });
  const dark = metal('#1a1e25', 0.45);
  const sh = new THREE.Shape(); sh.moveTo(0, -0.55); sh.lineTo(0.55, 0.35); sh.lineTo(0.2, 0.25); sh.lineTo(0, 0.45); sh.lineTo(-0.2, 0.25); sh.lineTo(-0.55, 0.35); sh.closePath();
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), hull);
  wing.rotation.x = Math.PI / 2; wing.rotation.z = Math.PI; g.add(wing);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.8), dark); spine.position.y = 0.08; g.add(spine);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.35, 6), metal('#c0c8d2', 0.25)); mast.position.set(0, 0.3, 0.1); g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glow('#ff2a2a', 8)); beacon.position.set(0, 0.48, 0.1); g.add(beacon);
  for (const s of [-1, 1]) {
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), dark); gun.rotation.x = Math.PI / 2; gun.position.set(s * 0.22, 0.02, 0.5); g.add(gun);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glow('#ff7a1a', 5)); muzzle.position.set(s * 0.22, 0.02, 0.66); g.add(muzzle);
  }
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.05), glow('#ff5a1a', 6)); vent.position.set(0, 0.05, -0.42); g.add(vent);
  g.rotation.y = Math.PI; // nose toward the player (+Z)
  const out = new THREE.Group(); out.add(g); shadowAll(out); return out;
}

/** Relay platform: floating comms hub on a hex deck, antenna mast, dish; drops gold when destroyed. */
export function relayPlatform(): THREE.Group {
  const g = new THREE.Group();
  const deckM = metal('#2b3038', 0.4, { clearcoat: 0.3 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.16, 6), deckM); g.add(deck);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 6, 6), glow('#ff6a20', 2.5)); rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI / 6; rim.position.y = 0.08; g.add(rim);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.9, 8), metal('#8a939e', 0.3)); mast.position.y = 0.5; g.add(mast);
  for (let i = 0; i < 3; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4 - i * 0.1, 0.02, 0.02), metal('#8a939e', 0.3)); bar.position.y = 0.4 + i * 0.2; g.add(bar); }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glow('#ff2a2a', 8)); tip.position.y = 0.98; g.add(tip);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, 0.9), metal('#c9cfd8', 0.25, { side: THREE.DoubleSide })); dish.position.set(0.32, 0.25, 0.1); dish.rotation.set(-0.9, 0.6, 0); g.add(dish);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), metal('#3a404a', 0.35)); box.position.set(Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42); g.add(box); }
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), glow('#ff4a1a', 3)); core.position.y = 0.1; g.add(core);
  shadowAll(g); return g;
}

/** Pickup: P item. Red capsule with a white ring and a "P" glyph decal (shape: capsule). */
export function pItem(rnd: Rng): THREE.Group {
  void rnd;
  const g = new THREE.Group();
  const tex = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#c40000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '900 46px Red Hat Display, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', w / 4, h / 2 + 2); c.fillText('P', w * 3 / 4, h / 2 + 2); });
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 8, 20), new THREE.MeshPhysicalMaterial({ map: tex, emissive: '#ff2010', emissiveIntensity: 0.55, clearcoat: 1, roughness: 0.25 }));
  cap.rotation.z = Math.PI / 2; g.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 32), metal('#f0f3f6', 0.2)); ring.rotation.y = Math.PI / 2; g.add(ring);
  shadowAll(g); return g;
}

/** Pickup: Playbook Strike (B). Flat card with glowing ruled lines (shape: square card). */
export function bItem(): THREE.Group {
  const g = new THREE.Group();
  const tex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#ee0000'; c.fillRect(0, 0, w, 26);
    c.fillStyle = '#1a1a1a'; for (let i = 0; i < 5; i++) c.fillRect(16, 40 + i * 16, 96 - (i % 2) * 30, 6);
    c.fillStyle = '#ffffff'; c.font = '900 22px Red Hat Display, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', w / 2, 14);
  });
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), [metal('#ddd', 0.4), metal('#ddd', 0.4), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55 }), metal('#ddd', 0.4), metal('#ddd', 0.4), metal('#ddd', 0.4)]);
  g.add(card);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 6, 4), glow('#ff3a2a', 3)); edge.rotation.set(Math.PI / 2, 0, Math.PI / 4); g.add(edge);
  shadowAll(g); return g;
}

/** Pickup: gold bar (shape: trapezoid ingot). */
export function goldBar(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.17, 0.24, 0.14, 4, 1); geo.rotateY(Math.PI / 4); geo.scale(1.5, 1, 0.8);
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#ffcc3a', metalness: 1, roughness: 0.18, emissive: '#7a4a00', emissiveIntensity: 0.9, clearcoat: 1 }));
  g.add(m); shadowAll(g); return g;
}

/** Mid-boss "Signal Jammer": a rotating ring station with two satellite relay nodes that project its shield. */
export function signalJammer(): { root: THREE.Group; ring: THREE.Group; shield: THREE.Mesh; core: THREE.Mesh } {
  const root = new THREE.Group();
  const hull = metal('#30363f', 0.35, { clearcoat: 0.4 });
  const ring = new THREE.Group(); root.add(ring);
  const torus = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.28, 16, 48), hull); torus.rotation.x = Math.PI / 2; ring.add(torus);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.7), metal('#4a515c', 0.3)); blk.position.set(Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5); blk.rotation.y = -a; ring.add(blk);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), glow(i % 2 ? '#ff4a1a' : '#ff2a6a', 6)); light.position.set(Math.cos(a) * 1.82, 0.1, Math.sin(a) * 1.82); light.rotation.y = -a; ring.add(light);
  }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const sp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.14), hull); sp.position.set(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75); sp.rotation.y = -a; ring.add(sp); }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), new THREE.MeshPhysicalMaterial({ color: '#3a0a12', roughness: 0.2, clearcoat: 1, emissive: '#ff3010', emissiveIntensity: 1.6 }));
  core.position.y = 0.2; root.add(core);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 16), new THREE.MeshBasicMaterial({ color: '#ff3a6a', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
  shield.position.y = 0.2; root.add(shield);
  shadowAll(root);
  return { root, ring, shield, core };
}

/**
 * Boss "Rogue Relay": an armored comms tower platform (octagon deck, fins, turrets,
 * a lattice mast) around an exposed red core dome. Parts are returned separately so
 * the game can animate and destroy them.
 */
export function rogueRelay(tissue: THREE.Texture): {
  root: THREE.Group; turrets: THREE.Group[]; plates: THREE.Mesh[]; core: THREE.Mesh; slit: THREE.Mesh; mast: THREE.Group; light: THREE.PointLight;
} {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 1.0, 8), metal('#2a2f38', 0.35, { clearcoat: 0.4 })));
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.4, 8), metal('#3a404a', 0.3)); deck.position.y = 0.6; root.add(deck);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 30), new THREE.MeshPhysicalMaterial({ color: '#3a0a12', roughness: 0.3, clearcoat: 1, emissive: '#ffffff', emissiveMap: tissue, emissiveIntensity: 1.3 }));
  core.position.y = 1.2; core.scale.set(1.2, 0.8, 1.2); root.add(core);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.8, 1.3), metal('#4a515c', 0.3)); fin.position.set(Math.cos(a) * 2.9, 0.2, Math.sin(a) * 2.9); fin.rotation.y = -a; root.add(fin); }
  const turrets: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4; const t = new THREE.Group();
    t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.5, 12), metal('#5a626e', 0.3)));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), metal('#1c2129', 0.4)); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.12, 0.35); t.add(barrel);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glow('#ff7a1a', 6)); eye.position.set(0, 0.25, 0.1); t.add(eye);
    t.position.set(Math.cos(a) * 1.9, 0.95, Math.sin(a) * 1.9); root.add(t); turrets.push(t);
  }
  // armor plates that close over the core (phase 2: AI Beam only)
  const plates: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(1.32, 32, 12, i * Math.PI / 2 + 0.06, Math.PI / 2 - 0.12, 0, Math.PI / 2), metal('#6a7380', 0.25, { clearcoat: 0.8, side: THREE.DoubleSide }));
    p.position.y = 1.15; p.scale.set(1.05, 0.8, 1.05); root.add(p); plates.push(p);
  }
  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.1), glow('#ff5a10', 8)); slit.position.set(0, 1.25, 0.98); root.add(slit);
  const mast = new THREE.Group();
  const lat = metal('#7a838e', 0.3);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 2.2, 6), lat); leg.position.set(Math.cos(a) * 0.22, 1.1, Math.sin(a) * 0.22); leg.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08); mast.add(leg); }
  for (let k = 0; k < 5; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.22 - k * 0.025, 0.015, 4, 4), lat); r.rotation.x = Math.PI / 2; r.position.y = 0.3 + k * 0.4; mast.add(r); }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glow('#ff2020', 9)); beacon.position.y = 2.25; mast.add(beacon);
  mast.position.set(0, 1.6, -1.4); root.add(mast);
  const light = new THREE.PointLight('#ff4a1a', 25, 9, 2); light.position.set(0, 1.6, 1.2); root.add(light);
  shadowAll(root);
  return { root, turrets, plates, core, slit, mast, light };
}
