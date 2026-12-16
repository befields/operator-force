import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { fitScale } from '../../render/measure';
import type { Rng } from '../../render/textures';
import { driftEngine, thermalRack } from '../../render/models2';
import type { Enemy, World } from '../world';
import { BossBase } from './base';

const ORANGE = '#ff7a1a', MAGENTA = '#ff3ad0', CYAN = '#5ab8ff';

/** Stage 2 mid-boss "Thermal Runaway": an overheating rack; its three vents open in turn and only open vents take damage. */
export class ThermalRunaway extends BossBase {
  private vis: ReturnType<typeof thermalRack>; private s: number; private vents: Enemy[] = []; private open = 0; private cyc = 0; private body: Enemy;
  constructor(w: World, rnd: Rng, hint: string, name: string) {
    const vis = thermalRack(rnd); super(name, vis.root, w); this.vis = vis; this.message = hint;
    this.s = fitScale(vis.root, w.geom, w.geom.hw * 0.5, 0, 0.36, 'h'); vis.root.scale.setScalar(this.s); vis.root.rotation.y = -0.45;
    this.x = w.geom.hw + 3; this.y = 0;
    for (let i = 0; i < 3; i++) this.vents.push(this.part(w, { name: 'vent', hp: 34, r: 0.42 * this.s, score: 2000, explode: 1.2, immune: true }));
    this.body = this.part(w, { name: 'rack body', hp: 1e9, r: 1.05 * this.s, immune: true, count: false });
  }
  weakPoint() { const v = this.vents[this.open]; return v && !v.dead ? { x: v.x, y: v.y } : { x: this.x, y: this.y }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, tx = g.hw * 0.55;
    if (this.t < 2.5) this.x = tx + (g.hw + 3 - tx) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2));
    else if (this.t > 36) this.x += dt * 5;
    this.y = Math.sin(this.t * 0.5) * g.hh * 0.35;
    this.vents.forEach((v, i) => { v.x = this.x - 0.72 * this.s; v.y = this.y + (0.8 - i * 0.8) * this.s; });
    this.body.x = this.x; this.body.y = this.y;
    const live = this.vents.filter((v) => !v.dead);
    if (!live.length) { this.finish(w, true, 3 * this.s, ['capsule', 'capsule', 'gold', 'gold']); return; }
    if (this.t > 36 && this.x > g.hw + 4) { this.finish(w, false); return; }
    if (this.t < 2.5) return;
    this.cyc += dt;
    if (this.cyc > 2.6 || this.vents[this.open].dead) { this.cyc = 0; let k = this.open; for (let n = 0; n < 3; n++) { k = (k + 1) % 3; if (!this.vents[k].dead) break; } this.open = k; }
    this.vents.forEach((v, i) => { v.immune = i !== this.open || this.cyc < 0.35; });
    const ov = this.vents[this.open]; ov.fire -= dt;
    if (!ov.immune && ov.fire <= 0) { for (let i = 0; i < 5; i++) w.bolt(ov.x, ov.y, Math.PI + (i - 2) * 0.22, 5, ORANGE); ov.fire = 0.7; }
    this.body.fire -= dt; if (this.body.fire <= 0) { w.fireAimed(this.x, this.y, 3, 0.16, 6, MAGENTA); this.body.fire = 1.6; }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.4);
    this.vis.vents.forEach((v, i) => {
      const dead = this.vents[i].dead, open = i === this.open && !dead;
      (v.material as THREE.MeshStandardMaterial).emissiveIntensity = dead ? 0 : open ? 7 + Math.sin(w.time * 20) * 2 : 0.6;
      const l = v.userData.louver as THREE.Mesh; l.rotation.y = open && this.cyc > 0.2 ? 1.2 : 0; l.visible = !dead;
    });
    this.vis.heat.intensity = 20 + Math.sin(w.time * 9) * 10;
  }
}

/**
 * Stage 2 boss "The Drift Engine". Phase 1: six armour plates drift out of alignment; hit the
 * core through the gaps. Phase 2: four plates lock into a patched shield that only RIPPLE or
 * LASER rounds break (it drops capsules so you can buy one). Phase 3: the core is exposed.
 */
export class DriftEngine extends BossBase {
  phase = 0;
  private vis: ReturnType<typeof driftEngine>; private s: number;
  private core1: Enemy; private core3: Enemy; private plates: Enemy[] = []; private angles = [0, 0, 0, 0, 0, 0];
  private drop = 0; private spin = 0;
  constructor(w: World, rnd: Rng, private msgs: { p1: string; p2: string; p3: string }, name: string) {
    const vis = driftEngine(rnd); super(name, vis.root, w); this.vis = vis;
    const probe = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 8));
    this.s = fitScale(probe, w.geom, w.geom.hw * 0.55, 0, 0.62, 'h'); vis.root.scale.setScalar(this.s); vis.root.rotation.y = -0.35;
    this.x = w.geom.hw + 4 * this.s;
    this.core1 = this.part(w, { name: 'drift core', hp: 90, r: 1.05 * this.s, score: 5000, explode: 2 });
    for (let i = 0; i < 6; i++) this.plates.push(this.part(w, { name: 'drift plate', hp: i < 4 ? 22 : 1e9, r: 0.85 * this.s, score: 3000, explode: 1.4, immune: true, armor: 'patch', count: i < 4 }));
    this.core3 = this.part(w, { name: 'engine core', hp: 150, r: 1.05 * this.s, score: 40000, explode: 3, immune: true }, () => this.finish(w, true, 5 * this.s, ['gold', 'gold', 'gold', 'gold', 'gold']));
    this.core3.r = 0; // not hittable (and not blocking) until phase 3
    this.message = msgs.p1;
  }
  weakPoint() { return { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; this.spin += dt; const g = w.geom, tx = g.hw * 0.55;
    if (this.t < 3) this.x = tx + (g.hw + 4 * this.s - tx) * (1 - Math.sin(this.t / 3 * Math.PI / 2));
    this.y = Math.sin(this.t * 0.4) * g.hh * 0.14;
    // plate angles: drifting (phase 1), locked shield facing the player (phase 2+)
    for (let i = 0; i < 6; i++) {
      const drift = (i / 6) * Math.PI * 2 + this.spin * 0.35 + Math.sin(this.t * (0.7 + i * 0.23) + i) * 0.55;
      const lock = i < 4 ? Math.PI + (i - 1.5) * 0.84 : (i === 4 ? -0.45 : 0.45) + this.spin * 0.8;
      const k = this.phase >= 2 ? Math.min(1, (this.t - this.lockT) / 1.2) : 0;
      this.angles[i] = drift + (lock - drift) * k;
      const pl = this.plates[i]; pl.x = this.x + Math.cos(this.angles[i]) * 2.45 * this.s * 0.94; pl.y = this.y + Math.sin(this.angles[i]) * 2.45 * this.s;
    }
    for (const c of [this.core1, this.core3]) { c.x = this.x; c.y = this.y; }
    if (this.t < 3) return;
    if (this.phase === 0) this.phase = 1;
    const c = this.core1;
    if (this.phase === 1) {
      c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 8, 4.2, this.spin * 1.3, ORANGE); c.fire = 0.75; }
      for (const p of this.plates) { p.fire -= dt; if (p.fire <= 0 && w.rnd() < 0.5) { w.fireAimed(p.x, p.y, 1, 0, 6, CYAN); p.fire = 2.4; } else if (p.fire <= 0) p.fire = 1; }
      if (c.dead) { this.phase = 2; this.lockT = this.t; this.message = this.msgs.p2; this.drop = 4; for (let i = 0; i < 4; i++) this.plates[i].immune = false; }
    } else if (this.phase === 2) {
      this.drop += dt; if (this.drop > 6) { this.drop = 0; w.spawnPickup('capsule', this.x - 3 * this.s, this.y + (w.rnd() - 0.5) * g.hh); }
      this.core3.fire -= dt; if (this.core3.fire <= 0) { w.fireRadial(this.x, this.y, 10, 4, -this.spin, MAGENTA); this.core3.fire = 1.1; }
      for (let i = 0; i < 4; i++) { const p = this.plates[i]; if (p.dead) continue; p.fire -= dt; if (p.fire <= 0) { w.bolt(p.x, p.y, Math.PI + (w.rnd() - 0.5) * 0.5, 5, CYAN); p.fire = 1.3 + w.rnd(); } }
      if (this.plates.slice(0, 4).every((p) => p.dead)) { this.phase = 3; this.message = this.msgs.p3; this.core3.immune = false; this.core3.r = 1.05 * this.s; }
    } else {
      const k = this.core3; k.fire -= dt;
      if (k.fire <= 0) { w.fireRadial(this.x, this.y, 14, 4.6, this.spin * 2, this.t % 2 < 1 ? ORANGE : MAGENTA); w.fireAimed(this.x, this.y, 5, 0.15, 6.5, CYAN); k.fire = 0.8; }
    }
  }
  private lockT = 0;
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -0.8);
    this.vis.plates.forEach((p, i) => { p.rotation.z = this.angles[i]; p.visible = !this.plates[i].dead; });
    this.vis.rotor.rotation.z = this.spin * (this.phase === 3 ? 3 : 1.2);
    const m = this.vis.core.material as THREE.MeshPhysicalMaterial; m.emissiveIntensity = this.phase === 3 ? 4 + Math.sin(w.time * 12) * 2 : 2.2;
    m.emissive.set(this.phase === 3 ? '#ff3a2a' : '#2a8aff');
    this.vis.glowMat.emissiveIntensity = this.phase === 2 ? 9 : 6;
  }
}
