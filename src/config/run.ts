export const RUN = {
  /** Seconds before a tap can restart after a crash (avoids accidental restarts). */
  restartDelay: 0.6,
  /**
   * true = every run gets a new random course (first run and each restart).
   * false = always the same course (SIMULATION.defaultSeed).
   * A ?seed=123 in the address bar always forces that course (tests, replays, sharing a course).
   */
  randomCourse: true,
};
