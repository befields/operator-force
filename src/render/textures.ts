import * as THREE from 'three';

export type Rng = () => number;

/** Procedural canvas texture (ported from reference canvasTex). */
export function canvasTex(
  w: number, h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number] | null, srgb = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** Panel-line hull maps: color, roughness, bump (reference hullTextures). */
export function hullTextures(rnd: Rng, base: string, accent: string) {
  const draw = (mode: 'color' | 'rough' | 'bump') => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = mode === 'color' ? base : mode === 'rough' ? '#6a6a6a' : '#808080';
    g.fillRect(0, 0, w, h);
    if (mode === 'color') {
      for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); }
      g.fillStyle = accent; g.fillRect(0, h * 0.42, w, h * 0.06); g.fillRect(w * 0.7, 0, w * 0.04, h);
    }
    if (mode === 'rough') {
      for (let i = 0; i < 900; i++) { const v = 80 + rnd() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
    }
    g.strokeStyle = mode === 'bump' ? '#2a2a2a' : mode === 'rough' ? '#b0b0b0' : 'rgba(20,24,30,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = (i + 0.5) * h / 9 + (rnd() - 0.5) * 6; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 14; i++) { g.strokeRect(rnd() * w, rnd() * h, 20 + rnd() * 70, 14 + rnd() * 40); }
    if (mode !== 'rough') {
      g.fillStyle = mode === 'bump' ? '#3a3a3a' : 'rgba(30,34,40,0.6)';
      for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.4, 0, 7); g.fill(); }
    }
  };
  return {
    map: canvasTex(512, 512, draw('color')),
    roughnessMap: canvasTex(512, 512, draw('rough'), null, false),
    bumpMap: canvasTex(512, 512, draw('bump'), null, false),
  };
}

export function flareTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,0.75)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

export function smokeTexture(rnd: Rng): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    for (let i = 0; i < 40; i++) {
      const x = 64 + (rnd() - 0.5) * 50, y = 64 + (rnd() - 0.5) * 50, r = 10 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(200,200,210,0.12)'); gr.addColorStop(1, 'rgba(200,200,210,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
}
