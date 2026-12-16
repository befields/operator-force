import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { fighter } from './models';
import type { Rng } from './textures';

/**
 * Stage 6 "The Core" families (original designs): unmanaged AI running in the dark.
 * Palette: obsidian black, signal red, white and cyan. Models face +X at scale 1.
 */
const obsidian = () => new THREE.MeshPhysicalMaterial({ color: '#07070b', metalness: 0.6, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });

/** Shadow orb: a black glass sphere with a red equator and a cyan eye. */
export function shadowOrb(red = false): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), obsidian()));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 32), glow(red ? '#ff2a2a' : '#ff3a5a', red ? 6 : 3.5)); ring.rotation.y = Math.PI / 2; g.add(ring);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), glow(red ? '#ffd0d0' : '#5ae8ff', 5)); eye.position.x = 0.36; g.add(eye);
  for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), metal('#22242c', 0.3)); fin.position.set(-0.3, s * 0.36, 0); fin.rotation.z = s * 2.2; g.add(fin); }
  shadowAll(g); return g;
}

/** Swarm shard: a small faceted fragment with glowing edges. */
export function swarmShard(): THREE.Group {
  const g = new THREE.Group(); const geo = new THREE.OctahedronGeometry(0.32);
  const body = new THREE.Mesh(geo, obsidian()); body.scale.set(1.5, 0.6, 0.8); g.add(body);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#ff4a5a' })); edges.scale.copy(body.scale); g.add(edges);
  return g;
}

/** Rogue agent: an angular interceptor with a white spine and red intakes. */
export function rogueAgent(): THREE.Group {
  const g = new THREE.Group(); const hull = obsidian(); const trim = metal('#d8dde4', 0.3);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 6), hull); body.rotation.z = -Math.PI / 2; g.add(body);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.08), trim); spine.position.set(-0.05, 0.2, 0); g.add(spine);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), hull); wing.position.set(-0.25, 0, s * 0.42); wing.rotation.y = s * 0.5; g.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), glow('#ff2a3a', 5)); tip.position.set(-0.45, 0, s * 0.74); g.add(tip);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 10), glow('#ff3a2a', 4)); intake.rotation.z = Math.PI / 2; intake.position.set(-0.72, 0, s * 0.14); g.add(intake);
  }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow('#5ae8ff', 6)); eye.position.set(0.45, 0.1, 0); g.add(eye);
  shadowAll(g); return g;
}

/** Shadow Model mid-boss: a dark copy of the player's fighter plus four mirror nodes. Faces -X (toward the player). */
export function shadowModel(rnd: Rng): { root: THREE.Group; ship: THREE.Group; nodes: THREE.Mesh[]; aura: THREE.PointLight } {
  const root = new THREE.Group();
  const ship = fighter(rnd, 'p1');
  ship.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    const hot = !!src.emissive && src.emissive.getHex() !== 0 && !src.emissiveMap && src.emissiveIntensity > 0.5; // engines, lights
    m.material = new THREE.MeshPhysicalMaterial({ color: '#0b0b12', metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: hot ? '#ff1a3a' : '#000000', emissiveIntensity: hot ? 4 : 0 });
  });
  ship.rotation.set(-0.3, Math.PI / 2, 0); root.add(ship);
  const nodes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), glow('#5ae8ff', 4)); root.add(n); nodes.push(n); }
  const aura = new THREE.PointLight('#ff2a3a', 30, 8, 2); root.add(aura);
  return { root, ship, nodes, aura };
}

/**
 * The Black Box: a sealed obsidian cube. Its visible face carries a 3x3 grid of plates
 * (centre = hardened plate), the core sits inside, and eight corner fragments break away
 * for the final phase.
 */
export function blackBox(): { root: THREE.Group; cube: THREE.Mesh; plates: THREE.Mesh[]; seams: THREE.MeshStandardMaterial; core: THREE.Mesh; coreMat: THREE.MeshStandardMaterial; frags: THREE.Group[] } {
  const root = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), obsidian()); root.add(cube);
  const seams = glow('#ff2a3a', 2.5) as THREE.MeshStandardMaterial;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const axis of [0, 1, 2]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(axis === 0 ? 4.04 : 0.06, axis === 1 ? 4.04 : 0.06, axis === 2 ? 4.04 : 0.06), seams);
      const p = [a * 2, b * 2]; e.position.set(axis === 0 ? 0 : p[0], axis === 1 ? 0 : axis === 0 ? p[0] : p[1], axis === 2 ? 0 : p[1]); root.add(e);
    }
  }
  const plates: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const centre = r === 1 && c === 1;
    const m = new THREE.MeshPhysicalMaterial({ color: centre ? '#2a2e36' : '#101218', metalness: 0.9, roughness: 0.3, clearcoat: 0.8, emissive: centre ? '#5ae8ff' : '#ffffff', emissiveIntensity: 0.15 });
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.22), m); p.position.set((c - 1) * 1.3, (1 - r) * 1.3, 2.1); root.add(p); plates.push(p);
  }
  const coreMat = glow('#ff3a2a', 4) as THREE.MeshStandardMaterial;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), coreMat); core.visible = false; root.add(core);
  const frags: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), obsidian()); f.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), glow(i % 2 ? '#5ae8ff' : '#ff3a2a', 5)); eye.position.z = 0.7; f.add(eye);
    f.visible = false; root.add(f); frags.push(f);
  }
  shadowAll(root); return { root, cube, plates, seams, core, coreMat, frags };
}
