import type * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import type { Input } from '../../core/input';
import { createSkyEnv } from '../../render/envs/sky';
import { islandTurret, powItem, sideItem, stormJet, stormPod } from '../../render/models3';
import { goldBar, relayGunship } from '../../render/models1';
import { World, type EnemyDef } from '../world';
import { Carrier, IslandTurret, RedJet, StormJet, StormPod } from '../enemies3';
import { SplitBrain, StormCell } from '../bosses/stage3Bosses';
import { powNext } from '../kits/uptimeRules';
import { Timeline } from './stage';
import { ScriptedStage } from './scripted';

/** Stage 3 "Cloud Storm" (vertical, Uptime kit). Red squadrons drop POW items; shoot a POW to cycle it. */
export class Stage3 extends ScriptedStage {
  constructor(envMap: THREE.Texture, input: Input) {
    super('s3', new World('vertical', createSkyEnv(envMap), input));
    const w = this.world, rnd = makeRng(313);
    w.defineModel('s3-jet', () => stormJet(false), StormJet.size, 30);
    w.defineModel('s3-red', () => stormJet(true), RedJet.size, 12);
    w.defineModel('s3-pod', () => stormPod(rnd), StormPod.size, 6);
    w.defineModel('s3-island', islandTurret, IslandTurret.size, 6);
    w.defineModel('s3-carrier', relayGunship, Carrier.size, 1);
    for (let v = 0; v <= 5; v++) w.defineModel(`pickup-pow-${v}`, () => powItem(v), 0.075, v === 0 ? 4 : 2);
    w.defineModel('pickup-side', sideItem, 0.08, 1);
    w.defineModel('pickup-gold', goldBar, 0.055, 10);
    // shooting a POW cycles it (Shotgun, 3-Way, Auto, Shell; Uptime Tank after 3 full cycles)
    w.pickupShot = (it) => { const n = powNext(it.variant, it.cycles); if (n.state === it.variant) return; it.variant = n.state; it.cycles = n.cycles; it.t = Math.min(it.t, 3); w.refreshPickup(it); w.sfx('select'); };
    const g = w.geom, top = g.hh + 1, X = (f: number) => f * g.hw;
    let squad = 0;
    const squadron = (x: number, n: number, pat: number, dir = 1, red = true) => () => {
      const id = ++squad; let left = n; let last = { x: 0, y: 0 };
      for (let i = 0; i < n; i++) {
        const def: EnemyDef = red ? RedJet : StormJet;
        const e = w.spawnEnemy(def, X(x), top + i * 0.9, [pat, dir, 0, X(x), id]); if (!e) { left--; continue; }
        e.t = -i * 0.3;
        if (red) e.onDeath = (en) => { last = { x: en.x, y: en.y }; if (--left === 0) w.spawnPickup('pow', last.x, last.y); };
      }
    };
    const vee = (n: number) => () => { for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; const e = w.spawnEnemy(StormJet, o * 1.1, top + Math.abs(o) * 0.8, [0, 1, 0, o * 1.1]); if (e) e.t = 0; } };
    const pod = (x: number) => () => w.spawnEnemy(StormPod, X(x), top + 0.5, [0, 0, g.hh * (0.35 + Math.random() * 0.15)]);
    const isl = (x: number) => () => w.spawnEnemy(IslandTurret, X(x), top + 1.5);
    const carrier = () => w.spawnEnemy(Carrier, 0, top + 1);
    this.a = new Timeline([
      [0.5, squadron(-0.6, 5, 1, 1)], [3, vee(5)], [5, squadron(0.6, 5, 1, -1)], [7, isl(-0.5)], [8, pod(0.3)],
      [10, squadron(-0.3, 4, 0, 1)], [11, squadron(0.3, 4, 0, -1, false)], [13, isl(0.55)], [14, vee(7)], [16, carrier],
      [18, squadron(-0.7, 5, 2, 1)], [19, squadron(0.7, 5, 2, -1)], [21, pod(-0.4)], [21.5, pod(0.4)], [23, isl(-0.2)], [25, squadron(0, 6, 1, 1)],
    ]);
    this.b = new Timeline([
      [0.5, vee(5)], [2, squadron(-0.5, 5, 1, 1)], [4, isl(0.5)], [5, pod(0)], [7, squadron(0.5, 5, 1, -1)], [9, vee(7)],
      [11, squadron(-0.2, 5, 2, 1)], [12, isl(-0.5)], [13, squadron(0.6, 4, 0, -1)],
    ]);
  }
  protected makeMid(w: World) { const m = content.stages.s3.midboss; return new SplitBrain(w, makeRng(33), m.hint, m.name); }
  protected makeBoss(w: World) { const b = content.stages.s3.boss; return new StormCell(w, makeRng(39), { p1: b.p1, p2: b.p2, p3: b.p3 }, b.name); }
}
