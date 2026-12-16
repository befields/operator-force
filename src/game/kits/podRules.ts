/** Pure Pod kit rules (Stage 4): no rendering, no world access, so they can be unit tested. */
export type Crystal = 'red' | 'blue' | 'gold';
export const CRYSTALS: Crystal[] = ['red', 'blue', 'gold'];

export const POD = {
  MAX_LEVEL: 3,
  MAX_BITS: 2,
  MAX_SPEED: 4,
  /** seconds of holding A for a full (level 2) charge; level 1 at half */
  CHARGE_S: 1.7,
  CHARGE_L1: 0.5,
  SPEED_STEP: 0.16,
  SCORE_REPEAT: 500,
} as const;

/** Which side the pod attaches on: +1 front, -1 back, from the pod's offset to the ship and the scroll direction. */
export function attachSide(dx: number, dy: number, fx: number, fy: number): 1 | -1 { return dx * fx + dy * fy >= 0 ? 1 : -1; }

export class PodRules {
  /** 0 = no pod yet, 1..3 = Basic Install, Full Lifecycle, Auto Pilot */
  level = 0;
  crystal: Crystal | null = null;
  bits = 0;
  missile = false;
  speed = 0;
  /** AI Beam charge 0..1 */
  charge = 0;

  /** Returns what changed: 'summon' | 'level' | 'color' | 'max' */
  collectCrystal(c: Crystal): 'summon' | 'level' | 'color' | 'max' {
    const prev = this.crystal; this.crystal = c;
    if (this.level === 0) { this.level = 1; return 'summon'; }
    if (this.level < POD.MAX_LEVEL) { this.level++; return 'level'; }
    return prev !== c ? 'color' : 'max';
  }
  collectBit(): boolean { if (this.bits >= POD.MAX_BITS) return false; this.bits++; return true; }
  collectMissile(): boolean { if (this.missile) return false; this.missile = true; return true; }
  collectSpeed(): boolean { if (this.speed >= POD.MAX_SPEED) return false; this.speed++; return true; }
  get speedMul() { return 1 + this.speed * POD.SPEED_STEP; }

  /** Lasers need an attached pod at level 2+ and a crystal colour. */
  laserReady(attached: boolean) { return attached && this.level >= 2 && this.crystal !== null; }
  /** Pod lasers pause while the AI Beam charges (brief 9.4). */
  lasersFire(attached: boolean, charging: boolean) { return !charging && this.laserReady(attached); }
  /** Missiles keep firing while charging. */
  missilesFire(firing: boolean, charging: boolean) { return this.missile && (firing || charging); }
  addCharge(dt: number) { this.charge = Math.min(1, this.charge + dt / POD.CHARGE_S); }
  /** 0 = not enough, 1 = first level, 2 = full */
  chargeLevel() { return this.charge >= 1 ? 2 : this.charge >= POD.CHARGE_L1 ? 1 : 0; }
  releaseCharge() { const l = this.chargeLevel(); this.charge = 0; return l; }

  /** Death: pod drops to level 1 (if you had one), bits are lost, charge resets. Missile and speed stay. */
  onDeath() { if (this.level > 1) this.level = 1; this.bits = 0; this.charge = 0; }
}
