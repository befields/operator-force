import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { fitScale } from '../../render/measure';
import { glow } from '../../render/materials';
import type { Rng } from '../../render/textures';
import { cloudCell } from '../../render/models3';
import type { Enemy, World } from '../world';
import { BossBase } from './base';

const ORANGE = '#ff7a1a', MAGENTA = '#ff3ad0', VIOLET = '#c87aff';
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);

/** Stage 3 mid-boss "Split Brain": two linked halves; kill one and the other revives it unless it falls within 4 s. */
export class SplitBrain extends BossBase {
  private cells: ReturnType<typeof cloudCell>[]; private s: number; private halves: (Enemy | null)[] = [null, null]; private downT = [-1, -1]; private tether: THREE.Mesh;
  private sep = 0; private dead = [false, false];
  constructor(w: World, rnd: Rng, hint: string, name: string) {
    const root = new THREE.Group(); super(name, root, w); this.message = hint;
    this.cells = [cloudCell(rnd, '#3ab0ff', 1), cloudCell(rnd, '#ff4a8a', 1)];
    this.s = fitScale(this.cells[0].root, w.geom, 0, w.geom.hh * 0.45, 0.2);
    for (const c of this.cells) { c.root.scale.setScalar(this.s); root.add(c.root); }
    const tm = glow(VIOLET, 4); tm.transparent = true; tm.opacity = 0.7;
    this.tether = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), tm); root.add(this.tether);
    this.y = w.geom.hh + 3; this.sep = w.geom.hw * 0.42;
    for (let i = 0; i < 2; i++) this.spawnHalf(w, i, 70);
  }
  private spawnHalf(w: World, i: number, hp: number) {
    this.halves[i] = this.part(w, { name: 'brain half', hp, r: 1.1 * this.s, score: 3000, explode: 1.6, air: true, count: hp === 70 }, () => { this.dead[i] = true; this.downT[i] = this.t; });
    this.dead[i] = false;
  }
  weakPoint() { return { x: this.x, y: this.y }; }
  private pos(i: number) { return { x: this.x + (i ? 1 : -1) * this.sep * (0.8 + 0.2 * Math.sin(this.t * 0.9)), y: this.y + Math.sin(this.t * 1.3 + i * Math.PI) * 0.6 }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, ty = g.hh * 0.42;
    if (this.t < 2.5) this.y = ty + (g.hh + 3 - ty) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2)); else if (this.t > 38) this.y += dt * 4;
    this.x = Math.sin(this.t * 0.4) * g.hw * 0.15;
    if (this.dead[0] && this.dead[1]) { this.finish(w, true, 2 * this.sep, ['pow', 'gold', 'gold']); return; }
    if (this.t > 38 && this.y > g.hh + 4) { this.finish(w, false); return; }
    for (let i = 0; i < 2; i++) {
      const h = this.halves[i]; const p = this.pos(i);
      if (h && !this.dead[i]) { h.x = p.x; h.y = p.y; }
      if (this.dead[i] && !this.dead[1 - i] && this.t - this.downT[i] > 4) this.spawnHalf(w, i, 35); // no single control point: it comes back
    }
    if (this.t < 2.5) return;
    for (let i = 0; i < 2; i++) { const h = this.halves[i]; if (!h || this.dead[i]) continue; h.fire -= dt; if (h.fire <= 0) { w.fireAimed(h.x, h.y, 3, 0.2, 5, i ? MAGENTA : ORANGE); h.fire = 1.4 + i * 0.3; } }
    if (!this.dead[0] && !this.dead[1]) { const c = this.halves[0]!; c.p[0] -= dt; if (c.p[0] <= 0) { for (let k = 0; k < 5; k++) w.bolt(this.x + (k - 2) * 0.5, this.y, -Math.PI / 2, 4.2, VIOLET); c.p[0] = 1.8; } }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, 0);
    for (let i = 0; i < 2; i++) { const c = this.cells[i]; const p = this.pos(i); toWorld(w.geom, p.x - this.x, p.y - this.y, c.root.position, 0); c.root.position.sub(w.geom.origin); c.root.visible = !this.dead[i]; c.root.rotation.y = w.time * 0.4; c.ring.rotation.z = w.time; }
    const on = !this.dead[0] && !this.dead[1]; this.tether.visible = on;
    if (on) { _a.copy(this.cells[0].root.position); _b.copy(this.cells[1].root.position); this.tether.position.copy(_a).add(_b).multiplyScalar(0.5); const len = _a.distanceTo(_b); this.tether.scale.set(this.s, len, this.s); this.tether.quaternion.setFromUnitVectors(_Y, _b.sub(_a).normalize()); }
  }
}

/**
 * Stage 3 boss "Storm Cell". Phase 1: a storm front with three lightning emitters. Phase 2: it
 * splits into three cloud-cells; only the lit one can be hurt, in turn. Phase 3: the last cell
 * raises a shield that only a Playbook Strike (B) breaks, then its core is open.
 */
export class StormCell extends BossBase {
  phase = 0;
  private big: ReturnType<typeof cloudCell>; private small: ReturnType<typeof cloudCell>[]; private s: number;
  private emitters: Enemy[] = []; private cells: Enemy[] = []; private shield: Enemy; private last: Enemy; private active = 0; private splitT = 0;
  private shieldMesh: THREE.Mesh;
  constructor(w: World, rnd: Rng, private msgs: { p1: string; p2: string; p3: string }, name: string) {
    const root = new THREE.Group(); super(name, root, w);
    this.big = cloudCell(rnd, VIOLET, 2.2); root.add(this.big.root);
    this.small = [cloudCell(rnd, '#3ab0ff', 1), cloudCell(rnd, '#7affc8', 1), cloudCell(rnd, '#ff4a8a', 1)];
    for (const c of this.small) { c.root.visible = false; root.add(c.root); }
    this.s = fitScale(this.big.root, w.geom, 0, w.geom.hh * 0.4, 0.6);
    root.scale.setScalar(this.s);
    const sm = glow('#ffffff', 2); sm.transparent = true; sm.opacity = 0.25; sm.depthWrite = false;
    this.shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 2), sm); this.shieldMesh.visible = false; root.add(this.shieldMesh);
    this.y = w.geom.hh + 6;
    for (let i = 0; i < 3; i++) this.emitters.push(this.part(w, { name: 'lightning emitter', hp: 28, r: 0.55 * this.s, score: 2000, explode: 1.2 }));
    for (let i = 0; i < 2; i++) this.cells.push(this.part(w, { name: 'cloud-cell', hp: 60, r: 1.0 * this.s, score: 5000, explode: 2, immune: true }));
    this.shield = this.part(w, { name: 'storm shield', hp: 10, r: 1.6 * this.s, score: 3000, explode: 2, immune: true, armor: 'bomb' });
    this.last = this.part(w, { name: 'storm core', hp: 90, r: 1.0 * this.s, score: 40000, explode: 3, immune: true }, () => this.finish(w, true, 4 * this.s, ['gold', 'gold', 'gold', 'gold', 'gold']));
    this.shield.r = 0; this.last.r = 0; for (const c of this.cells) c.r = 0;
    this.message = msgs.p1;
  }
  weakPoint() { if (this.phase >= 2) { const i = this.phase === 3 ? 2 : this.active; const p = this.cellPos(i); return p; } return { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  private cellPos(i: number) { const k = Math.min(1, this.splitT / 1.5), a = this.t * 0.5 + i * Math.PI * 2 / 3; const R = 2.6 * this.s * k; return { x: this.x + Math.cos(a) * R * 1.3, y: this.y + Math.sin(a) * R * 0.7 }; }
  private emitterPos(i: number) { const a = this.t * 0.7 + i * Math.PI * 2 / 3; return { x: this.x + Math.cos(a) * 2.1 * this.s, y: this.y + Math.sin(a) * 1.4 * this.s }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, ty = g.hh * 0.26;
    if (this.t < 3) this.y = ty + (g.hh + 6 - ty) * (1 - Math.sin(this.t / 3 * Math.PI / 2));
    this.x = Math.sin(this.t * 0.25) * g.hw * 0.15;
    this.emitters.forEach((e, i) => { const p = this.emitterPos(i); e.x = p.x; e.y = p.y; });
    if (this.phase >= 2) this.splitT += dt;
    this.cells.forEach((c, i) => { const p = this.cellPos(i); c.x = p.x; c.y = p.y; });
    { const p = this.cellPos(2); this.shield.x = this.last.x = p.x; this.shield.y = this.last.y = p.y; }
    if (this.t < 3) return;
    if (this.phase === 0) this.phase = 1;
    if (this.phase === 1) {
      for (const e of this.emitters) { if (e.dead) continue; e.fire -= dt; if (e.fire <= 0) { w.fireAimed(e.x, e.y, 3, 0.15, 5.5, VIOLET); e.fire = 1.5; } }
      const c = this.cells[0]; c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 12, 3.6, this.t, ORANGE); c.fire = 1.7; }
      if (this.emitters.every((e) => e.dead)) { this.phase = 2; this.splitT = 0; this.message = this.msgs.p2; for (const c2 of this.cells) c2.r = 1.0 * this.s; w.spawnPickup('pow', this.x, this.y - 2); }
    } else if (this.phase === 2) {
      this.cells.forEach((c, i) => { c.immune = i !== this.active || this.splitT < 1.5; });
      const a = this.cells[this.active]; a.fire -= dt; if (a.fire <= 0 && this.splitT > 1.5) { w.fireRadial(a.x, a.y, 10, 4, this.t * 2, MAGENTA); w.fireAimed(a.x, a.y, 3, 0.2, 5.5); a.fire = 1.1; }
      for (const c of this.cells) if (c !== a && !c.dead) { c.fire -= dt; if (c.fire <= 0) { w.fireAimed(c.x, c.y, 1, 0, 5, ORANGE); c.fire = 2; } }
      if (a.dead) { this.active++; if (this.active >= 2) { this.phase = 3; this.message = this.msgs.p3; this.shield.immune = false; this.shield.r = 1.6 * this.s; w.spawnPickup('pow', this.x, this.y - 2); } }
    } else {
      const c = this.last; c.fire -= dt;
      if (c.fire <= 0) { w.fireRadial(c.x, c.y, 14, 4.3, this.t * 2.2, this.t % 2 < 1 ? ORANGE : MAGENTA); w.fireAimed(c.x, c.y, 5, 0.16, 6); c.fire = this.shield.dead ? 0.75 : 1.2; }
      if (this.shield.dead && c.immune) { c.immune = false; c.r = 1.0 * this.s; }
    }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.5);
    const split = this.phase >= 2; this.big.root.visible = !split || this.splitT < 0.5;
    this.big.root.scale.setScalar(split ? Math.max(0.01, 1 - this.splitT * 2) : 1);
    this.big.root.rotation.y = w.time * 0.2; this.big.ring.rotation.z = w.time * 0.6;
    this.small.forEach((c, i) => {
      const dead = i < 2 ? this.cells[i].dead : this.last.dead; c.root.visible = split && !dead;
      const p = this.cellPos(i); c.root.position.set((p.x - this.x) / this.s, 0, -(p.y - this.y) / this.s);
      const lit = (this.phase === 2 && i === this.active) || (this.phase === 3 && i === 2);
      (c.eye.material as THREE.MeshStandardMaterial).emissiveIntensity = lit ? 7 + Math.sin(w.time * 12) * 2 : 1.2; c.root.rotation.y = w.time * 0.5;
    });
    this.shieldMesh.visible = this.phase === 3 && !this.shield.dead;
    if (this.shieldMesh.visible) { const p = this.cellPos(2); this.shieldMesh.position.set((p.x - this.x) / this.s, 0, -(p.y - this.y) / this.s); }
  }
}
