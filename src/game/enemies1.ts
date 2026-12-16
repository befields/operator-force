import type { EnemyDef, Enemy, World } from './world';

/**
 * Stage 1 enemy families: drift drones (air), relay gunships (air), relay platforms
 * (structures that drop gold), courier gunships (carry P / B items).
 * Params: p[0] pattern, p[1] direction/phase, p[2] stop height, p[3] extra.
 */
const fireAimedSometimes = (e: Enemy, w: World, dt: number, every: number, n = 1, spread = 0.2, speed = 6) => {
  e.fire -= dt;
  if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.4)) { w.fireAimed(e.x, e.y, n, spread, speed); e.fire = every * (0.8 + w.rnd() * 0.4); }
};

export const DriftDrone: EnemyDef = {
  name: 'drift drone', model: 'drone', size: 0.095, hp: 2, radius: 0.42, score: 100, air: true, explode: 0.8, lift: 0.08,
  update(e, w, dt) {
    const g = w.geom, t = e.t, pat = e.p[0], dir = e.p[1] || 1;
    if (pat === 0) { e.y -= 4.2 * dt; e.x = e.p[3] + Math.sin(t * 2.2 + e.p[2]) * 1.6; }
    else if (pat === 1) { // swoop: arc in from the top corner, sweep across, exit
      const R = g.hw * 0.75, wv = 0.9;
      e.x = e.p[3] + dir * R * (1 - Math.cos(t * wv)); e.y = g.hh + 1 - R * 1.3 * Math.sin(Math.min(t * wv, Math.PI * 0.8));
      if (t * wv > Math.PI * 0.8) e.y -= (t - Math.PI * 0.8 / wv) * 6;
    } else { // stop and go
      const stop = e.p[2] || g.hh * 0.45;
      if (t < 1.2) e.y = g.hh + 1 - (g.hh + 1 - stop) * Math.sin(t / 1.2 * Math.PI / 2);
      else if (t < 3.6) e.x += Math.sin(t * 3) * dt * 1.2;
      else e.y -= (t - 3.6) * 9 * dt;
    }
    e.rotY = Math.sin(t * 1.5) * 0.4;
    fireAimedSometimes(e, w, dt, 2.6, 1, 0, 5.5);
  },
};

export const RelayGunship: EnemyDef = {
  name: 'relay gunship', model: 'gunship', size: 0.13, hp: 12, radius: 0.4, score: 300, air: true, explode: 1.2, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, stop = e.p[2] || g.hh * 0.5;
    if (t < 1.4) e.y = g.hh + 1.5 - (g.hh + 1.5 - stop) * Math.sin(t / 1.4 * Math.PI / 2);
    else if (t < 7) { e.x += Math.cos(t * 0.9) * dt * 1.6 * (e.p[1] || 1); }
    else e.y -= (t - 7) * 10 * dt;
    e.rotY = Math.sin(t * 0.9) * 0.15;
    e.fire -= dt;
    if (t > 1.2 && e.fire <= 0) { w.fireAimed(e.x, e.y - 0.4, 3, 0.2, 6); e.fire = 1.7; }
  },
};

export const Courier: EnemyDef = { ...RelayGunship, name: 'courier', model: 'courier', hp: 8, score: 500, drop: 'P' };
export const CourierB: EnemyDef = { ...RelayGunship, name: 'courier', model: 'courier', hp: 8, score: 500, drop: 'B' };

export const RelayPlatform: EnemyDef = {
  name: 'relay platform', model: 'platform', size: 0.15, hp: 22, radius: 0.42, score: 1000, air: false, drop: 'gold3', explode: 1.6, lift: -0.25,
  update(e, w, dt) {
    e.y -= w.scrollSpeed * dt; e.rotY += dt * 0.3;
    e.fire -= dt;
    if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5) && e.y > -w.geom.hh * 0.3) { w.fireAimed(e.x, e.y, 1, 0, 5, '#ff7a1a'); e.fire = 1.8; }
  },
};

/** Satellite relay node of the mid-boss: orbits the jammer and projects its shield. */
export const JammerNode: EnemyDef = {
  name: 'relay node', model: 'drone', size: 0.1, hp: 26, radius: 0.5, score: 800, air: true, explode: 1, lift: 0.1,
  update(e, w, dt) { e.rotY += dt * 2; fireAimedSometimes(e, w, dt, 1.6, 1, 0, 6); },
};

/** Invisible hit part used by boss controllers; position and HP are managed by the controller. */
export const Part: EnemyDef = { name: 'part', model: '', size: 0.1, hp: 1, radius: 0.5, score: 0, air: false, update() {} };
export const ArmorPart: EnemyDef = { ...Part, name: 'armor', beamOnly: true };
