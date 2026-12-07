/** Course generation and difficulty. */
export const TRACK = {
  /** No obstacle before this distance. */
  safeStart: 45,
  /** Distance over which difficulty goes from start to end values. */
  rampDistance: 2500,
  /** Time between two rows of obstacles, at the current speed (seconds). */
  rowGapStart: 1.25,
  rowGapEnd: 0.7,
  /** Chance that a lane (other than the free lane) gets an obstacle. */
  fillStart: 0.35,
  fillEnd: 0.8,
  /** Share of filled lanes that get an enemy instead of an obstacle. */
  enemyStart: 0.15,
  enemyEnd: 0.4,
  /** Chance that the guaranteed free lane moves by one lane at the next row. */
  freeLaneShift: 0.35,
  /** Maximum number of obstacles alive at the same time (object pool). */
  poolSize: 48,
  enemyPoolSize: 24,
  bulletPoolSize: 24,
  /** Obstacles are recycled this far behind the player. */
  recycleBehind: 5,
  /** Rows are generated up to this far beyond the drawn distance. */
  aheadMargin: 10,
};
