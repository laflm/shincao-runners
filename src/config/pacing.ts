import type { ObstacleKind } from './obstacles';

/**
 * Rhythm of the course (src/world/track.ts, src/world/controls.ts).
 * - Intense phases: extra obstacles, and a "control" every `forceMoveMin`..`forceMoveMax` seconds.
 *   A control is a row the player MUST react to. Its kind is drawn from `controls` (see CONTROL_KINDS):
 *   a wall (change lane), a row to jump over, a row to slide under, or a mixed row (one lane blocked,
 *   one to jump, one to slide). A wall comes at least every `wallEvery` controls, and its open lane is
 *   never the one of the previous wall.
 * - Rest: after `intenseTime` seconds of intense action, `restTime` seconds with no obstacle.
 * Times are measured at the running speed, so they stay true when the game speeds up.
 */
export type ControlKind = 'wall' | 'jumpRow' | 'slideRow' | 'mixed';

export const PACING = {
  /** false = no controls and no rest (the course of steps 2 to 5). */
  enabled: true,
  /** Seconds of intense action before a rest. */
  intenseTime: 15,
  /** Seconds of empty road after each intense phase (at least). */
  restTime: 2,
  /** Seconds between two controls: random between min and max (min = max: a fixed interval). */
  forceMoveMin: 1.5,
  forceMoveMax: 1.5,
  /**
   * Kinds of control and their relative chance (0 = never). Example: { wall: 1, jumpRow: 0, slideRow: 0, mixed: 0 }
   * gives walls only (the course before this setting).
   */
  controls: { wall: 3, jumpRow: 2, slideRow: 2, mixed: 3 } as Record<ControlKind, number>,
  /** A wall at least every this many controls, so a lane change stays forced regularly (0 = no rule). */
  wallEvery: 3,
  /** Never the same control twice in a row (walls excepted when `wallEvery` asks for one). */
  noRepeat: true,
  /** Obstacles of a jump row and of the jump lane of a mixed row (their `avoid` must be 'jump'). */
  jumpKinds: ['barrier', 'cone'] as ObstacleKind[],
  /** Obstacles of a slide row and of the slide lane of a mixed row (their `avoid` must be 'slide'). */
  slideKinds: ['sign'] as ObstacleKind[],
  /** Chance that a lane of a jump or slide row is an enemy with the same `avoid` (e.g. a drone to slide under). */
  rowEnemyChance: 0.3,
  /** Obstacles used to build walls (they must be 'block' obstacles: no jump or slide gets past them). */
  wallKinds: ['roadblock', 'van'] as ObstacleKind[],
  /**
   * Chance that one blocked lane of a wall or of a mixed row is a parked car instead (0 = never).
   * Controls come often, so without this there would be few cars to steal (multiplayer: find a car and keep it).
   * The car is stolen by moving into it from the open lane. Kind used: `wallVehicleKind` (after its minDistance).
   */
  wallVehicleChance: 0.2,
  wallVehicleKind: 'parked' as ObstacleKind,
  /**
   * What goes into walls (0 = plain walls):
   * - wallEnemyChance: chance that a blocked lane (of a wall or of a mixed row) holds an enemy that blocks (agent, gunner, shield...)
   *   instead of a road block. It can be shot down to open a second way.
   * - wallOpenLaneChance: chance that the open lane holds something to jump over or slide under
   *   (an obstacle or an enemy whose `avoid` is 'jump' or 'slide', e.g. barrier, sign, drone).
   */
  wallEnemyChance: 0.25,
  wallOpenLaneChance: 0.35,
  /** Added to the fill chance of normal rows during intense phases (more objects). */
  intenseFillBonus: 0.15,
};
