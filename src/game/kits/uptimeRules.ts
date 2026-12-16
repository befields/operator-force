/**
 * Uptime kit rules (pure, unit-testable). Section 9.3 of the brief.
 * - Uptime bar (100) instead of lives: hits drain it, it also drains slowly. At 0 a credit is lost.
 * - POW restores 8. Shooting a POW cycles it: Shotgun, 3-Way, Auto, Shell; after 3 full cycles it becomes an Uptime Tank (24).
 * - Weapons are timed; the same weapon extends the timer up to 64 s, then the shot reverts to twin guns.
 * - Playbook Strike costs 8 uptime. Failover loop (A+B): 2 per stage.
 */
export type Weapon = 'twin' | 'shotgun' | 'threeway' | 'auto' | 'shell';
export const POW_CYCLE: Weapon[] = ['shotgun', 'threeway', 'auto', 'shell'];
export const UPTIME = {
  MAX: 100, POW: 8, TANK: 24, DRAIN_S: 0.5, DRAIN_S_BOOTH: 0.35, HIT: 12, HIT_BOOTH: 8, BOMB_COST: 8, LOOPS: 2,
  WEAPON_S: 20, WEAPON_MAX_S: 64, BOOTH_RESPAWN: 50, TANK_AFTER: 3, TANK_STATE: 5, LOOP_S: 1.1, SIDE_HP: 3,
} as const;

/** POW item state machine: 0 = POW, 1..4 = POW_CYCLE[state-1], 5 = Uptime Tank. `cycles` counts completed full cycles. */
export function powNext(state: number, cycles: number): { state: number; cycles: number } {
  if (state === UPTIME.TANK_STATE) return { state, cycles };
  if (state < POW_CYCLE.length) return { state: state + 1, cycles };
  const c = cycles + 1;
  return c >= UPTIME.TANK_AFTER ? { state: UPTIME.TANK_STATE, cycles: c } : { state: 1, cycles: c };
}
export const powWeapon = (state: number): Weapon | null => (state >= 1 && state <= POW_CYCLE.length ? POW_CYCLE[state - 1] : null);

export class UptimeRules {
  uptime: number = UPTIME.MAX; weapon: Weapon = 'twin'; timer = 0; power = 1; loops: number = UPTIME.LOOPS;
  sides = [0, 0];
  constructor(public booth = false) {}

  /** Passive drain and weapon timer. Returns true when uptime ran out. */
  tick(dt: number): boolean {
    this.uptime = Math.max(0, this.uptime - dt * (this.booth ? UPTIME.DRAIN_S_BOOTH : UPTIME.DRAIN_S));
    if (this.weapon !== 'twin') { this.timer -= dt; if (this.timer <= 0) { this.weapon = 'twin'; this.timer = 0; this.power = 1; } }
    return this.uptime <= 0;
  }
  /** A hit: returns true when uptime ran out. */
  hit(): boolean { this.uptime = Math.max(0, this.uptime - (this.booth ? UPTIME.HIT_BOOTH : UPTIME.HIT)); return this.uptime <= 0; }
  restore(n: number) { this.uptime = Math.min(UPTIME.MAX, this.uptime + n); }
  /** Collect a POW item in the given state. Returns what it gave. */
  collect(state: number): 'pow' | 'tank' | 'extend' | Weapon {
    if (state === 0) { this.restore(UPTIME.POW); return 'pow'; }
    if (state === UPTIME.TANK_STATE) { this.restore(UPTIME.TANK); return 'tank'; }
    const w = powWeapon(state)!;
    if (w === this.weapon) { this.timer = Math.min(UPTIME.WEAPON_MAX_S, this.timer + UPTIME.WEAPON_S); this.power = 2; return 'extend'; }
    this.weapon = w; this.timer = UPTIME.WEAPON_S; this.power = 1; return w;
  }
  canBomb() { return this.uptime > UPTIME.BOMB_COST; }
  useBomb(): boolean { if (!this.canBomb()) return false; this.uptime -= UPTIME.BOMB_COST; return true; }
  useLoop(): boolean { if (this.loops <= 0) return false; this.loops--; return true; }
  collectSides() { this.sides = [UPTIME.SIDE_HP, UPTIME.SIDE_HP]; }
  hitSide(i: number) { if (this.sides[i] > 0) this.sides[i]--; }
  get sideCount() { return this.sides.filter((h) => h > 0).length; }
  /** Credit lost: refill (50 in Booth), back to twin guns, escorts gone. */
  onCreditLost() { this.uptime = this.booth ? UPTIME.BOOTH_RESPAWN : UPTIME.MAX; this.weapon = 'twin'; this.timer = 0; this.power = 1; this.sides = [0, 0]; }
  newStage() { this.loops = UPTIME.LOOPS; }
}
