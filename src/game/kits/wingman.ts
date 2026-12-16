import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { glow } from '../../render/materials';
import type { Kit, Pilot, PickupKind, World } from '../world';
import { WINGMAN, WingmanRules } from './wingmanRules';

const _v = new THREE.Vector3();
/** Helper plane size relative to the pilot ship. */
const HELPER_SCALE = 0.45;

/** Wingman kit (vertical stages 1 and 5): shot levels, helpers, AI Beam charge shot, Playbook Strike. */
export class WingmanKit implements Kit {
  readonly id = 'wingman';
  readonly rules = new WingmanRules();
  holdT = 0; charging = false; private fireCd = 0; private subCd = 0; private bCd = 0;
  private helperObjs: THREE.Group[] = [];
  private helperPos: { x: number; y: number }[] = [];

  constructor(w: World, readonly pilotId: number) {
    const col = pilotId === 0 ? '#ff4a3a' : '#ffc23a';
    for (let i = 0; i < WINGMAN.MAX_HELPERS; i++) {
      // Helper plane: a mini copy of the pilot's fighter with a glowing enrolment beacon.
      const g = new THREE.Group(); const m = w.pilots[pilotId].model.clone(); m.name = 'helperModel'; g.add(m);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), glow(col, 5)); beacon.name = 'beacon'; g.add(beacon);
      g.visible = false; w.scene.add(g);
      this.helperObjs.push(g); this.helperPos.push({ x: 0, y: 0 });
    }
  }

  private formation(i: number, w: World) {
    const s = w.shipWidth, v = w.orientation === 'vertical';
    const slots = [[-1.0, -0.4], [1.0, -0.4], [-1.65, -0.85], [1.65, -0.85]];
    const [a, b] = slots[i];
    return v ? { x: a * s, y: b * s } : { x: b * s, y: -a * s };
  }

  firingBeam(p: Pilot) { return this.charging && p.alive; }

  update(p: Pilot, w: World, dt: number) {
    const pad = w.input.pads[p.id], r = this.rules;
    const beam = w.beams[p.id];
    this.fireCd -= dt; this.subCd -= dt; this.bCd -= dt;
    // helpers trail toward their formation slots
    for (let i = 0; i < this.helperPos.length; i++) {
      const f = this.formation(i, w), hp = this.helperPos[i];
      const k = Math.min(1, dt * (10 - i * 1.5));
      // keep helpers inside the playfield even when the pilot hugs an edge
      const g = w.geom, m = w.shipWidth * 0.3;
      const tx = Math.max(-g.hw + m, Math.min(g.hw - m, p.x + f.x));
      const ty = Math.max(-g.hh + m, Math.min(g.hh - m, p.y + f.y));
      hp.x += (tx - hp.x) * k; hp.y += (ty - hp.y) * k;
    }
    // A: fire (hold = autofire). C: hold to charge the AI Beam, release to fire it.
    if (pad.aDown && !beam.active) { this.fireMain(p, w); this.fireCd = 0.085; }
    if (pad.a && this.fireCd <= 0 && !beam.active) { this.fireMain(p, w); this.fireCd = 0.085; }
    if (pad.c) {
      this.holdT += dt;
      this.charging = r.canCharge() && !beam.active;
      if (this.charging) r.addCharge(dt / WINGMAN.CHARGE_HOLD_S);
    }
    if (pad.cUp) {
      if (this.charging && r.beamReady() && r.fireBeam()) w.startBeam(p, WINGMAN.BEAM_S, 70);
      this.charging = false; this.holdT = 0;
    }
    if (!beam.active && this.subCd <= 0 && (pad.a || this.fireCd > 0) && r.helpers > 0) { this.fireSubs(p, w); this.subCd = 0.13; }
    if (pad.bDown && this.bCd <= 0 && r.useBomb()) { w.bomb(p); this.bCd = 0.5; }
  }

  private fireMain(p: Pilot, w: World) {
    const v = w.orientation === 'vertical', s = w.shipScale, lvl = this.rules.shot;
    const sp = v ? 30 : 38;
    const cols = p.id === 0 ? ['#ff4a3a', '#ffd0c8'] : ['#ffd36b', '#fff0c0'];
    const nose = s * 2.0;
    const lanes: [number, number][] = lvl === 1 ? [[-0.28, 0], [0.28, 0]]
      : lvl === 2 ? [[-0.4, 0], [0, 0], [0.4, 0]]
      : lvl === 3 ? [[-0.55, 0], [-0.18, 0], [0.18, 0], [0.55, 0]]
      : [[-0.55, 0], [-0.18, 0], [0.18, 0], [0.55, 0], [-0.7, -0.22], [0.7, 0.22]];
    w.sfx(p.id === 0 ? 'shot' : 'shot2');
    lanes.forEach(([o, ang], i) => {
      const a = (v ? Math.PI / 2 : 0) + ang;
      const off = o * s;
      const x = v ? p.x + off : p.x + nose, y = v ? p.y + nose : p.y + off;
      w.addShot(p.id, x, y, Math.cos(a) * sp, Math.sin(a) * sp, cols[i % 2], 1, v ? 0.6 : 0.8, v ? 0.022 : 0.026);
    });
  }

  private fireSubs(p: Pilot, w: World) {
    const v = w.orientation === 'vertical', sp = v ? 26 : 34;
    for (let i = 0; i < this.rules.helpers; i++) {
      const h = this.helperPos[i];
      w.addShot(p.id, h.x, h.y, v ? 0 : sp, v ? sp : 0, p.id === 0 ? '#ff7a5a' : '#ffd36b', 0.6, 0.45, 0.018);
    }
  }

  onPickup(p: Pilot, kind: PickupKind, w: World, variant = 0) {
    let result = '';
    if (kind === 'P' && variant === 1) { result = 'counterfeit'; w.mines?.(p.x, p.y); w.emit({ type: 'mines', pilot: p.id }); }
    else if (kind === 'P') { result = this.rules.collectP(); if (result === 'bonus') p.score += WINGMAN.P_BONUS; }
    else if (kind === 'B') { result = this.rules.collectB() ? 'bomb' : 'bonus'; if (result === 'bonus') p.score += 500; }
    else { this.rules.collectGold(); p.score += 500; result = 'gold'; }
    w.emit({ type: 'pickup', kind, pilot: p.id, result });
  }

  onFatalHit(p: Pilot, w: World) {
    if (this.rules.tryAutoBomb(w.difficulty === 'booth')) { w.bomb(p); return true; }
    return false;
  }

  onDeath(p: Pilot, w: World) {
    const n = this.rules.onDeath();
    for (let i = 0; i < n; i++) w.spawnPickup('P', p.x + (i - n / 2) * 0.5, p.y + w.shipWidth);
    for (const h of this.helperPos) { h.x = p.x; h.y = p.y; }
  }

  onDamageDealt(_p: Pilot, dmg: number) { if (!this.charging) this.rules.addCharge(dmg * 0.006); }

  syncVisual(p: Pilot, w: World) {
    for (let i = 0; i < this.helperObjs.length; i++) {
      const o = this.helperObjs[i], show = p.alive && i < this.rules.helpers;
      o.visible = show && p.root.visible; if (!show) continue;
      const h = this.helperPos[i]; toWorld(w.geom, h.x, h.y, o.position, 0.1);
      const m = o.children[0], bc = o.children[1];
      m.scale.setScalar(p.model.scale.x * HELPER_SCALE); m.rotation.copy(p.model.rotation);
      o.rotation.copy(p.tilt.rotation);
      bc.scale.setScalar(p.model.scale.x * (0.9 + 0.25 * Math.sin(w.time * 8 + i * 1.7)));
    }
    void _v;
  }

  dispose(w: World) { for (const o of this.helperObjs) w.scene.remove(o); }
}
