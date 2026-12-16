export type QualityLevel = 'high' | 'medium' | 'low';
const ORDER: QualityLevel[] = ['high', 'medium', 'low'];

/**
 * Auto quality preset: measures real frame time in 5 s windows (after a short warm-up)
 * and steps down High -> Medium -> Low while the average frame is slower than the target
 * (20 ms, i.e. under 50 fps). Locks once a window passes or Low is reached.
 */
export class AutoQuality {
  level: QualityLevel = 'high';
  locked = false;
  private t = 0; private sum = 0; private n = 0;
  constructor(readonly windowS = 5, readonly warmS = 0.75, readonly targetMs = 20) {}
  /** Feed one rendered frame's real duration (seconds). Returns the new level when it changes. */
  sample(dtReal: number): QualityLevel | null {
    if (this.locked || !(dtReal > 0) || dtReal > 0.5) return null; // ignore hitches (tab switches, GC)
    this.t += dtReal;
    if (this.t < this.warmS) return null;
    this.sum += dtReal; this.n++;
    if (this.t < this.warmS + this.windowS) return null;
    const avgMs = (this.sum / Math.max(1, this.n)) * 1000;
    this.t = 0; this.sum = 0; this.n = 0;
    if (avgMs <= this.targetMs) { this.locked = true; return null; }
    const i = ORDER.indexOf(this.level);
    if (i >= ORDER.length - 1) { this.locked = true; return null; }
    this.level = ORDER[i + 1]; if (this.level === 'low') this.locked = true;
    return this.level;
  }
  reset() { this.level = 'high'; this.locked = false; this.t = this.sum = this.n = 0; }
}
