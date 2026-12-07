export const SIMULATION = {
  /** Fixed simulation step in seconds. Changing it changes replays. */
  step: 1 / 60,
  /** Longest real frame accepted, to avoid a catch-up spiral after a freeze. */
  maxFrameTime: 0.25,
  /** Seed used when none is given in the URL (?seed=123). */
  defaultSeed: 1337,
};
