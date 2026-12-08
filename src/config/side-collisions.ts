/**
 * Side collisions.
 * - Edge bump: moving left in the left lane (or right in the right lane) hits the side of the road.
 * - Side hit: changing lane INTO something that is already beside the player (car, barrier, agent).
 *   The player bounces back to the lane they came from. Running into the FRONT of an obstacle
 *   is still a normal hit (src/config/obstacles.ts penalties).
 */
export const SIDE_COLLISIONS = {
  /** Pursuit gauge added by an edge bump (scaled by PURSUIT.penaltyScale). 0 = free bump. */
  edgePenalty: 8,
  /** Edge bumps cost nothing on the empty practice road (?obstacles=0). */
  edgeCostsOnEmptyRoad: false,
  /** Pursuit gauge added by a side hit (scaled by PURSUIT.penaltyScale), instead of the obstacle penalty. */
  sidePenalty: 15,
  /** true = after a side hit the player goes back to the lane they came from. */
  bounceBack: true,
  /** Seconds of the bump shake (drawing) and how far it pushes the drawing (world units). */
  bumpTime: 0.2,
  bumpShake: 0.25,
};
