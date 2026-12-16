import type { EnemyDef, Enemy, World } from './world';

/**
 * Stage 3 enemy families (vertical; enter from the top): storm jets in formations (a fully
 * destroyed red squadron drops a POW), storm pods (tough), island turrets (structures, gold)
 * and the escort carrier that brings Side Fighters.
 * Params: p[0] pattern, p[1] direction, p[2] stop height or lane, p[3] x0, p[4] squadron id.
 */
const ORANGE = '#ff7a1a', MAGENTA = '#ff3ad0';
const aimed = (e: Enemy, w: World, dt: number, every: number, n = 1, spread = 0.2, sp = 5.5, col = ORANGE) => {
  e.fire -= dt; if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.4) && e.y > -w.geom.hh * 0.2) { w.fireAimed(e.x, e.y, n, spread, sp, col); e.fire = every * (0.8 + w.rnd() * 0.4); }
};

export const StormJet: EnemyDef = {
  name: 'storm jet', model: 's3-jet', size: 0.1, hp: 2, radius: 0.42, score: 120, air: true, explode: 0.8, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, pat = e.p[0], dir = e.p[1] || 1;
    if (pat === 0) { e.y -= 5 * dt; e.x = e.p[3] + Math.sin(t * 1.8) * 1.4 * dir; }
    else if (pat === 1) { // loop in from the side, cross, exit
      const R = g.hw * 0.7; e.x = e.p[3] + dir * R * Math.sin(Math.min(t * 0.8, Math.PI)); e.y = g.hh + 1 - t * 3.6;
    } else { // dive then pull up and away
      if (t < 1.4) e.y -= 7 * dt; else { e.y += (t - 1.4) * 5 * dt - 2 * dt; e.x += dir * 5 * dt; }
    }
    e.rotY = Math.atan2(-(e.x - (e.p[5] || e.x)), 1) * 0.6; e.p[5] = e.x; e.rotZ = Math.sin(t * 2) * 0.3;
    aimed(e, w, dt, 2.8, 1, 0, 5);
  },
};
export const RedJet: EnemyDef = { ...StormJet, name: 'red squadron', model: 's3-red', hp: 3, score: 200 };

export const StormPod: EnemyDef = {
  name: 'storm pod', model: 's3-pod', size: 0.13, hp: 14, radius: 0.42, score: 400, air: true, explode: 1.3, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, stop = e.p[2] || g.hh * 0.45;
    if (t < 1.5) e.y = g.hh + 1.2 - (g.hh + 1.2 - stop) * Math.sin(t / 1.5 * Math.PI / 2);
    else if (t < 8) e.x += Math.sin(t) * dt * 1.2; else e.y -= 6 * dt;
    e.rotY += dt * 1.2;
    e.fire -= dt; if (t > 1.3 && e.fire <= 0) { w.fireRadial(e.x, e.y, 8, 3.8, t, MAGENTA); e.fire = 2; }
  },
};

export const IslandTurret: EnemyDef = {
  name: 'island turret', model: 's3-island', size: 0.12, hp: 16, radius: 0.42, score: 800, air: false, drop: 'gold', explode: 1.4, lift: -0.3,
  update(e, w, dt) { e.y -= w.scrollSpeed * dt; e.rotY += dt * 0.2; aimed(e, w, dt, 1.8, 2, 0.25, 5); },
};

/** Escort carrier: slow gunship that drops the Side Fighters item. */
export const Carrier: EnemyDef = {
  name: 'escort carrier', model: 's3-carrier', size: 0.15, hp: 18, radius: 0.4, score: 1000, air: true, drop: 'side', explode: 1.4, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t; if (t < 1.6) e.y = g.hh + 1.5 - (g.hh * 0.45) * Math.sin(t / 1.6 * Math.PI / 2); else if (t > 9) e.y -= 6 * dt; else e.x += Math.cos(t * 0.8) * dt * 1.5;
    aimed(e, w, dt, 1.6, 3, 0.2, 5);
  },
};
