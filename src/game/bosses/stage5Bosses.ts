import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { fitScale } from '../../render/measure';
import { glow, metal } from '../../render/materials';
import { fighter } from '../../render/models';
import { stampPress } from '../../render/models5';
import { makeRng } from '../../core/rng';
import type { Enemy, World } from '../world';
import { BossBase } from './base';

const ORANGE = '#ff7a1a', MAGENTA = '#ff3ad0';

/** Stage 5 mid-boss "Tampered Build": a press that stamps counterfeit parts; its die can only be hit while lowered. */
export class TamperedBuild extends BossBase {
  private vis = stampPress(); private s: number; private die: Enemy; private body: Enemy; private cyc = 0; private down = 0;
  constructor(w: World, hint: string, name: string) {
    const vis = stampPress(); super(name, vis.root, w); this.vis = vis; this.message = hint;
    this.s = fitScale(vis.root, w.geom, 0, w.geom.hh * 0.45, 0.45); vis.root.scale.setScalar(this.s);
    this.y = w.geom.hh + 3;
    this.die = this.part(w, { name: 'press die', hp: 130, r: 0.6 * this.s, score: 8000, explode: 2, immune: true }, () => this.finish(w, true, 3 * this.s, ['P', 'B', 'gold', 'gold', 'gold']));
    this.body = this.part(w, { name: 'gantry', hp: 1e9, r: 0.5 * this.s, immune: true, count: false });
  }
  weakPoint() { return { x: this.die.x, y: this.die.y }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, ty = g.hh * 0.36;
    if (this.t < 2.5) this.y = ty + (g.hh + 3 - ty) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2)); else if (this.t > 36) this.y += dt * 4;
    this.x = Math.sin(this.t * 0.45) * g.hw * 0.45;
    this.cyc = (this.cyc + dt) % 3.2; const prev = this.down;
    this.down = this.cyc < 1.2 ? 0 : this.cyc < 1.5 ? (this.cyc - 1.2) / 0.3 : this.cyc < 2.8 ? 1 : 1 - (this.cyc - 2.8) / 0.4;
    this.die.x = this.x; this.die.y = this.y - (0.5 + this.down * 0.8) * this.s; this.die.immune = this.down < 0.9;
    this.body.x = this.x; this.body.y = this.y + 0.6 * this.s;
    if (this.t > 36 && this.y > g.hh + 4) { this.finish(w, false); return; }
    if (this.t < 2.5) return;
    if (prev < 1 && this.down >= 1) { // stamp: a counterfeit part and a mine pop out
      w.spawnPickup('P', this.die.x + (w.rnd() - 0.5) * 2, this.die.y - 1, 1);
      w.fireRadial(this.die.x, this.die.y, 10, 3.6, this.t, ORANGE);
    }
    this.body.fire -= dt; if (this.body.fire <= 0) { w.fireAimed(this.x - 1.6 * this.s, this.y, 2, 0.2, 5.5, MAGENTA); w.fireAimed(this.x + 1.6 * this.s, this.y, 2, 0.2, 5.5, MAGENTA); this.body.fire = 1.5; }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.2);
    this.vis.piston.position.z = -0.8 + this.down * 0.8;
    (this.vis.die.material as THREE.MeshStandardMaterial).emissiveIntensity = this.die.immune ? 1.5 : 7 + Math.sin(w.time * 18) * 2;
  }
}

/**
 * Stage 5 boss "The Counterfeit": arrives looking like a friendly escort (same hull and livery
 * as the player), drops unsigned gifts, then reveals itself. Phase 1: four guns. Phase 2: armour
 * that only the charged AI Beam breaks. Phase 3: exposed core.
 */
export class Counterfeit extends BossBase {
  phase = 0;
  private ship: THREE.Group; private s: number; private turrets: Enemy[] = []; private armor: Enemy; private core: Enemy; private guns: THREE.Mesh[] = [];
  private dropT = 0; private trueName: string;
  constructor(w: World, private msgs: { disguise: string; p0: string; p1: string; p2: string; p3: string }, name: string) {
    const root = new THREE.Group(); super(msgs.disguise, root, w); this.trueName = name;
    this.ship = fighter(makeRng(31), 'p1'); root.add(this.ship);
    this.s = fitScale(this.ship, w.geom, 0, w.geom.hh * 0.4, 0.55); this.ship.scale.setScalar(this.s);
    for (let i = 0; i < 4; i++) { const gm = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * this.s, 0.16 * this.s, 0.6 * this.s, 10), metal('#1a1e25', 0.4)); gm.visible = false; root.add(gm); this.guns.push(gm); }
    this.y = -w.geom.hh - 3; this.message = msgs.p0;
    for (let i = 0; i < 4; i++) this.turrets.push(this.part(w, { name: 'counterfeit gun', hp: 24, r: 0.5 * this.s, score: 2000, explode: 1.2, immune: true }));
    this.armor = this.part(w, { name: 'counterfeit armor', hp: 70, r: 1.3 * this.s, score: 5000, explode: 2, immune: true, beamOnly: true });
    this.core = this.part(w, { name: 'counterfeit core', hp: 220, r: 1.0 * this.s, score: 40000, explode: 3, immune: true }, () => this.finish(w, true, 4 * this.s, ['gold', 'gold', 'gold', 'gold', 'gold', 'gold']));
    for (const t of this.turrets) t.r = 0; this.armor.r = 0;
  }
  weakPoint() { return { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  private gunOff(i: number) { return { x: [-1.4, 1.4, -0.7, 0.7][i] * this.s, y: [-0.2, -0.2, 0.6, 0.6][i] * this.s }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom;
    // disguise: rises from below the player like an escort, then takes up station at the top
    if (this.phase === 0) {
      const k = Math.min(1, this.t / 4); this.y = -g.hh - 3 + (g.hh * 0.42 + g.hh + 3) * (k * k * (3 - 2 * k)); this.x = Math.sin(this.t * 0.8) * g.hw * 0.3;
      if (this.t > 2 && this.dropT === 0) { this.dropT = 1; for (const s of [-1, 1]) w.spawnPickup('P', this.x + s * 1.2, this.y, 1); }
      if (this.t > 6.5) this.reveal(w);
    } else this.x = Math.sin(this.t * 0.35) * g.hw * 0.25;
    this.turrets.forEach((t, i) => { const o = this.gunOff(i); t.x = this.x + o.x; t.y = this.y + o.y; });
    this.armor.x = this.core.x = this.x; this.armor.y = this.core.y = this.y;
    if (this.phase === 1) {
      for (const t of this.turrets) { if (t.dead) continue; t.fire -= dt; if (t.fire <= 0) { w.fireAimed(t.x, t.y, 3, 0.18, 5.5); t.fire = 1.4 + w.rnd() * 0.5; } }
      const c = this.core; c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 10, 3.8, this.t, ORANGE); c.fire = 2.1; }
      if (this.turrets.every((t) => t.dead)) { this.phase = 2; this.message = this.msgs.p2; this.armor.immune = false; this.armor.r = 1.3 * this.s; this.dropT = 0; this.helper(w); }
    } else if (this.phase === 2) {
      const c = this.core; c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 12, 4.2, this.t * 1.7, MAGENTA); c.fire = 0.95; }
      this.dropT += dt; if (this.dropT > 9) { this.dropT = 0; this.helper(w, true); }
      if (this.armor.dead) { this.phase = 3; this.message = this.msgs.p3; this.core.immune = false; }
    } else if (this.phase === 3) {
      const c = this.core; c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 14, 4.6, this.t * 2.4, this.t % 2 < 1 ? ORANGE : MAGENTA); w.fireAimed(this.x, this.y, 5, 0.16, 6.5); c.fire = 0.7; }
    }
  }
  private helper(w: World, always = false) {
    const needs = w.pilots.some((p) => p.joined && (p.kit as unknown as { rules?: { helpers: number } })?.rules?.helpers === 0);
    if (needs || always) w.spawnPickup('P', this.x, this.y - 2 * this.s);
  }
  private reveal(w: World) {
    this.phase = 1; this.name = this.trueName; this.message = this.msgs.p1;
    for (const t of this.turrets) { t.immune = false; t.r = 0.5 * this.s; }
    const dark = new THREE.MeshPhysicalMaterial({ color: '#1a1418', metalness: 0.9, roughness: 0.3, emissive: '#ff1a2a', emissiveIntensity: 0.35, clearcoat: 1 });
    this.ship.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.MeshStandardMaterial).emissive?.getHex?.()) m.material = dark; });
    this.ship.rotation.y = Math.PI; // turns to face the player
    w.emit({ type: 'explosion', size: 2 });
    const v = new THREE.Vector3(); for (let i = 0; i < 4; i++) { toWorld(w.geom, this.x + (w.rnd() - 0.5) * 3, this.y + (w.rnd() - 0.5) * 2, v, 0.4); w.sparks.spawn(v, 0.6, '#ff3a2a'); }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.2);
    this.ship.rotation.z = Math.sin(w.time * 1.3) * 0.12;
    this.guns.forEach((gm, i) => { gm.visible = this.phase >= 1 && !this.turrets[i].dead; const o = this.gunOff(i); gm.position.set(o.x, 0.4 * this.s, -o.y); });
    void glow;
  }
}
