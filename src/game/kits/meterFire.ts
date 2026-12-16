import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { replica } from '../../render/models';
import { fitScale } from '../../render/measure';
import { glow } from '../../render/materials';
import type { Pilot, World } from '../world';
import { METER, type MeterRules } from './meterRules';

/** Main shot by meter upgrade: twin pea, RIPPLE rings (Satellite: wide) or LASER (kpatch: long, piercing). */
export function meterMain(w: World, owner: number, x: number, y: number, main: MeterRules['main'], cols: string[]) {
  const f = w.fwd, n = { x: -f.y, y: f.x }, s = w.shipScale;
  if (main === 'ripple') {
    const sh = w.addShot(owner, x, y, f.x * 22, f.y * 22, '#7fe0ff', 1.1, 0.3, 0.03, 3);
    if (sh) { sh.tag = 'ripple'; sh.ring = true; sh.r = w.shipWidth * 0.12; sh.grow = w.shipWidth * 2.2; sh.life = 0.85; }
    return 0.17;
  }
  if (main === 'laser') {
    const sh = w.addShot(owner, x + f.x * 1.2, y + f.y * 1.2, f.x * 56, f.y * 56, '#9fe8ff', 0.8, 3.0, 0.03, 99);
    if (sh) { sh.tag = 'laser'; sh.r = w.shipWidth * 0.09; }
    return 0.11;
  }
  for (const o of [-0.22, 0.22]) w.addShot(owner, x + n.x * o * s, y + n.y * o * s, f.x * 40, f.y * 40, cols[o < 0 ? 0 : 1], 1, 0.8, 0.026);
  return 0.09;
}
/** MISSILE (Lightspeed): one up, one down; they follow floor and ceiling. */
export function meterMissiles(w: World, owner: number, x: number, y: number) {
  const f = w.fwd, n = { x: -f.y, y: f.x };
  for (const sg of [1, -1]) {
    const sh = w.addShot(owner, x, y, f.x * 9 + n.x * sg * 15, f.y * 9 + n.y * sg * 15, '#7fe0ff', 2, 0.45, 0.035, 1);
    if (sh) { sh.crawl = true; sh.r = w.shipWidth * 0.1; }
  }
}

/** REPLICA drones (OpenShift scaling): trail the ship along its recent path and copy its fire. */
export class ReplicaTrail {
  private hist: { x: number; y: number }[] = [];
  readonly pos = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  private objs: THREE.Group[] = [];
  private shield: THREE.Mesh;
  constructor(w: World, color = '#ff9a3a') {
    const h = new THREE.Group(); h.add(replica(color)); const s = fitScale(h, w.geom, 0, 0, 0.03);
    for (let i = 0; i < METER.MAX_REPLICA; i++) { const o = replica(color); o.scale.setScalar(s); o.visible = false; w.scene.add(o); this.objs.push(o); }
    const m = glow('#5ab8ff', 2.5); m.transparent = true; m.opacity = 0.55; m.depthWrite = false; m.side = THREE.DoubleSide;
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, -Math.PI / 2, Math.PI, 0, Math.PI), m);
    this.shield.visible = false; w.scene.add(this.shield);
  }
  reset(p: Pilot) { this.hist.length = 0; for (const q of this.pos) { q.x = p.x; q.y = p.y; } }
  update(p: Pilot) {
    const last = this.hist[0];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.05) { this.hist.unshift({ x: p.x, y: p.y }); if (this.hist.length > 80) this.hist.pop(); }
    for (let i = 0; i < 3; i++) { const h = this.hist[Math.min(this.hist.length - 1, (i + 1) * 14)] ?? p; this.pos[i].x = h.x; this.pos[i].y = h.y; }
  }
  sync(p: Pilot, w: World, n: number, shieldHits: number) {
    this.objs.forEach((o, i) => {
      o.visible = p.alive && p.joined && i < n; if (!o.visible) return;
      toWorld(w.geom, this.pos[i].x, this.pos[i].y, o.position, 0.1); o.rotation.set(w.time * 2 + i, w.time * 3.1, 0);
    });
    const sh = this.shield; sh.visible = p.alive && p.joined && shieldHits > 0 && p.root.visible;
    if (sh.visible) {
      const f = w.fwd; toWorld(w.geom, p.x + f.x * w.shipWidth * 0.55, p.y + f.y * w.shipWidth * 0.55, sh.position, 0.05);
      const r = w.shipWidth * 0.42; sh.scale.set(r * 0.5, r, r);
      sh.rotation.set(0, 0, 0); if (w.orientation === 'horizontal') sh.rotation.y = Math.PI; else sh.rotation.y = -Math.PI / 2;
      (sh.material as THREE.MeshStandardMaterial).opacity = 0.2 + 0.5 * (shieldHits / METER.SHIELD_HITS) + Math.sin(w.time * 10) * 0.05;
    }
  }
  dispose(w: World) { for (const o of this.objs) w.scene.remove(o); w.scene.remove(this.shield); }
}
