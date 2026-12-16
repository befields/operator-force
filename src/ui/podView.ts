import content from '../content/content.json';
import { el } from './dom';
import { fedoraIcon } from './icons';

export interface PodData {
  level: number; crystal: 'red' | 'blue' | 'gold' | null; bits: number; missile: boolean; speed: number;
  charge: number; state: 'idle' | 'charging' | 'full' | 'firing'; lives: number;
}

/** Bottom HUD for the Pod kit (matches reference/hud-horizontal.png): loadout + lives, BEAM gauge, item cards. */
export class PodView {
  readonly root: HTMLElement; readonly left: HTMLElement; readonly center: HTMLElement; readonly right: HTMLElement;
  private last = '';
  private livesBox: HTMLElement; private beamState: HTMLElement; private segs: HTMLElement[] = [];
  private podVal: HTMLElement; private bitsVal: HTMLElement; private misVal: HTMLElement; private spdVal: HTMLElement;
  private cards: HTMLElement[] = []; private kitName: HTMLElement;
  setKitName(n: string) { if (this.kitName.textContent !== n) this.kitName.textContent = n; }
  constructor() {
    const t = content.kits.pod.hud;
    this.root = el('div', 'pod-hud');
    this.left = el('div', 'pod-left', undefined, this.root);
    const lo = el('div', 'pod-loadout', undefined, this.left); el('span', 'pod-loadout-k', t.loadout, lo); this.kitName = el('span', 'pod-loadout-v', content.kits.pod.name, lo);
    const lv = el('div', 'pod-lives', undefined, this.left); el('span', 'hud-label', t.lives, lv); this.livesBox = el('span', 'kit-glyphs', undefined, lv);
    this.center = el('div', 'pod-center', undefined, this.root);
    const head = el('div', 'kit-head', undefined, this.center); el('span', 'hud-label beam', t.beam, head); this.beamState = el('span', 'kit-val', '', head);
    const g = el('div', 'kit-segs cyan pod-gauge', undefined, this.center); for (let i = 0; i < 20; i++) this.segs.push(el('i', i === 9 ? 'mark' : undefined, undefined, g));
    el('div', 'kit-hint', t.beamHint, this.center);
    this.right = el('div', 'pod-right', undefined, this.root);
    const card = (k: string, sub: string, cls: string) => { const c = el('div', 'pod-card ' + cls, undefined, this.right); const h = el('div', 'pod-card-h', undefined, c); el('span', 'pod-card-k', k, h); const v = el('span', 'pod-card-v', '', h); el('div', 'pod-card-sub', sub, c); this.cards.push(c); return v; };
    this.podVal = card(t.pod, t.podSub, 'gold'); this.bitsVal = card(t.bits, t.bitsSub, 'cyan'); this.misVal = card(t.missile, t.missileSub, 'cyan'); this.spdVal = card(t.speed, t.speedSub, 'cyan');
  }
  update(d: PodData) {
    const key = `${d.level}|${d.crystal}|${d.bits}|${d.missile}|${d.speed}|${Math.floor(d.charge * 20)}|${d.state}|${d.lives}`;
    if (key === this.last) return; this.last = key;
    const t = content.kits.pod.hud;
    const st = d.state === 'firing' ? `${t.full} | ${t.firing}` : d.state === 'full' ? t.full : d.state === 'charging' ? t.charging : t.idle;
    this.beamState.textContent = st; this.beamState.dataset.state = d.state;
    const n = Math.round(d.charge * 20); this.segs.forEach((s, i) => s.classList.toggle('on', i < n));
    this.podVal.textContent = d.level ? `${t.lv}${d.level}${d.crystal ? ' ' + t.crystal[d.crystal] : ''}` : t.none;
    this.cards[0].dataset.crystal = d.crystal ?? '';
    this.bitsVal.textContent = `${d.bits}/2`;
    this.misVal.textContent = d.missile ? t.on : t.off;
    this.spdVal.textContent = `x${d.speed}`;
    this.cards.forEach((c, i) => c.classList.toggle('dim', [d.level === 0, d.bits === 0, !d.missile, d.speed === 0][i]));
    const lives = Math.max(0, Math.min(5, d.lives));
    while (this.livesBox.children.length < lives) { const im = el('img', 'kit-glyph', undefined, this.livesBox); im.src = fedoraIcon(); im.alt = ''; }
    while (this.livesBox.children.length > lives) this.livesBox.lastChild?.remove();
  }
}
