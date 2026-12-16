import type { EnemyDef, Enemy, World } from './world';

/**
 * Stage 2 enemy families (horizontal; enter from the right): stale nodes (air waves;
 * red ones carry capsules), legacy mainframes (tough), rack turrets on floor/ceiling,
 * and cooling fans (hazards: air columns push the ship, blades block shots).
 * Params: p[0] pattern, p[1] side/direction, p[2] base y, p[3] phase/extra.
 */
const ORANGE = '#ff7a1a', MAGENTA = '#ff3ad0';
const floorY = (w: World, side: number) => side * w.geom.hh * 0.84;
const shootAimed = (e: Enemy, w: World, dt: number, every: number, n = 1, spread = 0, sp = 6, col = ORANGE) => {
  e.fire -= dt; if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5) && e.x > -w.geom.hw * 0.3) { w.fireAimed(e.x, e.y, n, spread, sp, col); e.fire = every * (0.8 + w.rnd() * 0.4); }
};

export const StaleNode: EnemyDef = {
  name: 'stale node', model: 's2-node', size: 0.055, hp: 2, radius: 0.5, score: 100, air: true, explode: 0.8, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, pat = e.p[0];
    if (pat === 0) { e.x -= 6.5 * dt; e.y = e.p[2] + Math.sin(t * 2.4 + e.p[3]) * g.hh * 0.25; }
    else if (pat === 1) { // dive from top or bottom, level out on the lane, leave left
      const s = e.p[1] || 1, k = Math.min(1, t * 0.6); e.x -= 7.5 * dt; e.y = s * g.hh * 1.05 * (1 - k) + e.p[2] * k;
    } else if (pat === 2) { // snake line
      e.x -= 5.5 * dt; e.y = e.p[2] + Math.sin(e.x * 0.55 + e.p[3]) * g.hh * 0.32;
    } else { // stop, fire, retreat
      if (t < 1.2) e.x -= 9 * dt * (1.2 - t); else if (t > 3.5) e.x += 8 * dt; e.y = e.p[2];
    }
    e.rotY = Math.PI; e.rotX = t * 3;
    shootAimed(e, w, dt, 2.8);
  },
};
/** Red stale node: drops a capsule. */
export const RedNode: EnemyDef = { ...StaleNode, name: 'red node', model: 's2-red', hp: 3, score: 200, drop: 'capsule' };

export const Mainframe: EnemyDef = {
  name: 'legacy mainframe', model: 's2-mainframe', size: 0.08, hp: 14, radius: 0.45, score: 400, air: true, explode: 1.4, lift: 0.1,
  update(e, w, dt) {
    const t = e.t, stop = e.p[3] || w.geom.hw * 0.5;
    if (e.x > stop && t < 7) e.x -= 4.5 * dt; else if (t >= 7) e.x -= 5 * dt;
    e.y = e.p[2] + Math.sin(t * 0.9) * 0.6; e.rotY = Math.PI - 0.3;
    e.fire -= dt; if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5)) { w.fireAimed(e.x, e.y, 3, 0.2, 5.5, MAGENTA); e.fire = 1.8; }
  },
};

export const RackTurret: EnemyDef = {
  name: 'rack turret', model: 's2-turret', size: 0.06, hp: 6, radius: 0.5, score: 300, air: false, explode: 1, lift: 0.05, drop: 'gold',
  update(e, w, dt) {
    const side = e.p[1] || -1; e.x -= w.scrollSpeed * dt; e.y = floorY(w, side) - side * 0.1;
    e.rotX = side > 0 ? Math.PI : 0;
    const gun = e.inst?.getObjectByName('gun'); const a = w.aimAngle(e.x, e.y); if (gun) gun.rotation.z = side > 0 ? -a : a;
    e.fire -= dt; if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5)) { w.bolt(e.x, e.y, a, 5.5, ORANGE); e.fire = 1.7 + w.rnd() * 0.5; }
  },
};

/**
 * Cooling fan: a hazard on the floor (p[1]=-1) or ceiling (+1). Its air column pushes ships
 * away from it; the blades block shots. It cannot be destroyed (the stage gimmick).
 */
export const CoolingFan: EnemyDef = {
  name: 'cooling fan', model: 's2-fan', size: 0.085, hp: 1, radius: 0.5, score: 0, air: false, hazard: true, lift: 0, explode: 0,
  update(e, w, dt) {
    const side = e.p[1] || -1; e.x -= w.scrollSpeed * dt; e.y = side * w.geom.hh * 0.9;
    e.rotX = side > 0 ? Math.PI : 0;
    const b = e.inst?.getObjectByName('blades'); if (b) b.rotation.y += dt * 14;
  },
};
/** Push applied by every on-screen fan to ships in its column (used as World.forces). */
export function fanForces(w: World) {
  return (p: { x: number; y: number }, dt: number) => {
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i]; if (e.def !== CoolingFan || e.dead) continue;
      const half = w.shipWidth * 0.75; if (Math.abs(p.x - e.x) > half) continue;
      const side = e.p[1] || -1, k = 1 - Math.abs(p.x - e.x) / half;
      p.y -= side * 7.5 * k * dt;
    }
  };
}

/** Boss parts and spawns. */
export const VentHeat: EnemyDef = { ...StaleNode, name: 'heat drone', hp: 2, score: 50 };
