import * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import { createCityEnv } from '../../render/envs/city';
import { tissueTexture } from '../../render/models';
import { bItem, driftDrone, goldBar, pItem, relayGunship, relayPlatform } from '../../render/models1';
import type { Input } from '../../core/input';
import { World } from '../world';
import { Courier, CourierB, DriftDrone, RelayGunship, RelayPlatform } from '../enemies1';
import { SignalJammerBoss } from '../bosses/signalJammer';
import { RogueRelayBoss } from '../bosses/rogueRelay';
import { Timeline, type Stage, type StageState } from './stage';

/** Stage 1 "Edge Skies" (vertical, Wingman kit). About 100 s: approach, Signal Jammer, approach, Rogue Relay. */
export class Stage1 implements Stage {
  readonly id = 's1';
  state: StageState = 'intro'; t = 0; warning = 0;
  readonly world: World;
  private tl: Timeline; private tl2: Timeline;
  private tissue: THREE.Texture;
  private midT = 0;
  bossRef: RogueRelayBoss | null = null;

  constructor(envMap: THREE.Texture, input: Input) {
    this.world = new World('vertical', createCityEnv(envMap), input);
    const w = this.world;
    this.tissue = tissueTexture(makeRng(5));
    const rnd = makeRng(91);
    w.defineModel('drone', driftDrone, DriftDrone.size, 30);
    w.defineModel('gunship', relayGunship, RelayGunship.size, 6);
    w.defineModel('courier', () => { const g = relayGunship(); const c = pItem(rnd); c.scale.setScalar(0.7); c.position.y = 0.35; g.add(c); return g; }, Courier.size, 2);
    w.defineModel('platform', relayPlatform, RelayPlatform.size, 6);
    w.defineModel('pickup-P', () => pItem(rnd), 0.075, 6);
    w.defineModel('pickup-B', bItem, 0.07, 2);
    w.defineModel('pickup-gold', goldBar, 0.055, 10);
    const g = w.geom, X = (f: number) => f * g.hw, top = g.hh + 1;
    const droneLine = (x0: number, n: number, pat: number, dir = 1) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(DriftDrone, x0, top + i * 1.1, [pat, dir, i * 0.7, x0]); if (e && pat === 1) e.t = -i * 0.28; } };
    const swoop = (side: number, n: number) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(DriftDrone, side * g.hw * 0.95, top, [1, -side, 0, side * g.hw * 0.95]); if (e) e.t = -i * 0.3; } };
    const vee = (n: number) => () => { for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; w.spawnEnemy(DriftDrone, o * 1.3, top, [2, 1, g.hh * (0.55 - Math.abs(o) * 0.08), 0]); } };
    const gun = (x: number, dir = 1) => () => w.spawnEnemy(RelayGunship, X(x), top + 0.5, [0, dir, g.hh * 0.5]);
    const courier = (x: number, b = false) => () => w.spawnEnemy(b ? CourierB : Courier, X(x), top + 0.5, [0, 1, g.hh * 0.6]);
    const plat = (x: number) => () => w.spawnEnemy(RelayPlatform, X(x), top + 1.5);
    this.tl = new Timeline([
      [0.5, swoop(-1, 6)], [3.5, swoop(1, 6)], [5.5, courier(0)], [6.5, plat(-0.55)], [8.5, plat(0.5)],
      [10, vee(5)], [13, gun(-0.4, 1)], [13.5, gun(0.4, -1)], [16, droneLine(X(-0.5), 5, 0)], [16.5, droneLine(X(0.5), 5, 0)],
      [19, plat(-0.2)], [20, courier(0.35)], [21.5, swoop(-1, 7)], [22.5, plat(0.6)], [24, swoop(1, 7)], [26, vee(7)], [28, courier(-0.3, true)],
    ]);
    this.tl2 = new Timeline([
      [1, swoop(-1, 6)], [2, swoop(1, 6)], [4, gun(-0.5)], [4.5, gun(0.5, -1)], [6, plat(-0.4)], [7, plat(0.4)], [8, courier(0)],
      [10, vee(7)], [12, droneLine(X(-0.6), 6, 0)], [12.5, droneLine(X(0.6), 6, 0)], [14, courier(0.3, true)],
    ]);
  }

  begin() { this.state = 'run'; this.t = 0; }

  update(w: World, dt: number) {
    if (this.state === 'intro' || this.state === 'clear') return;
    this.t += dt;
    this.warning = Math.max(0, this.warning - dt);
    if (this.state === 'run') {
      if (!this.tl.done) { this.tl.update(this.t); if (this.tl.done) this.midT = this.t + 4; }
      else if (!this.midDone && !this.midWarned && this.t >= this.midT - 2.5) { this.warning = 2.5; this.midWarned = true; }
      if (this.tl.done && !this.midDone && this.t >= this.midT && !w.boss) {
        w.boss = new SignalJammerBoss(w, content.stages.s1.midboss.hint);
        this.state = 'midboss';
      }
      if (this.tl2Started) {
        this.tl2.update(this.t - this.tl2Start);
        if (this.tl2.done && this.t - this.tl2Start > 18 && !w.boss) {
          if (this.warning === 0 && !this.bossWarned) { this.warning = 3; this.bossWarned = true; }
          if (this.t - this.tl2Start > 21) this.spawnBoss(w);
        }
      }
    } else if (this.state === 'midboss' && w.boss?.done) {
      w.boss = null; this.midDone = true; this.state = 'run'; this.tl2Started = true; this.tl2Start = this.t;
    } else if (this.state === 'boss' && w.boss?.done) {
      this.state = 'clear';
    }
  }
  private midDone = false; private midWarned = false; private tl2Started = false; private tl2Start = 0; private bossWarned = false;
  private spawnBoss(w: World) {
    const b = content.stages.s1.boss;
    this.bossRef = new RogueRelayBoss(w, this.tissue, { p1: b.p1, p2: b.p2, p3: b.p3 });
    w.boss = this.bossRef; this.state = 'boss';
  }
  /** Test hook: jump straight to the boss. */
  skipToBoss(w: World) { this.midDone = true; this.state = 'run'; this.tl2Started = true; this.tl2Start = this.t - 30; this.bossWarned = true; w.clearAll(); this.tl.skip(); }
}
