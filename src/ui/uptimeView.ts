import content from '../content/content.json';
import { el } from './dom';
import { fedoraIcon, planeIcon, playbookIcon } from './icons';
import type { Weapon } from '../game/kits/uptimeRules';

export interface UptimeData { uptime: number; weapon: Weapon; timer: number; power: number; sides: number; loops: number; lives: number; canBomb: boolean; looping: boolean }

/** Side-panel HUD for the Uptime kit (Stage 3): uptime bar, timed weapon, escorts, strike cost, loops, credits. */
export class UptimeView {
  readonly root: HTMLElement; readonly loadout: HTMLElement;
  private last = ''; private segs: HTMLElement[] = []; private upVal: HTMLElement; private weapon: HTMLElement; private timer: HTMLElement; private tsegs: HTMLElement[] = [];
  private sideIcons: HTMLImageElement[] = []; private bombVal: HTMLElement; private loopBox: HTMLElement; private livesBox: HTMLElement; private bar: HTMLElement;
  constructor() {
    const t = content.kits.uptime.hud;
    this.loadout = el('div', 'hud-loadout'); el('div', 'hud-loadout-k', t.loadout, this.loadout); el('div', 'hud-loadout-v', content.kits.uptime.name, this.loadout);
    const r = this.root = el('div', 'hud-kit uptime-kit');
    const a = el('div', 'kit-row', undefined, r); const ah = el('div', 'kit-head', undefined, a); el('span', 'hud-label', t.uptime, ah); this.upVal = el('span', 'kit-val', '', ah);
    this.bar = el('div', 'kit-segs uptime-segs', undefined, a); for (let i = 0; i < 20; i++) this.segs.push(el('i', undefined, undefined, this.bar));
    el('div', 'kit-hint', t.uptimeHint, a);
    const b = el('div', 'kit-row cyan', undefined, r); const bh = el('div', 'kit-head', undefined, b); this.weapon = el('span', 'hud-label', '', bh); this.timer = el('span', 'kit-val', '', bh);
    const ts = el('div', 'kit-segs cyan', undefined, b); for (let i = 0; i < 12; i++) this.tsegs.push(el('i', undefined, undefined, ts));
    el('div', 'kit-hint', t.powHint, b);
    const c = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.sides, c); const ic = el('span', 'kit-icons', undefined, c);
    for (let i = 0; i < 2; i++) { const im = el('img', 'kit-plane', undefined, ic); im.alt = ''; this.sideIcons.push(im); }
    const d = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.playbook, d); this.bombVal = el('span', 'kit-glyphs', undefined, d);
    const e = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.loop, e); this.loopBox = el('span', 'kit-val', '', e);
    const f = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.credits, f); this.livesBox = el('span', 'kit-glyphs', undefined, f);
  }
  update(d: UptimeData) {
    const key = `${Math.ceil(d.uptime)}|${d.weapon}|${Math.ceil(d.timer)}|${d.power}|${d.sides}|${d.loops}|${d.lives}|${d.canBomb}|${d.looping}`;
    if (key === this.last) return; this.last = key;
    const t = content.kits.uptime.hud;
    this.upVal.textContent = `${Math.ceil(d.uptime)} / 100`;
    const n = Math.ceil(d.uptime / 5); this.segs.forEach((s, i) => s.classList.toggle('on', i < n));
    this.bar.dataset.level = d.uptime > 50 ? 'ok' : d.uptime > 25 ? 'warn' : 'low';
    this.weapon.textContent = `${t.weapon} | ${t.weapons[d.weapon]}${d.power > 1 ? ' +' : ''}`;
    this.timer.textContent = d.weapon === 'twin' ? '' : `${Math.ceil(d.timer)} s`;
    const tn = d.weapon === 'twin' ? 0 : Math.ceil((d.timer / 64) * 12); this.tsegs.forEach((s, i) => s.classList.toggle('on', i < tn));
    this.sideIcons.forEach((im, i) => { const src = planeIcon(i < d.sides ? '#9fe8ff' : '#3a414c'); if (im.src !== src) im.src = src; });
    this.bombVal.replaceChildren(); const im = el('img', 'kit-glyph', undefined, this.bombVal); im.src = playbookIcon(d.canBomb ? '#ee0000' : '#3a414c'); im.alt = ''; el('span', 'kit-val', t.bombCost, this.bombVal);
    this.loopBox.textContent = `${d.loops} / 2${d.looping ? ' ' + t.looping : ''}`;
    const L = Math.max(0, d.lives); while (this.livesBox.children.length > L) this.livesBox.lastChild!.remove(); while (this.livesBox.children.length < L) { const g = el('img', 'kit-glyph', undefined, this.livesBox); g.src = fedoraIcon(); g.alt = ''; }
  }
}
