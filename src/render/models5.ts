import * as THREE from 'three';
import { glow, metal, shadowAll } from './materials';
import { pItem } from './models1';
import type { Rng } from './textures';

/** Stage 5 "Supply Chain Gauntlet" families (original designs). Vertical: face +Z (toward the player). */

/** Signed P item: the same capsule with a green signature halo and glow (the stage gimmick). */
export function signedP(rnd: Rng): THREE.Group {
  const g = pItem(rnd);
  const ok = document.documentElement.dataset.colorblind === '1' ? '#3ab4ff' : '#3aff8a'; // colorblind mode: blue, not green
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 48), glow(ok, 5)); g.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.012, 6, 48), glow(ok, 3)); halo2.rotation.x = Math.PI / 2; g.add(halo2);
  const l = new THREE.PointLight(ok, 3, 3, 2); g.add(l);
  return g;
}

/** Dependency drone: a hex crate on rotors carrying a package. */
export function depDrone(tint = '#c8902a'): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 6), new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.5, metalness: 0.2, clearcoat: 0.3 })); g.add(crate);
  const bands = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 6), metal('#2a2f37', 0.4)); g.add(bands);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.06), metal('#2a2f37', 0.4)); arm.position.set(Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4); arm.rotation.y = -a; g.add(arm);
    const rot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: '#c0c8d0', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })); rot.rotation.x = -Math.PI / 2; rot.position.set(Math.cos(a) * 0.62, 0.2, Math.sin(a) * 0.62); g.add(rot); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow('#ff5a1a', 7)); eye.position.set(0, 0, 0.3); g.add(eye);
  shadowAll(g); return g;
}

/** Build turret: a factory-floor stamping station (structure; drops gold). */
export function buildTurret(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), metal('#3a404a', 0.4)); g.add(base);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.02), new THREE.MeshStandardMaterial({ color: '#ffc23a', emissive: '#6a4a00', emissiveIntensity: 0.6 })); stripe.position.y = 0.12; g.add(stripe);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal('#8a939e', 0.3)); dome.position.y = 0.15; g.add(dome);
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8), metal('#1a1e25', 0.4)); gun.rotation.x = Math.PI / 2; gun.position.set(0, 0.3, 0.25); g.add(gun);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow('#ff3a2a', 6)); lamp.position.set(0.4, 0.2, 0.4); g.add(lamp);
  shadowAll(g); return g;
}

/** Mine: spiked sphere with a blinking core (spawned by counterfeit pickups). */
export function mine(): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), metal('#2a2f37', 0.35)));
  for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), metal('#8a939e', 0.3)); const v = new THREE.Vector3(Math.sin(i * 2.4) * Math.cos(i), Math.cos(i * 2.4), Math.sin(i)).normalize(); sp.position.copy(v).multiplyScalar(0.3); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(sp); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow('#ff2a2a', 8)); core.name = 'core'; core.position.y = 0.22; g.add(core);
  shadowAll(g); return g;
}

/** Tampered Build mid-boss: a gantry press with a glowing die. */
export function stampPress(): { root: THREE.Group; die: THREE.Mesh; piston: THREE.Group } {
  const root = new THREE.Group(); const steel = metal('#4a525e', 0.3, { clearcoat: 0.4 });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.6, 2.4), steel); leg.position.set(s * 1.6, 0, 0); root.add(leg); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.6), steel); beam.position.set(0, 0.35, -0.8); root.add(beam);
  const stripes = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.12, 0.62), new THREE.MeshStandardMaterial({ color: '#ffc23a', emissive: '#6a4a00', emissiveIntensity: 0.6 })); stripes.position.set(0, 0.62, -0.8); root.add(stripes);
  const piston = new THREE.Group(); piston.position.set(0, 0.3, -0.8); root.add(piston);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 16), metal('#c9cfd8', 0.2)); rod.rotation.x = Math.PI / 2; rod.position.z = 0.6; piston.add(rod);
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.7), glow('#ff4a1a', 3)); die.position.z = 1.3; piston.add(die);
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow('#3aff8a', 5)); l.position.set(-1.2 + i * 0.8, 0.62, -0.5); root.add(l); }
  shadowAll(root); return { root, die, piston };
}
