import { embeddedModel } from '../render/glb';
import type { SfxName } from '../audio/sfx';
import * as THREE from 'three';
import { Pool } from '../core/pool';
import { SpatialHash, circleCircle, segmentCircle } from '../core/collision';
import { applyCamera, computeLayout, solveGeom, toWorld, type Layout, type Orientation, type PlayfieldGeom } from '../core/scaler';
import type { Input } from '../core/input';
import { makeRng } from '../core/rng';
import { fighter, type Livery } from '../render/models';
import { fitScale } from '../render/measure';
import { BoltLayer, ExplosionLayer, ShotLayer } from '../render/fx';
import { BeamVisual, HitRingLayer, HIT_FLASH, HIT_FLASH_SOFT, setFlash, ShockRing, SparkLayer } from '../render/fx2';
import { ModelRegistry } from '../render/registry';
import { PickupLabels } from '../render/labels';
import type { Env } from '../render/envs/types';
import { DIFF, SCALE, SPEED, type Difficulty } from './tuning';

// ------------------------------------------------------------------ entity types
/** Player projectile. bounce: reflections left off the top/bottom edge; crawl: turns to run along the floor/ceiling; home: homing strength. */
/** tag marks special rounds: ripple/laser break 'patch' armour; shell breaks 'heavy' armour; eat: radius that erases enemy bolts; grow: ripple ring growth per second; ring: drawn across the direction of travel. */
export type ShotTag = '' | 'ripple' | 'laser' | 'shell' | 'shotgun';
export interface Shot { active: boolean; x: number; y: number; vx: number; vy: number; r: number; dmg: number; color: string; len: number; th: number; owner: number; pierce: number; bounce: number; crawl: boolean; home: number; bend: number; t: number; tag: ShotTag; eat: number; grow: number; ring: boolean; life: number }
export interface Bolt { active: boolean; x: number; y: number; vx: number; vy: number; r: number; color: string; size: number; ax: number; ay: number }
export type PickupKind = 'P' | 'B' | 'gold' | 'crystal' | 'bit' | 'missile' | 'speed' | 'capsule' | 'pow' | 'side';
/** Pickup variants: crystal colour (0..2); P: 0 signed, 1 counterfeit (Stage 5); pow: 0 POW, 1..4 weapon, 5 Uptime Tank. */
/** Crystal colours cycle while the item floats; variant is the colour at pickup time (0 red, 1 blue, 2 gold). */
export const CRYSTAL_CYCLE_S = 1.8;
export interface Pickup { active: boolean; kind: PickupKind; x: number; y: number; vx: number; vy: number; t: number; inst: THREE.Object3D | null; variant: number; cycles: number; cd: number }

export interface EnemyDef {
  name: string;
  model: string;          // registry key
  size: number;           // projected width as a fraction of the playfield width
  hp: number;
  radius: number;         // hit radius as a fraction of the drawn width
  score: number;
  air: boolean;           // air units collide with players; structures do not
  drop?: PickupKind | 'gold3' | null;
  beamOnly?: boolean;     // only the charged AI Beam can damage it
  /** patch: only RIPPLE/LASER rounds (and beams) hurt it; bomb: only a Playbook Strike hurts it */
  armor?: 'patch' | 'bomb';
  /** Hazards (cooling fans): never take damage, block shots. */
  hazard?: boolean;
  explode?: number;       // explosion scale multiplier
  lift?: number;
  update(e: Enemy, w: World, dt: number): void;
}
export interface Enemy {
  active: boolean; def: EnemyDef; x: number; y: number; vx: number; vy: number; hp: number; t: number; r: number;
  inst: THREE.Object3D | null; p: number[]; fire: number; rotY: number; rotX: number; rotZ: number; immune: boolean; boss: boolean; scale: number;
  onDeath: ((e: Enemy, w: World, by: number) => void) | null; dead: boolean;
  /** hit feedback: flash timer, ring cooldown, highest hp seen (for the damaged look) */
  flash: number; hurtCd: number; hp0: number;
}

export interface Beam { active: boolean; owner: number; x1: number; y1: number; x2: number; y2: number; half: number; dps: number; t: number; life: number; sweep: boolean; vis: BeamVisual }

export interface Kit {
  readonly id: string;
  update(p: Pilot, w: World, dt: number): void;
  onPickup(p: Pilot, kind: PickupKind, w: World, variant?: number): void;
  onFatalHit(p: Pilot, w: World): boolean;   // return true to cancel death
  onDeath(p: Pilot, w: World): void;
  onDamageDealt(p: Pilot, dmg: number): void;
  syncVisual(p: Pilot, w: World): void;
  firingBeam(p: Pilot): boolean;
}

export interface Pilot {
  id: 0 | 1; joined: boolean; alive: boolean; x: number; y: number; r: number;
  invuln: number; respawn: number; bank: number; score: number; lives: number; speedMul: number;
  root: THREE.Group; tilt: THREE.Group; model: THREE.Group; kit: Kit | null;
}

export type WorldEvent =
  | { type: 'pickup'; kind: PickupKind; pilot: number; result: string }
  | { type: 'bomb'; pilot: number }
  | { type: 'beam'; pilot: number }
  | { type: 'death'; pilot: number }
  | { type: 'kill'; name: string; boss: boolean }
  | { type: 'bossDown'; name: string }
  | { type: 'explosion'; size: number }
  | { type: 'loop'; pilot: number }
  | { type: 'mines'; pilot: number };

export interface BossController {
  name: string; hp(): number; maxHp(): number; update(w: World, dt: number): void; sync(w: World): void; done: boolean;
  message?: string;
  /** Remove visuals and parts without a kill (test skips). */
  dispose?(w: World): void;
}

const _w = new THREE.Vector3(), _w2 = new THREE.Vector3(), _d = new THREE.Vector3();

/**
 * Gameplay world for one orientation: environment, framing, pilots, pools and
 * collision. Stages drive it through spawn helpers; kits plug in per pilot.
 */
export class World {
  readonly geom: PlayfieldGeom;
  readonly camera = new THREE.PerspectiveCamera();
  layout!: Layout;
  readonly scene: THREE.Scene;
  readonly reg: ModelRegistry;
  readonly pilots: Pilot[] = [];
  readonly shots = new Pool<Shot>(600, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 0.1, dmg: 1, color: '#ff4a3a', len: 0.6, th: 0.022, owner: 0, pierce: 0, bounce: 0, crawl: false, home: 0, bend: 0, t: 0, tag: '', eat: 0, grow: 0, ring: false, life: 4 }));
  readonly bolts = new Pool<Bolt>(700, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 0.1, color: '#ff3ad0', size: 0.24, ax: 0, ay: 0 }));
  readonly enemies = new Pool<Enemy>(120, () => ({ active: false, def: null as unknown as EnemyDef, x: 0, y: 0, vx: 0, vy: 0, hp: 1, t: 0, r: 0.5, inst: null, p: [0, 0, 0, 0, 0, 0], fire: 0, rotY: 0, rotX: 0, rotZ: 0, immune: false, boss: false, scale: 1, onDeath: null, dead: false, flash: 0, hurtCd: 0, hp0: 0 }));
  readonly pickups = new Pool<Pickup>(64, () => ({ active: false, kind: 'P', x: 0, y: 0, vx: 0, vy: 0, t: 0, inst: null, variant: 0, cycles: 0, cd: 0 }));
  readonly beams: Beam[] = [];
  private shotFx: ShotLayer; private boltFx: BoltLayer; readonly boom: ExplosionLayer; readonly sparks: SparkLayer; private shock: ShockRing; readonly hitRings: HitRingLayer; readonly labels: PickupLabels;
  private hash = new SpatialHash<Enemy>(2);
  readonly rnd = makeRng(7);
  /** Test/attract flag: pilots ignore hits without the invulnerability blink. */
  god = false;
  time = 0; scrollSpeed: number; frozen = false;
  shipScale = 1; boltSize = 0.24; shipWidth = 1;
  private sizeCache = new Map<string, number>();
  difficulty: Difficulty = 'booth';
  boss: BossController | null = null;
  events: WorldEvent[] = [];
  /** Sound hook (set by the run); a no-op in tests and before audio unlocks. */
  sfx: (name: SfxName) => void = () => {};
  /** extra time multiplier for slow motion (boss kill) */
  timeScale = 1;
  /** Stage hooks: per-pilot forces (wind from cooling fans), shootable pickups (POW), camera override (finale chase view). */
  forces: ((p: Pilot, dt: number) => void) | null = null;
  pickupShot: ((it: Pickup) => void) | null = null;
  camHook: ((w: World) => void) | null = null;
  private sparkT = 0;
  /** Stage 5: a counterfeit pickup drops mines around the pilot. */
  mines: ((x: number, y: number) => void) | null = null;
  /** Gold collected this stage (all kits), enemies destroyed and spawned this stage: medal stats. */
  stats = { gold: 0, kills: 0, spawned: 0 };

  constructor(readonly orientation: Orientation, readonly env: Env, readonly input: Input) {
    this.geom = solveGeom(orientation);
    this.scene = env.scene;
    this.reg = new ModelRegistry(this.scene);
    this.scrollSpeed = SPEED[orientation].scroll;
    this.shotFx = new ShotLayer(this.scene); this.boltFx = new BoltLayer(this.scene);
    this.boom = new ExplosionLayer(this.scene, this.rnd); this.sparks = new SparkLayer(this.scene); this.shock = new ShockRing(this.scene); this.hitRings = new HitRingLayer(this.scene); this.labels = new PickupLabels(this.scene);
    const sc = SCALE[orientation];
    for (const id of [0, 1] as const) {
      const livery: Livery = id === 0 ? 'p1' : 'p2';
      const model = (embeddedModel(id === 0 ? 'player' : 'player2') as THREE.Group | null) ?? fighter(makeRng(31 + id), livery);
      const tilt = new THREE.Group(); tilt.add(model);
      const root = new THREE.Group(); root.add(tilt);
      if (orientation === 'horizontal') model.rotation.set(-0.3, -Math.PI / 2, 0);
      this.scene.add(root); root.visible = false;
      this.pilots.push({ id, joined: id === 0, alive: true, x: 0, y: 0, r: 0.2, invuln: 0, respawn: 0, bank: 0, score: 0, lives: 3, speedMul: 1, root, tilt, model, kit: null });
      this.beams.push({ active: false, owner: id, x1: 0, y1: 0, x2: 0, y2: 0, half: 0.3, dps: 40, t: 0, life: 1.6, sweep: id === 1, vis: new BeamVisual(this.scene, id === 0 ? '#1a6cff' : '#3a8cff') });
    }
    const spawn = this.spawnPoint(0);
    this.shipScale = fitScale(this.pilots[0].model, this.geom, spawn.x, spawn.y, sc.ship);
    for (const p of this.pilots) p.model.scale.setScalar(this.shipScale);
    this.shipWidth = sc.ship * this.geom.hw * 2;
    for (const p of this.pilots) p.r = this.shipWidth * 0.11;
    this.boltSize = (sc.bolt * this.geom.hw * 2) / 0.84;
  }

  // ---------------------------------------------------------------- setup helpers
  /** Register a model and compute its scale for a target on-screen width (fraction of playfield width). */
  defineModel(key: string, factory: () => THREE.Object3D, size: number, prewarm = 0) {
    if (embeddedModel(key)) factory = () => embeddedModel(key)!; // optional GLB replaces the procedural model, same on-screen size
    const probe = factory(); const holder = new THREE.Group(); holder.add(probe);
    const s = fitScale(holder, this.geom, 0, 0, size);
    this.sizeCache.set(key, s);
    this.reg.define(key, () => { const o = factory(); o.scale.multiplyScalar(s); return o; });
    if (prewarm) this.reg.prewarm(key, prewarm);
    return s;
  }
  modelScale(key: string) { return this.sizeCache.get(key) ?? 1; }

  spawnPoint(id: number) {
    const g = this.geom;
    return this.orientation === 'vertical'
      ? { x: (id === 0 ? -0.22 : 0.22) * g.hw, y: -g.hh * 0.62 }
      : { x: -g.hw * 0.7, y: (id === 0 ? 0.18 : -0.28) * g.hh };
  }

  resize(vw: number, vh: number) { this.layout = computeLayout(this.orientation, vw, vh); applyCamera(this.camera, this.geom, this.layout); }

  join(id: 0 | 1) { const p = this.pilots[id]; if (p.joined) return; p.joined = true; this.resetPilot(p, true); }
  resetPilot(p: Pilot, full: boolean) {
    const s = this.spawnPoint(p.id);
    if (full) { p.x = s.x; p.y = s.y; }
    p.alive = true; p.invuln = 2; p.respawn = 0; p.root.visible = true;
  }
  emit(e: WorldEvent) { this.events.push(e); }

  // ---------------------------------------------------------------- spawning
  spawnEnemy(def: EnemyDef, x: number, y: number, params: number[] = []): Enemy | null {
    const e = this.enemies.spawn(); if (!e) return null;
    e.def = def; e.x = x; e.y = y; e.vx = 0; e.vy = 0; e.hp = def.hp; e.t = 0; e.fire = 0.6 + this.rnd() * 1.2; e.rotY = 0; e.rotX = 0; e.rotZ = 0;
    e.immune = false; e.boss = false; e.onDeath = null; e.dead = false; e.flash = 0; e.hurtCd = 0; e.hp0 = 0;
    for (let i = 0; i < 6; i++) e.p[i] = params[i] ?? 0;
    e.r = def.size * this.geom.hw * 2 * def.radius;
    e.inst = def.model ? this.reg.acquire(def.model) : null;
    if (def.score > 0 && !def.hazard) this.stats.spawned++;
    return e;
  }
  spawnPickup(kind: PickupKind, x: number, y: number, variant = 0) {
    const p = this.pickups.spawn(); if (!p) return null;
    p.kind = kind; p.x = x; p.y = y; p.t = 0;
    const a = this.rnd() * Math.PI * 2, sp = kind === 'gold' ? 0.6 : 1.6;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
    if (kind === 'gold') { const v = this.orientation === 'vertical'; p.vx = v ? (this.rnd() - 0.5) : -this.scrollSpeed * 0.6; p.vy = v ? -this.scrollSpeed * 0.6 : (this.rnd() - 0.5); }
    p.variant = variant; p.cycles = 0; p.cd = 0; p.inst = this.reg.acquire(this.pickupKey(p));
    return p;
  }
  pickupKey(p: Pickup) {
    if (p.kind === 'crystal') return `pickup-crystal-${p.variant}`;
    if (p.kind === 'pow') return `pickup-pow-${p.variant}`;
    if (p.kind === 'P' && p.variant === 1) return 'pickup-P-fake';
    return 'pickup-' + p.kind;
  }
  /** Name-tag key for a pickup (content.json pickupLabels). */
  labelKey(p: Pickup) { return p.kind === 'P' && p.variant === 1 ? 'P-fake' : p.kind === 'pow' ? `pow-${p.variant}` : p.kind; }
  /** Swap a pickup's model after its variant changed. */
  refreshPickup(p: Pickup) { if (p.inst) this.reg.release(p.inst); p.inst = this.reg.acquire(this.pickupKey(p)); }
  /** Fire a bolt. Speeds are scaled by difficulty. */
  bolt(x: number, y: number, angle: number, speed: number, color = '#ff3ad0', sizeMul = 1) {
    const b = this.bolts.spawn(); if (!b) return;
    const s = speed * DIFF[this.difficulty].boltSpeed;
    b.x = x; b.y = y; b.vx = Math.cos(angle) * s; b.vy = Math.sin(angle) * s; b.ax = b.ay = 0;
    b.size = this.boltSize * sizeMul; b.r = b.size * 0.28; b.color = color;
  }
  nearestPilot(x: number, y: number): Pilot | null {
    let best: Pilot | null = null, bd = Infinity;
    for (const p of this.pilots) { if (!p.joined || !p.alive) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  aimAngle(x: number, y: number) { const p = this.nearestPilot(x, y); if (!p) return this.orientation === 'vertical' ? -Math.PI / 2 : Math.PI; return Math.atan2(p.y - y, p.x - x); }
  fireAimed(x: number, y: number, n: number, spread: number, speed: number, color = '#ff3ad0') {
    const a = this.aimAngle(x, y);
    for (let i = 0; i < n; i++) this.bolt(x, y, a + (i - (n - 1) / 2) * spread, speed, color);
  }
  fireRadial(x: number, y: number, n: number, speed: number, offset = 0, color = '#ff7a1a') {
    for (let i = 0; i < n; i++) this.bolt(x, y, offset + i / n * Math.PI * 2, speed, color);
  }
  /** Gameplay "forward" for the player (up the screen or to the right). */
  get fwd() { return this.orientation === 'vertical' ? { x: 0, y: 1 } : { x: 1, y: 0 }; }
  /** Is the point on screen (with margin)? */
  onScreen(x: number, y: number, m = 0) { return Math.abs(x) < this.geom.hw + m && Math.abs(y) < this.geom.hh + m; }

  // ---------------------------------------------------------------- update
  update(dtReal: number) {
    const dt = dtReal * this.timeScale;
    this.time += dt;
    for (const p of this.pilots) { if (p.joined) this.updatePilot(p, dt); }
    const g = this.geom, mx = g.hw + 3, my = g.hh + 3;
    this.shots.update((s) => this.moveShot(s, dt));
    if (!this.frozen) {
      this.enemies.update((e) => {
        e.t += dt; e.def.update(e, this, dt);
        e.flash -= dt; e.hurtCd -= dt;
        // badly damaged big targets smoke and spark, so the player can see progress
        if (e.hp0 >= 15 && e.hp < e.hp0 * 0.35 && !e.dead && !e.immune && e.hp < 1e8 && this.rnd() < dt * 12) {
          const a = this.rnd() * 6.283, d = this.rnd() * e.r * 0.8; this.spark(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, this.rnd() < 0.5 ? '#ff7a2a' : '#ffd08a', 1.1);
        }
        const keep = !e.dead && Math.abs(e.x) < mx + 6 && Math.abs(e.y) < my + 6;
        if (!keep) this.releaseEnemy(e);
        return keep;
      });
      this.bolts.update((b) => { b.vx += b.ax * dt; b.vy += b.ay * dt; b.x += b.vx * dt; b.y += b.vy * dt; return Math.abs(b.x) < mx && Math.abs(b.y) < my; });
      if (this.boss) { this.boss.update(this, dt); }
    }
    this.updatePickups(dt);
    this.updateBeams(dt);
    this.collide();
    this.env.update(dt, this.frozen ? 0 : this.scrollSpeed * dt, this.time);
    this.boom.update(dt);
    this.shock.update(dt, Math.max(g.hw, g.hh) * 2.4);
  }

  private moveShot(s: Shot, dt: number) {
    const g = this.geom; s.t += dt;
    if (s.home > 0 && s.t > 0.12) { // homing: steer toward the nearest live enemy on screen
      let best: Enemy | null = null, bd = Infinity;
      for (let i = 0; i < this.enemies.count; i++) { const e = this.enemies.items[i]; if (e.dead || e.immune || e.def.beamOnly || !this.onScreen(e.x, e.y)) continue; const d = (e.x - s.x) ** 2 + (e.y - s.y) ** 2; if (d < bd) { bd = d; best = e; } }
      if (best) {
        const sp = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), t = Math.atan2(best.y - s.y, best.x - s.x);
        let da = t - a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        const na = a + THREE.MathUtils.clamp(da, -s.home * dt, s.home * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
      }
    }
    if (s.bend > 0) { // curve toward the scroll direction (free pod side streams)
      const sp = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), t = Math.atan2(this.fwd.y, this.fwd.x);
      let da = t - a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const na = a + THREE.MathUtils.clamp(da, -s.bend * dt, s.bend * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.grow > 0) { s.r += s.grow * dt; s.len = s.r * 2; }
    const edge = g.hh * 0.93;
    if (s.crawl && Math.abs(s.y) >= edge && s.vy !== 0) { // hit floor/ceiling: run along it in the direction of travel
      const sp = Math.abs(s.vy); s.y = Math.sign(s.y) * edge; s.vy = 0; s.vx = (s.vx >= 0 ? 1 : -1) * sp * 1.1;
    } else if (s.bounce > 0 && Math.abs(s.y) >= edge) { s.y = Math.sign(s.y) * edge; s.vy = -s.vy; s.bounce--; }
    return Math.abs(s.x) < g.hw + 1 && Math.abs(s.y) < g.hh + 1 && s.t < s.life;
  }

  private updatePilot(p: Pilot, dt: number) {
    // a pilot out of lives stays out (in co-op the other pilot plays on); only a pilot with a life left respawns
    if (!p.alive) { if (p.lives < 0) return; p.respawn -= dt; if (p.respawn <= 0) this.resetPilot(p, false); return; }
    p.invuln = Math.max(0, p.invuln - dt);
    const pad = this.input.pads[p.id];
    const g = this.geom, v = this.orientation === 'vertical';
    const speed = SPEED[this.orientation].ship * p.speedMul;
    // margins in ship widths so the whole hull (not just its centre) stays on screen, incl. the near-camera bottom edge
    const mxm = v ? this.shipWidth * 0.62 : this.shipScale * 2.8, mym = v ? this.shipWidth * 0.62 : this.shipScale * 1.0;
    p.x = THREE.MathUtils.clamp(p.x + pad.x * speed * dt, -g.hw + mxm, g.hw - mxm);
    p.y = THREE.MathUtils.clamp(p.y + pad.y * speed * dt, -g.hh + mym, g.hh - mym);
    this.forces?.(p, dt);
    p.x = THREE.MathUtils.clamp(p.x, -g.hw + mxm, g.hw - mxm); p.y = THREE.MathUtils.clamp(p.y, -g.hh + mym, g.hh - mym);
    const bankTarget = v ? -pad.x : pad.y;
    p.bank += (bankTarget - p.bank) * Math.min(1, dt * 8);
    p.kit?.update(p, this, dt);
  }

  /** Main/sub shot helper used by kits. */
  addShot(owner: number, x: number, y: number, vx: number, vy: number, color: string, dmg = 1, len = 0.6, th = 0.022, pierce = 0): Shot | null {
    const s = this.shots.spawn(); if (!s) return null;
    s.owner = owner; s.x = x; s.y = y; s.vx = vx; s.vy = vy; s.color = color; s.dmg = dmg; s.len = len; s.th = th; s.r = Math.max(0.12, th * 4); s.pierce = pierce;
    s.bounce = 0; s.crawl = false; s.home = 0; s.bend = 0; s.t = 0; s.tag = ''; s.eat = 0; s.grow = 0; s.ring = false; s.life = 4;
    return s;
  }

  startBeam(p: Pilot, life: number, dps: number, halfMul = 1) {
    const b = this.beams[p.id]; b.active = true; b.t = 0; b.life = life; b.dps = dps; b.half = this.shipWidth * 0.16 * halfMul;
    this.emit({ type: 'beam', pilot: p.id }); this.sfx('beam');
  }
  private updateBeams(dt: number) {
    const g = this.geom, v = this.orientation === 'vertical';
    for (const b of this.beams) {
      const p = this.pilots[b.owner];
      if (!b.active) continue;
      b.t += dt;
      if (b.t >= b.life || !p.alive) { b.active = false; b.vis.hide(); continue; }
      const sweep = b.sweep ? Math.sin(b.t / b.life * Math.PI * 2) * 0.6 : 0; // P2: sweeping beam
      const nose = this.shipScale * (v ? 2.0 : 2.3);
      b.x1 = p.x + (v ? 0 : nose); b.y1 = p.y + (v ? nose : 0);
      const L = (v ? g.hh * 2.2 : g.hw * 2.2);
      const a = (v ? Math.PI / 2 : 0) + sweep;
      const dx = Math.cos(a), dy = Math.sin(a); let len = L;
      // a boss core that cannot be hurt stops the beam at its surface
      for (let i = 0; i < this.enemies.count; i++) {
        const e = this.enemies.items[i]; if (e.dead || !e.boss || e.hp < 1e6) continue;
        const t = (e.x - b.x1) * dx + (e.y - b.y1) * dy, off = Math.abs((e.y - b.y1) * dx - (e.x - b.x1) * dy);
        if (t > 0 && off < e.r) len = Math.min(len, Math.max(0, t - Math.sqrt(e.r * e.r - off * off) * 0.85));
      }
      b.x2 = b.x1 + dx * len; b.y2 = b.y1 + dy * len;
    }
  }

  private updatePickups(dt: number) {
    const g = this.geom;
    this.pickups.update((p) => {
      p.t += dt; p.cd -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'crystal') { const v = Math.floor(p.t / CRYSTAL_CYCLE_S) % 3; if (v !== p.variant) { p.variant = v; if (p.inst) this.reg.release(p.inst); p.inst = this.reg.acquire(this.pickupKey(p)); } }
      if (p.kind !== 'gold') { // bounce inside the playfield (classic item drift)
        if (Math.abs(p.x) > g.hw * 0.92) { p.vx = -p.vx; p.x = Math.sign(p.x) * g.hw * 0.92; }
        if (Math.abs(p.y) > g.hh * 0.9) { p.vy = -p.vy; p.y = Math.sign(p.y) * g.hh * 0.9; }
      }
      const alive = p.t < 11 && Math.abs(p.x) < g.hw + 2 && Math.abs(p.y) < g.hh + 2;
      if (!alive && p.inst) { this.reg.release(p.inst); p.inst = null; }
      return alive;
    });
  }

  releaseEnemy(e: Enemy) { if (e.inst) { setFlash(e.inst, null); this.reg.release(e.inst); e.inst = null; } }

  damage(e: Enemy, dmg: number, by: number, beam: boolean, src: '' | 'patch' | 'bomb' | 'heavy' = '') {
    if (e.immune || e.dead || e.def.hazard) return false;
    if (e.def.beamOnly && !beam) { return false; }
    if (e.def.armor === 'patch' && !beam && src !== 'patch') return false;
    if (e.def.armor === 'bomb' && src !== 'bomb') return false;
    if (e.hp > e.hp0 && e.hp < 1e8) e.hp0 = e.hp;
    e.hp -= dmg;
    this.hitFeedback(e, false);
    if (by >= 0) this.pilots[by]?.kit?.onDamageDealt(this.pilots[by], dmg);
    if (e.hp <= 0) this.killEnemy(e, by);
    return true;
  }
  killEnemy(e: Enemy, by: number) {
    if (e.dead) return;
    e.dead = true;
    toWorld(this.geom, e.x, e.y, _w, e.def.lift ?? 0.1);
    const s = this.modelScale(e.def.model) * (e.def.explode ?? 1);
    this.boom.spawn(_w, Math.max(0.35, s * (this.orientation === 'vertical' ? 1.6 : 1.4)));
    this.emit({ type: 'explosion', size: e.def.explode ?? 1 });
    const scorer = this.pilots[by >= 0 ? by : 0]; scorer.score += e.def.score;
    if (e.def.score > 0) this.stats.kills++;
    const d = e.def.drop;
    if (d === 'gold3') { for (let i = 0; i < 3; i++) this.spawnPickup('gold', e.x + (i - 1) * 0.4, e.y); }
    else if (d) this.spawnPickup(d, e.x, e.y);
    e.onDeath?.(e, this, by);
    this.emit({ type: 'kill', name: e.def.name, boss: e.boss });
  }

  /** Playbook Strike (and a right tool call, with emit = false: no bomb event, so no kit side effects). */
  bomb(p: Pilot, emit = true) {
    toWorld(this.geom, p.x, p.y, _w, 0.2);
    this.shock.start(_w, this.geom.N);
    this.bolts.clear();
    p.invuln = Math.max(p.invuln, 1.6);
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i];
      if (!this.onScreen(e.x, e.y, 0.5)) continue;
      if (e.boss) this.damage(e, 10, p.id, false, 'bomb'); else this.damage(e, 14, p.id, false, 'bomb');
    }
    if (emit) this.emit({ type: 'bomb', pilot: p.id });
  }

  private collide() {
    const h = this.hash; h.clear();
    for (let i = 0; i < this.enemies.count; i++) { const e = this.enemies.items[i]; if (!e.dead && e.r > 0 && this.onScreen(e.x, e.y, e.r)) h.insert(e); }
    // shots
    const pickupShot = this.pickupShot;
    this.shots.update((s) => {
      let hit = false;
      if (s.eat > 0) this.absorbBolts(s.x, s.y, s.eat);
      if (pickupShot) {
        for (let i = 0; i < this.pickups.count && !hit; i++) {
          const it = this.pickups.items[i]; if (it.kind !== 'pow' || it.cd > 0) continue;
          const rr = this.shipWidth * 0.3 + s.r; if ((it.x - s.x) ** 2 + (it.y - s.y) ** 2 < rr * rr) { it.cd = 0.22; pickupShot(it); hit = true; }
        }
        if (hit) return false;
      }
      const src = s.tag === 'ripple' || s.tag === 'laser' ? 'patch' : s.tag === 'shell' ? 'heavy' : '';
      h.query(s, (e) => {
        if (hit || e.dead) return;
        const blocked = e.def.beamOnly || e.immune || e.def.hazard || (e.def.armor === 'patch' && src !== 'patch') || e.def.armor === 'bomb';
        if (blocked) { hit = true; this.spark(s.x, s.y, '#9fc4ff', 0.8); if (!e.def.hazard) this.hitFeedback(e, true, s.x, s.y); return; }
        hit = true; this.damage(e, s.dmg, s.owner, false, src); this.spark(s.x, s.y, '#fff0d0', 0.75); this.spark(s.x, s.y, '#ff9a3a', 1.25);
      });
      return !hit || s.pierce-- > 0;
    });
    // beams
    for (const b of this.beams) {
      if (!b.active) continue;
      for (let i = 0; i < this.enemies.count; i++) {
        const e = this.enemies.items[i]; if (e.dead || !this.onScreen(e.x, e.y, e.r)) continue;
        if (segmentCircle(b.x1, b.y1, b.x2, b.y2, b.half, e)) { this.damage(e, b.dps / 60, b.owner, true); if (this.rnd() < 0.3) this.spark(e.x, e.y, '#9fe8ff', 1.2); }
      }
    }
    // pilots
    const hitMul = DIFF[this.difficulty].playerHit;
    for (const p of this.pilots) {
      if (!p.joined || !p.alive) continue;
      // pickups (generous radius)
      const pr = this.shipWidth * 0.55;
      this.pickups.update((it) => {
        if ((it.x - p.x) ** 2 + (it.y - p.y) ** 2 > pr * pr) return true;
        if (it.kind === 'gold') this.stats.gold++;
        toWorld(this.geom, it.x, it.y, _w, 0.15); this.labels.popup(this.labelKey(it), _w);
        p.kit?.onPickup(p, it.kind, this, it.variant);
        if (it.inst) { this.reg.release(it.inst); it.inst = null; }
        return false;
      });
      if (p.invuln > 0 || this.god) continue;
      const hb = { x: p.x, y: p.y, r: p.r * hitMul };
      let dead = false;
      this.bolts.update((b) => { if (!dead && circleCircle(hb, b)) { dead = true; return false; } return true; });
      if (!dead) h.query(hb, (e) => { if (e.def.air && !e.dead) dead = true; });
      if (dead) {
        if (p.kit?.onFatalHit(p, this)) continue;
        this.killPilot(p);
      }
    }
  }

  /** Remove enemy bolts inside a circle (shields: pod, bits). Returns how many were absorbed. */
  absorbBolts(x: number, y: number, r: number) {
    let n = 0; this.bolts.update((b) => { if ((b.x - x) ** 2 + (b.y - y) ** 2 < (r + b.r) ** 2) { n++; return false; } return true; }); return n;
  }
  /** Contact damage from an invulnerable body (pod, bits). Beam-only armour is not affected. */
  contactDamage(x: number, y: number, r: number, dps: number, dt: number, owner: number) {
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i]; if (e.dead) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) { if (this.damage(e, dps * dt, owner, false) && this.rnd() < 0.15) this.spark(e.x, e.y, '#ffd38a', 0.8); }
    }
  }

  /** Visible confirmation of a hit: model flash, ring on the part (rate-limited per target). */
  hitFeedback(e: Enemy, blocked: boolean, x = e.x, y = e.y) {
    if (!blocked) e.flash = 0.06;
    if (e.hurtCd > 0) return;
    const big = e.boss || e.hp0 >= 6 || blocked;
    if (!big) return;
    e.hurtCd = blocked ? 0.16 : 0.1;
    if (blocked) { toWorld(this.geom, x, y, _w, 0.2); this.hitRings.spawn(_w, this.shipWidth * 0.32, '#7fa6d8', 0.16); }
    else { toWorld(this.geom, e.x, e.y, _w, 0.2); this.hitRings.spawn(_w, Math.max(this.shipWidth * 0.35, Math.min(e.r * 1.05, this.shipWidth * 1.6)), '#ffcf9a', 0.2); }
  }
  spark(x: number, y: number, color: string, mul = 1) { toWorld(this.geom, x, y, _w, 0.15); this.sparks.spawn(_w, this.shipWidth * 0.18 * mul, color); }

  killPilot(p: Pilot) {
    toWorld(this.geom, p.x, p.y, _w, 0.1);
    this.boom.spawn(_w, this.shipScale * 2.6);
    p.alive = false; p.respawn = 1.0; p.root.visible = false; p.lives--;
    this.beams[p.id].active = false; this.beams[p.id].vis.hide();
    p.kit?.onDeath(p, this);
    this.bolts.update((b) => Math.hypot(b.x - p.x, b.y - p.y) > this.shipWidth * 2.2);
    this.emit({ type: 'death', pilot: p.id });
  }

  /** Reset per-stage stats (medals). */
  resetStats() { this.stats.gold = 0; this.stats.kills = 0; this.stats.spawned = 0; }
  clearAll() {
    this.enemies.update((e) => { this.releaseEnemy(e); return false; });
    this.bolts.clear(); this.shots.clear();
    this.pickups.update((p) => { if (p.inst) this.reg.release(p.inst); p.inst = null; return false; });
    for (const b of this.beams) { b.active = false; b.vis.hide(); }
    this.boom.clear();
  }

  // ---------------------------------------------------------------- render sync
  sync() {
    const g = this.geom, v = this.orientation === 'vertical';
    const blinkHz = document.documentElement.dataset.reduceFlash === '1' ? 4 : 15; // reduce-flash: slower blink
    for (const p of this.pilots) {
      p.root.visible = p.joined && p.alive && !(p.invuln > 0 && Math.floor(this.time * blinkHz) % 2 === 0);
      toWorld(g, p.x, p.y, p.root.position, 0);
      if (v) p.tilt.rotation.set(0, 0, p.bank * 0.45); else p.tilt.rotation.set(p.bank * 0.3, 0, p.bank * 0.12);
      if (p.joined) p.kit?.syncVisual(p, this);
    }
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i]; if (!e.inst) continue;
      toWorld(g, e.x, e.y, e.inst.position, e.def.lift ?? 0.05);
      e.inst.rotation.set(e.rotX, e.rotY, e.rotZ);
      setFlash(e.inst, e.flash > 0 ? (document.documentElement.dataset.reduceFlash === '1' ? HIT_FLASH_SOFT : HIT_FLASH) : null);
    }
    for (let i = 0; i < this.pickups.count; i++) {
      const it = this.pickups.items[i]; if (!it.inst) continue;
      toWorld(g, it.x, it.y, it.inst.position, 0.15);
      it.inst.rotation.set(0.4, this.time * 2.2, 0.3);
      it.inst.visible = !(it.t > 8 && Math.floor(it.t * 10) % 2 === 0);
    }
    this.labels.begin();
    for (let i = 0; i < this.pickups.count; i++) { const it = this.pickups.items[i]; if (it.inst && it.kind !== 'gold') this.labels.add(this.labelKey(it), it.inst.position, this.camera, this.shipWidth * 0.3, it.inst.visible); }
    this.labels.end();
    this.boss?.sync(this);
    this.shotFx.begin();
    for (let i = 0; i < this.shots.count; i++) {
      const s = this.shots.items[i];
      toWorld(g, s.x, s.y, _w, 0.03);
      if (s.ring) _d.copy(g.U).multiplyScalar(-s.vy).addScaledVector(g.V, s.vx).normalize();
      else _d.copy(g.U).multiplyScalar(s.vx).addScaledVector(g.V, s.vy).normalize();
      this.shotFx.add(_w, _d, s.color, s.len, s.th);
    }
    this.shotFx.end();
    this.boltFx.begin(this.camera, this.time);
    // perspective compensation: a bolt keeps the same on-screen size anywhere on the tilted plane (far bolts would shrink otherwise)
    const camRef = this.camera.position.distanceTo(toWorld(g, 0, 0, _w2, 0));
    for (let i = 0; i < this.bolts.count; i++) { const b = this.bolts.items[i]; toWorld(g, b.x, b.y, _w, 0.06); this.boltFx.add(_w, b.color, b.size * Math.max(0.85, Math.min(1.6, this.camera.position.distanceTo(_w) / camRef))); }
    this.boltFx.end();
    for (const b of this.beams) {
      if (!b.active) continue;
      toWorld(g, b.x1, b.y1, _w, 0.05); toWorld(g, b.x2, b.y2, _w2, 0.05);
      b.vis.show(_w, _w2, b.half * (this.orientation === 'horizontal' ? 0.36 : 1.1), this.time);
    }
    this.camHook?.(this);
    // advance by game time since the last draw, so sparks also expire across simulated (undrawn) frames
    const sdt = Math.max(0, Math.min(1, this.time - this.sparkT)); this.sparkT = this.time;
    this.sparks.update(sdt, this.camera); this.hitRings.update(sdt, this.camera); this.labels.updatePopups(sdt, this.camera, this.shipWidth * 0.3);
  }
}
