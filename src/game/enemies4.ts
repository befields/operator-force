import type { EnemyDef, Enemy, World } from './world';

/**
 * Stage 4 enemy families (horizontal; enemies enter from the right and face the player):
 * sprawl drones (air waves), zombie VMs (tough air units), snapshot crawlers (floor or
 * ceiling turrets) and Patch Couriers (walkers that drop Pod kit items).
 * Params: p[0] pattern, p[1] floor(-1)/ceiling(+1) or direction, p[2] base y, p[3] amplitude.
 */
const MAGENTA = '#ff3ad0', ORANGE = '#ff7a1a';
const floorY = (w: World, side: number) => side * w.geom.hh * 0.84;

export const SprawlDrone: EnemyDef = {
  name: 'sprawl drone', model: 's4-drone', size: 0.06, hp: 2, radius: 0.45, score: 100, air: true, explode: 0.8, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, pat = e.p[0];
    if (pat === 0) { e.x -= 6.2 * dt; e.y = e.p[2] + Math.sin(t * 2.6 + e.p[3]) * g.hh * 0.22; }
    else if (pat === 1) { // swoop in from top/bottom toward the centre line, then leave left
      const s = e.p[1] || 1; e.x -= 7 * dt; e.y = s * g.hh * (1.05 - Math.min(1, t * 0.55)) * 0.9 + e.p[2] * Math.min(1, t * 0.55);
    } else { // approach, then turn toward the nearest pilot
      if (t < 1.1) e.x -= 8 * dt;
      else { const p = w.nearestPilot(e.x, e.y); const ty = p ? p.y : 0; e.y += Math.sign(ty - e.y) * Math.min(Math.abs(ty - e.y), 3.2 * dt); e.x -= 9.5 * dt; }
    }
    e.rotY = Math.PI + Math.sin(t * 3) * 0.2; e.rotZ = Math.sin(t * 2.6 + e.p[3]) * 0.25;
    e.fire -= dt;
    if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5) && e.x > -w.geom.hw * 0.2) { w.fireAimed(e.x, e.y, 1, 0, 6, ORANGE); e.fire = 2.6 + w.rnd(); }
  },
};

export const ZombieVm: EnemyDef = {
  name: 'zombie vm', model: 's4-vm', size: 0.085, hp: 12, radius: 0.42, score: 400, air: true, explode: 1.3, lift: 0.1,
  update(e, w, dt) {
    const t = e.t, stopX = e.p[3] || w.geom.hw * 0.45;
    if (e.x > stopX && t < 6) e.x -= 5 * dt; else e.x -= (t > 6 ? 5 : 0.6) * dt;
    e.y = e.p[2] + Math.sin(t * 1.1) * 0.5;
    e.rotY = Math.PI + Math.sin(t * 0.8) * 0.2; e.rotX = Math.sin(t * 0.6) * 0.15;
    e.fire -= dt;
    if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5)) { w.fireAimed(e.x, e.y, 3, 0.22, 5.5, MAGENTA); e.fire = 1.9; }
  },
};

/** Ceiling (p[1]=+1) or floor (p[1]=-1) turret walker. Rides the terrain scroll. */
export const SnapshotCrawler: EnemyDef = {
  name: 'snapshot crawler', model: 's4-crawler', size: 0.07, hp: 6, radius: 0.45, score: 300, air: false, explode: 1, lift: 0.05,
  update(e, w, dt) {
    const side = e.p[1] || -1;
    e.x -= (w.scrollSpeed + 0.8) * dt; e.y = floorY(w, side) - side * 0.15;
    e.rotX = side > 0 ? Math.PI : 0;
    const gun = e.inst?.getObjectByName('gun');
    const a = w.aimAngle(e.x, e.y);
    if (gun) gun.rotation.z = side > 0 ? -a : a; // aim (mirrored on the ceiling)
    e.fire -= dt;
    if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5)) { w.bolt(e.x, e.y, a, 5.5, ORANGE); e.fire = 1.6 + w.rnd() * 0.6; }
  },
};

const courierBase: EnemyDef = {
  name: 'patch courier', model: 's4-courier', size: 0.075, hp: 4, radius: 0.5, score: 300, air: false, explode: 0.9, lift: 0.05,
  update(e: Enemy, w: World, dt: number) {
    const side = e.p[1] || -1;
    e.x -= (w.scrollSpeed + 1.6) * dt; e.y = floorY(w, side) - side * 0.12 + Math.abs(Math.sin(e.t * 9)) * 0.08;
    e.rotX = side > 0 ? Math.PI : 0; e.rotY = Math.PI; // walks toward the player
  },
};
export const CourierCrystal: EnemyDef = { ...courierBase, drop: 'crystal' };
export const CourierBit: EnemyDef = { ...courierBase, drop: 'bit' };
export const CourierMissile: EnemyDef = { ...courierBase, drop: 'missile' };
export const CourierSpeed: EnemyDef = { ...courierBase, drop: 'speed' };

/** Boss parts: positioned by the boss controller every frame. */
export const TanglePart: EnemyDef = { name: 'tangle part', model: '', size: 0.1, hp: 1, radius: 0.5, score: 0, air: false, update() {} };
export const TangleArmor: EnemyDef = { ...TanglePart, name: 'tangle armor', beamOnly: true };
export const TangleSpawn: EnemyDef = { ...SprawlDrone, name: 'tangle spawn', hp: 2, score: 50 };
