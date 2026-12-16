import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { operatorPod, replica } from '../../render/models';
import { fitScale } from '../../render/measure';
import type { Kit, Pilot, PickupKind, World } from '../world';
import { CRYSTALS, POD, PodRules, attachSide, type Crystal } from './podRules';

export type PodState = 'none' | 'arrive' | 'attached' | 'launched' | 'free' | 'recall';
const CRYSTAL_COLOR: Record<Crystal | 'none', string> = { red: '#ff4a3a', blue: '#4ab0ff', gold: '#ffc23a', none: '#9fe8ff' };

/**
 * Pod kit (horizontal stages 4 and 6): Operator Pod that attaches front or back,
 * launches and recalls with B, crystal lasers by level, Sidecar Bits, homing
 * missiles and a two-level AI Beam charge.
 */
export class PodKit implements Kit {
  readonly id: string = 'pod';
  readonly rules = new PodRules();
  state: PodState = 'none';
  /** +1 pod on the nose side, -1 on the tail side */
  side = 1;
  pod = { x: 0, y: 0, vx: 0, vy: 0 };
  bitPos = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  charging = false;
  private holdT = 0; private fireCd = 0; private missileCd = 0; private bitCd = 0; private lastFire = 0;
  private assistUsed = false;
  private podObj: THREE.Group; private podModels = new Map<string, THREE.Group>(); private podLight: THREE.PointLight;
  private bitObjs: THREE.Group[] = [];
  private podBase = 1; private bitBase = 1;

  constructor(w: World, readonly pilotId: number) {
    this.podObj = new THREE.Group(); this.podObj.visible = false; w.scene.add(this.podObj);
    for (const k of [...CRYSTALS, 'none'] as const) { const m = operatorPod(CRYSTAL_COLOR[k], false); m.visible = false; this.podObj.add(m); this.podModels.set(k, m); }
    this.podLight = new THREE.PointLight(CRYSTAL_COLOR.none, 4, 5, 2); this.podObj.add(this.podLight);
    const holder = new THREE.Group(); holder.add(operatorPod('#ffffff', false));
    this.podBase = fitScale(holder, w.geom, 0, 0, 0.042);
    const bh = new THREE.Group(); bh.add(replica('#7fe0ff'));
    this.bitBase = fitScale(bh, w.geom, 0, 0, 0.026);
    for (let i = 0; i < POD.MAX_BITS; i++) { const b = replica('#7fe0ff'); b.scale.setScalar(this.bitBase); b.visible = false; w.scene.add(b); this.bitObjs.push(b); }
  }

  private radius(w: World) { return w.shipWidth * (0.3 + this.rules.level * 0.03); }
  private attachOffset(w: World) { return w.shipWidth * 0.66; }
  podActive() { return this.state !== 'none'; }
  attached() { return this.state === 'attached'; }

  update(p: Pilot, w: World, dt: number) {
    const pad = w.input.pads[p.id], r = this.rules, f = w.fwd, g = w.geom;
    p.speedMul = r.speedMul;
    this.fireCd -= dt; this.missileCd -= dt; this.bitCd -= dt; this.lastFire -= dt;
    const beam = w.beams[p.id];

    // ---- pod movement
    this.updatePod(p, w, dt);
    if (pad.bDown && this.podActive()) {
      if (this.state === 'attached') { this.state = 'launched'; this.pod.vx = f.x * 26; this.pod.vy = f.y * 26; w.sfx('launch'); w.emit({ type: 'pickup', kind: 'crystal', pilot: p.id, result: 'launch' }); }
      else if (this.state !== 'arrive') this.state = 'recall';
    }

    // ---- bits trail above and below the ship
    for (let i = 0; i < this.bitPos.length; i++) {
      const b = this.bitPos[i], s = i === 0 ? 1 : -1, off = w.shipWidth * 0.62;
      const tx = p.x - f.x * w.shipWidth * 0.1 + -f.y * s * off, ty = p.y - f.y * w.shipWidth * 0.1 + f.x * s * off;
      const k = Math.min(1, dt * 9); b.x += (tx - b.x) * k; b.y += (ty - b.y) * k;
      if (i < r.bits) { const br = w.shipWidth * 0.2; w.absorbBolts(b.x, b.y, br); w.contactDamage(b.x, b.y, br, 14, dt, p.id); }
    }

    // ---- fire / charge
    // A: fire (hold = autofire). C: hold to charge the AI Beam, release to fire it.
    if (pad.c) {
      this.holdT += dt;
      this.charging = !beam.active;
      if (this.charging) r.addCharge(dt);
    }
    if ((pad.aDown || (pad.a && this.fireCd <= 0)) && !this.charging) { this.volley(p, w); this.fireCd = Math.max(this.fireCd, 0.11); }
    if (pad.cUp) {
      if (this.charging) {
        const lvl = r.releaseCharge();
        if (lvl > 0) w.startBeam(p, lvl === 2 ? 0.95 : 0.55, lvl === 2 ? 95 : 55, lvl === 2 ? 1.7 : 1.0);
      }
      this.charging = false; this.holdT = 0;
    }
    // missiles keep firing while charging (spec); bits fire with the red crystal
    const firing = pad.a || this.lastFire > 0;
    if (r.missilesFire(firing, this.charging) && this.missileCd <= 0) { this.missiles(p, w); w.sfx('missile'); this.missileCd = 0.85; }
    if (r.crystal === 'red' && r.bits > 0 && firing && !this.charging && this.bitCd <= 0) {
      for (let i = 0; i < r.bits; i++) { const b = this.bitPos[i]; w.addShot(p.id, b.x, b.y, f.x * 34, f.y * 34, '#ff5a2a', 0.5, 0.7, 0.02); }
      this.bitCd = 0.16;
    }
    void g;
  }

  private updatePod(p: Pilot, w: World, dt: number) {
    if (this.state === 'none') return;
    const f = w.fwd, g = w.geom, pd = this.pod, touch = w.shipWidth * 0.62;
    const dx = pd.x - p.x, dy = pd.y - p.y, d = Math.hypot(dx, dy);
    const canAttach = p.alive && (this.state === 'arrive' || this.state === 'recall' || this.state === 'free');
    if (canAttach && d < touch) { this.state = 'attached'; this.side = attachSide(dx, dy, f.x, f.y); w.sfx('attach'); }
    if (this.state === 'attached') {
      const o = this.attachOffset(w);
      pd.x = p.x + f.x * this.side * o; pd.y = p.y + f.y * this.side * o; pd.vx = pd.vy = 0;
    } else if (this.state === 'launched') {
      pd.x += pd.vx * dt; pd.y += pd.vy * dt;
      const drag = Math.exp(-dt * 2.2); pd.vx *= drag; pd.vy *= drag;
      const lim = g.hw * 0.86;
      if (Math.abs(pd.x) > lim) { pd.x = Math.sign(pd.x) * lim; pd.vx = 0; }
      if (Math.hypot(pd.vx, pd.vy) < 3) this.state = 'free';
    } else if (this.state === 'free') {
      // hovers where it was left and slowly matches the pilot's lane
      pd.y += (p.y - pd.y) * Math.min(1, dt * 1.4);
      pd.x = THREE.MathUtils.clamp(pd.x, -g.hw * 0.9, g.hw * 0.9);
    } else if (this.state === 'arrive' || this.state === 'recall') {
      const sp = this.state === 'arrive' ? 12 : 20;
      if (d > 1e-3) { pd.x -= dx / d * sp * dt; pd.y -= dy / d * sp * dt; }
    }
    pd.y = THREE.MathUtils.clamp(pd.y, -g.hh * 0.92, g.hh * 0.92);
    const pr = this.radius(w);
    w.absorbBolts(pd.x, pd.y, pr);
    w.contactDamage(pd.x, pd.y, pr, 18 + this.rules.level * 10, dt, p.id);
  }

  /** One tap: ship pea shots plus whatever the pod and bits add. */
  private volley(p: Pilot, w: World) {
    if (this.fireCd > 0) return;
    this.fireCd = 0.07; this.lastFire = 0.35; w.sfx(p.id === 0 ? 'shot' : 'shot2');
    const f = w.fwd, r = this.rules;
    this.shipFire(p, w);
    if (!this.podActive() || this.state === 'arrive') return;
    const pd = this.pod;
    if (r.lasersFire(this.state === 'attached', this.charging)) { this.lasers(p, w); w.sfx('laser'); return; }
    w.sfx('pod');
    // basic pod shot: 1, 2 or 3 streams by level, always toward the front
    // Lv3 side streams leave steeply and curve forward, sweeping the lanes above and below
    const col = r.level >= 2 ? CRYSTAL_COLOR[r.crystal ?? 'none'] : '#9fe8ff';
    const lanes = r.level >= 3 ? [-1.15, 0, 1.15] : r.level === 2 ? [-0.06, 0.06] : [0];
    for (const a of lanes) {
      const ang = Math.atan2(f.y, f.x) + a, sp = a === 0 ? 36 : 30;
      const sh = w.addShot(p.id, pd.x, pd.y, Math.cos(ang) * sp, Math.sin(ang) * sp, col, 0.9, 0.7, 0.026);
      if (sh && Math.abs(a) > 1) sh.bend = 2.4;
    }
  }

  /** The ship's own guns (Full Stack kit overrides this with the meter's main shot). */
  protected shipFire(p: Pilot, w: World) {
    const f = w.fwd, n = { x: -f.y, y: f.x }, s = w.shipScale, nose = s * 2.3;
    const cols = p.id === 0 ? ['#ff4a3a', '#ffd0c8'] : ['#ffd36b', '#fff0c0'];
    for (const o of [-0.22, 0.22]) w.addShot(p.id, p.x + f.x * nose + n.x * o * s, p.y + f.y * nose + n.y * o * s, f.x * 40, f.y * 40, cols[o < 0 ? 0 : 1], 1, 0.8, 0.026);
  }

  private lasers(p: Pilot, w: World) {
    const r = this.rules, f = w.fwd, n = { x: -f.y, y: f.x }, pd = this.pod, lv3 = r.level >= 3;
    const dir = this.side; const fx = f.x * dir, fy = f.y * dir; const sp = 44;
    if (r.crystal === 'red') {
      const offs = lv3 ? [-0.34, -0.12, 0.12, 0.34] : [-0.16, 0.16];
      offs.forEach((o, i) => {
        const sh = w.addShot(p.id, pd.x + n.x * o, pd.y + n.y * o, fx * sp, fy * sp, i % 2 ? '#ffffff' : '#ff3a2a', lv3 ? 1.5 : 1.2, lv3 ? 2.0 : 1.5, lv3 ? 0.03 : 0.022, lv3 ? 3 : 2);
        if (sh) sh.r = w.shipWidth * (lv3 ? 0.14 : 0.1);
      });
    } else if (r.crystal === 'blue') {
      const a0 = Math.atan2(fy, fx);
      for (const a of [0, Math.PI / 4, -Math.PI / 4]) {
        const sh = w.addShot(p.id, pd.x, pd.y, Math.cos(a0 + a) * sp, Math.sin(a0 + a) * sp, '#5ab8ff', lv3 ? 1.3 : 1.0, lv3 ? 1.6 : 1.2, lv3 ? 0.045 : 0.035, 1);
        if (sh && a !== 0) sh.bounce = lv3 ? 3 : 2;
      }
    } else if (r.crystal === 'gold') {
      for (const s of [1, -1]) {
        const sh = w.addShot(p.id, pd.x, pd.y, fx * 0.01 + n.x * s * 30, fy * 0.01 + n.y * s * 30, '#ffc23a', lv3 ? 1.3 : 1.0, lv3 ? 1.5 : 1.1, lv3 ? 0.045 : 0.035, 2);
        if (sh) sh.crawl = true;
      }
      if (lv3) w.addShot(p.id, pd.x, pd.y, fx * sp, fy * sp, '#ffe08a', 1.0, 1.2, 0.035, 1);
    }
  }

  private missiles(p: Pilot, w: World) {
    const f = w.fwd, n = { x: -f.y, y: f.x };
    for (const s of [1, -1]) {
      const sh = w.addShot(p.id, p.x + n.x * s * w.shipWidth * 0.3, p.y + n.y * s * w.shipWidth * 0.3, f.x * 14 + n.x * s * 9, f.y * 14 + n.y * s * 9, '#7fe0ff', 2.2, 0.5, 0.035);
      if (sh) { sh.home = 5.5; sh.r = w.shipWidth * 0.12; }
    }
  }

  onPickup(p: Pilot, kind: PickupKind, w: World, variant = 0) {
    const r = this.rules; let result = '';
    if (kind === 'crystal') {
      const c = CRYSTALS[variant % 3]; result = r.collectCrystal(c);
      if (result === 'summon') { this.state = 'arrive'; const g = w.geom; this.pod.x = -w.fwd.x * (g.hw + 1) + w.fwd.y * p.x; this.pod.y = p.y; }
      if (result === 'max') p.score += POD.SCORE_REPEAT;
      result = `${result}:${c}`;
    } else if (kind === 'bit') { result = r.collectBit() ? 'bit' : 'max'; if (result === 'max') p.score += POD.SCORE_REPEAT; else { const b = this.bitPos[r.bits - 1]; b.x = p.x; b.y = p.y; } }
    else if (kind === 'missile') { result = r.collectMissile() ? 'missile' : 'max'; if (result === 'max') p.score += POD.SCORE_REPEAT; }
    else if (kind === 'speed') { result = r.collectSpeed() ? 'speed' : 'max'; if (result === 'max') p.score += POD.SCORE_REPEAT; }
    else { p.score += 500; result = 'bonus'; }
    w.emit({ type: 'pickup', kind, pilot: p.id, result });
  }

  onFatalHit(p: Pilot, w: World) {
    // Booth difficulty: the first fatal hit each life triggers a bullet-clearing burst instead.
    if (w.difficulty === 'booth' && !this.assistUsed) { this.assistUsed = true; w.bomb(p); return true; }
    return false;
  }

  onDeath(p: Pilot, w: World) {
    void p; void w;
    this.rules.onDeath(); this.assistUsed = false; this.charging = false; this.holdT = 0;
    if (this.state !== 'none') this.state = 'free'; // pod stays where it is, at level 1
  }

  onDamageDealt() { /* Pod kit charge comes only from holding A */ }
  firingBeam(p: Pilot) { return this.charging && p.alive; }

  syncVisual(p: Pilot, w: World) {
    const r = this.rules, on = this.podActive() && p.joined;
    this.podObj.visible = on;
    if (on) {
      const key = r.crystal ?? 'none';
      for (const [k, m] of this.podModels) m.visible = k === key;
      this.podLight.color.set(CRYSTAL_COLOR[key]);
      toWorld(w.geom, this.pod.x, this.pod.y, this.podObj.position, 0.1);
      const lvScale = [1, 0.9, 1.0, 1.14][r.level] ?? 1;
      this.podObj.scale.setScalar(this.podBase * lvScale);
      this.podObj.rotation.set(w.time * 0.7, w.time * (this.state === 'attached' ? 1.2 : 3.2), 0);
    }
    for (let i = 0; i < this.bitObjs.length; i++) {
      const o = this.bitObjs[i], show = p.alive && p.joined && i < r.bits;
      o.visible = show; if (!show) continue;
      toWorld(w.geom, this.bitPos[i].x, this.bitPos[i].y, o.position, 0.1);
      o.rotation.set(w.time * 2 + i, w.time * 3, 0);
    }
  }

  dispose(w: World) { w.scene.remove(this.podObj); for (const b of this.bitObjs) w.scene.remove(b); }
}
