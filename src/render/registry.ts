import * as THREE from 'three';

/**
 * ModelRegistry: procedural default models per entity key, with an optional
 * embedded GLB override (registered at load time) and per-key instance pools.
 */
export class ModelRegistry {
  private factories = new Map<string, () => THREE.Object3D>();
  private overrides = new Map<string, THREE.Object3D>();
  private free = new Map<string, THREE.Object3D[]>();
  constructor(private scene: THREE.Scene) {}
  define(key: string, factory: () => THREE.Object3D) { this.factories.set(key, factory); }
  /** Replace a key's procedural model with an embedded model (e.g. a decoded GLB scene). */
  override(key: string, obj: THREE.Object3D) { this.overrides.set(key, obj); this.free.delete(key); }
  private make(key: string): THREE.Object3D {
    const o = this.overrides.get(key);
    const inner = o ? o.clone(true) : this.factories.get(key)?.();
    if (!inner) throw new Error(`ModelRegistry: unknown key ${key}`);
    const holder = new THREE.Group(); holder.add(inner); holder.userData.key = key; holder.visible = false;
    this.scene.add(holder);
    return holder;
  }
  prewarm(key: string, n: number) { const a = this.free.get(key) ?? []; for (let i = 0; i < n; i++) a.push(this.make(key)); this.free.set(key, a); }
  acquire(key: string): THREE.Object3D {
    const a = this.free.get(key); const o = a && a.length ? a.pop()! : this.make(key);
    o.visible = true; return o;
  }
  release(o: THREE.Object3D) {
    o.visible = false; const key = o.userData.key as string;
    const a = this.free.get(key) ?? []; a.push(o); this.free.set(key, a);
  }
}
