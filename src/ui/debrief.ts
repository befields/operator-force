import content from '../content/content.json';
import type { PadState } from '../core/input';
import { brandIcon } from './brand';
import { el } from './dom';

export interface DebriefQuestion { q: string; choices: string[]; answer: number; why: string; icon?: string }
export interface DebriefResult { correct: boolean; pilot: number; timedOut: boolean; choice: number }

/** Seconds to answer; a right answer's line shows 3.4 s; a wrong one holds (at least 1.5 s, until fire, 10 s at most). */
export const TIME_S = 10, RESULT_S = 3.4, WRONG_MIN_S = 1.5, WRONG_AUTO_S = 10;

/**
 * Between-stage Debrief: one multiple-choice question, 4 choices, 10 s timer.
 * Choices are shuffled, chosen with the stick/arrows and A, or by tapping. The right
 * answer and a one-line explanation show either way.
 */
export class Debrief {
  readonly root: HTMLElement;
  private q: DebriefQuestion | null = null; private order: number[] = [];
  private sel = 0; private t = 0; private phase: 'ask' | 'result' | 'off' = 'off';
  private btns: HTMLButtonElement[] = []; private timer: HTMLElement | null = null; private timeTxt: HTMLElement | null = null;
  private result: DebriefResult | null = null; private lastY = [0, 0];
  private tapped = -1;
  onDone: ((r: DebriefResult) => void) | null = null;
  /** shown under a wrong answer when the question will come back later in the run */
  comebackNote = '';
  private hintEl: HTMLElement | null = null;

  constructor(parent: HTMLElement) { this.root = el('div', 'debrief', undefined, parent); this.root.hidden = true; }
  get active() { return this.phase !== 'off'; }
  /** Test hook: on-screen index of the correct answer while asking, else -1. */
  get answerIndex() { return this.phase === 'ask' && this.q ? this.order.indexOf(this.q.answer) : -1; }

  show(q: DebriefQuestion, rnd: () => number, label?: string) {
    const u = content.debriefUi;
    this.q = q; this.phase = 'ask'; this.t = 0; this.sel = 0; this.result = null; this.tapped = -1;
    this.order = q.choices.map((_, i) => i);
    for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    this.root.replaceChildren(); this.root.hidden = false;
    const card = el('div', 'debrief-card', undefined, this.root);
    const head = el('div', 'debrief-head', undefined, card);
    const icon = brandIcon(q.icon); if (icon) { const im = el('img', 'debrief-icon', undefined, head); im.src = icon; im.alt = ''; }
    el('div', 'card-k', label ?? u.title, head);
    this.timeTxt = el('div', 'debrief-time', '', head);
    el('div', 'debrief-q', q.q, card);
    const list = el('div', 'debrief-choices', undefined, card);
    this.btns = this.order.map((ci, k) => {
      const b = el('button', 'debrief-choice', undefined, list); b.type = 'button';
      el('span', 'debrief-key', String.fromCharCode(65 + k), b); el('span', undefined, q.choices[ci], b);
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (this.phase === 'ask') { this.sel = k; this.tapped = k; } });
      return b;
    });
    const tm = el('div', 'card-timer', undefined, card); this.timer = el('i', undefined, undefined, tm);
    this.hintEl = el('div', 'card-skip', u.hint, card);
    this.paint();
  }

  private paint() { this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel && this.phase === 'ask')); }

  update(dt: number, pads: PadState[]) {
    if (this.phase === 'off' || !this.q) return;
    this.t += dt;
    if (this.phase === 'ask') {
      pads.forEach((p, i) => {
        const y = Math.abs(p.y) > 0.5 ? Math.sign(p.y) : 0;
        if (y !== 0 && y !== this.lastY[i]) { this.sel = (this.sel + (y < 0 ? 1 : -1) + this.btns.length) % this.btns.length; this.paint(); }
        this.lastY[i] = y;
      });
      const left = Math.max(0, TIME_S - this.t);
      if (this.timeTxt) this.timeTxt.textContent = `${content.debriefUi.timer} ${Math.ceil(left)}`;
      if (this.timer) this.timer.style.transform = `scaleX(${left / TIME_S})`;
      const by = this.tapped >= 0 ? 0 : pads.findIndex((p) => p.aDown);
      if ((this.tapped >= 0 || by >= 0) && this.t > 0.4) this.answer(this.sel, Math.max(0, by), false);
      else if (left <= 0) this.answer(-1, 0, true);
    } else if (this.phase === 'result') {
      const skip = pads.some((p) => p.aDown);
      const ok = this.result?.correct ?? true;
      if (this.t >= (ok ? RESULT_S : WRONG_AUTO_S) || (skip && this.t > (ok ? 0.8 : WRONG_MIN_S))) { this.phase = 'off'; this.root.hidden = true; this.root.replaceChildren(); if (this.result) this.onDone?.(this.result); }
    }
  }

  private answer(k: number, pilot: number, timedOut: boolean) {
    const q = this.q!, u = content.debriefUi;
    const correct = k >= 0 && this.order[k] === q.answer;
    this.result = { correct, pilot, timedOut, choice: k >= 0 ? this.order[k] : -1 };
    this.phase = 'result'; this.t = 0;
    this.btns.forEach((b, i) => { b.classList.remove('sel'); b.classList.toggle('right', this.order[i] === q.answer); b.classList.toggle('wrong', i === k && !correct); b.disabled = true; });
    const card = this.root.firstElementChild as HTMLElement;
    const res = el('div', 'debrief-result ' + (correct ? 'ok' : 'no'), undefined, card);
    el('b', undefined, correct ? `${u.correct}  ${u.bonus}` : timedOut ? u.timeout : u.wrong, res);
    if (!correct) el('span', 'debrief-right', `${u.answer}: ${q.choices[q.answer]}`, res);
    el('span', undefined, q.why, res);
    if (!correct && this.comebackNote) el('span', 'debrief-back', this.comebackNote, res);
    if (this.hintEl) { this.hintEl.textContent = correct ? u.nextRight : u.next; card.appendChild(this.hintEl); }
    if (this.timer) this.timer.style.transform = 'scaleX(0)';
  }
}
