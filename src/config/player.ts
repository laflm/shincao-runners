/** Size of the temporary player drawing, in world units. */
export const PLAYER_SHAPE = {
  width: 0.9,
  height: 1.8,
  slideHeight: 0.8,
  /** Run animation: steps per unit travelled. */
  stepsPerUnit: 0.45,
};

/** Collision box of the player, in world units. A little smaller than the drawing to be fair. */
export const PLAYER_HITBOX = {
  halfWidth: 0.35,
  halfDepth: 0.3,
  /** Allowed overlap before a hit counts (sides and heights). */
  sideForgiveness: 0.15,
  verticalForgiveness: 0.12,
};
