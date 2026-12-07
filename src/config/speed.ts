export const SPEED = {
  /** Running speed at the start, in units per second. */
  start: 11,
  /**
   * How the speed grows with distance:
   * 'exponential' = slow at first, then faster and faster (speed doubles every `doublingDistance`).
   * 'linear' = the same gain every metre (`gainPerUnit`).
   */
  curve: 'exponential' as 'exponential' | 'linear',
  /** Exponential curve: distance after which the speed has doubled. */
  doublingDistance: 1300,
  /** Linear curve: speed added per unit travelled. */
  gainPerUnit: 0.006,
  /** Speed ceiling. */
  max: 32,
};
