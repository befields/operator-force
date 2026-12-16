import * as THREE from 'three';

export const glow = (color: THREE.ColorRepresentation, i = 3) =>
  new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: i });

export const metal = (color: THREE.ColorRepresentation, rough = 0.35, o: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color, metalness: 0.9, roughness: rough, ...o });

export const shadowAll = (g: THREE.Object3D) =>
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
