import type * as THREE from 'three';
import content from '../../content/content.json';
import { makeRng } from '../../core/rng';
import type { Input } from '../../core/input';
import { createCoreEnv } from '../../render/envs/core';
import { goldBar } from '../../render/models1';
import { capsuleItem } from '../../render/models2';
import { bitItem, crystalItem, missileItem, patchCourier, speedItem } from '../../render/models4';
import { rogueAgent, shadowOrb, swarmShard } from '../../render/models6';
import { World } from '../world';
import { CourierBit, CourierCrystal, CourierMissile } from '../enemies4';
import { CourierCapsule, RedOrb, RogueAgent, ShadowOrb, SwarmShard } from '../enemies6';
import { BlackBox, ShadowModel } from '../bosses/stage6Bosses';
import { Timeline } from './stage';
import { ScriptedStage } from './scripted';

/**
 * Stage 6 "The Core" (horizontal, then a 3D finale; Full Stack kit). Shadow AI: unmanaged
 * models. Couriers on the lattice carry pod items; red orbs carry meter capsules.
 */
export class Stage6 extends ScriptedStage {
  constructor(envMap: THREE.Texture, input: Input) {
    super('s6', new World('horizontal', createCoreEnv(envMap), input));
    const w = this.world;
    w.defineModel('s6-orb', () => shadowOrb(), ShadowOrb.size, 30);
    w.defineModel('s6-red', () => shadowOrb(true), RedOrb.size, 8);
    w.defineModel('s6-shard', swarmShard, SwarmShard.size, 40);
    w.defineModel('s6-agent', rogueAgent, RogueAgent.size, 6);
    w.defineModel('s4-courier', () => patchCourier().root, CourierCrystal.size, 4);
    for (const [i, c] of ['#ff3a2a', '#3a9aff', '#ffc23a'].entries()) w.defineModel(`pickup-crystal-${i}`, () => crystalItem(c), 0.04, 3);
    w.defineModel('pickup-bit', bitItem, 0.045, 2);
    w.defineModel('pickup-missile', missileItem, 0.045, 2);
    w.defineModel('pickup-speed', speedItem, 0.045, 2);
    w.defineModel('pickup-capsule', capsuleItem, 0.04, 8);
    w.defineModel('pickup-gold', goldBar, 0.035, 10);
    const g = w.geom, R = g.hw + 1.2, Y = (f: number) => f * g.hh;
    const wave = (y: number, n: number, ph = 0, redLast = false) => () => { for (let i = 0; i < n; i++) w.spawnEnemy(redLast && i === n - 1 ? RedOrb : ShadowOrb, R + i * 1.2, Y(y), [0, 0, Y(y), ph + i * 0.6]); };
    const dive = (s: number, y: number, n: number, red = false) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(red && i === n - 1 ? RedOrb : ShadowOrb, R + i * 0.9, s * g.hh, [1, s, Y(y), 0]); if (e) e.t = -i * 0.22; } };
    const loop = (y: number, n: number) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(i === n - 1 ? RedOrb : ShadowOrb, R + i * 0.8, Y(y), [2, 0, Y(y), 0]); if (e) e.t = -i * 0.25; } };
    const swarm = (y: number, n: number) => () => { for (let i = 0; i < n; i++) { const e = w.spawnEnemy(SwarmShard, R + (i % 4) * 0.5, Y(y) + ((i % 3) - 1) * 0.6, [0]); if (e) e.t = -Math.floor(i / 3) * 0.18; } };
    const agent = (y: number, stop = 0.5) => () => w.spawnEnemy(RogueAgent, R + 0.6, Y(y), [0, 0, Y(y), g.hw * stop]);
    const courier = (def: typeof CourierCrystal, side = -1) => () => w.spawnEnemy(def, R, 0, [0, side]);
    this.a = new Timeline([
      [0.5, courier(CourierCrystal)], [1.5, wave(0.3, 6)], [3.5, wave(-0.3, 6, 1, true)], [5.5, swarm(0.1, 12)], [7, courier(CourierCapsule, 1)],
      [8, agent(0.35)], [9.5, dive(1, 0.15, 6, true)], [11.5, courier(CourierBit)], [12.5, swarm(-0.3, 12)], [14, agent(-0.35, 0.55)],
      [15.5, loop(0.2, 6)], [17, courier(CourierMissile, 1)], [18, dive(-1, -0.2, 7, true)], [20, swarm(0.35, 15)], [21.5, agent(0, 0.45)],
      [23, courier(CourierCapsule)], [24, wave(0, 8, 0, true)], [26, courier(CourierCrystal, 1)],
    ]);
    this.b = new Timeline([
      [0.5, swarm(0.2, 12)], [1.5, swarm(-0.2, 12)], [3, courier(CourierCapsule, 1)], [4, agent(0.4)], [4.5, agent(-0.4, 0.6)],
      [6.5, loop(-0.1, 7)], [8, courier(CourierCrystal)], [9, dive(1, 0.2, 7, true)], [10.5, swarm(0, 18)], [12, courier(CourierBit, 1)], [13, wave(0.3, 6, 0, true)],
    ]);
  }
  protected makeMid(w: World) { const m = content.stages.s6.midboss; return new ShadowModel(w, makeRng(66), m.hint, m.name); }
  protected makeBoss(w: World) { const b = content.stages.s6.boss; return new BlackBox(w, { p1: b.p1, p2: b.p2, p3: b.p3 }, b.name); }
}
