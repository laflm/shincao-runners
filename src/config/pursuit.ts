/** Pursuit gauge: how close the System agents are (0 = far, max = caught). */
export const PURSUIT = {
  start: 30,
  max: 100,
  /** HUD color changes and warnings. */
  warning: 50,
  danger: 80,
  /** Agents fall back when the player runs cleanly. */
  decayPerSecond: 2,
  /** Seconds without a hit before the gauge starts to fall. */
  decayDelay: 3,
  /**
   * Multiplies every penalty (obstacles, enemies, shots) in one place.
   * Higher = the gauge fills faster. 1.5 = about two or three hits to be caught.
   */
  penaltyScale: 1.5,
  /** After a hit: seconds without new hits, and running speed factor (stumble). */
  hitInvulnerable: 1,
  stumbleSpeedFactor: 0.7,
  /** Gauge removed by these actions (used from steps 4 and 6). */
  pushBackEnemyHit: 12,
  pushBackBonus: 20,
  /** Agents drawn behind the player: depth at gauge 0 (off screen) and at max. */
  pursuerFarZ: -4.7,
  pursuerNearZ: -1.1,
  /** Sideways offsets of the drawn pursuers (world units from the player). */
  pursuerOffsets: [-1.5, 0, 1.5],
};
