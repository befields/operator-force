import type { PadState } from '../core/input';
import type { World } from './world';

/**
 * Attract-mode pilot. Lines up with a target lane (boss armor/weak point first, else
 * the nearest enemy, else pickups), sidesteps nearby bullets, fires in bursts and
 * charges the AI Beam on a cycle. Writes into a PadState after input polling.
 */
export class Autopilot {
  private t = 0; private prevA = false; private prevB = false; private prevC = false; private lane = 0;
  constructor(private id = 0) {}

  drive(w: World, pad: PadState, dt: number) {
    this.t += dt;
    const p = w.pilots[this.id]; const v = w.orientation === 'vertical'; const g = w.geom;
    if (!p.joined) return;
    // target lane: across-scroll coordinate (x on vertical stages, y on horizontal)
    let tgt: number | null = null, best = Infinity;
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i]; if (e.dead || e.immune || !w.onScreen(e.x, e.y)) continue;
      const along = v ? e.y - p.y : e.x - p.x; if (along < 0) continue;
      const score = (e.boss ? -50 : 0) + (e.def.beamOnly ? -40 : 0) + Math.abs(v ? e.x - p.x : e.y - p.y) + along * 0.3;
      if (score < best) { best = score; tgt = v ? e.x : e.y; }
    }
    for (let i = 0; i < w.pickups.count && tgt === null; i++) { const it = w.pickups.items[i]; tgt = v ? it.x : it.y; }
    if (tgt === null) tgt = Math.sin(this.t * 0.4) * (v ? g.hw : g.hh) * 0.5;
    this.lane += (tgt - this.lane) * Math.min(1, dt * 3);
    const cur = v ? p.x : p.y;
    let side = Math.max(-1, Math.min(1, (this.lane - cur) * 1.2));
    // home position along the scroll axis: low on vertical, left on horizontal
    const home = v ? -g.hh * 0.55 : -g.hw * 0.6, along = v ? p.y : p.x;
    let fwd = Math.max(-1, Math.min(1, (home - along) * 0.6));
    // dodge: push away from the closest bullet that is about to arrive
    let dx = 0, dy = 0, near = Infinity;
    for (let i = 0; i < w.bolts.count; i++) {
      const b = w.bolts.items[i]; const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < w.shipWidth * 1.6 && d < near) { near = d; dx = p.x - b.x; dy = p.y - b.y; }
    }
    if (near < Infinity) { const l = Math.hypot(dx, dy) || 1; const sx = dx / l, sy = dy / l; if (v) { side = sx * 1.2; fwd = sy; } else { side = sy * 1.2; fwd = sx; } }
    pad.x = v ? side : fwd; pad.y = v ? fwd : side;
    const l = Math.hypot(pad.x, pad.y); if (l > 1) { pad.x /= l; pad.y /= l; }
    // fire: hold A (autofire); every 6 s hold C for 2 s to charge and fire the beam
    const cyc = this.t % 6; const c = cyc > 3.6 && cyc < 5.6; const a = !c;
    const b = false;
    pad.aDown = a && !this.prevA; pad.aUp = !a && this.prevA; pad.a = a;
    pad.c = c; pad.cDown = c && !this.prevC; pad.cUp = !c && this.prevC;
    pad.bDown = b && !this.prevB; pad.b = b; pad.source = 'none';
    this.prevA = a; this.prevB = b; this.prevC = c;
  }
}
