/**
 * Wingman kit rules (pure, unit-testable). Section 9.1 of the brief.
 * - P item: +1 shot level (max 4) and +1 helper (max 4); extra P = bonus points.
 * - Charge shot (AI Beam) needs at least one helper. Meter fills while holding and from damage.
 * - Playbook Strike: 2 per life, max 5.
 * - Death: lose one shot level, helpers scatter as P items to recollect.
 */
export const WINGMAN = { MAX_SHOT: 4, MAX_HELPERS: 4, BOMBS_PER_LIFE: 2, MAX_BOMBS: 5, CHARGE_HOLD_S: 1.6, BEAM_S: 1.6, P_BONUS: 1000 } as const;

export class WingmanRules {
  shot = 1; helpers = 0; charge = 0; bombs: number = WINGMAN.BOMBS_PER_LIFE; gold = 0;
  autoBombUsed = false;

  /** Returns 'upgrade' or 'bonus' (already maxed). */
  collectP(): 'upgrade' | 'bonus' {
    if (this.shot >= WINGMAN.MAX_SHOT && this.helpers >= WINGMAN.MAX_HELPERS) return 'bonus';
    this.shot = Math.min(WINGMAN.MAX_SHOT, this.shot + 1);
    this.helpers = Math.min(WINGMAN.MAX_HELPERS, this.helpers + 1);
    return 'upgrade';
  }
  collectB(): boolean { if (this.bombs >= WINGMAN.MAX_BOMBS) return false; this.bombs++; return true; }
  collectGold() { this.gold++; }
  canCharge(): boolean { return this.helpers > 0; }
  addCharge(amount: number) { if (!this.canCharge()) return; this.charge = Math.min(1, this.charge + amount); }
  beamReady(): boolean { return this.canCharge() && this.charge >= 1; }
  /** Consumes a full meter. */
  fireBeam(): boolean { if (!this.beamReady()) return false; this.charge = 0; return true; }
  useBomb(): boolean { if (this.bombs <= 0) return false; this.bombs--; return true; }
  /** Booth difficulty: first fatal hit each life triggers a bomb instead, if one is available. */
  tryAutoBomb(enabled: boolean): boolean {
    if (!enabled || this.autoBombUsed || this.bombs <= 0) return false;
    this.autoBombUsed = true; this.bombs--; return true;
  }
  /** Returns how many P items to scatter. */
  onDeath(): number {
    const scatter = this.helpers;
    this.helpers = 0; this.shot = Math.max(1, this.shot - 1); this.charge = 0;
    this.bombs = Math.max(this.bombs, WINGMAN.BOMBS_PER_LIFE); this.autoBombUsed = false;
    return scatter;
  }
}
