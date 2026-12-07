/**
 * Picks a new course seed. Only used to choose the seed of a run: the run itself
 * stays fully deterministic from that seed (replays store it).
 */
export function randomSeed(): number {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  return values[0]!;
}
