/**
 * Obstacle table. Collisions use the geometry only (bottom, top, length, width);
 * `avoid` tells the generator and the test bots how the player gets past it.
 * A new obstacle = one new entry here (the generator picks it up automatically).
 */
import type { SpriteKey } from './assets';
import type { VehicleId } from './vehicles';

export type Avoid = 'jump' | 'slide' | 'block';

export interface ObstacleDef {
  /** Key of its picture in src/config/assets.ts. */
  sprite: SpriteKey;
  avoid: Avoid;
  /** Pursuit gauge added when the player hits it. */
  penalty: number;
  /** Speed towards the player on top of the running speed (units/s). 0 = still. */
  approachSpeed: number;
  /** Height of the lower and upper edges, in world units. */
  bottom: number;
  top: number;
  /** Size along the road, in world units. */
  length: number;
  /** Width as a fraction of one lane. */
  width: number;
  /** Relative chance of being picked. 0 = never. */
  weight: number;
  /** Does not appear before this distance. */
  minDistance: number;
  /** Parked vehicle that can be stolen by touching its side (src/config/vehicles.ts). null = not a vehicle. */
  vehicle: VehicleId | null;
  /** Colors of the temporary drawing (placeholder). */
  color: number;
  stripe: number;
}

export const OBSTACLES = {
  barrier: { sprite: 'obstacle.barrier', approachSpeed: 0, penalty: 25, avoid: 'jump', bottom: 0, top: 0.9, length: 0.4, width: 0.9, weight: 3, minDistance: 0, vehicle: null, color: 0xff2d55, stripe: 0xf2f2f7 },
  cone: { sprite: 'obstacle.cone', approachSpeed: 0, penalty: 20, avoid: 'jump', bottom: 0, top: 0.7, length: 0.5, width: 0.5, weight: 2, minDistance: 0, vehicle: null, color: 0xff8a1f, stripe: 0xf2f2f7 },
  sign: { sprite: 'obstacle.sign', approachSpeed: 0, penalty: 25, avoid: 'slide', bottom: 1.05, top: 2.5, length: 0.25, width: 0.95, weight: 3, minDistance: 60, vehicle: null, color: 0x37f2c8, stripe: 0x0d0a1f },
  van: { sprite: 'obstacle.van', approachSpeed: 9, penalty: 35, avoid: 'block', bottom: 0, top: 2.3, length: 1.4, width: 0.9, weight: 2, minDistance: 150, vehicle: null, color: 0x3a3f66, stripe: 0xffd34d },
  // Concrete block used by the walls of src/config/pacing.ts (weight 0: never in normal rows).
  roadblock: { sprite: 'obstacle.roadblock', approachSpeed: 0, penalty: 30, avoid: 'block', bottom: 0, top: 1.95, length: 0.6, width: 0.95, weight: 0, minDistance: 0, vehicle: null, color: 0x9a9cc4, stripe: 0xffd34d },
  // Parked car: hit from behind, stolen from the side.
  parked: { sprite: 'obstacle.parked_car', approachSpeed: 0, penalty: 30, avoid: 'block', bottom: 0, top: 1.9, length: 2.6, width: 0.85, weight: 1.5, minDistance: 120, vehicle: 'car', color: 0x6b5bff, stripe: 0xffd34d },
} satisfies Record<string, ObstacleDef>;

export type ObstacleKind = keyof typeof OBSTACLES;
export const obstacleDef = (kind: ObstacleKind): ObstacleDef => OBSTACLES[kind];
