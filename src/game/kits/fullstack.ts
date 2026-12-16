import type { Pilot, PickupKind, World } from '../world';
import { PodKit } from './pod';
import { POD } from './podRules';
import { FULLSTACK_SLOTS, MeterRules } from './meterRules';
import { ReplicaTrail, meterMain } from './meterFire';

/**
 * Full Stack kit (Stage 6): the Pod kit plus the meter (SPEED / RIPPLE-or-LASER / REPLICA / SHIELD).
 * B stays on the pod (launch / recall), so capsules always auto-pick here.
 */
export class FullStackKit extends PodKit {
  override readonly id = 'fullstack';
  readonly meter = new MeterRules(FULLSTACK_SLOTS);
  private trail: ReplicaTrail;
  constructor(w: World, pilotId: number) { super(w, pilotId); this.trail = new ReplicaTrail(w, pilotId === 0 ? '#ff9a3a' : '#ffd36b'); }

  override update(p: Pilot, w: World, dt: number) {
    super.update(p, w, dt);
    p.speedMul = 1 + Math.min(POD.MAX_SPEED, this.rules.speed + this.meter.speed) * POD.SPEED_STEP;
    this.trail.update(p);
  }
  protected override shipFire(p: Pilot, w: World) {
    const f = w.fwd, nose = w.shipScale * 2.3, cols = p.id === 0 ? ['#ff4a3a', '#ffd0c8'] : ['#ffd36b', '#fff0c0'];
    meterMain(w, p.id, p.x + f.x * nose, p.y + f.y * nose, this.meter.main, cols);
    for (let i = 0; i < this.meter.replicas; i++) meterMain(w, p.id, this.trail.pos[i].x, this.trail.pos[i].y, this.meter.main, ['#ff9a3a', '#ffd0a0']);
  }
  override onPickup(p: Pilot, kind: PickupKind, w: World, variant = 0) {
    if (kind !== 'capsule') { super.onPickup(p, kind, w, variant); return; }
    const s = this.meter.collectCapsule(true);
    w.emit({ type: 'pickup', kind, pilot: p.id, result: 'capsule' });
    if (s) { w.emit({ type: 'pickup', kind, pilot: p.id, result: `buy:${s}` }); w.sfx('pickupCapsule'); }
  }
  override onFatalHit(p: Pilot, w: World) {
    if (this.meter.absorb()) { p.invuln = 0.6; w.spark(p.x + w.fwd.x * w.shipWidth * 0.5, p.y, '#5ab8ff', 2); return true; }
    return super.onFatalHit(p, w);
  }
  override onDeath(p: Pilot, w: World) {
    super.onDeath(p, w);
    const n = this.meter.onDeath(); for (let i = 0; i < n; i++) w.spawnPickup('capsule', p.x + 0.6 + i * 0.5, p.y + (i ? 0.5 : -0.5));
    this.trail.reset(p);
  }
  override syncVisual(p: Pilot, w: World) { super.syncVisual(p, w); this.trail.sync(p, w, this.meter.replicas, this.meter.shield); }
  override dispose(w: World) { super.dispose(w); this.trail.dispose(w); }
}
