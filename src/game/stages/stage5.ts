import type * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import type { Input } from '../../core/input';
import { createFactoryEnv } from '../../render/envs/factory';
import { bItem, goldBar, pItem, relayGunship } from '../../render/models1';
import { buildTurret, depDrone, mine, signedP } from '../../render/models5';
import { World } from '../world';
import { BCourier, BuildTurret, DepDrone, FakeCourier, Mine, SignedCourier, TamperShip } from '../enemies5';
import { Counterfeit, TamperedBuild } from '../bosses/stage5Bosses';
import { Timeline } from './stage';
import { ScriptedStage } from './scripted';

/**
 * Stage 5 "Supply Chain Gauntlet" (vertical, Wingman kit with pipeline-worker helpers).
 * Gimmick: signed P items glow; counterfeits look the same without the glow and drop mines.
 */
export class Stage5 extends ScriptedStage {
  constructor(envMap: THREE.Texture, input: Input) {
    super('s5', new World('vertical', createFactoryEnv(envMap), input));
    const w = this.world, rnd = makeRng(515);
    w.defineModel('s5-drone', () => depDrone(), DepDrone.size, 30);
    w.defineModel('s5-gunship', relayGunship, TamperShip.size, 6);
    w.defineModel('s5-courier', () => { const g = relayGunship(); const c = pItem(rnd); c.scale.setScalar(0.7); c.position.y = 0.35; g.add(c); return g; }, SignedCourier.size, 3);
    w.defineModel('s5-turret', buildTurret, BuildTurret.size, 6);
    w.defineModel('s5-mine', mine, Mine.size, 12);
    w.defineModel('pickup-P', () => signedP(rnd), 0.075, 4);
    w.defineModel('pickup-P-fake', () => pItem(rnd), 0.075, 4);
    w.defineModel('pickup-B', bItem, 0.07, 2);
    w.defineModel('pickup-gold', goldBar, 0.055, 10);
    w.mines = (x, y) => { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; w.spawnEnemy(Mine, x + Math.cos(a) * w.shipWidth * 1.6, y + Math.sin(a) * w.shipWidth * 1.6 + 0.6); } };
    const g = w.geom, top = g.hh + 1, X = (f: number) => f * g.hw;
    const line = (x: number, n: number, pat: number, dir = 1) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(DepDrone, X(x), top + i * 1.1, [pat, dir, i * 0.7, X(x)]); if (e && pat === 1) e.t = -i * 0.28; } };
    const swoop = (side: number, n: number) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(DepDrone, side * g.hw * 0.95, top, [1, -side, 0, side * g.hw * 0.95]); if (e) e.t = -i * 0.3; } };
    const gun = (x: number, dir = 1) => () => w.spawnEnemy(TamperShip, X(x), top + 0.5, [0, dir, g.hh * 0.5]);
    const tur = (x: number) => () => w.spawnEnemy(BuildTurret, X(x), top + 1.5);
    const courier = (x: number, fake = false) => () => { const e = w.spawnEnemy(fake ? FakeCourier : SignedCourier, X(x), top + 0.5, [0, 1, g.hh * 0.6]); if (e && fake) e.onDeath = (en) => { w.spawnPickup('P', en.x, en.y, 1); }; };
    const bcour = (x: number) => () => w.spawnEnemy(BCourier, X(x), top + 0.5, [0, 1, g.hh * 0.6]);
    this.a = new Timeline([
      [0.5, swoop(-1, 6)], [3, swoop(1, 6)], [5, courier(0)], [6.5, tur(-0.55)], [8, tur(0.5)], [9, courier(-0.4, true)],
      [10.5, line(-0.5, 5, 0)], [11, line(0.5, 5, 0)], [13, gun(-0.4)], [13.5, gun(0.4, -1)], [15, courier(0.35)], [16.5, courier(-0.3, true)],
      [18, swoop(-1, 7)], [19, tur(0.2)], [20, swoop(1, 7)], [22, bcour(0)], [23.5, courier(0.4, true)], [25, courier(-0.4)],
    ]);
    this.b = new Timeline([
      [1, swoop(-1, 6)], [2, swoop(1, 6)], [3.5, courier(0.3, true)], [4, gun(-0.5)], [4.5, gun(0.5, -1)], [6, tur(-0.4)], [7, tur(0.4)],
      [8, courier(-0.2)], [10, line(-0.6, 6, 0)], [10.5, line(0.6, 6, 0)], [12, courier(0.2, true)], [13, courier(-0.3)],
    ]);
  }
  protected makeMid(w: World) { const m = content.stages.s5.midboss; return new TamperedBuild(w, m.hint, m.name); }
  protected makeBoss(w: World) { const b = content.stages.s5.boss; return new Counterfeit(w, b, b.name); }
}
