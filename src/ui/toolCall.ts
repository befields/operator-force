import content from '../content/content.json';
import type { PadState } from '../core/input';
import type { Product, Threat } from '../game/coach';
import { shuffled } from '../game/coach';
import { el } from './dom';

export interface ToolCallResult { key: string; pilot: number }

/** Seconds before a choice is accepted (time to read), and how long the "why" holds. */
export const CHOOSE_LOCK_S = 1.2, RIGHT_MIN_S = 0.8, RIGHT_AUTO_S = 3.2, WRONG_MIN_S = 1.5, WRONG_AUTO_S = 10;

/**
 * Tool call: play is frozen while it shows. The threat in plain words, three products in a
 * shuffled order, every option drawn the same (no icon, no colour): the evidence is the threat.
 * Choose with up/down and fire, by tapping, or with keys 1 to 3. A wrong pick holds its why card.
 */
export class ToolCall {
  readonly root: HTMLElement;
  private threat: Threat | null = null; private order: string[] = [];
  private sel = 0; private t = 0; private phase: 'choose' | 'result' | 'off' = 'off';
  private btns: HTMLButtonElement[] = []; private lastY = [0, 0]; private tapped = -1; private keyed = -1;
  private correct = false; private result: ToolCallResult | null = null;
  private hint: HTMLElement | null = null;
  onDone: ((r: ToolCallResult, correct: boolean) => void) | null = null;
  /** decides right/wrong and returns the lines to show; set by the run */
  judge: ((key: string, pilot: number) => { correct: boolean; head: string; lines: string[] }) | null = null;

  constructor(parent: HTMLElement, private products: Record<string, Product>) {
    this.root = el('div', 'toolcall', undefined, parent); this.root.hidden = true;
    addEventListener('keydown', this.onKey);
  }
  /** Keys 1 to 3 pick an option (the number row only: numpad keys belong to Player 2). */
  private onKey = (e: KeyboardEvent) => {
    if (this.phase !== 'choose' || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (n >= 0 && n < this.btns.length) { this.sel = n; this.keyed = n; this.paint(); }
  };
  get active() { return this.phase !== 'off'; }
  get current() { return this.threat; }
  /** Test hook: on-screen order of product keys while choosing, else []. */
  get options() { return this.phase === 'choose' ? this.order.slice() : []; }
  /** Test hook: the highlighted option while choosing, else -1. */
  get selected() { return this.phase === 'choose' ? this.sel : -1; }
  get phaseName() { return this.phase; }

  show(threat: Threat, comeback: boolean, rnd: () => number, lastCall = false) {
    const u = content.toolCall;
    this.threat = threat; this.phase = 'choose'; this.t = 0; this.tapped = -1; this.keyed = -1; this.result = null;
    this.order = shuffled(threat.tools, rnd);
    this.sel = Math.floor(rnd() * this.order.length);
    this.root.replaceChildren(); this.root.hidden = false;
    const card = el('div', 'toolcall-card', undefined, this.root);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', u.title);
    const head = el('div', 'toolcall-head', undefined, card);
    el('div', 'card-k', lastCall ? u.lastCall : comeback ? u.comeback : u.title, head);
    el('div', 'toolcall-k', u.threat, card);
    el('div', 'toolcall-threat', threat.threat, card);
    el('div', 'toolcall-ask', u.ask, card);
    const list = el('div', 'toolcall-choices', undefined, card);
    this.btns = this.order.map((key, k) => {
      const b = el('button', 'toolcall-choice', undefined, list); b.type = 'button'; b.dataset.key = key;
      el('span', 'toolcall-num', String(k + 1), b); el('span', undefined, this.products[key]?.name ?? key, b);
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (this.phase === 'choose') { this.sel = k; this.tapped = k; this.paint(); } });
      return b;
    });
    this.hint = el('div', 'card-skip', u.hint, card);
    this.paint();
  }

  private paint() { this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel && this.phase === 'choose')); }

  update(dt: number, pads: PadState[]) {
    if (this.phase === 'off' || !this.threat) return;
    this.t += dt;
    if (this.phase === 'choose') {
      pads.forEach((p, i) => {
        const y = Math.abs(p.y) > 0.5 ? Math.sign(p.y) : 0;
        if (y !== 0 && y !== this.lastY[i]) { this.sel = (this.sel + (y < 0 ? 1 : -1) + this.btns.length) % this.btns.length; this.paint(); }
        this.lastY[i] = y;
      });
      if (this.t < CHOOSE_LOCK_S) { this.tapped = -1; this.keyed = -1; return; }
      const by = this.tapped >= 0 || this.keyed >= 0 ? 0 : pads.findIndex((p) => p.aDown);
      if (this.tapped >= 0 || this.keyed >= 0 || by >= 0) this.choose(this.sel, Math.max(0, by));
    } else if (this.phase === 'result') {
      const skip = pads.some((p) => p.aDown);
      const min = this.correct ? RIGHT_MIN_S : WRONG_MIN_S, auto = this.correct ? RIGHT_AUTO_S : WRONG_AUTO_S;
      if (this.t >= auto || (skip && this.t > min)) this.close();
    }
  }

  private choose(k: number, pilot: number) {
    const key = this.order[k], u = content.toolCall;
    const j = this.judge?.(key, pilot) ?? { correct: key === this.threat!.tools[0], head: '', lines: [] };
    this.correct = j.correct; this.result = { key, pilot };
    this.phase = 'result'; this.t = 0;
    this.btns.forEach((b, i) => { b.classList.remove('sel'); b.classList.toggle('right', this.order[i] === this.threat!.tools[0]); b.classList.toggle('wrong', i === k && !j.correct); b.disabled = true; });
    const card = this.root.firstElementChild as HTMLElement;
    const res = el('div', 'toolcall-result ' + (j.correct ? 'ok' : 'no'), undefined, card);
    el('b', undefined, j.head, res);
    for (const line of j.lines) el('span', undefined, line, res);
    if (this.hint) { this.hint.textContent = j.correct ? u.next : u.nextWrong; card.appendChild(this.hint); }
  }

  private close() {
    const r = this.result, ok = this.correct;
    this.phase = 'off'; this.root.hidden = true; this.root.replaceChildren(); this.threat = null;
    if (r) this.onDone?.(r, ok);
  }
  dispose() { this.phase = 'off'; removeEventListener('keydown', this.onKey); this.root.remove(); }
}
