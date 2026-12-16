import type { BossController, World } from '../world';

export type StageState = 'intro' | 'run' | 'midboss' | 'boss' | 'clear';
export interface Stage {
  readonly id: string;
  state: StageState;
  /** seconds into the scripted part (after the intro cards) */
  t: number;
  warning: number;               // >0 while a boss warning shows
  begin(w: World): void;         // called when cards finish
  update(w: World, dt: number): void;
  readonly world: World;
  /** Current boss controller (for zoom moments). */
  readonly bossRef: (BossController & { weakPoint(): { x: number; y: number }; centre?(): { x: number; y: number } }) | null;
  /** Test hook: jump straight to the boss. */
  skipToBoss(w: World): void;
}

/** Timeline helper: entries fire once when t passes their time. */
export class Timeline {
  private i = 0;
  constructor(private entries: [number, () => void][]) { this.entries.sort((a, b) => a[0] - b[0]); }
  update(t: number) { while (this.i < this.entries.length && this.entries[this.i][0] <= t) this.entries[this.i++][1](); }
  get done() { return this.i >= this.entries.length; }
  reset() { this.i = 0; }
  /** Mark every entry as fired without running it. */
  skip() { this.i = this.entries.length; }
}
