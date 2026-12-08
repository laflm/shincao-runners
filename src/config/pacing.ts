import type { ObstacleKind } from './obstacles';

/**
 * Rhythm of the course (src/world/track.ts).
 * - Intense phases: extra obstacles, and a "wall" at least every `forceMoveMax` seconds:
 *   every lane but one is blocked, and the open lane is never the one of the previous wall,
 *   so the player MUST change lane at least once every `forceMoveMax` seconds.
 * - Rest: after `intenseTime` seconds of intense action, `restTime` seconds with no obstacle.
 * Times are measured at the running speed, so they stay true when the game speeds up.
 */
export const PACING = {
  /** false = no walls and no rest (the course of steps 2 to 5). */
  enabled: true,
  /** Seconds of intense action before a rest. */
  intenseTime: 15,
  /** Seconds of empty road after each intense phase (at least). */
  restTime: 2,
  /** Seconds between two walls: random between min and max. Max = the longest time without a forced move. */
  forceMoveMin: 2.5,
  forceMoveMax: 4,
  /** Obstacles used to build walls (they must be 'block' obstacles: no jump or slide gets past them). */
  wallKinds: ['roadblock', 'van'] as ObstacleKind[],
  /** Added to the fill chance of normal rows during intense phases (more objects). */
  intenseFillBonus: 0.15,
};
