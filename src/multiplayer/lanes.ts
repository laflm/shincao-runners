import { LANES } from '../config/lanes';
import { MULTIPLAYER } from '../config/multiplayer';

/** Lanes of a solo run, kept to come back to them after a race. */
const SOLO = { count: LANES.count, start: LANES.start, band: LANES.band };

/**
 * Sets the road for a race: one band of MULTIPLAYER.lanesPerPlayer lanes per player
 * (2 players = 6 lanes, 3 = 9, 4 = 12). Every module reads LANES, so the whole game follows.
 */
export function useRaceLanes(players: number): void {
  LANES.band = MULTIPLAYER.lanesPerPlayer;
  LANES.count = MULTIPLAYER.lanesPerPlayer * players;
  LANES.start = Math.floor(MULTIPLAYER.lanesPerPlayer / 2);
}

/** Back to the solo road. */
export function useSoloLanes(): void {
  Object.assign(LANES, SOLO);
}

/** Middle lane of a player's band: where he starts. */
export const startLane = (player: number): number => player * MULTIPLAYER.lanesPerPlayer + Math.floor(MULTIPLAYER.lanesPerPlayer / 2);
