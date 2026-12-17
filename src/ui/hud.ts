import logoUrl from '../assets/logo-redhat-reversed.png';
import { OPEN_EDITION } from '../edition';
import content from '../content/content.json';
import type { Layout, Orientation } from '../core/scaler';
import { el } from './dom';
import { WingmanView, type WingmanData } from './wingmanView';
import { PodView, type PodData } from './podView';
import { MeterView, type MeterData } from './meterView';
import { UptimeView, type UptimeData } from './uptimeView';
import { FULLSTACK_SLOTS, METER_SLOTS } from '../game/kits/meterRules';

export type HudKit = 'wingman' | 'pod' | 'meter' | 'uptime' | 'fullstack' | 'none';

const fmtScore = (n: number) => {
  // 7 digits with thousands separators, no regex (keeps the security scan clean)
  const d = Math.max(0, Math.floor(n)).toString().padStart(7, '0'); let out = '';
  for (let i = 0; i < d.length; i++) { if (i > 0 && (d.length - i) % 3 === 0) out += ','; out += d.charAt(i); }
  return out;
};

/**
 * DOM HUD over the WebGL canvas, laid out by PlayfieldScaler. Values are cached so
 * the DOM is only touched when something changes (no per-frame layout thrash).
 */
export class Hud {
  readonly root: HTMLElement;
  private cache = new Map<HTMLElement, string>();
  private s1: HTMLElement; private s2: HTMLElement; private hi: HTMLElement; private p2status: HTMLElement;
  private stageNo: HTMLElement; private stageName: HTMLElement;
  private paused: HTMLElement; private rotate: HTMLElement;
  private areas: Record<'left' | 'right' | 'top' | 'bottom', HTMLElement>;
  readonly frame: HTMLElement; private bars: HTMLElement[];
  private blocks: Record<string, HTMLElement>;
  readonly wing = new WingmanView();
  readonly pod = new PodView();
  readonly meter = new MeterView(false, METER_SLOTS);
  readonly meterFS = new MeterView(true, FULLSTACK_SLOTS);
  readonly uptime = new UptimeView();
  private tipIcon: HTMLImageElement; private bossStage: HTMLElement; readonly cineBars: HTMLElement[];
  private tip: HTMLElement; private tipT: HTMLElement; private tipB: HTMLElement; private tipTimer = 0; private tipHold: HTMLElement; private holdVeil: HTMLElement;
  private controls: HTMLElement;
  private boss: HTMLElement; private bossName: HTMLElement; private bossSegs: HTMLElement[] = []; private bossMsg: HTMLElement;
  private warn: HTMLElement; private warnSub: HTMLElement;
  private layout: Layout | null = null; private orient: Orientation = 'vertical';

  constructor(parent: HTMLElement) {
    const t = content.hud;
    this.root = el('div', 'hud');
    this.bars = [el('div', 'hud-bar', undefined, this.root), el('div', 'hud-bar', undefined, this.root)];
    this.frame = el('div', 'hud-frame', undefined, this.root);
    this.areas = { left: el('div', 'hud-area hud-left', undefined, this.root), right: el('div', 'hud-area hud-right', undefined, this.root),
      top: el('div', 'hud-area hud-top', undefined, this.root), bottom: el('div', 'hud-area hud-bottom', undefined, this.root) };

    const p1 = el('div', 'hud-block hud-p1');
    const lw = el('div', 'hud-logo-wrap', undefined, p1); if (OPEN_EDITION) el('div', 'hud-logo-word', 'Open Source Arcade', lw); else { const logo = el('img', 'hud-logo', undefined, lw); logo.src = logoUrl; logo.alt = 'Red Hat'; logo.draggable = false; }
    const l1 = el('div', 'hud-label', undefined, p1); el('span', undefined, '1P ', l1); el('span', 'red', t.p1Name, l1);
    this.s1 = el('div', 'hud-score', fmtScore(0), p1);

    const st = el('div', 'hud-block hud-stage');
    this.stageNo = el('div', 'hud-label', '', st); this.stageName = el('div', 'hud-title', '', st);

    const sc = el('div', 'hud-block hud-scores');
    el('div', 'hud-label gold', t.hiScore, sc); this.hi = el('div', 'hud-score gold', fmtScore(0), sc);
    const p2 = el('div', 'hud-p2', undefined, sc);
    const l2 = el('div', 'hud-label', undefined, p2); el('span', undefined, '2P ', l2); el('span', 'gold', t.p2Name, l2);
    this.s2 = el('div', 'hud-score', fmtScore(0), p2);
    this.p2status = el('div', 'hud-status', '', p2);
    el('div', 'hud-join', t.p2Join, sc);

    this.tip = el('div', 'hud-tip off'); el('div', 'hud-tip-k', content.hud.techTip, this.tip);
    const tipRow = el('div', 'hud-tip-row', undefined, this.tip);
    this.tipIcon = el('img', 'hud-tip-icon', undefined, tipRow); this.tipIcon.alt = ''; this.tipIcon.hidden = true;
    this.tipT = el('div', 'hud-tip-t', '', tipRow); this.tipB = el('div', 'hud-tip-b', '', this.tip);
    this.tipHold = el('div', 'hud-tip-hold', t.tipHold, this.tip); this.tipHold.hidden = true;
    this.controls = el('div', 'hud-controls');

    this.boss = el('div', 'hud-bossbar', undefined, this.frame); this.boss.hidden = true;
    this.bossStage = el('div', 'hud-bossbar-stage', '', this.boss);
    this.bossName = el('div', 'hud-bossbar-name', '', this.boss);
    const bar = el('div', 'hud-bossbar-bar', undefined, this.boss); for (let i = 0; i < 24; i++) this.bossSegs.push(el('i', undefined, undefined, bar));
    this.bossMsg = el('div', 'hud-bossbar-msg', '', this.boss);
    this.warn = el('div', 'hud-warning', t.warning, this.frame); this.warnSub = el('small', undefined, '', this.warn); this.warn.hidden = true;

    this.cineBars = [el('div', 'cine-bar top', undefined, this.frame), el('div', 'cine-bar bottom', undefined, this.frame)];
    this.holdVeil = el('div', 'hud-hold-veil', undefined, this.frame); this.holdVeil.hidden = true;
    this.paused = el('div', 'hud-paused', undefined, this.root);
    el('div', 'hud-paused-title', t.paused, this.paused);
    this.pausedWhy = el('div', 'hud-paused-why', t.pausedAuto, this.paused); this.pausedWhy.hidden = true;
    el('div', 'hud-paused-hint', t.pausedHint, this.paused);
    // how to play stays one press away: the goal, the controls and how to end the run
    const how = el('div', 'hud-paused-how', undefined, this.paused);
    el('div', 'hud-paused-k', t.howTitle, how);
    el('div', 'hud-paused-goal', t.goal, how);
    const rows = el('div', 'ht-list', undefined, how);
    for (const [k, v] of content.howTo.lines.slice(0, 4)) { const r = el('div', 'ht-row', undefined, rows); el('b', undefined, k, r); el('span', undefined, v, r); }
    el('div', 'hud-paused-quit', t.quit, how);
    const quit = el('button', 'hud-paused-quitbtn', t.quitTouch, how); quit.type = 'button';
    quit.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onQuit?.(); });
    this.paused.setAttribute('role', 'button');
    this.paused.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onResume?.(); });
    this.rotate = el('div', 'hud-rotate', t.rotateHint, this.root);
    this.blocks = { p1, st, sc };
    parent.appendChild(this.root);
  }

  private set(e: HTMLElement, v: string) { if (this.cache.get(e) !== v) { this.cache.set(e, v); e.textContent = v; } }

  setStage(no: string, name: string) {
    this.set(this.stageNo, no); this.set(this.stageName, name);
    const long = name.length > 24 ? '2' : name.length > 15 ? '1' : '0';
    if (this.stageName.dataset.long !== long) this.stageName.dataset.long = long;
  }
  setScores(p1: number, p2: number | null, hi: number, p2status = '') {
    this.set(this.s1, fmtScore(p1)); this.set(this.hi, fmtScore(hi));
    const joined = p2 !== null ? '1' : '0';
    if (this.root.dataset.p2 !== joined) this.root.dataset.p2 = joined;
    if (p2 !== null) { this.set(this.s2, fmtScore(p2)); this.set(this.p2status, p2status); }
  }
  setKit(kit: HudKit, controls: string[]) {
    this.root.dataset.kit = kit;
    this.controls.replaceChildren(); el('div', 'hud-label', content.kits.wingman.hud.controls, this.controls);
    for (const c of controls) el('div', undefined, c, this.controls);
    this.place();
  }
  updateWingman(d: WingmanData) { this.wing.update(d); }
  updatePod(d: PodData) { this.pod.update(d); }
  updateMeter(d: MeterData, fullstack = false) { (fullstack ? this.meterFS : this.meter).update(d); }
  updateUptime(d: UptimeData) { this.uptime.update(d); }
  /** Stage label shown above the boss name on horizontal stages. */
  setStageLabel(label: string) { this.set(this.bossStage, label); }
  /** Cinematic zoom: letterbox bars on, HUD hidden except the boss name. */
  setCinematic(on: boolean) { const v = on ? '1' : '0'; if (this.root.dataset.cine !== v) this.root.dataset.cine = v; }
  showTip(title: string, body: string, seconds = 3, icon?: string) {
    this.tipIcon.hidden = !icon; if (icon && this.tipIcon.src !== icon) this.tipIcon.src = icon;
    this.set(this.tipT, title); this.set(this.tipB, body); this.tip.classList.remove('off'); this.tipTimer = seconds; this.areas.bottom.classList.add('tip-on'); }
  /** A tip holding play: the tip gets a 'play paused' line and stays until hideTip(). */
  setTipHold(on: boolean) {
    this.tip.classList.toggle('hold', on); this.tipHold.hidden = !on; this.holdVeil.hidden = !on;
  }
  hideTip() { this.tipTimer = 0; this.tip.classList.add('off'); this.areas.bottom.classList.remove('tip-on'); }
  setBoss(name: string | null, frac = 0, msg = '') {
    const on = name ? '1' : '0'; if (this.root.dataset.boss !== on) this.root.dataset.boss = on;
    if (!name) { this.boss.hidden = true; return; }
    this.boss.hidden = false; this.set(this.bossName, name); this.set(this.bossMsg, msg);
    const n = Math.ceil(frac * 24); this.bossSegs.forEach((s, i) => s.classList.toggle('on', i < n));
    // damage feedback: the bar flashes while its HP is dropping
    const now = performance.now();
    if (frac < this.bossFrac - 1e-6) this.bossHitAt = now;
    this.bossFrac = frac;
    const hit = now - this.bossHitAt < 110 ? '1' : '0'; if (this.boss.dataset.hit !== hit) this.boss.dataset.hit = hit;
  }
  private bossFrac = 1; private bossHitAt = -1e9;
  setWarning(on: boolean, sub = '') { this.warn.hidden = !on; if (on) this.set(this.warnSub, sub); }
  tick(dt: number) { if (this.tipTimer > 0) { this.tipTimer -= dt; if (this.tipTimer <= 0) { this.tip.classList.add('off'); this.areas.bottom.classList.remove('tip-on'); } } }
  setPaused(p: boolean, auto = false) { this.paused.hidden = !p; this.pausedWhy.hidden = !auto; }
  /** Called when the paused panel is clicked or tapped. */
  onResume: (() => void) | null = null;
  /** Called when END RUN is tapped on the paused panel. */
  onQuit: (() => void) | null = null;
  private pausedWhy!: HTMLElement;
  show(v: boolean) { this.root.hidden = !v; }

  applyLayout(o: Orientation, L: Layout) { this.layout = L; this.orient = o; this.place(); }

  private place() {
    const L = this.layout; if (!L) return; const o = this.orient;
    const r = this.root;
    r.dataset.mode = L.hud; r.dataset.orient = o;
    const px = (n: number) => `${Math.round(n)}px`;
    const put = (e: HTMLElement, R?: { x: number; y: number; w: number; h: number }) => {
      if (!R || R.w < 1 || R.h < 1) { e.hidden = true; return; }
      e.hidden = false; Object.assign(e.style, { left: px(R.x), top: px(R.y), width: px(R.w), height: px(R.h) });
    };
    put(this.areas.left, L.panels.left); put(this.areas.right, L.panels.right); put(this.areas.top, L.panels.top); put(this.areas.bottom, L.panels.bottom);
    put(this.frame, L.region);
    const R = L.region;
    if (o === 'horizontal') {
      if (R.y > 0.5) { put(this.bars[0], { x: 0, y: 0, w: L.vw, h: R.y }); put(this.bars[1], { x: 0, y: R.y + R.h, w: L.vw, h: L.vh - R.y - R.h }); }
      else { put(this.bars[0], { x: 0, y: 0, w: R.x, h: L.vh }); put(this.bars[1], { x: R.x + R.w, y: 0, w: L.vw - R.x - R.w, h: L.vh }); }
    } else { this.bars[0].hidden = this.bars[1].hidden = true; }
    const { p1, st, sc } = this.blocks; const kit = r.dataset.kit;
    // vertical kit views (side panel / bottom strip) and horizontal kit views (bottom bar)
    const vView = kit === 'wingman' ? this.wing : kit === 'uptime' ? this.uptime : null;
    const hViews = kit === 'pod' ? [this.pod.root] : kit === 'meter' ? [this.meter.root] : kit === 'fullstack' ? [this.meterFS.root, this.pod.root] : [];
    const podOn = hViews.length > 0;
    this.pod.setKitName(kit === 'fullstack' ? content.kits.fullstack.name : content.kits.pod.name);
    const A = this.areas;
    // detach kit views first so nothing from the previous layout or kit lingers
    for (const e of [this.wing.loadout, this.wing.root, this.uptime.loadout, this.uptime.root, this.pod.root, this.meter.root, this.meterFS.root, this.tip, this.controls]) e.remove();
    if (o === 'horizontal') {
      // mockup: P1 top-left, stage/boss top-centre, scores top-right; tip under P1; pod systems along the bottom
      A.top.append(p1, st, sc);
      if (L.hud === 'overlay') { this.frame.append(this.tip); if (podOn) A.bottom.append(...hViews); else A.bottom.replaceChildren(); }
      else { if (podOn) A.bottom.append(...hViews, this.tip); else A.bottom.append(this.tip); }
    } else if (L.hud === 'side') {
      A.left.append(p1); if (vView) A.left.append(vView.loadout, vView.root);
      A.right.append(st, sc, this.tip, this.controls);
    } else if (L.hud === 'strips') {
      A.top.append(p1, st, sc);
      if (vView) A.bottom.append(this.tip, vView.root); else A.bottom.append(this.tip);
    }
    const unit = o === 'vertical'
      ? (L.hud === 'side' ? Math.min(L.vh / 900, L.panels.left!.w / 462) : Math.max(0.6, Math.min(L.vw / 700, 1.2)))
      : Math.max(0.62, R.w / 1600);
    r.style.setProperty('--u', unit.toFixed(4));
    this.rotate.hidden = !L.rotateHint;
  }
}
