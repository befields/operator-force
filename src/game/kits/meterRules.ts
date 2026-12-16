/**
 * Meter kit rules (pure, unit-testable). Section 9.2 of the brief.
 * Capsules move the highlight one slot along the meter; B buys the highlighted slot.
 * RIPPLE (Satellite) and LASER (kpatch) are mutually exclusive main-shot upgrades.
 * Booth difficulty auto-pick: when the highlight reaches the next slot of a sensible
 * plan, it is bought automatically. Full Stack kit (Stage 6) uses the meter without
 * MISSILE (missiles come from the pod side) and always auto-picks.
 */
export type Slot = 'speed' | 'missile' | 'ripple' | 'laser' | 'replica' | 'shield';
export const METER_SLOTS: Slot[] = ['speed', 'missile', 'ripple', 'laser', 'replica', 'shield'];
export const FULLSTACK_SLOTS: Slot[] = ['speed', 'ripple', 'laser', 'replica', 'shield'];
export const METER = { MAX_SPEED: 4, MAX_REPLICA: 3, SHIELD_HITS: 8, SPEED_STEP: 0.16, DEATH_CAPSULES: 2, CAPSULE_BONUS: 300 } as const;
/** Auto-pick plan: [slot, level wanted]. The first unmet entry is the current target. */
export const AUTO_PLAN: [Slot, number][] = [['speed', 1], ['missile', 1], ['laser', 1], ['replica', 1], ['shield', 1], ['speed', 2], ['replica', 2], ['replica', 3], ['speed', 3]];

export class MeterRules {
  /** -1 = nothing highlighted, else index into slots */
  cursor = -1;
  speed = 0; missile = false; main: 'pea' | 'ripple' | 'laser' = 'pea'; replicas = 0; shield = 0;
  constructor(readonly slots: Slot[] = METER_SLOTS) {}

  level(s: Slot): number {
    switch (s) {
      case 'speed': return this.speed; case 'missile': return this.missile ? 1 : 0;
      case 'ripple': return this.main === 'ripple' ? 1 : 0; case 'laser': return this.main === 'laser' ? 1 : 0;
      case 'replica': return this.replicas; case 'shield': return this.shield > 0 ? 1 : 0;
    }
  }
  canBuy(s: Slot): boolean {
    switch (s) {
      case 'speed': return this.speed < METER.MAX_SPEED; case 'missile': return !this.missile;
      case 'ripple': return this.main !== 'ripple'; case 'laser': return this.main !== 'laser';
      case 'replica': return this.replicas < METER.MAX_REPLICA; case 'shield': return this.shield <= 0;
    }
  }
  get highlighted(): Slot | null { return this.cursor >= 0 ? this.slots[this.cursor] : null; }
  /** Next slot the auto-pick plan wants (null when the plan is complete). */
  autoTarget(): Slot | null {
    for (const [s, l] of AUTO_PLAN) if (this.slots.includes(s) && this.level(s) < l && this.canBuy(s)) return s;
    return null;
  }
  /** Collect a capsule: advance the highlight. With auto on, buys when the highlight reaches the plan's target. Returns the slot bought, if any. */
  collectCapsule(auto = false): Slot | null {
    this.cursor = (this.cursor + 1) % this.slots.length;
    if (auto) { const t = this.autoTarget(); if (t && this.slots[this.cursor] === t) return this.buy(); }
    return null;
  }
  /** Buy the highlighted slot (B). Returns the slot bought, or null (nothing highlighted, or already maxed). */
  buy(): Slot | null {
    const s = this.highlighted; if (!s || !this.canBuy(s)) return null;
    switch (s) {
      case 'speed': this.speed++; break; case 'missile': this.missile = true; break;
      case 'ripple': this.main = 'ripple'; break; case 'laser': this.main = 'laser'; break;
      case 'replica': this.replicas++; break; case 'shield': this.shield = METER.SHIELD_HITS; break;
    }
    this.cursor = -1; return s;
  }
  /** A hit on the nose shield: returns true if the shield absorbed it. */
  absorb(): boolean { if (this.shield <= 0) return false; this.shield--; return true; }
  get speedMul() { return 1 + this.speed * METER.SPEED_STEP; }
  /** Death: keep at most one SPEED level, lose the rest. Returns how many capsules to drop. */
  onDeath(): number {
    this.speed = Math.min(this.speed, 1); this.missile = false; this.main = 'pea'; this.replicas = 0; this.shield = 0; this.cursor = -1;
    return METER.DEATH_CAPSULES;
  }
}
