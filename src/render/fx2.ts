import * as THREE from 'three';
import { flareTexture } from './textures';

const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color();

/** Short-lived additive sparks for bullet impacts (instanced billboards). */
export class SparkLayer {
  private mesh: THREE.InstancedMesh;
  private items: { p: THREE.Vector3; t: number; life: number; s: number; c: THREE.Color }[] = [];
  private head = 0;
  constructor(scene: THREE.Scene, private max = 160) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flareTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), max);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) { this.items.push({ p: new THREE.Vector3(), t: 1, life: 1, s: 0, c: new THREE.Color() }); this.mesh.setColorAt(i, _c.set('#000')); }
    scene.add(this.mesh);
  }
  spawn(p: THREE.Vector3, size: number, color: THREE.ColorRepresentation, life = 0.14) {
    const it = this.items[this.head]; this.head = (this.head + 1) % this.max;
    it.p.copy(p); it.t = 0; it.life = life; it.s = size; it.c.set(color).multiplyScalar(2.5);
  }
  update(dt: number, camera: THREE.Camera) {
    camera.getWorldQuaternion(_q);
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i]; it.t += dt; const k = it.t / it.life;
      if (k >= 1) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      const sz = it.s * (0.6 + k * 0.8);
      _m.compose(it.p, _q, _s.set(sz, sz, 1)); this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, _c.copy(it.c).multiplyScalar(1 - k));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Charged AI Beam visual (reference chargedBeam): additive outer sleeve + HDR core + muzzle flare. Unit length along +Y. */
export class BeamVisual {
  readonly root = new THREE.Group();
  private outer: THREE.Mesh; private core: THREE.Mesh; private flare: THREE.Sprite; private motes: THREE.Sprite[] = [];
  constructor(scene: THREE.Scene, color = '#1a6cff', coreColor = '#e8fbff') {
    this.outer = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const cm = new THREE.MeshBasicMaterial({ color: coreColor, toneMapped: false }); cm.color.multiplyScalar(2.5);
    this.core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 10).translate(0, 0.5, 0), cm);
    // geometry spans 0..1 along +Y so scaling by length keeps the base at the emitter
    const tex = flareTexture();
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#bfefff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#7fd8ff', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); this.motes.push(s); this.root.add(s); }
    this.root.add(this.outer, this.core); scene.add(this.root); scene.add(this.flare);
    this.outer.renderOrder = this.core.renderOrder = 19;
    this.root.visible = false; this.flare.visible = false;
  }
  /** from/to in world space, r = beam radius in world units */
  show(from: THREE.Vector3, to: THREE.Vector3, r: number, t: number) {
    const dir = _s.copy(to).sub(from); const len = dir.length(); dir.normalize();
    this.root.position.copy(from); this.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const pulse = 1 + Math.sin(t * 40) * 0.06;
    this.outer.scale.set(r * pulse, len, r * pulse); this.core.scale.set(r, len, r);
    this.motes.forEach((m, i) => { const k = ((i * 0.618 + t * 1.7) % 1); m.position.set((Math.sin(i * 7.1 + t * 9) * 0.5) * r, k * len, (Math.cos(i * 3.3 + t * 7) * 0.5) * r); const sz = r * (0.6 + (i % 3) * 0.35); m.scale.set(sz, sz, 1); });
    this.flare.position.copy(from); this.flare.scale.setScalar(r * 5.5 * pulse);
    this.root.visible = true; this.flare.visible = true;
  }
  hide() { this.root.visible = false; this.flare.visible = false; }
}

/** Playbook Strike visual: expanding red ring + white shock ring on the gameplay plane. */
export class ShockRing {
  private ring: THREE.Mesh; private inner: THREE.Mesh; private t = 1; private life = 0.9;
  constructor(scene: THREE.Scene) {
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1a').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.inner = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.ring.visible = this.inner.visible = false; this.ring.renderOrder = this.inner.renderOrder = 18;
    scene.add(this.ring, this.inner);
  }
  start(center: THREE.Vector3, normal: THREE.Vector3) {
    this.t = 0; for (const m of [this.ring, this.inner]) { m.position.copy(center); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); m.visible = true; }
  }
  update(dt: number, maxR: number) {
    if (this.t >= this.life) { this.ring.visible = this.inner.visible = false; return; }
    this.t += dt; const k = Math.min(1, this.t / this.life); const e = 1 - Math.pow(1 - k, 3);
    this.ring.scale.setScalar(0.1 + e * maxR); this.inner.scale.setScalar(0.1 + e * maxR * 0.8);
    const calm = document.documentElement.dataset.reduceFlash === '1' ? 0.45 : 1;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * calm; (this.inner.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8 * calm;
  }
  get active() { return this.t < this.life; }
}

/**
 * Hit markers: a quick expanding ring on the part that was hit (warm = damage dealt,
 * steel blue = blocked by armour). Instanced billboards, pooled.
 */
export class HitRingLayer {
  private mesh: THREE.InstancedMesh;
  private items: { p: THREE.Vector3; t: number; life: number; s: number; c: THREE.Color }[] = [];
  private head = 0;
  constructor(scene: THREE.Scene, private max = 64) {
    this.mesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }), max);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 16; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) { this.items.push({ p: new THREE.Vector3(), t: 1, life: 1, s: 0, c: new THREE.Color() }); this.mesh.setColorAt(i, _c.set('#000')); }
    scene.add(this.mesh);
  }
  spawn(p: THREE.Vector3, radius: number, color: THREE.ColorRepresentation, life = 0.2) {
    const it = this.items[this.head]; this.head = (this.head + 1) % this.max;
    it.p.copy(p); it.t = 0; it.life = life; it.s = radius; it.c.set(color).multiplyScalar(1.8);
  }
  update(dt: number, camera: THREE.Camera) {
    camera.getWorldQuaternion(_q);
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i]; it.t += dt; const k = it.t / it.life;
      if (k >= 1) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      const sz = it.s * (0.75 + k * 0.45);
      _m.compose(it.p, _q, _s.set(sz, sz, 1)); this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, _c.copy(it.c).multiplyScalar((1 - k) * (1 - k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Shared hit-flash material: enemies swap to it for a few frames when damaged. */
export const HIT_FLASH = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6cc').multiplyScalar(1.6), toneMapped: false });
export const HIT_FLASH_SOFT = new THREE.MeshBasicMaterial({ color: new THREE.Color('#b08a70'), toneMapped: false });
/** Swap every mesh under root to a flash material (null restores the originals). */
export function setFlash(root: THREE.Object3D, mat: THREE.Material | null) {
  let list = root.userData.flashList as [THREE.Mesh, THREE.Material | THREE.Material[]][] | undefined;
  if (!list) { list = []; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) list!.push([m, m.material]); }); root.userData.flashList = list; }
  if (root.userData.flashOn === !!mat) return;
  root.userData.flashOn = !!mat;
  for (const [m, orig] of list) m.material = mat ?? orig;
}
