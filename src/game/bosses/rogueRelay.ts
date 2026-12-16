import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { rogueRelay } from '../../render/models1';
import { fitScale } from '../../render/measure';
import { ArmorPart, Part } from '../enemies1';
import type { BossController, Enemy, World } from '../world';

/**
 * Stage 1 boss "Rogue Relay". Phase 1: four turrets. Phase 2: armor closes over the
 * core; only the charged AI Beam breaks it. Phase 3: exposed core, desperate bursts.
 */
export class RogueRelayBoss implements BossController {
  name = 'ROGUE RELAY'; done = false; message = '';
  private vis: ReturnType<typeof rogueRelay>;
  private s: number; private x = 0; private y = 0; private t = 0; private phaseT = 0;
  phase = 0; private turrets: Enemy[] = []; private armor: Enemy | null = null; private core: Enemy | null = null;
  private total = 0; private spin = 0; private dropT = 0;
  onKill: (() => void) | null = null;
  constructor(w: World, tissue: THREE.Texture, private msgs: { p1: string; p2: string; p3: string }) {
    this.vis = rogueRelay(tissue);
    this.s = fitScale(this.vis.root, w.geom, 0, w.geom.hh * 0.45, 0.62);
    this.vis.root.scale.setScalar(this.s); this.vis.root.rotation.x = 0.25;
    w.scene.add(this.vis.root);
    this.y = w.geom.hh + 5;
    for (let i = 0; i < 4; i++) {
      const tr = w.spawnEnemy(Part, 0, this.y); if (!tr) continue;
      tr.def = { ...Part, name: 'relay turret', score: 2000, explode: 1.2 }; tr.hp = 24; tr.r = 0.45 * this.s * 1.6; tr.boss = true; tr.p[0] = i;
      this.turrets.push(tr);
    }
    const a = w.spawnEnemy(ArmorPart, 0, this.y); if (a) { a.hp = 80; a.r = 1.35 * this.s; a.boss = true; a.immune = true; a.def = { ...ArmorPart, name: 'relay armor', score: 5000, explode: 2 }; this.armor = a; }
    const c = w.spawnEnemy(Part, 0, this.y); if (c) { c.hp = 220; c.r = 1.0 * this.s; c.boss = true; c.immune = true; c.def = { ...Part, name: 'relay core', score: 30000, explode: 3 }; this.core = c; c.onDeath = () => this.kill(w); }
    this.total = 24 * 4 + 80 + 220;
    this.message = msgs.p1;
  }
  hp() { return this.turrets.reduce((s, t) => s + (t.dead ? 0 : Math.max(0, t.hp)), 0) + (this.armor && !this.armor.dead ? Math.max(0, this.armor.hp) : 0) + (this.core && !this.core.dead ? Math.max(0, this.core.hp) : 0); }
  maxHp() { return this.total; }
  /** Position of the weak point (for zoom moments). */
  weakPoint() { return { x: this.x, y: this.y + 0.2 * this.s }; }

  private turretOffset(i: number) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; return { x: Math.cos(a) * 1.9 * this.s, y: -Math.sin(a) * 1.9 * this.s * 0.85 }; }

  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; this.phaseT += dt; this.spin += dt;
    const g = w.geom, ty = g.hh * 0.14;
    if (this.t < 3) this.y = ty + (g.hh + 5 - ty) * (1 - Math.sin(this.t / 3 * Math.PI / 2));
    this.x = Math.sin(this.t * 0.3) * g.hw * 0.18;
    this.turrets.forEach((tr, i) => { const o = this.turretOffset(i); tr.x = this.x + o.x; tr.y = this.y + o.y; });
    if (this.armor) { this.armor.x = this.x; this.armor.y = this.y; }
    if (this.core) { this.core.x = this.x; this.core.y = this.y; }
    if (this.t < 3) return;
    if (this.phase === 0) { this.phase = 1; this.phaseT = 0; }
    const live = this.turrets.filter((t) => !t.dead);
    if (this.phase === 1) {
      for (const tr of live) { tr.fire -= dt; if (tr.fire <= 0) { w.fireAimed(tr.x, tr.y, 3, 0.18, 5.5); tr.fire = 1.5 + w.rnd() * 0.6; } }
      const c = this.core!; c.fire -= dt; if (c.fire <= 0) { w.fireRadial(this.x, this.y, 10, 3.8, this.spin, '#ff7a1a'); c.fire = 2.2; }
      if (!live.length) { this.phase = 2; this.phaseT = 0; this.armor!.immune = false; this.message = this.msgs.p2; this.dropT = 0; this.ensureHelper(w); }
    } else if (this.phase === 2) {
      const c = this.core!; c.fire -= dt;
      if (c.fire <= 0) { w.fireRadial(this.x, this.y, 12, 4.2, this.spin * 1.7, '#ff3ad0'); c.fire = 0.9; }
      this.dropT += dt; if (this.dropT > 9) { this.dropT = 0; this.ensureHelper(w, true); }
      if (this.armor!.dead) { this.phase = 3; this.phaseT = 0; this.core!.immune = false; this.message = this.msgs.p3; }
    } else if (this.phase === 3) {
      const c = this.core!; c.fire -= dt;
      if (c.fire <= 0) { w.fireRadial(this.x, this.y, 14, 4.6, this.spin * 2.4, this.phaseT % 2 < 1 ? '#ff7a1a' : '#ff3ad0'); w.fireAimed(this.x, this.y, 5, 0.16, 6.5); c.fire = 0.7; }
    }
  }
  /** Phase 2 needs a helper for the charge shot: drop a P item if any pilot has none. */
  private ensureHelper(w: World, always = false) {
    const needs = w.pilots.some((p) => p.joined && (p.kit as unknown as { rules?: { helpers: number } })?.rules?.helpers === 0);
    if (needs || always) w.spawnPickup('P', this.x, this.y - 2 * this.s);
  }
  private kill(w: World) {
    if (this.done) return;
    this.done = true;
    const v = new THREE.Vector3();
    for (let i = 0; i < 9; i++) { toWorld(w.geom, this.x + (w.rnd() - 0.5) * 5 * this.s, this.y + (w.rnd() - 0.5) * 3 * this.s, v, 0.4); w.boom.spawn(v, 1 + w.rnd()); }
    for (let i = 0; i < 6; i++) w.spawnPickup('gold', this.x + (i - 2.5) * 0.5, this.y);
    this.vis.root.visible = false;
    w.emit({ type: 'bossDown', name: this.name });
    this.onKill?.();
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.vis.root.position, -0.6);
    this.turrets.forEach((t, i) => { const o = this.vis.turrets[i]; o.visible = !t.dead; if (!t.dead) { const a = w.aimAngle(t.x, t.y); o.rotation.y = a + Math.PI / 2; } });
    const close = this.phase === 2 ? 1 : this.phase === 3 ? 0 : 0.35;
    this.vis.plates.forEach((p, i) => { p.visible = !(this.armor?.dead); p.rotation.z = (i % 2 ? 1 : -1) * (1 - close) * 0.6; p.position.y = 1.15 + (1 - close) * 0.25; });
    (this.vis.slit.material as THREE.MeshStandardMaterial).emissiveIntensity = 6 + Math.sin(w.time * 8) * 3;
    this.vis.mast.rotation.y = w.time * 0.5;
    this.vis.light.intensity = 20 + Math.sin(w.time * 5) * 8;
  }
}
