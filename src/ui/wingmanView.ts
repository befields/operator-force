import content from '../content/content.json';
import { el } from './dom';
import { fedoraIcon, planeIcon, playbookIcon } from './icons';

export interface WingmanData { shot: number; helpers: number; charge: number; state: 'idle' | 'charging' | 'ready' | 'firing' | 'nohelper'; bombs: number; lives: number; gold: number }

/** HUD block for the Wingman kit (matches reference/hud-vertical.png left panel). */
export class WingmanView {
  readonly root: HTMLElement; readonly loadout: HTMLElement;
  private last = '';
  private shotTxt: HTMLElement; private shotSegs: HTMLElement[] = [];
  private helpTxt: HTMLElement; private helpIcons: HTMLImageElement[] = [];
  private chargeState: HTMLElement; private chargeSegs: HTMLElement[] = [];
  private bombBox: HTMLElement; private livesBox: HTMLElement; private goldTxt: HTMLElement;
  constructor() {
    const t = content.kits.wingman.hud;
    this.loadout = el('div', 'hud-loadout');
    el('div', 'hud-loadout-k', t.loadout, this.loadout); el('div', 'hud-loadout-v', content.kits.wingman.name, this.loadout);
    const r = this.root = el('div', 'hud-kit');
    const row = (label: string, cls = '') => { const rr = el('div', 'kit-row ' + cls, undefined, r); const h = el('div', 'kit-head', undefined, rr); el('span', 'hud-label', label, h); const v = el('span', 'kit-val', '', h); return { rr, v }; };
    const a = row(t.shot); this.shotTxt = a.v;
    const segs = el('div', 'kit-segs red', undefined, a.rr); for (let i = 0; i < 4; i++) this.shotSegs.push(el('i', undefined, undefined, segs));
    const b = row(t.helpers); this.helpTxt = b.v;
    const icons = el('div', 'kit-icons', undefined, b.rr);
    for (let i = 0; i < 4; i++) { const im = el('img', 'kit-plane', undefined, icons); im.alt = ''; this.helpIcons.push(im); }
    const c = row(t.charge, 'cyan'); this.chargeState = c.v;
    const cs = el('div', 'kit-segs cyan', undefined, c.rr); for (let i = 0; i < 12; i++) this.chargeSegs.push(el('i', undefined, undefined, cs));
    el('div', 'kit-hint', t.chargeHint, c.rr);
    const d = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.playbook, d); this.bombBox = el('span', 'kit-glyphs', undefined, d);
    const e = el('div', 'kit-line', undefined, r); el('span', 'hud-label', t.lives, e); this.livesBox = el('span', 'kit-glyphs', undefined, e);
    const f = el('div', 'kit-line', undefined, r); el('span', 'hud-label gold', t.gold, f); this.goldTxt = el('span', 'kit-val gold', '', f);
  }
  update(d: WingmanData) {
    const key = `${d.shot}|${d.helpers}|${Math.floor(d.charge * 12)}|${d.state}|${d.bombs}|${d.lives}|${d.gold}`;
    if (key === this.last) return; this.last = key;
    const t = content.kits.wingman.hud;
    this.shotTxt.textContent = `${d.shot} / 4`;
    this.shotSegs.forEach((s, i) => s.classList.toggle('on', i < d.shot));
    this.helpTxt.textContent = `${d.helpers} / 4`;
    this.helpIcons.forEach((im, i) => { const src = planeIcon(i < d.helpers ? '#ffffff' : '#3a414c'); if (im.src !== src) im.src = src; });
    this.chargeState.textContent = d.state === 'ready' ? t.ready : d.state === 'charging' ? t.charging : d.state === 'firing' ? t.firing : d.state === 'nohelper' ? t.noHelper : '';
    this.chargeState.dataset.state = d.state;
    const n = Math.floor(d.charge * 12 + 1e-6);
    this.chargeSegs.forEach((s, i) => s.classList.toggle('on', i < n || d.state === 'firing'));
    this.glyphs(this.bombBox, d.bombs, playbookIcon());
    this.glyphs(this.livesBox, Math.max(0, d.lives), fedoraIcon());
    this.goldTxt.textContent = `x ${d.gold}`;
  }
  private glyphs(box: HTMLElement, n: number, src: string) {
    while (box.children.length > n) box.lastChild!.remove();
    while (box.children.length < n) { const im = el('img', 'kit-glyph', undefined, box); im.src = src; im.alt = ''; }
  }
}
