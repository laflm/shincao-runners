export const CAMERA = {
  /** Virtual width in pixels. All drawing uses virtual pixels. */
  viewWidth: 720,
  /** Virtual height limits (portrait ratios from 9:16 to about 9:20). */
  minViewHeight: 1280,
  maxViewHeight: 1600,
  /** Horizon line, as a fraction of the view height. */
  horizon: 0.34,
  /** Line where the player stands, as a fraction of the view height. */
  playerLine: 0.8,
  /** Pixels per world unit at the player's depth. */
  unitPixels: 104,
  /** Perspective strength: smaller = stronger depth effect. */
  focal: 9,
  /** How much the camera follows the player sideways (0 to 1). */
  followX: 0.35,
  /** Farthest and nearest depth drawn (negative = behind the player). */
  farDepth: 90,
  nearDepth: -3.2,
};
