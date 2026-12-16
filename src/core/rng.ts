/** Deterministic Park-Miller PRNG (same generator as the reference scene). */
export function makeRng(seed = 11): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
