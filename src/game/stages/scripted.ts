import type { BossController, World } from '../world';
import { Timeline, type Stage, type StageState } from './stage';

export type BossRef = BossController & { weakPoint(): { x: number; y: number }; centre?(): { x: number; y: number } };

/**
 * Three-section stage (brief section 8): approach A, mid-boss with the stage gimmick,
 * approach B, then the boss after a warning. Subclasses supply the timelines and bosses.
 */
export abstract class ScriptedStage implements Stage {
  state: StageState = 'intro'; t = 0; warning = 0;
  bossRef: BossRef | null = null;
  protected a!: Timeline; protected b!: Timeline;
  /** seconds after approach B ends before the boss warning, and how long B lasts at least */
  protected gapB = 4; protected minB = 16;
  private midT = 0; private midWarned = false; private midDone = false; private bStart = -1; private bossWarned = false; private bEnd = -1;
  constructor(readonly id: string, readonly world: World) {}
  protected abstract makeMid(w: World): BossController | null;
  protected abstract makeBoss(w: World): BossRef;
  begin() { this.state = 'run'; this.t = 0; }
  update(w: World, dt: number) {
    if (this.state === 'intro' || this.state === 'clear') return;
    this.t += dt; this.warning = Math.max(0, this.warning - dt);
    if (this.state === 'run') {
      if (!this.a.done) { this.a.update(this.t); if (this.a.done) this.midT = this.t + 4; return; }
      if (!this.midDone) {
        if (!this.midWarned && this.t >= this.midT - 2.5) { this.warning = 2.5; this.midWarned = true; }
        if (this.t >= this.midT && !w.boss) { const m = this.makeMid(w); if (m) { w.boss = m; this.state = 'midboss'; } else this.afterMid(); }
        return;
      }
      if (this.bStarted) {
        this.b.update(this.t - this.bStart);
        if (this.b.done && this.bEnd < 0) this.bEnd = Math.max(this.t, this.bStart + this.minB);
        if (this.bEnd >= 0 && this.t > this.bEnd + this.gapB - 3 && !this.bossWarned) { this.warning = 3; this.bossWarned = true; }
        if (this.bEnd >= 0 && this.t > this.bEnd + this.gapB && !w.boss) { this.bossRef = this.makeBoss(w); w.boss = this.bossRef; this.state = 'boss'; }
      }
    } else if (this.state === 'midboss' && w.boss?.done) { w.boss = null; this.afterMid(); }
    else if (this.state === 'boss' && w.boss?.done) this.state = 'clear';
  }
  private bStarted = false;
  private afterMid() { this.midDone = true; this.state = 'run'; this.bStart = this.t; this.bStarted = true; }
  skipToBoss(w: World) { this.state = 'run'; w.boss?.dispose?.(w); w.clearAll(); w.boss = null; this.a.skip(); this.midDone = true; this.bStarted = true; this.bStart = this.t - 1e6; this.b.skip(); this.bEnd = this.t - this.gapB; this.bossWarned = true; }
  /** Test hook: jump to the mid-boss. */
  skipToMid(w: World) { this.state = 'run'; w.clearAll(); this.a.skip(); this.midT = this.t; this.midWarned = true; }
}
