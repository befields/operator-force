import type { Kit, Pilot, PickupKind, World } from '../world';
import { MeterRules, METER, type Slot } from './meterRules';
import { ReplicaTrail, meterMain, meterMissiles } from './meterFire';

/** Meter kit (Stage 2, horizontal): capsules move the highlight; B buys. No bomb, no charge. */
export class MeterKit implements Kit {
  readonly id = 'meter';
  readonly rules = new MeterRules();
  charging = false;
  private fireCd = 0; private misCd = 0; private trail: ReplicaTrail;
  constructor(w: World, readonly pilotId: number) { this.trail = new ReplicaTrail(w, pilotId === 0 ? '#ff9a3a' : '#ffd36b'); }
  firingBeam() { return false; }

  update(p: Pilot, w: World, dt: number) {
    const pad = w.input.pads[p.id], r = this.rules;
    p.speedMul = r.speedMul;
    this.fireCd -= dt; this.misCd -= dt;
    this.trail.update(p);
    if ((pad.aDown || pad.a) && this.fireCd <= 0) this.fire(p, w);
    if (pad.bDown) { const s = r.buy(); if (s) this.bought(p, w, s); }
  }
  private fire(p: Pilot, w: World) {
    const r = this.rules, f = w.fwd, nose = w.shipScale * 2.3;
    const cols = p.id === 0 ? ['#ff4a3a', '#ffd0c8'] : ['#ffd36b', '#fff0c0'];
    this.fireCd = meterMain(w, p.id, p.x + f.x * nose, p.y + f.y * nose, r.main, cols);
    for (let i = 0; i < r.replicas; i++) meterMain(w, p.id, this.trail.pos[i].x, this.trail.pos[i].y, r.main, ['#ff9a3a', '#ffd0a0']);
    w.sfx(r.main === 'laser' ? 'laser' : p.id === 0 ? 'shot' : 'shot2');
    if (r.missile && this.misCd <= 0) {
      meterMissiles(w, p.id, p.x, p.y); for (let i = 0; i < r.replicas; i++) meterMissiles(w, p.id, this.trail.pos[i].x, this.trail.pos[i].y);
      this.misCd = 0.8; w.sfx('missile');
    }
  }
  private bought(p: Pilot, w: World, s: Slot) { w.emit({ type: 'pickup', kind: 'capsule', pilot: p.id, result: `buy:${s}` }); w.sfx('pickupCapsule'); }

  onPickup(p: Pilot, kind: PickupKind, w: World) {
    if (kind === 'capsule') {
      const s = this.rules.collectCapsule(w.difficulty === 'booth');
      w.emit({ type: 'pickup', kind, pilot: p.id, result: 'capsule' });
      if (s) this.bought(p, w, s);
    } else { p.score += 500; w.emit({ type: 'pickup', kind, pilot: p.id, result: 'bonus' }); }
  }
  onFatalHit(p: Pilot, w: World) { if (this.rules.absorb()) { p.invuln = 0.6; w.spark(p.x + w.fwd.x * w.shipWidth * 0.5, p.y, '#5ab8ff', 2); w.sfx('attach'); return true; } return false; }
  onDeath(p: Pilot, w: World) {
    const n = this.rules.onDeath();
    for (let i = 0; i < n; i++) w.spawnPickup('capsule', p.x + 0.6 + i * 0.5, p.y + (i ? 0.5 : -0.5));
    this.trail.reset(p);
  }
  onDamageDealt() { /* no charge in this kit */ }
  syncVisual(p: Pilot, w: World) { this.trail.sync(p, w, this.rules.replicas, this.rules.shield); }
  dispose(w: World) { this.trail.dispose(w); }
  static readonly SHIELD = METER.SHIELD_HITS;
}
