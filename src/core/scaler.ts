import * as THREE from 'three';

export type Orientation = 'vertical' | 'horizontal';

/** Fixed per-orientation framing. Playfield sizes are in world units and never change with the device. */
export const FRAMING = {
  // pitch/fov taken from the reference cameras (scene a: 37.7 deg down, fov 36; scene b: 4.7 deg, fov 38)
  vertical: { width: 12, pitchDeg: 37.7, fov: 36, aspect: 3 / 4 },
  horizontal: { width: 24, pitchDeg: 4.7, fov: 38, aspect: 16 / 9 },
} as const;

export interface PlayfieldGeom {
  orientation: Orientation;
  /** Playfield half extents in gameplay units (x right, y up the screen). */
  hw: number; hh: number;
  /** Gameplay plane basis in world space. */
  origin: THREE.Vector3; U: THREE.Vector3; V: THREE.Vector3; N: THREE.Vector3;
  camPos: THREE.Vector3; camTarget: THREE.Vector3; fov: number; aspect: number;
}

/**
 * Solve the camera once per orientation: the playfield's near (bottom) edge spans
 * the full width of the screen region, its far edge touches the top of the region.
 * The visible area on the plane is a trapezoid; the gameplay rectangle sits inside it.
 */
export function solveGeom(o: Orientation): PlayfieldGeom {
  const f = FRAMING[o];
  const p = THREE.MathUtils.degToRad(f.pitchDeg);
  const d = new THREE.Vector3(0, -Math.sin(p), -Math.cos(p)); // view direction
  const U = new THREE.Vector3(1, 0, 0);
  const V = o === 'vertical' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const N = o === 'vertical' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  // unit camera at -d looking at origin
  const cam = new THREE.PerspectiveCamera(f.fov, f.aspect, 0.1, 1000);
  cam.position.copy(d).multiplyScalar(-1); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const plane = new THREE.Plane(N.clone(), 0);
  const ray = new THREE.Raycaster();
  const hit = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2(x, y), cam); const out = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, out)) throw new Error('framing: ray misses plane'); return out; };
  const bl = hit(-1, -1), br = hit(1, -1), tc = hit(0, 1), bc = hit(0, -1);
  const D = f.width / bl.distanceTo(br);
  const vBot = bc.dot(V) * D, vTop = tc.dot(V) * D;
  const vc = (vTop + vBot) / 2;
  const camTarget = V.clone().multiplyScalar(-vc);
  const camPos = camTarget.clone().addScaledVector(d, -D);
  return { orientation: o, hw: f.width / 2, hh: (vTop - vBot) / 2, origin: new THREE.Vector3(), U, V, N, camPos, camTarget, fov: f.fov, aspect: f.aspect };
}

export interface Rect2 { x: number; y: number; w: number; h: number }
export type HudMode = 'side' | 'strips' | 'overlay' | 'bars';
export interface Layout {
  vw: number; vh: number;
  region: Rect2;          // where the playfield is drawn, CSS px
  hud: HudMode;
  panels: { left?: Rect2; right?: Rect2; top?: Rect2; bottom?: Rect2 };
  rotateHint: boolean;
}

const MIN_PANEL = 170, STRIP = 96, MIN_BAR_HUD = 64;

/** Compute screen region + HUD placement for a viewport. Pure function, unit-testable. */
export function computeLayout(o: Orientation, vw: number, vh: number): Layout {
  if (o === 'vertical') {
    const colW = vh * 3 / 4;
    if (vw >= colW + 2 * MIN_PANEL) {
      const x = (vw - colW) / 2;
      return { vw, vh, region: { x, y: 0, w: colW, h: vh }, hud: 'side', rotateHint: false,
        panels: { left: { x: 0, y: 0, w: x, h: vh }, right: { x: x + colW, y: 0, w: vw - x - colW, h: vh } } };
    }
    // portrait / narrow: fill width, thin strips top and bottom
    let w = vw, h = vw * 4 / 3;
    if (h > vh - 2 * STRIP) { h = vh - 2 * STRIP; w = h * 3 / 4; }
    const x = (vw - w) / 2, y = (vh - h) / 2;
    return { vw, vh, region: { x, y, w, h }, hud: 'strips', rotateHint: false,
      panels: { top: { x: 0, y: 0, w: vw, h: y }, bottom: { x: 0, y: y + h, w: vw, h: vh - y - h } } };
  }
  let w = vw, h = vw * 9 / 16;
  if (h > vh) { h = vh; w = vh * 16 / 9; }
  const x = (vw - w) / 2, y = (vh - h) / 2;
  const bars = y >= MIN_BAR_HUD;
  return { vw, vh, region: { x, y, w, h }, hud: bars ? 'bars' : 'overlay', rotateHint: vh > vw,
    panels: bars ? { top: { x: 0, y: 0, w: vw, h: y }, bottom: { x: 0, y: y + h, w: vw, h: vh - y - h } }
      : { top: { x, y, w, h: Math.max(48, h * 0.11) }, bottom: { x, y: y + h - Math.max(48, h * 0.11), w, h: Math.max(48, h * 0.11) } } };
}

/** Applies a solved geometry + layout to a camera that renders the whole viewport. */
export function applyCamera(cam: THREE.PerspectiveCamera, g: PlayfieldGeom, L: Layout) {
  cam.fov = g.fov; cam.aspect = g.aspect; cam.near = 0.1; cam.far = 400;
  cam.position.copy(g.camPos); cam.up.set(0, 1, 0); cam.lookAt(g.camTarget);
  // The "full" image is the playfield region; the rendered view is the whole viewport.
  cam.setViewOffset(L.region.w, L.region.h, -L.region.x, -L.region.y, L.vw, L.vh);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

/** Gameplay (x, y) -> world position on the plane (with optional height above it). */
export function toWorld(g: PlayfieldGeom, x: number, y: number, out: THREE.Vector3, lift = 0): THREE.Vector3 {
  return out.copy(g.origin).addScaledVector(g.U, x).addScaledVector(g.V, y).addScaledVector(g.N, lift);
}
