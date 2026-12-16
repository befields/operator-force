import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { fighter } from '../../render/models';
import { makeRng } from '../../core/rng';
import type { Kit, Pilot, PickupKind, World } from '../world';
import { UPTIME, UptimeRules } from './uptimeRules';

/**
 * Uptime kit (Stage 3, vertical): uptime bar instead of lives, timed POW weapons,
 * Side Fighters (ACM), Playbook Strike for 8 uptime, A+B failover loop.
 */
export class UptimeKit implements Kit {
  readonly id = 'uptime';
  readonly rules: UptimeRules;
  charging = false;
  loopT = 0;
  private fireCd = 0; private sideCd = 0; private bCd = 0; private alt = 0;
  private sideObjs: THREE.Group[] = []; readonly sidePos = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  constructor(w: World, readonly pilotId: number) {
    this.rules = new UptimeRules(w.difficulty === 'booth');
    for (let i = 0; i < 2; i++) {
      const m = fighter(makeRng(77 + i), 'p2'); m.scale.setScalar(w.shipScale * 0.55);
      const g = new THREE.Group(); g.add(m); g.visible = false; w.scene.add(g); this.sideObjs.push(g);
    }
  }
  firingBeam() { return false; }

  update(p: Pilot, w: World, dt: number) {
    const pad = w.input.pads[p.id], r = this.rules;
    this.fireCd -= dt; this.sideCd -= dt; this.bCd -= dt; this.loopT = Math.max(0, this.loopT - dt);
    if (r.tick(dt) && p.alive && !w.god) { w.killPilot(p); return; }
    for (let i = 0; i < 2; i++) {
      const sp = this.sidePos[i], s = i ? 1 : -1, tx = p.x + s * w.shipWidth * 1.25, ty = p.y - w.shipWidth * 0.15, k = Math.min(1, dt * 10);
      sp.x += (tx - sp.x) * k; sp.y += (ty - sp.y) * k;
      if (r.sides[i] > 0 && w.absorbBolts(sp.x, sp.y, w.shipWidth * 0.18) > 0) { r.hitSide(i); if (r.sides[i] === 0) { w.spark(sp.x, sp.y, '#ffb070', 3); w.sfx('explodeS'); } }
    }
    if (pad.bDown && this.bCd <= 0) {
      if (pad.a) { if (r.useLoop()) { this.loopT = UPTIME.LOOP_S; p.invuln = Math.max(p.invuln, UPTIME.LOOP_S + 0.2); w.emit({ type: 'loop', pilot: p.id }); w.sfx('launch'); } }
      else if (r.useBomb()) w.bomb(p);
      this.bCd = 0.4;
    }
    if ((pad.aDown || pad.a) && this.fireCd <= 0 && this.loopT <= 0) this.fire(p, w);
  }

  private fire(p: Pilot, w: World) {
    const r = this.rules, nose = w.shipScale * 2.0, x = p.x, y = p.y + nose, s = w.shipScale;
    const cols = p.id === 0 ? ['#ff4a3a', '#ffd0c8'] : ['#ffd36b', '#fff0c0'];
    const up = (dx: number, a: number, sp: number, col: string, dmg = 1, len = 0.6, th = 0.022) => w.addShot(p.id, x + dx, y, Math.sin(a) * sp, Math.cos(a) * sp, col, dmg, len, th);
    switch (r.weapon) {
      case 'twin': up(-0.28 * s, 0, 30, cols[0]); up(0.28 * s, 0, 30, cols[1]); this.fireCd = 0.1; break;
      case 'shotgun': {
        const n = r.power > 1 ? 9 : 7, spread = r.power > 1 ? 0.62 : 0.5;
        for (let i = 0; i < n; i++) { const sh = up(0, -spread + (2 * spread * i) / (n - 1), 24, '#ffe08a', 1.2, 0.35, 0.03); if (sh) { sh.life = 0.34; sh.eat = w.shipWidth * (r.power > 1 ? 0.22 : 0.16); sh.tag = 'shotgun'; } }
        this.fireCd = 0.24; break;
      }
      case 'threeway': for (const a of [-0.32, 0, 0.32]) { up(-0.15 * s, a, 30, '#5ab8ff', 1, 0.6, 0.024); up(0.15 * s, a, 30, '#9fe8ff', 1, 0.6, 0.024); } this.fireCd = 0.13; break;
      case 'auto': this.alt = 1 - this.alt; up((this.alt ? -0.2 : 0.2) * s, 0, 36, '#ff9a3a', 1.4 * r.power, 0.7, 0.034); this.fireCd = 0.055; break;
      case 'shell': { const sh = up(0, 0, 17, '#c8ff6a', 6 * r.power, 0.9, 0.07); if (sh) { sh.tag = 'shell'; sh.pierce = 1; sh.r = w.shipWidth * 0.16; } this.fireCd = 0.36; break; }
    }
    w.sfx(r.weapon === 'shell' ? 'missile' : p.id === 0 ? 'shot' : 'shot2');
    if (this.sideCd <= 0) { for (let i = 0; i < 2; i++) if (r.sides[i] > 0) w.addShot(p.id, this.sidePos[i].x, this.sidePos[i].y + 0.3, 0, 28, '#9fe8ff', 0.7, 0.5, 0.02); this.sideCd = 0.14; }
  }

  onPickup(p: Pilot, kind: PickupKind, w: World, variant = 0) {
    let result = '';
    if (kind === 'pow') result = this.rules.collect(variant);
    else if (kind === 'side') { this.rules.collectSides(); for (const sp of this.sidePos) { sp.x = p.x; sp.y = p.y; } result = 'side'; }
    else if (kind === 'gold') { p.score += 500; result = 'gold'; }
    else { p.score += 500; result = 'bonus'; }
    w.emit({ type: 'pickup', kind, pilot: p.id, result });
  }
  /** A hit drains uptime instead of killing; at 0 the credit is lost. */
  onFatalHit(p: Pilot, w: World) {
    if (this.rules.hit()) return false;
    p.invuln = 1.0; w.spark(p.x, p.y, '#ff5a3a', 2.4); w.sfx('hit');
    w.bolts.update((b) => Math.hypot(b.x - p.x, b.y - p.y) > w.shipWidth * 1.2);
    return true;
  }
  onDeath() { this.rules.onCreditLost(); }
  onDamageDealt() { /* no charge in this kit */ }
  syncVisual(p: Pilot, w: World) {
    // failover loop: a full roll with a dip toward the camera
    if (this.loopT > 0) { const u = 1 - this.loopT / UPTIME.LOOP_S; p.tilt.rotation.set(Math.sin(u * Math.PI) * -0.9, 0, u * Math.PI * 2); p.tilt.position.y = Math.sin(u * Math.PI) * w.shipWidth * 0.6; }
    else p.tilt.position.y = 0;
    this.sideObjs.forEach((o, i) => {
      o.visible = p.alive && p.joined && this.rules.sides[i] > 0 && p.root.visible; if (!o.visible) return;
      toWorld(w.geom, this.sidePos[i].x, this.sidePos[i].y, o.position, 0.05); o.rotation.copy(p.tilt.rotation);
    });
  }
  dispose(w: World) { for (const o of this.sideObjs) w.scene.remove(o); }
}
