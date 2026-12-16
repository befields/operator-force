import * as THREE from 'three';
import { solidBounds } from './models';
import { toWorld, type PlayfieldGeom } from '../core/scaler';

const _v = new THREE.Vector3();

/** Camera exactly as the playfield region sees it (no view offset): used for scale fitting and tests. */
export function regionCamera(g: PlayfieldGeom): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(g.fov, g.aspect, 0.1, 400);
  c.position.copy(g.camPos); c.lookAt(g.camTarget); c.updateMatrixWorld(); c.updateProjectionMatrix();
  return c;
}

/** Projected screen extent of an object, as fractions of the playfield region width / height. */
export function projectedFraction(obj: THREE.Object3D, cam: THREE.Camera): { w: number; h: number; cx: number; cy: number } {
  obj.updateMatrixWorld(true);
  const b = solidBounds(obj);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(obj.matrixWorld).project(cam);
    minX = Math.min(minX, _v.x); maxX = Math.max(maxX, _v.x); minY = Math.min(minY, _v.y); maxY = Math.max(maxY, _v.y);
  }
  return { w: (maxX - minX) / 2, h: (maxY - minY) / 2, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

/**
 * Scale `obj` so its projected width (vertical) or projected width along the
 * scroll axis (horizontal) equals `target` fraction of the region, at (x, y).
 * Bounds are taken with the object's current orientation.
 */
export function fitScale(obj: THREE.Object3D, g: PlayfieldGeom, x: number, y: number, target: number, axis: 'w' | 'h' = 'w'): number {
  const cam = regionCamera(g);
  const parent = obj.parent; if (parent) parent.remove(obj);
  const holder = new THREE.Group(); holder.add(obj);
  toWorld(g, x, y, holder.position);
  let s = 1;
  for (let i = 0; i < 4; i++) {
    holder.scale.setScalar(s);
    const f = projectedFraction(holder, cam)[axis];
    s *= target / f;
  }
  holder.remove(obj); if (parent) parent.add(obj);
  return s;
}
