import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { fitScale } from '../../render/measure';
import { glow, metal } from '../../render/materials';
import { zombieVm } from '../../render/models4';
import type { Rng } from '../../render/textures';
import type { Enemy, World } from '../world';
import { BossBase } from './base';

const AMBER = '#ffb030', MAGENTA = '#ff3ad0';
const MAX_PODS = 5;

/**
 * Stage 4 mid-boss (Full Run only) "Snapshot Hoarder": a swollen legacy VM that keeps
 * budding snapshot pods. While any pod clings to it the core is sealed; clear the pods,
 * then hit the core before it buds again.
 */
export class SnapshotHoarder extends BossBase {
  private body: THREE.Group; private s: number; private core: Enemy; private pods: { e: Enemy; m: THREE.Mesh; a: number }[] = [];
  private bud = 0; private podGeo = new THREE.IcosahedronGeometry(0.34, 1); private podMat = metal('#6a7380', 0.3, { clearcoat: 0.6, emissive: AMBER, emissiveIntensity: 0.6 });
  constructor(w: World, tissue: THREE.Texture, rnd: Rng, hint: string, name: string) {
    const root = new THREE.Group(); super(name, root, w); this.message = hint;
    this.body = zombieVm(tissue, rnd); root.add(this.body);
    this.s = fitScale(this.body, w.geom, w.geom.hw * 0.55, 0, 0.3, 'h'); this.body.scale.setScalar(this.s); this.body.rotation.y = Math.PI;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22 * this.s, 16, 12), glow('#ff4a1a', 6)); eye.position.set(-0.5 * this.s, 0, 0.3 * this.s); root.add(eye);
    this.x = w.geom.hw + 3;
    this.core = this.part(w, { name: 'hoarder core', hp: 110, r: 0.55 * this.s, score: 12000, explode: 2.4, immune: true }, () => this.finish(w, true, 3 * this.s, ['crystal', 'bit', 'gold', 'gold', 'gold']));
    for (let i = 0; i < 3; i++) this.budPod(w, i / 3 * Math.PI * 2);
  }
  private budPod(w: World, a: number) {
    const e = this.part(w, { name: 'snapshot pod', hp: 8, r: 0.2 * this.s, score: 400, explode: 0.9, count: false });
    const m = new THREE.Mesh(this.podGeo, this.podMat); m.scale.setScalar(this.s * 0.55); this.root.add(m);
    e.onDeath = () => { m.visible = false; };
    this.pods.push({ e, m, a });
  }
  weakPoint() { const p = this.pods.find((q) => !q.e.dead); return p ? { x: p.e.x, y: p.e.y } : { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, tx = g.hw * 0.55;
    if (this.t < 2.5) this.x = tx + (g.hw + 3 - tx) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2));
    else if (this.t > 40) this.x += dt * 5;
    this.y = Math.sin(this.t * 0.45) * g.hh * 0.3;
    this.core.x = this.x; this.core.y = this.y;
    const live = this.pods.filter((p) => !p.e.dead);
    live.forEach((p) => { p.a += dt * 0.7; p.e.x = this.x + Math.cos(p.a) * 0.85 * this.s; p.e.y = this.y + Math.sin(p.a) * 0.85 * this.s; });
    if (this.t > 40 && this.x > g.hw + 4) { this.finish(w, false); return; }
    if (this.t < 2.5) return;
    this.core.immune = live.length > 0;
    // buds a new pod every few seconds (faster while the core is open, so there is a window, not a stall)
    this.bud += dt;
    if (this.bud > (live.length ? 4.5 : 3) && live.length < MAX_PODS) { this.bud = 0; this.budPod(w, w.rnd() * Math.PI * 2); }
    for (const p of live) { p.e.fire -= dt; if (p.e.fire <= 0) { w.fireAimed(p.e.x, p.e.y, 1, 0, 5, AMBER); p.e.fire = 1.6 + w.rnd(); } }
    this.core.fire -= dt; if (this.core.fire <= 0) { w.fireRadial(this.x, this.y, live.length ? 8 : 12, 3.8, this.t, MAGENTA); this.core.fire = live.length ? 2 : 1.3; }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.4);
    for (const p of this.pods) if (!p.e.dead) { p.m.position.set(p.e.x - this.x, p.e.y - this.y, 0.5 * this.s); p.m.rotation.set(w.time, w.time * 0.7, 0); }
    this.podMat.emissiveIntensity = 0.6 + Math.sin(w.time * 6) * 0.3;
    this.body.rotation.z = Math.sin(w.time * 0.8) * 0.08;
  }
}
