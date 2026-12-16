import { DriftDrone, RelayGunship, RelayPlatform } from './enemies1';
import type { EnemyDef } from './world';

/** Stage 5 enemy families: dependency drones, tamper gunships, build turrets (gold), couriers and mines. */
export const DepDrone: EnemyDef = { ...DriftDrone, name: 'dependency drone', model: 's5-drone' };
export const TamperShip: EnemyDef = { ...RelayGunship, name: 'tamper gunship', model: 's5-gunship' };
export const BuildTurret: EnemyDef = { ...RelayPlatform, name: 'build turret', model: 's5-turret', hp: 18 };
/** Couriers: signed ones drop a glowing P; counterfeit ones drop an identical-looking P without the glow (set via onDeath). */
export const SignedCourier: EnemyDef = { ...RelayGunship, name: 'courier', model: 's5-courier', hp: 8, score: 500, drop: 'P' };
export const FakeCourier: EnemyDef = { ...RelayGunship, name: 'courier', model: 's5-courier', hp: 8, score: 500, drop: null };
export const BCourier: EnemyDef = { ...RelayGunship, name: 'courier', model: 's5-courier', hp: 8, score: 500, drop: 'B' };

/** Mine: drifts, blinks, then bursts into a ring of bolts unless shot first. */
export const Mine: EnemyDef = {
  name: 'mine', model: 's5-mine', size: 0.06, hp: 2, radius: 0.5, score: 50, air: true, explode: 0.7, lift: 0.1,
  update(e, w, dt) {
    e.y -= w.scrollSpeed * 0.3 * dt; e.rotY += dt * 2;
    const core = e.inst?.getObjectByName('core'); if (core) core.visible = Math.floor(e.t * (e.t > 2 ? 12 : 4)) % 2 === 0;
    if (e.t > 3) { w.fireRadial(e.x, e.y, 8, 3.8, e.t, '#ff3ad0'); w.spark(e.x, e.y, '#ff3ad0', 2.5); e.dead = true; w.emit({ type: 'explosion', size: 0.7 }); }
  },
};
