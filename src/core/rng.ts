/** Holder of a random generator state: a plain number, so it can be saved and copied. */
export interface RngState {
  rng: number;
}

/** Next random number in [0, 1) (mulberry32). Never use Math.random in the game. */
export function nextRandom(holder: RngState): number {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Convenience generator for code outside the simulation (scenery shapes). */
export function createRng(seed: number): () => number {
  const holder: RngState = { rng: seed >>> 0 };
  return () => nextRandom(holder);
}
