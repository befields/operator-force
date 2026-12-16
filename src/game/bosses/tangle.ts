import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import type { Rng } from '../../render/textures';
import { tangle } from '../../render/models4';
import { fitScale } from '../../render/measure';
import { TangleArmor, TanglePart, TangleSpawn } from '../enemies4';
import type { BossController, Enemy, World } from '../world';

const MAGENTA = '#ff3ad0', ORANGE = '#ff7a1a';
const EYE_HP = 260, PLATE_HP = 34;

/**
 * Stage 4 boss "The Tangle": an armoured heart cage with one eye.
 * Phase 1: four armour plates shield the heart; only the charged AI Beam breaks them.
 * Phase 2: the eye opens and closes; hit it while open. Phase 3 (low HP): eye stays
 * open and the attacks speed up.
 */
export class TangleBoss implements BossController {
  name = 'THE TANGLE'; done = false; message = '';
  phase = 0;
  private vis: ReturnType<typeof tangle>;
  private s: number; private x = 0; private y = 0; private t = 0; private phaseT = 0; private spin = 0;
  private plates: Enemy[] = []; private eye: Enemy | null = null; private heart: Enemy | null = null;
  private open = 0; private openTarget = 0; private cycle = 0; private spawnT = 0;
  private total = 0;
  onKill: (() => void) | null = null;
  private readonly plateAngles = [-1.15, -0.4, 0.4, 1.15];

  constructor(w: World, tissue: THREE.Texture, rnd: Rng, private msgs: { p1: string; p2: string; p3: string }) {
    this.vis = tangle(tissue, rnd);
    const probe = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8));
    this.s = fitScale(probe, w.geom, w.geom.hw * 0.6, 0, 0.63, 'h');
    this.vis.root.scale.setScalar(this.s); this.vis.root.rotation.y = -0.35;
    w.scene.add(this.vis.root);
    this.x = w.geom.hw + 6 * this.s; this.y = 0;
    for (let i = 0; i < 4; i++) {
      const p = w.spawnEnemy(TangleArmor, this.x, this.y); if (!p) continue;
      p.def = { ...TangleArmor, score: 3000, explode: 1.4 }; p.hp = PLATE_HP; p.r = 0.95 * this.s; p.boss = true; p.immune = true; p.p[0] = i;
      this.plates.push(p);
    }
    const e = w.spawnEnemy(TanglePart, this.x, this.y);
    if (e) { e.def = { ...TanglePart, name: 'tangle eye', score: 40000, explode: 3 }; e.hp = EYE_HP; e.r = 0.95 * this.s; e.boss = true; e.immune = true; e.onDeath = () => this.kill(w); this.eye = e; }
    // the heart itself soaks shots (sparks) but never takes damage
    const h = w.spawnEnemy(TanglePart, this.x, this.y);
    if (h) { h.def = { ...TanglePart, name: 'tangle heart' }; h.hp = 1e9; h.r = 2.3 * this.s; h.boss = true; h.immune = true; this.heart = h; }
    this.total = PLATE_HP * 4 + EYE_HP;
    this.message = msgs.p1;
  }

  hp() { return this.plates.reduce((s, p) => s + (p.dead ? 0 : Math.max(0, p.hp)), 0) + (this.eye && !this.eye.dead ? Math.max(0, this.eye.hp) : 0); }
  maxHp() { return this.total; }
  /** Weak point in gameplay coordinates (for the zoom moments). */
  weakPoint() { return { x: this.x - 2.4 * this.s, y: this.y + 0.2 * this.s }; }
  /** Boss centre (for the intro push-in). */
  centre() { return { x: this.x - 0.6 * this.s, y: this.y }; }
  get entering() { return this.t < 3.2; }

  private plateOffset(i: number) { const a = this.plateAngles[i]; return { x: -Math.cos(a) * 2.75 * this.s * 0.94, y: Math.sin(a) * 2.75 * this.s }; }
  private tendrilTip(i: number) { const a = i / 6 * Math.PI * 2; return { x: this.x + Math.cos(a) * 5.4 * this.s * 0.94 - 1.2 * this.s, y: this.y + Math.sin(a) * 5.4 * this.s }; }

  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; this.phaseT += dt; this.spin += dt;
    const g = w.geom, tx = g.hw * 0.6;
    if (this.t < 3.2) this.x = tx + (g.hw + 6 * this.s - tx) * (1 - Math.sin(this.t / 3.2 * Math.PI / 2));
    this.y = Math.sin(this.t * 0.45) * g.hh * 0.12;
    this.plates.forEach((p, i) => { const o = this.plateOffset(i); p.x = this.x + o.x; p.y = this.y + o.y; });
    const wp = this.weakPoint();
    if (this.eye) { this.eye.x = wp.x; this.eye.y = wp.y; }
    if (this.heart) { this.heart.x = this.x; this.heart.y = this.y; }
    this.open += (this.openTarget - this.open) * Math.min(1, dt * 6);
    if (this.t < 3.2) return;
    if (this.phase === 0) { this.phase = 1; this.phaseT = 0; for (const p of this.plates) p.immune = false; }

    // spawn small drones from the cage now and then
    this.spawnT += dt;
    if (this.spawnT > (this.phase === 3 ? 3 : 4.5)) {
      this.spawnT = 0; const s = w.rnd() > 0.5 ? 1 : -1;
      const d = w.spawnEnemy(TangleSpawn, this.x - 1.5 * this.s, this.y + s * 2.4 * this.s, [2, s, 0, w.rnd() * 6]); if (d) d.fire = 1.2;
    }
    const heart = this.heart!;
    heart.fire -= dt;
    if (this.phase === 1) {
      this.openTarget = 0;
      if (heart.fire <= 0) {
        w.fireRadial(this.x - 1.2 * this.s, this.y, 14, 4.0, this.spin * 0.9 + (this.phaseT % 2 < 1 ? 0 : 0.22), this.phaseT % 3 < 1.5 ? MAGENTA : ORANGE);
        heart.fire = 1.5;
      }
      this.tendrilFire(w, dt, 2.2);
      if (this.plates.every((p) => p.dead)) { this.phase = 2; this.phaseT = 0; this.cycle = 0; this.message = this.msgs.p2; }
    } else {
      const low = this.eye!.hp < EYE_HP * 0.4;
      if (this.phase === 2 && low) { this.phase = 3; this.message = this.msgs.p3; }
      // eye cycle: open 3.6 s, closed 1.6 s (phase 3: always open)
      this.cycle += dt;
      const isOpen = this.phase === 3 || (this.cycle % 5.2) < 3.6;
      this.openTarget = isOpen ? 1 : 0;
      this.eye!.immune = this.open < 0.6;
      if (heart.fire <= 0) {
        if (this.phase === 2) { w.fireRadial(wp.x, wp.y, 10, 4.4, this.spin * 1.6, MAGENTA); heart.fire = 1.2; }
        else { w.fireRadial(wp.x, wp.y, 12, 4.8, this.spin * 2.3, this.phaseT % 2 < 1 ? ORANGE : MAGENTA); w.fireAimed(wp.x, wp.y, 5, 0.15, 6.5, ORANGE); heart.fire = 0.85; }
      }
      this.tendrilFire(w, dt, this.phase === 3 ? 1.4 : 1.9);
    }
  }

  private tendrilFire(w: World, dt: number, every: number) {
    const e = this.eye!; e.fire -= dt;
    if (e.fire > 0) return;
    e.fire = every;
    const i = Math.floor(w.rnd() * 6), tip = this.tendrilTip(i);
    if (w.onScreen(tip.x, tip.y, -0.3)) w.fireAimed(tip.x, tip.y, 3, 0.2, 5.5, ORANGE);
  }

  private kill(w: World) {
    if (this.done) return;
    this.done = true;
    for (const p of this.plates) if (!p.dead) w.killEnemy(p, -1);
    if (this.heart) { this.heart.dead = true; }
    const v = new THREE.Vector3();
    for (let i = 0; i < 12; i++) { toWorld(w.geom, this.x + (w.rnd() - 0.6) * 5 * this.s, this.y + (w.rnd() - 0.5) * 5 * this.s, v, 0.5); w.boom.spawn(v, 1.2 + w.rnd() * 1.2); }
    w.bolts.clear();
    this.vis.root.visible = false;
    w.emit({ type: 'bossDown', name: this.name });
    this.onKill?.();
  }

  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.vis.root.position, -1.2);
    this.vis.plates.forEach((m, i) => { m.visible = !this.plates[i] || !this.plates[i].dead; });
    // eyelids slide apart as the eye opens
    this.vis.lids.forEach((l, i) => { l.rotation.x = (i === 0 ? 0 : Math.PI) + (i === 0 ? 1 : -1) * this.open * 1.25; });
    const eyeMat = this.vis.eye.material as THREE.MeshPhysicalMaterial;
    eyeMat.emissiveIntensity = 2 + this.open * 3 + Math.sin(w.time * 9) * 0.6;
    const p = w.nearestPilot(this.x, this.y);
    if (p) this.vis.pupil.position.y = 0.2 + THREE.MathUtils.clamp((p.y - this.y) / Math.max(0.01, this.s) * 0.05, -0.3, 0.3);
    this.vis.ribs.rotation.x = Math.sin(w.time * 0.6) * 0.08;
    const beat = 1 + Math.max(0, Math.sin(w.time * (this.phase === 3 ? 7 : 4.5))) * 0.035;
    this.vis.heart.scale.setScalar(beat);
    this.vis.tendrils.forEach((t, i) => { t.rotation.z = Math.sin(w.time * 0.9 + i) * 0.05; });
    this.vis.light.intensity = 40 + Math.sin(w.time * 4.5) * 12;
  }
}
