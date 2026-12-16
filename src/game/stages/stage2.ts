import type * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import type { Input } from '../../core/input';
import { createDataCenterEnv } from '../../render/envs/datacenter';
import { capsuleItem, coolingFan, mainframe, rackTurret, staleNode } from '../../render/models2';
import { goldBar } from '../../render/models1';
import { World } from '../world';
import { CoolingFan, Mainframe, RackTurret, RedNode, StaleNode, fanForces } from '../enemies2';
import { DriftEngine, ThermalRunaway } from '../bosses/stage2Bosses';
import { Timeline } from './stage';
import { ScriptedStage } from './scripted';

/** Stage 2 "Data Center Run" (horizontal, Meter kit). Gimmick: cooling fans push the ship and block shots. */
export class Stage2 extends ScriptedStage {
  constructor(envMap: THREE.Texture, input: Input) {
    super('s2', new World('horizontal', createDataCenterEnv(envMap), input));
    const w = this.world, rnd = makeRng(212);
    w.defineModel('s2-node', () => staleNode(rnd), StaleNode.size, 30);
    w.defineModel('s2-red', () => staleNode(rnd, true), RedNode.size, 10);
    w.defineModel('s2-mainframe', () => mainframe(rnd), Mainframe.size, 6);
    w.defineModel('s2-turret', () => rackTurret(rnd), RackTurret.size, 6);
    w.defineModel('s2-fan', () => { const f = coolingFan(); f.blades.name = 'blades'; return f.root; }, CoolingFan.size, 6);
    w.defineModel('pickup-capsule', capsuleItem, 0.04, 8);
    w.defineModel('pickup-gold', goldBar, 0.035, 10);
    w.forces = fanForces(w);
    const g = w.geom, R = g.hw + 1.2, Y = (f: number) => f * g.hh;
    const wave = (y: number, n: number, ph = 0) => () => { for (let i = 0; i < n; i++) w.spawnEnemy(StaleNode, R + i * 1.2, Y(y), [0, 0, Y(y), ph + i * 0.6]); };
    const redWave = (y: number, n: number) => () => { for (let i = 0; i < n; i++) w.spawnEnemy(i === n - 1 ? RedNode : StaleNode, R + i * 1.1, Y(y), [2, 0, Y(y), i * 0.5]); };
    const dive = (s: number, y: number, n: number, red = false) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(red && i === n - 1 ? RedNode : StaleNode, R + i * 0.9, s * g.hh, [1, s, Y(y), 0]); if (e) e.t = -i * 0.22; } };
    const hold = (y: number) => () => w.spawnEnemy(RedNode, R, Y(y), [3, 0, Y(y), 0]);
    const mf = (y: number, stop = 0.45) => () => w.spawnEnemy(Mainframe, R + 0.5, Y(y), [0, 0, Y(y), g.hw * stop]);
    const tur = (side: number) => () => w.spawnEnemy(RackTurret, R, 0, [0, side]);
    const fan = (side: number) => () => w.spawnEnemy(CoolingFan, R + 1, 0, [0, side]);
    this.a = new Timeline([
      [0.6, wave(0.3, 6)], [2.2, redWave(-0.3, 5)], [4, tur(-1)], [4.6, tur(1)], [5.5, dive(1, 0.15, 6, true)],
      [7.5, fan(-1)], [8.5, wave(0.45, 5, 1)], [10, mf(0.0)], [11, dive(-1, -0.2, 6, true)], [12.5, fan(1)],
      [13.5, hold(0.35)], [14, hold(-0.35)], [15.5, redWave(0.1, 6)], [17, tur(-1)], [17.5, fan(-1)], [18.5, wave(-0.4, 6)],
      [20, mf(0.35, 0.5)], [20.5, mf(-0.35, 0.6)], [22, dive(1, 0.25, 7, true)], [24, fan(1)], [24.6, fan(-1)], [26, redWave(0, 6)],
    ]);
    this.b = new Timeline([
      [0.5, wave(0.35, 6)], [1.5, wave(-0.35, 6, 1)], [3, fan(-1)], [3.6, tur(1)], [4.5, redWave(0.05, 6)], [6, mf(0.3)], [6.4, mf(-0.3, 0.6)],
      [8, dive(-1, -0.15, 7, true)], [9.5, fan(1)], [10.5, hold(0)], [11.5, tur(-1)], [12, tur(1)], [13, wave(0, 8)],
    ]);
  }
  protected makeMid(w: World) { const m = content.stages.s2.midboss; return new ThermalRunaway(w, makeRng(9), m.hint, m.name); }
  protected makeBoss(w: World) { const b = content.stages.s2.boss; return new DriftEngine(w, makeRng(19), { p1: b.p1, p2: b.p2, p3: b.p3 }, b.name); }
}
