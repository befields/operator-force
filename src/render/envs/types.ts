import type * as THREE from 'three';
export interface Env {
  scene: THREE.Scene;
  bloom: [number, number, number];
  /** distance scrolled this frame in world units */
  update(dt: number, scroll: number, t: number): void;
}
