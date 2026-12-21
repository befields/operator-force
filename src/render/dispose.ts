import * as THREE from 'three';

/**
 * Free the GPU memory held by everything under `root`: geometries, materials and their textures.
 * `keep` (the shared environment map, which can't be rebuilt) is left alone. A model or material that is
 * shared with something still on screen simply uploads again the next time it is drawn.
 * Without this, a booth left in attract mode for hours keeps every past stage's scene on the GPU.
 */
export function disposeTree(root: THREE.Object3D, keep?: THREE.Texture | null) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) geos.add(m.geometry);
    const ml = m.material;
    if (ml) for (const x of Array.isArray(ml) ? ml : [ml]) mats.add(x);
  });
  for (const mat of mats) {
    for (const v of Object.values(mat)) if (v instanceof THREE.Texture) texs.add(v);
    const u = (mat as THREE.ShaderMaterial).uniforms;
    if (u) for (const k of Object.keys(u)) { const v = u[k]?.value; if (v instanceof THREE.Texture) texs.add(v); }
  }
  if (root instanceof THREE.Scene) {
    if (root.background instanceof THREE.Texture) texs.add(root.background);
    if (root.environment) texs.add(root.environment);
  }
  if (keep) texs.delete(keep);
  for (const t of texs) if (!(t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) t.dispose();
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}
