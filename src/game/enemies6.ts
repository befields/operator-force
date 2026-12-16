import type { EnemyDef, Enemy, World } from './world';
import { CourierCrystal } from './enemies4';

/**
 * Stage 6 enemy families (horizontal; enter from the right): shadow orbs (waves; red ones carry
 * capsules), swarm shards (fast flocks that curl toward the player), rogue agents (stop, fan
 * fire, leave) and patch couriers on the lattice that carry Full Stack items.
 * Params: p[0] pattern, p[1] side/direction, p[2] base y, p[3] phase/extra.
 */
const RED = '#ff2a4a', CYAN = '#3ad8ff', WHITE = '#f2f4f8';
const shootAimed = (e: Enemy, w: World, dt: number, every: number, n = 1, spread = 0, sp = 6, col = RED) => {
  e.fire -= dt; if (e.fire <= 0 && w.onScreen(e.x, e.y, -0.5) && e.x > -w.geom.hw * 0.3) { w.fireAimed(e.x, e.y, n, spread, sp, col); e.fire = every * (0.8 + w.rnd() * 0.4); }
};

export const ShadowOrb: EnemyDef = {
  name: 'shadow orb', model: 's6-orb', size: 0.05, hp: 3, radius: 0.5, score: 120, air: true, explode: 0.8, lift: 0.1,
  update(e, w, dt) {
    const g = w.geom, t = e.t, pat = e.p[0];
    if (pat === 0) { e.x -= 6.5 * dt; e.y = e.p[2] + Math.sin(t * 2.2 + e.p[3]) * g.hh * 0.28; }
    else if (pat === 1) { const s = e.p[1] || 1, k = Math.min(1, t * 0.6); e.x -= 7.5 * dt; e.y = s * g.hh * 1.05 * (1 - k) + e.p[2] * k; }
    else { // loop: enter, circle once, leave
      const c = Math.min(1, t * 0.8); e.x -= (t < 1.2 || t > 3.6 ? 7 : 2) * dt; e.y = e.p[2] + Math.sin(Math.max(0, t - 1.2) * 2.6) * g.hh * 0.3 * c;
    }
    e.rotY = Math.PI; e.rotX = t * 2;
    shootAimed(e, w, dt, 2.6, 1, 0, 6, RED);
  },
};
export const RedOrb: EnemyDef = { ...ShadowOrb, name: 'red orb', model: 's6-red', hp: 4, score: 250, drop: 'capsule' };

export const SwarmShard: EnemyDef = {
  name: 'swarm shard', model: 's6-shard', size: 0.035, hp: 1, radius: 0.55, score: 60, air: true, explode: 0.6, lift: 0.1,
  update(e, w, dt) {
    const t = e.t;
    if (t < 0) return;
    e.x -= 9 * dt;
    if (t > 0.6 && t < 2.2) { const p = w.nearestPilot(e.x, e.y); if (p) e.y += Math.sign(p.y - e.y) * Math.min(Math.abs(p.y - e.y), 3.2 * dt); }
    e.rotY = Math.PI; e.rotX = t * 9; e.rotZ = Math.sin(t * 6) * 0.4;
  },
};

export const RogueAgent: EnemyDef = {
  name: 'rogue agent', model: 's6-agent', size: 0.085, hp: 12, radius: 0.45, score: 500, air: true, explode: 1.4, lift: 0.1, drop: 'gold',
  update(e, w, dt) {
    const t = e.t, stop = e.p[3] || w.geom.hw * 0.5;
    if (t < 6 && e.x > stop) e.x -= 6 * dt * Math.max(0.2, Math.min(1, (e.x - stop) / 2)); else if (t >= 6) { e.x += 3 * dt; e.y += (e.y > 0 ? 1 : -1) * 4 * dt; }
    e.y += (e.p[2] + Math.sin(t * 1.1) * 0.6 - e.y) * Math.min(1, dt * 2);
    e.rotY = Math.PI; e.rotX = Math.sin(t * 1.4) * 0.3;
    e.fire -= dt; if (e.fire <= 0 && t > 1 && t < 6 && w.onScreen(e.x, e.y, -0.5)) { w.fireAimed(e.x, e.y, 5, 0.18, 5.5, (Math.floor(t) % 2) ? CYAN : WHITE); e.fire = 1.5; }
  },
};

export const CourierCapsule: EnemyDef = { ...CourierCrystal, drop: 'capsule' };
