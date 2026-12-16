import * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import type { Input } from '../../core/input';
import { createCavernEnv } from '../../render/envs/cavern';
import { tissueTexture } from '../../render/models';
import { bitItem, crystalItem, missileItem, patchCourier, snapshotCrawler, speedItem, sprawlDrone, zombieVm } from '../../render/models4';
import { World } from '../world';
import { CourierBit, CourierCrystal, CourierMissile, CourierSpeed, SnapshotCrawler, SprawlDrone, ZombieVm } from '../enemies4';
import { TangleBoss } from '../bosses/tangle';
import { SnapshotHoarder } from '../bosses/snapshotHoarder';
import { Timeline, type Stage, type StageState } from './stage';

/**
 * Stage 4 "Inside the Sprawl" (horizontal, Pod kit). Booth Run uses the short version:
 * one approach section (about 40 s), a warning, then The Tangle.
 */
export class Stage4 implements Stage {
  readonly id = 's4';
  state: StageState = 'intro'; t = 0; warning = 0;
  readonly world: World;
  private tl: Timeline; private tl2: Timeline | null = null; private midState: 'none' | 'wait' | 'fight' | 'after' = 'none'; private midT = 0;
  private tissue: THREE.Texture;
  bossRef: TangleBoss | null = null;
  private bossWarned = false; private approachEnd = 0; private midWarned = false;

  constructor(envMap: THREE.Texture, input: Input, readonly short = true) {
    this.tissue = tissueTexture(makeRng(5));
    this.world = new World('horizontal', createCavernEnv(envMap, this.tissue), input);
    const w = this.world, rnd = makeRng(44);
    w.defineModel('s4-drone', () => sprawlDrone(this.tissue), SprawlDrone.size, 30);
    w.defineModel('s4-vm', () => zombieVm(this.tissue, rnd), ZombieVm.size, 6);
    w.defineModel('s4-crawler', () => snapshotCrawler().root, SnapshotCrawler.size, 6);
    w.defineModel('s4-courier', () => patchCourier().root, CourierCrystal.size, 4);
    for (const [i, c] of ['#ff3a2a', '#3a9aff', '#ffc23a'].entries()) w.defineModel(`pickup-crystal-${i}`, () => crystalItem(c), 0.04, 3);
    w.defineModel('pickup-bit', bitItem, 0.045, 2);
    w.defineModel('pickup-missile', missileItem, 0.045, 2);
    w.defineModel('pickup-speed', speedItem, 0.045, 2);
    const g = w.geom, right = g.hw + 1.2, Y = (f: number) => f * g.hh;
    const wave = (y: number, n: number, amp = 0) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(SprawlDrone, right + i * 1.3, Y(y), [0, 0, Y(y), amp + i * 0.6]); if (e) e.fire = 1 + i * 0.3; } };
    const swoop = (s: number, y: number, n: number) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(SprawlDrone, right + i * 1.0, s * g.hh, [1, s, Y(y), 0]); if (e) e.t = -i * 0.25; } };
    const chasers = (n: number) => () => { for (let i = 0; i < n; i++) w.spawnEnemy(SprawlDrone, right + i * 1.6, Y((i % 2 ? 0.4 : -0.4)), [2, 0, 0, 0]); };
    const vm = (y: number, stop = 0.45) => () => w.spawnEnemy(ZombieVm, right + 0.5, Y(y), [0, 0, Y(y), g.hw * stop]);
    const crawler = (side: number) => () => w.spawnEnemy(SnapshotCrawler, right, 0, [0, side]);
    const courier = (def: typeof CourierCrystal, side = -1) => () => w.spawnEnemy(def, right, 0, [0, side]);
    this.tl = new Timeline([
      [0.6, courier(CourierCrystal)], [2.0, wave(0.35, 6)], [4.5, wave(-0.35, 6, 1.5)],
      [6.5, crawler(-1)], [7.5, crawler(1)], [8.5, courier(CourierCrystal, 1)],
      [10, swoop(1, 0.1, 6)], [12, swoop(-1, -0.1, 6)], [13.5, vm(0.2)], [14, courier(CourierBit)],
      [16, chasers(6)], [18, crawler(-1)], [18.6, crawler(1)], [19.5, courier(CourierMissile, 1)],
      [21, wave(0, 8)], [23, vm(-0.4, 0.5)], [23.5, vm(0.45, 0.6)], [25, courier(CourierCrystal)],
      [27, swoop(1, 0.2, 7)], [28.5, swoop(-1, -0.2, 7)], [30, courier(CourierSpeed, 1)], [31, chasers(8)],
      [33, crawler(-1)], [33.5, crawler(1)], [34.5, courier(CourierBit, 1)], [36, wave(0.3, 6)], [37, wave(-0.3, 6, 1)],
    ]);
    if (!short) {
      this.midState = 'wait';
      this.tl2 = new Timeline([
        [0.5, wave(0.3, 6)], [2, courier(CourierCrystal, 1)], [3, swoop(-1, -0.1, 7)], [5, vm(0.3, 0.5)], [6, crawler(-1)], [7, chasers(6)],
        [9, courier(CourierMissile)], [10, wave(-0.3, 7, 1)], [12, crawler(1)], [13, swoop(1, 0.15, 7)], [15, vm(-0.3)], [16, courier(CourierSpeed, 1)],
      ]);
    }
  }

  begin() { this.state = 'run'; this.t = 0; }

  update(w: World, dt: number) {
    if (this.state === 'intro' || this.state === 'clear') return;
    this.t += dt;
    this.warning = Math.max(0, this.warning - dt);
    if (this.state === 'run') {
      if (!this.tl.done) { this.tl.update(this.t); if (this.tl.done) { this.approachEnd = this.t; this.midT = this.t + 4; } }
      else if (this.midState === 'wait') {
        if (this.t >= this.midT - 2.5 && this.warning <= 0 && !this.midWarned) { this.warning = 2.5; this.midWarned = true; }
        if (this.t >= this.midT && !w.boss) { const m = content.stages.s4.midboss; w.boss = new SnapshotHoarder(w, this.tissue, makeRng(41), m.hint, m.name); this.midState = 'fight'; this.state = 'midboss'; }
      } else if (this.tl2 && this.midState === 'after' && !this.tl2.done) { this.tl2.update(this.t - this.midT); if (this.tl2.done) this.approachEnd = this.t; }
      else {
        const since = this.t - this.approachEnd;
        if (since > 4 && !this.bossWarned) { this.warning = 3; this.bossWarned = true; }
        if (since > 7) this.spawnBoss(w);
      }
    } else if (this.state === 'midboss' && w.boss?.done) {
      w.boss = null; this.state = 'run'; this.midState = 'after'; this.midT = this.t;
    } else if (this.state === 'boss' && w.boss?.done) {
      this.state = 'clear';
    }
  }

  private spawnBoss(w: World) {
    const b = content.stages.s4.boss;
    this.bossRef = new TangleBoss(w, this.tissue, makeRng(77), { p1: b.p1, p2: b.p2, p3: b.p3 });
    w.boss = this.bossRef; this.state = 'boss';
  }
  /** Test hook: jump straight to the boss. */
  skipToBoss(w: World) { this.state = 'run'; w.boss?.dispose?.(w); w.boss = null; w.clearAll(); this.tl.skip(); this.tl2?.skip(); if (this.midState !== 'none') this.midState = 'after'; this.approachEnd = this.t - 10; this.bossWarned = true; }
  /** Test hook: jump to the mid-boss (Full Run only). */
  skipToMid(w: World) { if (this.midState !== 'wait') return; this.state = 'run'; w.clearAll(); this.tl.skip(); this.approachEnd = this.t; this.midT = this.t; this.midWarned = true; }
}
