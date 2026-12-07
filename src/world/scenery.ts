import { SCENERY } from '../config/scenery';
import { createRng } from '../core/rng';

export interface Building {
  height: number;
  colorIndex: number;
  lit: boolean;
}

/** Fixed set of building shapes made from the seed, then reused forever. */
export function createScenery(seed: number): Building[] {
  const rng = createRng(seed);
  const span = SCENERY.buildingMaxHeight - SCENERY.buildingMinHeight;
  return Array.from({ length: SCENERY.variants }, () => ({
    height: SCENERY.buildingMinHeight + rng() * span,
    colorIndex: rng() < 0.5 ? 0 : 1,
    lit: rng() < 0.6,
  }));
}

/** Building for a given road segment and side (0 = left, 1 = right). */
export function buildingAt(buildings: Building[], segment: number, side: number): Building {
  const n = buildings.length;
  // Segments behind the start line are negative: keep the index positive.
  return buildings[(((segment * 2 + side * 7) % n) + n) % n]!;
}
