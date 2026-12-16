import * as THREE from 'three';

/**
 * Optional embedded GLB models (src/assets/models/<key>.glb), inlined at build time.
 * Parsed from memory once at boot: no fetch (the CSP has connect-src 'none'), textures
 * decoded through <img> with blob: URLs (allowed by img-src). When the folder holds no
 * .glb files, __OF_HAS_GLB__ is false and the loader is not even bundled.
 */
declare const __OF_HAS_GLB__: boolean;
const models = new Map<string, THREE.Object3D>();

/** The embedded model for a key (a fresh deep clone), or null. */
export function embeddedModel(key: string): THREE.Object3D | null {
  const m = models.get(key); return m ? m.clone(true) : null;
}
export const embeddedKeys = () => [...models.keys()];

export async function loadEmbeddedModels(): Promise<void> {
  if (!__OF_HAS_GLB__) return;
  const files = import.meta.glob('../assets/models/*.glb', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  // CSP: use the <img>-based TextureLoader instead of ImageBitmapLoader (which would fetch blob: URLs)
  loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'of_csp_textures' }; });
  for (const [path, dataUri] of Object.entries(files)) {
    const key = path.split('/').pop()!.replace(/\.glb$/, '');
    if (!/^[a-z0-9-]{1,40}$/.test(key)) { console.warn(`skipping GLB with bad name: ${key}`); continue; }
    try {
      const b64 = dataUri.slice(dataUri.indexOf(',') + 1); const bin = atob(b64);
      const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      const gltf = await loader.parseAsync(buf.buffer, '');
      const root = gltf.scene;
      // centre on the origin; World.defineModel rescales it to the key's on-screen size
      const box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3()); root.position.sub(c);
      const holder = new THREE.Group(); holder.add(root);
      holder.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      models.set(key, holder);
    } catch (e) { console.warn(`GLB ${key} failed to load; keeping the procedural model`, e); }
  }
}
