import { el } from './dom';

/** Seconds a card ignores the fire button, so a held or mashed fire can't skip it unread. */
export const CARD_LOCK_S = 1.5;
export interface CardSpec { kind: 'intro' | 'kit' | 'clear' | 'complete' | 'report'; seconds: number; build(root: HTMLElement): void }

/** Calm-moment cards (stage intro, kit card, stage clear, end report) centered in the playfield; skippable with A after CARD_LOCK_S. */
export class Cards {
  readonly root: HTMLElement;
  private queue: CardSpec[] = [];
  private cur: CardSpec | null = null; private t = 0; private bar: HTMLElement | null = null;
  constructor(parent: HTMLElement) { this.root = el('div', 'cards', undefined, parent); this.root.hidden = true; }
  play(specs: CardSpec[]) { this.queue = specs.slice(); this.next(); }
  private next() {
    this.cur = this.queue.shift() ?? null; this.t = 0;
    this.root.replaceChildren();
    if (!this.cur) { this.root.hidden = true; return; }
    this.root.hidden = false;
    const card = el('div', `card card-${this.cur.kind}`, undefined, this.root);
    this.cur.build(card);
    const timer = el('div', 'card-timer', undefined, card); this.bar = el('i', undefined, undefined, timer);
  }
  get active() { return !!this.cur; }
  get kind() { return this.cur?.kind ?? null; }
  /** cards left after the current one */
  get left() { return this.queue.length; }
  /** returns true when the whole queue has finished */
  update(dt: number, skip: boolean): boolean {
    if (!this.cur) return true;
    this.t += dt;
    if (this.bar) this.bar.style.transform = `scaleX(${Math.max(0, 1 - this.t / this.cur.seconds)})`;
    if ((skip && this.t > CARD_LOCK_S) || this.t >= this.cur.seconds) this.next();
    return !this.cur;
  }
  clear() { this.queue = []; this.cur = null; this.root.replaceChildren(); this.root.hidden = true; }
}
