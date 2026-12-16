import * as THREE from 'three';
import { applyCamera, toWorld } from '../core/scaler';
import type { World } from './world';

export type CineKind = 'none' | 'bossIntro' | 'bossKill' | 'swingOut' | 'swingIn';
const ease = (t: number) => t * t * (3 - 2 * t);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

/**
 * Camera director for the short cinematic moments of section 6. It never moves
 * gameplay: it only places the world's camera for rendering, then restores the
 * solved framing when the moment ends.
 *  - bossIntro: 2.2x push-in on the boss, then on the player (1.5 s, gameplay paused)
 *  - bossKill:  push-in on the weak point with 0.3x slow motion (1.2 s)
 *  - swingOut / swingIn: the vertical-to-horizontal swing around the ship (1 s + 1 s)
 */
export class Director {
  kind: CineKind = 'none';
  t = 0; dur = 0;
  private world: World | null = null;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  onDone: ((k: CineKind) => void) | null = null;

  get active() { return this.kind !== 'none'; }
  /** Gameplay is frozen during the intro and the swing; the kill runs in slow motion. */
  get freezesGameplay() { return this.kind === 'bossIntro' || this.kind === 'swingOut' || this.kind === 'swingIn'; }

  start(kind: CineKind, w: World, a?: { x: number; y: number }, b?: { x: number; y: number }) {
    this.kind = kind; this.t = 0; this.world = w;
    this.dur = kind === 'bossIntro' ? 1.5 : kind === 'bossKill' ? 1.2 : 1.0;
    if (a) toWorld(w.geom, a.x, a.y, this.a, 0.2);
    if (b) toWorld(w.geom, b.x, b.y, this.b, 0.1);
    if (kind === 'bossIntro' || kind === 'swingOut' || kind === 'swingIn') w.bolts.clear(); // never dodge during a zoom
    if (kind === 'bossKill') { w.bolts.clear(); w.timeScale = 0.3; }
  }

  /** Advance with real (unscaled) time. */
  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.t >= this.dur) this.finish();
  }

  finish() {
    const k = this.kind, w = this.world;
    this.kind = 'none';
    if (w) { w.timeScale = 1; applyCamera(w.camera, w.geom, w.layout); }
    this.onDone?.(k);
  }

  /** Place the camera for this frame (after world.sync, before render). */
  apply() {
    const w = this.world; if (!w || !this.active) return;
    const g = w.geom, cam = w.camera, u = Math.min(1, this.t / this.dur);
    const dir = _d.copy(g.camPos).sub(g.camTarget);
    if (this.kind === 'bossIntro') {
      // 0..0.5: push in on the boss; 0.5..1: slide to the player and pull back out
      let centre: THREE.Vector3, z: number;
      if (u < 0.5) { const k = ease(u / 0.5); centre = _a.copy(g.camTarget).lerp(this.a, k); z = 1 + 1.2 * k; }
      else { const k = ease((u - 0.5) / 0.5); centre = _a.copy(this.a).lerp(this.b, Math.min(1, k * 1.6)).lerp(g.camTarget, Math.max(0, k * 1.6 - 0.6)); z = 2.2 - 1.2 * k; }
      this.place(cam, centre, dir, z);
    } else if (this.kind === 'bossKill') {
      const k = ease(Math.min(1, u * 2.2)), back = u > 0.8 ? ease((u - 0.8) / 0.2) : 0;
      const centre = _a.copy(g.camTarget).lerp(this.a, k * (1 - back));
      this.place(cam, centre, dir, 1 + 1.0 * k * (1 - back));
    } else if (this.kind === 'swingOut') {
      // vertical world: orbit from the solved top-down view to a low side view of the ship (nose to screen right)
      const k = ease(u), ship = this.b;
      const off0 = _b.copy(g.camPos).sub(ship);
      const off1 = _c.set(5.5, 0.7, 0);
      const len = THREE.MathUtils.lerp(off0.length(), off1.length(), k);
      const dirv = off0.normalize().lerp(off1.normalize(), k).normalize().multiplyScalar(len);
      cam.position.copy(ship).add(dirv);
      cam.up.set(0, 1, 0); cam.lookAt(_a.copy(g.camTarget).lerp(ship, Math.min(1, k * 1.5)));
      cam.updateMatrixWorld();
    } else if (this.kind === 'swingIn') {
      // horizontal world: from a close side view of the ship out to the solved framing
      const k = ease(u), ship = this.b;
      const p0 = _b.copy(ship).add(_c.set(0, 0.35, 5.5));
      cam.position.copy(p0).lerp(g.camPos, k);
      cam.up.set(0, 1, 0); cam.lookAt(_a.copy(ship).lerp(g.camTarget, k));
      cam.updateMatrixWorld();
    }
  }

  private place(cam: THREE.PerspectiveCamera, centre: THREE.Vector3, dir: THREE.Vector3, zoom: number) {
    cam.position.copy(centre).addScaledVector(dir, 1 / zoom);
    cam.up.set(0, 1, 0); cam.lookAt(centre); cam.updateMatrixWorld();
  }
}
