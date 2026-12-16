import content from '../content/content.json';
import { el } from './dom';
import { fedoraIcon } from './icons';
import type { Slot } from '../game/kits/meterRules';

export interface MeterData { slots: Slot[]; cursor: number; levels: Record<Slot, number>; maxed: Record<Slot, boolean>; shield: number; lives: number; auto: boolean; target: Slot | null }
const MAX: Record<Slot, number> = { speed: 4, missile: 1, ripple: 1, laser: 1, replica: 3, shield: 1 };

/**
 * Bottom HUD for the Meter kit (Stage 2): the six-slot power meter with the highlight,
 * plus loadout and lives. compact = meter row only (Full Stack kit, under the pod HUD).
 */
export class MeterView {
  readonly root: HTMLElement;
  private last = ''; private cells = new Map<Slot, { c: HTMLElement; v: HTMLElement; pips: HTMLElement[] }>();
  private livesBox: HTMLElement | null = null; private hint: HTMLElement | null = null; private row: HTMLElement;
  constructor(compact: boolean, slots: Slot[]) {
    const t = content.kits.meter.hud;
    this.root = el('div', compact ? 'meter-hud compact' : 'meter-hud');
    if (!compact) {
      const left = el('div', 'pod-left', undefined, this.root);
      const lo = el('div', 'pod-loadout', undefined, left); el('span', 'pod-loadout-k', t.loadout, lo); el('span', 'pod-loadout-v', content.kits.meter.name, lo);
      const lv = el('div', 'pod-lives', undefined, left); el('span', 'hud-label', t.lives, lv); this.livesBox = el('span', 'kit-glyphs', undefined, lv);
    }
    const mid = el('div', 'meter-mid', undefined, this.root);
    if (!compact) { const head = el('div', 'kit-head', undefined, mid); el('span', 'hud-label beam', t.meter, head); this.hint = el('span', 'kit-val', '', head); }
    this.row = el('div', 'meter-slots', undefined, mid); this.row.style.setProperty('--n', String(slots.length));
    for (const s of slots) {
      const c = el('div', 'meter-slot', undefined, this.row); c.dataset.slot = s;
      const h = el('div', 'meter-slot-h', undefined, c); el('span', 'meter-slot-k', t.slots[s].name, h); const v = el('span', 'meter-slot-v', '', h);
      el('div', 'meter-slot-sub', t.slots[s].sub, c);
      const pr = el('div', 'meter-pips', undefined, c); const pips: HTMLElement[] = []; for (let i = 0; i < MAX[s]; i++) pips.push(el('i', undefined, undefined, pr));
      this.cells.set(s, { c, v, pips });
    }
  }
  update(d: MeterData) {
    const key = `${d.cursor}|${d.slots.map((s) => d.levels[s]).join(',')}|${d.shield}|${d.lives}|${d.auto}|${d.target}`;
    if (key === this.last) return; this.last = key;
    const t = content.kits.meter.hud;
    d.slots.forEach((s, i) => {
      const cell = this.cells.get(s)!; const lv = d.levels[s];
      cell.c.classList.toggle('hl', i === d.cursor); cell.c.classList.toggle('owned', lv > 0); cell.c.classList.toggle('next', d.auto && d.target === s);
      cell.v.textContent = s === 'shield' && d.shield > 0 ? `${d.shield}` : d.maxed[s] ? t.max : lv > 0 && MAX[s] > 1 ? `${lv}` : '';
      cell.pips.forEach((p, k) => p.classList.toggle('on', k < lv));
    });
    if (this.hint) this.hint.textContent = d.auto ? t.auto : d.cursor >= 0 ? t.buy : t.collect;
    if (this.livesBox) { const n = Math.max(0, d.lives); while (this.livesBox.children.length > n) this.livesBox.lastChild!.remove(); while (this.livesBox.children.length < n) { const im = el('img', 'kit-glyph', undefined, this.livesBox); im.src = fedoraIcon(); im.alt = ''; } }
  }
}
