import type { Rng } from './textures';

/** Value noise + fbm (reference implementation). */
export function makeNoise(rnd: Rng) {
  const perm = Array.from({ length: 512 }, () => Math.floor(rnd() * 256));
  const hash = (x: number, y: number) => perm[(perm[x & 255] + y) & 511] / 255;
  const noise2 = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x: number, y: number) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * noise2(x * f, y * f); f *= 2; a *= 0.5; } return s; };
  return { noise2, fbm };
}
