import * as THREE from 'three';
import { flareTexture, smokeTexture, type Rng } from './textures';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
const Y = new THREE.Vector3(0, 1, 0);
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Order constants: bullets draw last and ignore depth so terrain or bloom never hides them. */
export const ORDER = { shots: 20, boltGlow: 30, boltHalo: 30.5, boltRing: 31, boltCore: 32 };
/** Enemy bolts draw a bit larger than their hit circle (forgiving, and easier to see). */
export const BOLT_VIS = 1.15;

/**
 * Player shots: HDR tracer core + additive halo (reference tracer()). Instanced; call begin(), add()*, end() each frame.
 */
export class ShotLayer {
  readonly core: THREE.InstancedMesh; readonly halo: THREE.InstancedMesh;
  private n = 0;
  constructor(scene: THREE.Scene, readonly max = 512) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8);
    const cm = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    this.core = new THREE.InstancedMesh(geo, cm, max);
    const hm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    this.halo = new THREE.InstancedMesh(geo, hm, max);
    for (const m of [this.core, this.halo]) { m.frustumCulled = false; m.renderOrder = ORDER.shots; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set('#fff')); scene.add(m); }
  }
  begin() { this.n = 0; }
  /** pos in world, dir unit vector in world, color, length, thickness, hdr multiplier */
  add(pos: THREE.Vector3, dir: THREE.Vector3, color: THREE.ColorRepresentation, len: number, th: number, hdr = 4) {
    if (this.n >= this.max) return;
    _q.setFromUnitVectors(Y, dir);
    _m.compose(pos, _q, _s.set(th, len, th)); this.core.setMatrixAt(this.n, _m);
    _m.compose(pos, _q, _s.set(th * 3, len, th * 3)); this.halo.setMatrixAt(this.n, _m);
    _c.set(color); this.halo.setColorAt(this.n, _c); _c.multiplyScalar(hdr); this.core.setColorAt(this.n, _c);
    this.n++;
  }
  end() {
    for (const m of [this.core, this.halo]) { m.count = this.n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}

/**
 * Enemy energy bolts: white core, dark contrast ring, magenta/orange glow (reference energyBolt()).
 * Always billboarded to the camera and drawn on top for readability. A pulsing danger halo
 * (red, or yellow in colorblind mode) marks every enemy bolt so it never reads as scenery.
 */
export class BoltLayer {
  readonly core: THREE.InstancedMesh; readonly ring: THREE.InstancedMesh; readonly glow: THREE.InstancedMesh; readonly halo: THREE.InstancedMesh;
  private haloMat: THREE.MeshBasicMaterial; private pulse = 1;
  private n = 0;
  constructor(scene: THREE.Scene, readonly max = 768) {
    const flare = flareTexture();
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flare, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }), max);
    this.ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.3, 0.46, 24), new THREE.MeshBasicMaterial({ color: '#16060c', depthTest: false, depthWrite: false, transparent: true }), max);
    this.haloMat = new THREE.MeshBasicMaterial({ color: '#ff2d6a', toneMapped: false, depthTest: false, depthWrite: false, transparent: true });
    this.halo = new THREE.InstancedMesh(new THREE.RingGeometry(0.47, 0.6, 28), this.haloMat, max);
    this.core = new THREE.InstancedMesh(new THREE.CircleGeometry(0.29, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, depthTest: false, depthWrite: false, transparent: true }), max);
    this.glow.renderOrder = ORDER.boltGlow; this.halo.renderOrder = ORDER.boltHalo; this.ring.renderOrder = ORDER.boltRing; this.core.renderOrder = ORDER.boltCore;
    this.glow.setColorAt(0, _c.set('#fff'));
    for (const m of [this.glow, this.halo, this.ring, this.core]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  }
  private camQ = new THREE.Quaternion();
  begin(camera: THREE.Camera, time = 0) {
    this.n = 0; camera.getWorldQuaternion(this.camQ);
    const ds = document.documentElement.dataset;
    this.haloMat.color.set(ds.colorblind === '1' ? '#ffd000' : '#ff2d6a').multiplyScalar(1.6);
    this.pulse = ds.reduceFlash === '1' ? 1 : 1 + 0.12 * Math.sin(time * 14);
    this.haloMat.opacity = ds.reduceFlash === '1' ? 0.9 : 0.75 + 0.25 * Math.sin(time * 14);
  }
  add(pos: THREE.Vector3, color: THREE.ColorRepresentation, size: number) {
    if (this.n >= this.max) return;
    size *= BOLT_VIS;
    _m.compose(pos, this.camQ, _s.set(size * 2.4, size * 2.4, 1)); this.glow.setMatrixAt(this.n, _m);
    _m.compose(pos, this.camQ, _s.set(size * this.pulse, size * this.pulse, 1)); this.halo.setMatrixAt(this.n, _m);
    _m.compose(pos, this.camQ, _s.set(size, size, 1)); this.ring.setMatrixAt(this.n, _m); this.core.setMatrixAt(this.n, _m);
    this.glow.setColorAt(this.n, _c.set(color));
    this.n++;
  }
  end() {
    for (const m of [this.glow, this.halo, this.ring, this.core]) { m.count = this.n; m.instanceMatrix.needsUpdate = true; }
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
  }
}

interface Boom { active: boolean; t: number; life: number; s: number; pos: THREE.Vector3; sprites: THREE.Sprite[]; smoke: THREE.Sprite[]; vel: THREE.Vector3[]; light: number }

/**
 * Pooled explosions (reference explosion()): flash + fire + outer glow sprites, smoke puffs,
 * instanced debris (half glowing), and a small fixed set of point lights (no shader recompiles).
 */
export class ExplosionLayer {
  private booms: Boom[] = [];
  private debris: THREE.InstancedMesh[];
  private dState: { active: boolean; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; t: number; life: number; s: number }[] = [];
  private lights: THREE.PointLight[] = [];
  private lightBusy: number[] = [];
  constructor(scene: THREE.Scene, private rnd: Rng, poolSize = 28, maxDebris = 600, lights = 3) {
    const flare = flareTexture(), smoke = smokeTexture(rnd);
    const mk = (color: string, op: number, additive: boolean, tex: THREE.Texture) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: op, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
      s.visible = false; s.renderOrder = 10; scene.add(s); return s;
    };
    for (let i = 0; i < poolSize; i++) {
      this.booms.push({ active: false, t: 0, life: 0.9, s: 1, pos: new THREE.Vector3(),
        sprites: [mk('#fff6e0', 1, true, flare), mk('#ff9a2a', 0.8, true, flare), mk('#ff3a0a', 0.35, true, flare)],
        smoke: [0, 1, 2, 3].map(() => mk('#3a3a40', 0.55, false, smoke)), vel: [0, 1, 2, 3].map(() => new THREE.Vector3()), light: -1 });
    }
    const dg = new THREE.TetrahedronGeometry(1);
    const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb84a').multiplyScalar(5), toneMapped: false });
    const cold = new THREE.MeshStandardMaterial({ color: '#3a3f47', metalness: 0.9, roughness: 0.4 });
    this.debris = [hot, cold].map((mat) => { const m = new THREE.InstancedMesh(dg, mat, maxDebris / 2); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    for (let i = 0; i < maxDebris; i++) {
      this.dState.push({ active: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), t: 0, life: 1, s: 0.06 });
      this.setD(i, HIDE);
    }
    for (let i = 0; i < lights; i++) { const l = new THREE.PointLight('#ff8a3a', 0, 8, 2); scene.add(l); this.lights.push(l); this.lightBusy.push(0); }
  }
  private setD(i: number, m: THREE.Matrix4) { this.debris[i & 1].setMatrixAt(i >> 1, m); }
  spawn(pos: THREE.Vector3, s = 1) {
    const b = this.booms.find((x) => !x.active) ?? this.booms.reduce((a, x) => (x.t > a.t ? x : a));
    b.active = true; b.t = 0; b.s = s; b.life = 0.7 + 0.35 * s; b.pos.copy(pos);
    for (const sp of b.sprites) { sp.visible = true; sp.position.copy(pos); }
    b.smoke.forEach((sp, i) => { sp.visible = true; sp.position.set(pos.x + (this.rnd() - 0.5) * 0.8 * s, pos.y + 0.15, pos.z + (this.rnd() - 0.5) * 0.8 * s); b.vel[i].set((this.rnd() - 0.5) * s, 0.4 * s, (this.rnd() - 0.5) * s); });
    let li = this.lightBusy.indexOf(0); if (li < 0) li = -1;
    b.light = li; if (li >= 0) { this.lightBusy[li] = 1; this.lights[li].position.copy(pos); }
    const count = Math.round(10 + 12 * s); let made = 0;
    for (let i = 0; i < this.dState.length && made < count; i++) {
      const d = this.dState[i]; if (d.active) continue;
      d.active = true; d.t = 0; d.life = 0.6 + this.rnd() * 0.6; d.s = (0.05 + this.rnd() * 0.08) * Math.sqrt(s);
      d.p.copy(pos); const a = this.rnd() * 6.28, sp = (2 + this.rnd() * 6) * s;
      d.v.set(Math.cos(a) * sp, (this.rnd() - 0.2) * sp * 0.6, Math.sin(a) * sp); d.r.set(this.rnd() * 3, this.rnd() * 3, this.rnd() * 3); d.w.set(this.rnd() * 10, this.rnd() * 10, this.rnd() * 10);
      made++;
    }
  }
  update(dt: number) {
    for (const b of this.booms) {
      if (!b.active) continue;
      b.t += dt; const k = b.t / b.life;
      if (k >= 1) { b.active = false; for (const sp of [...b.sprites, ...b.smoke]) sp.visible = false; if (b.light >= 0) { this.lightBusy[b.light] = 0; this.lights[b.light].intensity = 0; } continue; }
      const e = 1 - Math.pow(1 - Math.min(1, k * 2.2), 3);
      const calm = document.documentElement.dataset.reduceFlash === '1' ? 0.4 : 1; // reduce-flash: dimmer core flash and light
      const sizes = [1.4, 3.2, 5.5]; const ops = [1, 0.8, 0.35];
      b.sprites.forEach((sp, i) => { const sz = sizes[i] * b.s * (0.4 + 0.8 * e) * (i === 0 ? 1 - k * 0.7 : 1); sp.scale.set(sz, sz, 1); (sp.material as THREE.SpriteMaterial).opacity = ops[i] * (i === 0 ? calm : 1) * Math.max(0, 1 - k * (i === 0 ? 2.2 : 1.3)); });
      b.smoke.forEach((sp, i) => { sp.position.addScaledVector(b.vel[i], dt); const sz = (1.2 + 2.2 * k) * b.s; sp.scale.set(sz, sz, 1); (sp.material as THREE.SpriteMaterial).opacity = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.1)); });
      if (b.light >= 0) this.lights[b.light].intensity = 30 * calm * b.s * Math.max(0, 1 - k * 2.5);
    }
    for (let i = 0; i < this.dState.length; i++) {
      const d = this.dState[i]; if (!d.active) continue;
      d.t += dt; if (d.t >= d.life) { d.active = false; this.setD(i, HIDE); continue; }
      d.v.multiplyScalar(1 - dt * 2.2); d.p.addScaledVector(d.v, dt);
      d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
      const sc = d.s * (1 - d.t / d.life * 0.6);
      this.setD(i, _m.compose(d.p, _q.setFromEuler(d.r), _s.set(sc, sc, sc)));
    }
    for (const m of this.debris) m.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const b of this.booms) { b.t = b.life; } this.update(0); for (let i = 0; i < this.dState.length; i++) { this.dState[i].active = false; this.setD(i, HIDE); } }
}
