export const LANES = {
  /** Lanes of the road. Solo: 3. A multiplayer race sets band × players (src/multiplayer/lanes.ts). */
  count: 3,
  /** Lanes of one band: the course is generated band by band (one band per player in a race). */
  band: 3,
  /** Lane index at the start of a run (0 = left). */
  start: 1,
  /** Width of one lane in world units (1 unit = about 1 metre). */
  width: 2,
};
