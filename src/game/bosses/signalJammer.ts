import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { disposeTree } from '../../render/dispose';
import { signalJammer } from '../../render/models1';
import { fitScale } from '../../render/measure';
import { JammerNode, Part } from '../enemies1';
import type { BossController, Enemy, World } from '../world';

/**
 * Mid-boss "Signal Jammer". Gimmick: two orbiting relay nodes project a shield over
 * the core; destroy the nodes to drop the shield. Leaves after a timeout.
 */
export class SignalJammerBoss implements BossController {
  name = 'SIGNAL JAMMER'; done = false; message = '';
  private vis = signalJammer();
  private scale: number;
  private core: Enemy | null = null; private nodes: Enemy[] = [];
  private t = 0; private x = 0; private y = 0; private total = 0; private spin = 0;
  constructor(w: World, msg: string) {
    this.message = msg;
    this.scale = fitScale(this.vis.root, w.geom, 0, w.geom.hh * 0.5, 0.42);
    this.vis.root.scale.setScalar(this.scale); this.vis.root.rotation.x = 0.25;
    w.scene.add(this.vis.root);
    this.y = w.geom.hh + 3;
    const c = w.spawnEnemy(Part, 0, this.y); if (!c) throw new Error('pool');
    c.hp = 170; c.r = 0.75 * this.scale * 1.6; c.boss = true; c.immune = true; c.def = { ...Part, name: 'jammer core', score: 10000, explode: 3 };
    c.onDeath = () => this.finish(w, true);
    this.core = c;
    for (let i = 0; i < 2; i++) { const n = w.spawnEnemy(JammerNode, 0, this.y, [i]); if (n) { n.boss = true; this.nodes.push(n); } }
    this.total = c.hp + this.nodes.reduce((s, n) => s + n.hp, 0);
  }
  hp() { return Math.max(0, (this.core?.hp ?? 0)) + this.nodes.reduce((s, n) => s + (n.dead ? 0 : Math.max(0, n.hp)), 0); }
  maxHp() { return this.total; }
  private finish(w: World, killed: boolean) {
    if (this.done) return;
    this.done = true;
    if (killed) {
      toWorld(w.geom, this.x, this.y, new THREE.Vector3());
      for (let i = 0; i < 5; i++) { const v = toWorld(w.geom, this.x + (w.rnd() - 0.5) * 3, this.y + (w.rnd() - 0.5) * 2, new THREE.Vector3(), 0.3); w.boom.spawn(v, 0.9 + w.rnd() * 0.6); }
      w.spawnPickup('P', this.x - 0.6, this.y); w.spawnPickup('B', this.x + 0.6, this.y);
      for (let i = 0; i < 4; i++) w.spawnPickup('gold', this.x + (i - 1.5) * 0.5, this.y - 0.5);
      w.emit({ type: 'bossDown', name: this.name });
    }
    w.scene.remove(this.vis.root); disposeTree(this.vis.root, w.scene.environment);
    for (const n of this.nodes) if (!n.dead) { n.dead = true; }
    if (this.core && !this.core.dead) this.core.dead = true;
  }
  update(w: World, dt: number) {
    if (this.done) return;
    this.t += dt; const g = w.geom;
    const targetY = g.hh * 0.52;
    if (this.t < 2.5) this.y = targetY + (g.hh + 3 - targetY) * (1 - Math.sin(this.t / 2.5 * Math.PI / 2));
    else if (this.t > 34) this.y += dt * 4; // gives up and leaves
    this.x = Math.sin(this.t * 0.35) * g.hw * 0.25;
    this.spin += dt * 0.8;
    const alive = this.nodes.filter((n) => !n.dead);
    const R = this.scale * 2.4;
    this.nodes.forEach((n, i) => { const a = this.spin * 1.4 + i * Math.PI; n.x = this.x + Math.cos(a) * R; n.y = this.y + Math.sin(a) * R * 0.6; });
    const c = this.core!; c.x = this.x; c.y = this.y; c.immune = alive.length > 0;
    if (this.t > 2.5 && this.t < 34) {
      c.fire -= dt;
      if (c.fire <= 0) { w.fireRadial(this.x, this.y, alive.length ? 6 : 9, 4.5, this.spin * 2.1, alive.length ? '#ff7a1a' : '#ff3ad0'); c.fire = alive.length ? 0.42 : 0.3; }
    }
    if (this.y > g.hh + 4 && this.t > 34) this.finish(w, false);
  }
  sync(w: World) {
    if (this.done) return;
    toWorld(w.geom, this.x, this.y, this.vis.root.position, -0.2);
    this.vis.ring.rotation.y = this.spin;
    this.vis.shield.visible = this.nodes.some((n) => !n.dead);
    (this.vis.shield.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(w.time * 6) * 0.05;
    this.vis.core.rotation.y = w.time * 1.5;
  }
}
