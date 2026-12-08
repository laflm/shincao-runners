import type { PlayerState } from './player';

/**
 * true when the player touches something in `lane` while moving sideways TOWARDS that lane:
 * the player ran into its side (steal a parked car, or bounce back).
 * Touching it while running straight (or while leaving its lane) is a normal, frontal hit.
 */
export function isSideContact(player: PlayerState, lane: number): boolean {
  const moving = player.lane - player.x;
  if (moving === 0) return false;
  return Math.sign(moving) === Math.sign(lane - player.x);
}

/** Sends the player back to the lane they came from (after a side hit). */
export function bounceBack(player: PlayerState): void {
  const dir = Math.sign(player.lane - player.x);
  player.lane -= dir;
}
