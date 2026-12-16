/** Fixed-capacity object pool with swap-remove iteration (no allocations at runtime). */
export class Pool<T extends { active: boolean }> {
  readonly items: T[] = [];
  count = 0;
  constructor(readonly capacity: number, make: (i: number) => T) {
    for (let i = 0; i < capacity; i++) this.items.push(make(i));
  }
  /** Returns an inactive item or null when exhausted. */
  spawn(): T | null {
    if (this.count >= this.capacity) return null;
    const it = this.items[this.count++];
    it.active = true;
    return it;
  }
  /** Iterate live items; callback returns false to release the item. */
  update(fn: (it: T) => boolean): void {
    let i = 0;
    while (i < this.count) {
      const it = this.items[i];
      if (fn(it)) { i++; continue; }
      it.active = false;
      const last = --this.count;
      this.items[i] = this.items[last];
      this.items[last] = it;
    }
  }
  clear(): void { for (let i = 0; i < this.count; i++) this.items[i].active = false; this.count = 0; }
}
