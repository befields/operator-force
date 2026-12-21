import * as THREE from 'three';
import { applyCamera, toWorld } from '../../core/scaler';
import { fitScale } from '../../render/measure';
import { disposeTree } from '../../render/dispose';
import type { Rng } from '../../render/textures';
import { blackBox, shadowModel } from '../../render/models6';
import type { Enemy, PickupKind, World } from '../world';
import { BossBase } from './base';

const RED = '#ff2a4a', CYAN = '#3ad8ff', WHITE = '#f2f4f8', ORANGE = '#ff7a1a';
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

/**
 * Stage 6 mid-boss "Shadow Model": an unmanaged copy of your own fighter. It mirrors your
 * height with a short lag and fires when lined up; four mirror nodes orbit and shield it.
 * Break the nodes, then the hull.
 */
export class ShadowModel extends BossBase {
  private vis: ReturnType<typeof shadowModel>; private s: number; private nodes: Enemy[] = []; private hull: Enemy; private spin = 0; private burst = 0;
  constructor(w: World, rnd: Rng, hint: string, name: string) {
    const vis = shadowModel(rnd); super(name, vis.root, w); this.vis = vis; this.message = hint;
    this.s = fitScale(vis.ship, w.geom, w.geom.hw * 0.5, 0, 0.24); vis.ship.scale.setScalar(this.s);
    this.x = w.geom.hw + 4;
    for (let i = 0; i < 4; i++) this.nodes.push(this.part(w, { name: 'mirror node', hp: 16, r: 0.42 * this.s * 0.9, score: 2000, explode: 1.1 }));
    this.hull = this.part(w, { name: 'shadow model', hp: 80, r: 0.6 * this.s, score: 15000, explode: 2.4, immune: true }, () => this.finish(w, true, 3 * this.s, ['capsule', 'crystal', 'gold', 'gold', 'gold']));
  }
  weakPoint() { const n = this.nodes.find((e) => !e.dead); return n ? { x: n.x, y: n.y } : { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  private orbit() { return 1.15 * this.s; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; this.spin += dt * (this.nodes.some((n) => !n.dead) ? 1.4 : 0); const g = w.geom, tx = g.hw * 0.52;
    if (this.t < 2.5) this.x = tx + (g.hw + 4 - tx) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2));
    else if (this.t > 40) this.x += dt * 6;
    // mirrors your height with a lag (copies your moves)
    const p = w.nearestPilot(this.x, this.y); const ty = p ? Math.max(-g.hh * 0.62, Math.min(g.hh * 0.62, p.y)) : 0;
    this.y += (ty - this.y) * Math.min(1, dt * 1.6);
    this.nodes.forEach((n, i) => { const a = this.spin + i * Math.PI / 2; n.x = this.x + Math.cos(a) * this.orbit() * 0.55; n.y = this.y + Math.sin(a) * this.orbit(); });
    this.hull.x = this.x; this.hull.y = this.y;
    if (this.t > 40 && this.x > g.hw + 4) { this.finish(w, false); return; }
    if (this.t < 2.5) return;
    const live = this.nodes.filter((n) => !n.dead);
    if (!live.length && this.hull.immune) { this.hull.immune = false; w.emit({ type: 'explosion', size: 1.5 }); }
    // mirrored twin shots when lined up, in short bursts
    this.burst -= dt;
    if (p && Math.abs(p.y - this.y) < 0.9 && this.burst <= 0) { for (const o of [-0.22, 0.22]) w.bolt(this.x - 0.9 * this.s, this.y + o * this.s, Math.PI, 7, RED); this.burst = live.length ? 0.5 : 0.32; }
    for (const n of live) { n.fire -= dt; if (n.fire <= 0) { w.fireAimed(n.x, n.y, 1, 0, 5, CYAN); n.fire = 1.8 + w.rnd(); } }
    if (!live.length) { this.hull.fire -= dt; if (this.hull.fire <= 0) { w.fireRadial(this.x, this.y, 10, 4, this.t, WHITE); this.hull.fire = 1.3; } }
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, 0.1);
    this.vis.nodes.forEach((m, i) => { const n = this.nodes[i]; m.visible = !n.dead; m.position.set((n.x - this.x), (n.y - this.y), 0.3); m.rotation.set(w.time * 2, w.time * 3, 0); });
    this.vis.ship.rotation.z = (this.y - (w.nearestPilot(this.x, this.y)?.y ?? this.y)) * -0.05;
    this.vis.aura.intensity = this.hull.immune ? 20 : 45 + Math.sin(w.time * 14) * 15;
  }
}

/**
 * Stage 6 boss "The Black Box". Phase 1: a sealed cube; one plate at a time lights up and only
 * the lit plate takes damage. Phase 2: the hardened centre plate (only the charged AI Beam
 * breaks it). Phase 3: the box breaks apart and surrounds you; the camera swings behind the
 * ship (collisions stay on the plane) and the exposed core is the target.
 */
export class BlackBox extends BossBase {
  phase = 0;
  private vis: ReturnType<typeof blackBox>; private s: number;
  private plates: Enemy[] = []; private centrePlate: Enemy; private core: Enemy; private lit = 0; private litT = 0; private order = [0, 2, 8, 6, 1, 7];
  private openT = 0; private camK = 0; private base: { pos: THREE.Vector3; quat: THREE.Quaternion } | null = null; private ringA = 0;
  constructor(w: World, private msgs: { p1: string; p2: string; p3: string }, name: string) {
    const vis = blackBox(); super(name, vis.root, w); this.vis = vis;
    this.s = fitScale(vis.cube, w.geom, w.geom.hw * 0.5, 0, 0.58, 'h'); vis.root.scale.setScalar(this.s);
    vis.root.rotation.set(0.12, -0.38, 0);
    this.x = w.geom.hw + 3 * this.s;
    for (const i of this.order) this.plates.push(this.part(w, { name: 'black box plate', hp: 20, r: 0.6 * this.s, score: 3000, explode: 1.4, immune: true }, () => this.vis.plates[i].visible = false));
    this.centrePlate = this.part(w, { name: 'hardened plate', hp: 48, r: 0.65 * this.s, score: 8000, explode: 2, immune: true, beamOnly: true }, () => { this.vis.plates[4].visible = false; });
    this.core = this.part(w, { name: 'model core', hp: 190, r: 0.9 * this.s, score: 60000, explode: 3, immune: true }, () => this.finish(w, true, 4 * this.s, ['gold', 'gold', 'gold', 'gold', 'gold', 'gold']));
    this.core.r = 0; this.centrePlate.r = 0;
    this.message = msgs.p1;
  }
  weakPoint() { if (this.phase === 1) { const p = this.plates[this.lit]; if (p && !p.dead) return { x: p.x, y: p.y }; } return { x: this.x, y: this.y }; }
  centre() { return { x: this.x, y: this.y }; }
  private plateXY(i: number) { const c = i % 3, r = Math.floor(i / 3); return { x: this.x + (c - 1) * 1.3 * this.s * 0.93, y: this.y + (1 - r) * 1.3 * this.s }; }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom, tx = g.hw * 0.5;
    if (this.phase < 3) {
      if (this.t < 3) this.x = tx + (g.hw + 3 * this.s - tx) * (1 - Math.sin(this.t / 3 * Math.PI / 2));
      this.y = Math.sin(this.t * 0.35) * g.hh * 0.12;
    } else {
      this.x += (g.hw * 0.42 - this.x) * Math.min(1, dt); this.y = Math.sin(this.t * 0.6) * g.hh * 0.35;
    }
    this.order.forEach((pi, k) => { const p = this.plateXY(pi); this.plates[k].x = p.x; this.plates[k].y = p.y; });
    this.centrePlate.x = this.core.x = this.x; this.centrePlate.y = this.core.y = this.y;
    if (this.t < 3) return;
    if (this.phase === 0) { this.phase = 1; this.litT = 0; }
    if (this.phase === 1) {
      this.litT += dt;
      while (this.lit < this.plates.length && this.plates[this.lit].dead) { this.lit++; this.litT = 0; }
      if (this.lit >= this.plates.length) { this.phase = 2; this.message = this.msgs.p2; this.centrePlate.immune = false; this.centrePlate.r = 0.65 * this.s; }
      else {
        this.plates.forEach((p, k) => { p.immune = k !== this.lit || this.litT < 0.4; });
        const lp = this.plates[this.lit]; lp.fire -= dt;
        if (lp.fire <= 0 && this.litT > 0.4) { w.fireAimed(lp.x, lp.y, 5, 0.2, 5.2, RED); lp.fire = 1.2; }
        this.core.fire -= dt; if (this.core.fire <= 0) { w.fireRadial(this.x, this.y, 10, 3.8, this.t * 0.7, WHITE); this.core.fire = 1.7; }
      }
    } else if (this.phase === 2) {
      // spiral arms from the corners while the hardened plate waits for a beam
      this.core.fire -= dt; if (this.core.fire <= 0) { const a = this.t * 1.6; for (let k = 0; k < 4; k++) w.bolt(this.x, this.y, a + k * Math.PI / 2, 4.4, k % 2 ? CYAN : RED); this.core.fire = 0.22; }
      this.centrePlate.fire -= dt; if (this.centrePlate.fire <= 0) { w.fireAimed(this.x, this.y, 3, 0.12, 6, WHITE); this.centrePlate.fire = 2; }
      if (this.centrePlate.dead) this.open(w);
    } else {
      this.openT += dt; if (this.openT < 2) return; // camera swing, no bullets
      this.ringA += dt * 0.5;
      const c = this.core; c.fire -= dt;
      if (c.fire <= 0) { w.fireAimed(this.x, this.y, 3, 0.16, 5.6, WHITE); c.fire = 1.1; }
      // ring emitters fire inward one after another, from the screen edges
      this.burst -= dt;
      if (this.burst <= 0) {
        const k = this.emit % 8, a = this.ringA + k * Math.PI / 4; this.emit++;
        const ex = g.hw * (0.15 + 0.35 * Math.cos(a)), ey = g.hh * 0.92 * Math.sign(Math.sin(a) || 1);
        w.fireAimed(ex, ey, 2, 0.25, 4.6, k % 2 ? CYAN : ORANGE); this.burst = 0.45;
      }
    }
  }
  private burst = 0; private emit = 0;
  /** Test hook: skip to phase n (2 = hardened plate, 3 = open box and 3D view). */
  testPhase(w: World, n: number) {
    if (this.t < 3) this.t = 3;
    if (n >= 2) { this.plates.forEach((p) => { p.dead = true; }); this.order.forEach((i) => { this.vis.plates[i].visible = false; }); this.lit = this.plates.length; }
    if (n >= 3) { this.phase = 2; this.centrePlate.dead = true; this.open(w); }
  }
  private open(w: World) {
    this.phase = 3; this.openT = 0; this.message = this.msgs.p3;
    this.core.immune = false; this.core.r = 0.9 * this.s;
    w.bolts.clear(); // never dodge during the swing
    w.emit({ type: 'explosion', size: 3 });
    this.vis.cube.visible = false; this.vis.plates.forEach((p) => { p.visible = false; });
    this.vis.root.children.forEach((c) => { if ((c as THREE.Mesh).isMesh && c !== this.vis.core) c.visible = false; });
    this.vis.core.visible = true;
    this.vis.frags.forEach((f) => { f.visible = true; w.scene.add(f); f.scale.setScalar(this.s * 0.75); });
    w.camHook = (ww) => this.chase(ww);
  }
  /** Final phase camera: blend from the side view to a low over-the-shoulder view behind the ship. */
  private chase(w: World) {
    const cam = w.camera;
    if (!this.base) { applyCamera(cam, w.geom, w.layout); this.base = { pos: cam.position.clone(), quat: cam.quaternion.clone() }; }
    this.camK = Math.min(1, this.openT / 2);
    const k = this.camK * this.camK * (3 - 2 * this.camK);
    const p = w.pilots[0]; const sx = p ? p.x : -w.geom.hw * 0.5, sy = p ? p.y : 0;
    toWorld(w.geom, sx - 8.5, sy * 0.4 + 1.6, _a, 7.2);
    toWorld(w.geom, sx + 7, sy * 0.25, _b, 0);
    _m.lookAt(_a, _b, cam.up); _q.setFromRotationMatrix(_m);
    cam.position.copy(this.base.pos).lerp(_a, k); cam.quaternion.copy(this.base.quat).slerp(_q, k);
    cam.updateMatrixWorld();
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.root.position, -1.2 * this.s);
    const v = this.vis;
    if (this.phase <= 1) this.order.forEach((pi, k) => { const m = v.plates[pi].material as THREE.MeshPhysicalMaterial; const on = k === this.lit && this.phase === 1; m.emissive.set(on ? '#ff3a2a' : '#ffffff'); m.emissiveIntensity = on ? 3 + Math.sin(w.time * 16) * 1.5 : 0.08; v.plates[pi].position.z = 2.1 + (on ? 0.15 : 0); });
    const cm = v.plates[4].material as THREE.MeshPhysicalMaterial; cm.emissiveIntensity = this.phase === 2 ? 2.5 + Math.sin(w.time * 10) : 0.15;
    v.seams.emissiveIntensity = this.phase === 2 ? 5 : 2.5 + Math.sin(w.time * 3);
    if (this.phase === 3) {
      v.root.rotation.set(0, 0, 0);
      v.core.rotation.set(w.time * 0.7, w.time, 0); v.coreMat.emissiveIntensity = 4 + Math.sin(w.time * 12) * 2;
      const k = Math.min(1, this.openT / 2), g = w.geom, p = w.pilots[0], sy = p ? p.y : 0, sx = p ? p.x : -g.hw * 0.5;
      v.frags.forEach((f, i) => {
        // fragments ring the ship's flight line in depth: purely visual, collisions stay on the plane
        const a = this.ringA + i * Math.PI / 4, R = g.hh * (0.4 + 0.62 * k), fx = sx + 3 + (i % 4) * 2.4;
        toWorld(g, fx, sy + Math.cos(a) * R, f.position, Math.sin(a) * R);
        f.rotation.set(w.time * 0.6 + i, w.time * 0.4 + i, 0);
      });
    }
  }
  protected finish(w: World, killed: boolean, spread = 3, drops: PickupKind[] = []) {
    if (this.done) return;
    if (w.camHook) { w.camHook = null; applyCamera(w.camera, w.geom, w.layout); }
    for (const f of this.vis.frags) { w.scene.remove(f); disposeTree(f, w.scene.environment); }
    super.finish(w, killed, spread, drops);
  }
}
