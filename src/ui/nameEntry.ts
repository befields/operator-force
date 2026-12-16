import content from '../content/content.json';
import type { PadState } from '../core/input';
import { NAME_MAX, NAME_MIN, sanitizeName, validName } from '../data/scores';
import { el } from './dom';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'.split('');
const SPECIAL = ['SPC', 'DEL', 'END'] as const;
const COLS = 10;

/**
 * Arcade name entry: a character grid driven by stick + A/B (gamepad, touch taps)
 * and direct keyboard typing. Only A-Z, 0-9, space and dash are ever accepted.
 */
export class NameEntry {
  readonly root: HTMLElement;
  private name = '';
  private sel = 0;
  private cells: HTMLElement[] = [];
  private nameEl: HTMLElement; private msg: HTMLElement;
  private lastMove = [0, 0]; private repeatT = 0;
  private done: ((name: string) => void) | null = null;
  private onKey = (e: KeyboardEvent) => this.key(e);

  constructor(parent: HTMLElement) {
    this.root = el('div', 'overlay name-entry', undefined, parent); this.root.hidden = true;
    this.nameEl = el('div'); this.msg = el('div');
  }
  get active() { return !this.root.hidden; }
  get value() { return this.name; }

  open(pilot: number, score: number, rank: number, onDone: (name: string) => void) {
    const t = content.nameEntry;
    this.done = onDone; this.name = ''; this.sel = 0; this.repeatT = 0;
    this.root.replaceChildren(); this.root.hidden = false;
    const card = el('div', 'panel', undefined, this.root);
    const head = el('div', 'panel-head', undefined, card);
    el('div', 'panel-k', `${t.pilot[pilot] ?? ''} | ${t.rank} ${rank + 1}`, head);
    el('div', 'panel-title gold', t.title, head);
    el('div', 'ne-score', score.toLocaleString('en-US'), card);
    el('div', 'panel-k', t.prompt, card);
    this.nameEl = el('div', 'ne-name', undefined, card);
    const grid = el('div', 'ne-grid', undefined, card);
    this.cells = [...CHARS, ...SPECIAL].map((c, i) => {
      const label = c === 'SPC' ? t.space : c === 'DEL' ? t.del : c === 'END' ? t.end : c;
      const b = el('button', 'ne-cell' + (c.length > 1 ? ' wide' : ''), label, grid);
      b.type = 'button';
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); this.sel = i; this.pick(); this.paint(); });
      return b;
    });
    this.msg = el('div', 'ne-msg', t.rules, card);
    el('div', 'panel-hint', `${t.hintPad}. ${t.hintKeys}.`, card);
    window.addEventListener('keydown', this.onKey, true);
    this.paint();
  }
  close() { window.removeEventListener('keydown', this.onKey, true); this.root.hidden = true; this.root.replaceChildren(); this.done = null; }

  private key(e: KeyboardEvent) {
    if (!this.active) return;
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); this.finish(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); this.name = this.name.slice(0, -1); this.paint(); return; }
    if (e.key.startsWith('Arrow')) { e.preventDefault(); this.move(e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0); return; }
    if (e.key.length === 1) { e.preventDefault(); this.type(e.key); }
  }
  /** Adds typed text through the same sanitizer; anything outside the allowed set is dropped. */
  type(text: string) { this.name = sanitizeName(this.name + text).slice(0, NAME_MAX); this.paint(); }

  private move(dx: number, dy: number) {
    const n = this.cells.length; let s = this.sel;
    if (dx) s = (s + dx + n) % n;
    if (dy) { s += dy * COLS; if (s >= n) s = Math.min(n - 1, s % COLS); if (s < 0) s = Math.min(n - 1, Math.floor((n - 1) / COLS) * COLS + (this.sel % COLS)); }
    this.sel = s; this.paint();
  }
  private pick() {
    const c = [...CHARS, ...SPECIAL][this.sel];
    if (c === 'DEL') this.name = this.name.slice(0, -1);
    else if (c === 'END') this.finish();
    else if (this.name.length < NAME_MAX) this.name = sanitizeName(this.name + (c === 'SPC' ? ' ' : c));
    this.paint();
  }
  private finish() {
    const n = this.name.trim();
    if (!validName(n) || n.length < NAME_MIN) { this.msg.textContent = content.nameEntry.tooShort; this.msg.classList.add('err'); return; }
    const cb = this.done; this.close(); cb?.(n);
  }
  private paint() {
    this.nameEl.textContent = (this.name + '_'.repeat(Math.max(0, NAME_MAX - this.name.length))).replace(/ /g, '␣');
    this.cells.forEach((c, i) => c.classList.toggle('sel', i === this.sel));
  }

  /** Gamepad and touch-stick navigation (keyboard is handled by the key listener). */
  update(dt: number, pads: PadState[]) {
    if (!this.active) return;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i]; if (p.source === 'keyboard' || p.source === 'none') { if (p.source === 'none') this.lastMove[i] = 0; continue; }
      const dx = Math.abs(p.x) > 0.5 ? Math.sign(p.x) : 0, dy = Math.abs(p.y) > 0.5 ? -Math.sign(p.y) : 0;
      const m = dx * 3 + dy;
      if (m !== 0 && (m !== this.lastMove[i] || (this.repeatT -= dt) <= 0)) { this.move(dx, dy); this.repeatT = m !== this.lastMove[i] ? 0.35 : 0.12; }
      this.lastMove[i] = m;
      if (p.aDown) this.pick();
      if (p.bDown) { this.name = this.name.slice(0, -1); this.paint(); }
    }
  }
}
