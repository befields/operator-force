/**
 * 2D collision on the gameplay plane. All gameplay positions are (x, y) in
 * playfield units; rendering maps them onto the 3D plane, so perspective never
 * affects hits.
 */
export interface Circle { x: number; y: number; r: number }
export interface Rect { x: number; y: number; hw: number; hh: number }

export const circleCircle = (a: Circle, b: Circle) => {
  const dx = a.x - b.x, dy = a.y - b.y, r = a.r + b.r;
  return dx * dx + dy * dy <= r * r;
};

export const circleRect = (c: Circle, b: Rect) => {
  const dx = Math.max(Math.abs(c.x - b.x) - b.hw, 0), dy = Math.max(Math.abs(c.y - b.y) - b.hh, 0);
  return dx * dx + dy * dy <= c.r * c.r;
};

/** Capsule (segment with radius) vs circle, for beams and lasers. */
export const segmentCircle = (x1: number, y1: number, x2: number, y2: number, hr: number, c: Circle) => {
  const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy || 1e-9;
  const t = Math.max(0, Math.min(1, ((c.x - x1) * vx + (c.y - y1) * vy) / len2));
  const px = x1 + vx * t - c.x, py = y1 + vy * t - c.y, r = hr + c.r;
  return px * px + py * py <= r * r;
};

/** Uniform spatial hash for broad phase. Rebuilt each frame; no allocation after warm-up. */
export class SpatialHash<T extends Circle> {
  private cells = new Map<number, T[]>();
  private used: T[][] = [];
  constructor(private cell = 2) {}
  private key(cx: number, cy: number) { return ((cx + 512) << 10) | (cy + 512); }
  clear() { for (const a of this.used) a.length = 0; this.used.length = 0; }
  insert(o: T) {
    const c = this.cell;
    const x0 = Math.floor((o.x - o.r) / c), x1 = Math.floor((o.x + o.r) / c);
    const y0 = Math.floor((o.y - o.r) / c), y1 = Math.floor((o.y + o.r) / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = this.key(x, y); let a = this.cells.get(k);
      if (!a) { a = []; this.cells.set(k, a); }
      if (a.length === 0) this.used.push(a);
      a.push(o);
    }
  }
  /** Calls fn for each candidate overlapping the circle (may repeat across cells; fn should be idempotent). */
  query(q: Circle, fn: (o: T) => void) {
    const c = this.cell;
    const x0 = Math.floor((q.x - q.r) / c), x1 = Math.floor((q.x + q.r) / c);
    const y0 = Math.floor((q.y - q.r) / c), y1 = Math.floor((q.y + q.r) / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const a = this.cells.get(this.key(x, y)); if (!a) continue;
      for (let i = 0; i < a.length; i++) if (circleCircle(q, a[i])) fn(a[i]);
    }
  }
}
