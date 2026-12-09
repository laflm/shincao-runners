import { PICKUP_SETTINGS } from '../config/pickups';
import { nextRandom, type RngState } from '../core/rng';
import { coinSpacingAt, fillGap, pickBonus, spawnPickup, type CoinSpot, type Pickup } from './pickups';

/**
 * Coin patterns that cover more than one lane or more than one gap (settings in src/config/pickups.ts):
 * - fillBandGap: the gap of one band: a normal trail in its free lane, or (rare) a trail of the same length in
 *   every lane, sometimes ended by a bonus in each lane;
 * - throughTrails: trails that run through an obstacle to jump over or slide under.
 * They use the loot random stream, so they never change where the obstacles are.
 */

/** Number of coins of a trail that fits in [start, end] at this spacing. */
const fits = (start: number, end: number, spacing: number): number =>
  end < start ? 0 : Math.min(PICKUP_SETTINGS.maxCoinsPerTrail, Math.floor((end - start) / spacing) + 1);

/** Fills the gap [from, to] of the band whose lanes are first..end-1 (freeLane: its free lane). */
export function fillBandGap(rng: RngState, pool: Pickup[], freeLane: number, first: number, end: number, from: number, to: number, speed: number): void {
  if (PICKUP_SETTINGS.allLanesTrailChance <= 0 || nextRandom(rng) >= PICKUP_SETTINGS.allLanesTrailChance) {
    fillGap(rng, pool, freeLane, from, to, speed);
    return;
  }
  const start = from + PICKUP_SETTINGS.coinMargin;
  const stop = to - PICKUP_SETTINGS.coinMargin;
  const spacing = coinSpacingAt(speed);
  const withItems = nextRandom(rng) < PICKUP_SETTINGS.allLanesItemChance;
  // With items, the last place of each trail is kept for the bonus.
  const count = fits(start, stop, spacing);
  const coins = withItems ? count - 1 : count;
  if (coins < 1) {
    fillGap(rng, pool, freeLane, from, to, speed);
    return;
  }
  for (let lane = first; lane < end; lane += 1) {
    for (let i = 0; i < coins; i += 1) spawnPickup(pool, 'coin', lane, start + i * spacing);
    if (withItems) {
      const bonus = pickBonus(rng, start);
      if (bonus) spawnPickup(pool, bonus, lane, start + coins * spacing);
    }
  }
}

/** True when the lane already has a pickup between from and to. */
const laneTaken = (pool: Pickup[], lane: number, from: number, to: number): boolean =>
  pool.some((p) => p.active && p.lane === lane && p.z >= from && p.z <= to);

/**
 * Trails through obstacles: for some jump / slide obstacles of a row, coins before it (back to the previous row),
 * one coin above / under it, coins after it (up to the next row). Skipped where the lane already has pickups.
 * `length` of a spot: its length along the road; prevEnd / next: end of the previous row, start of the next one.
 */
export function throughTrails(rng: RngState, pool: Pickup[], spots: (CoinSpot & { length: number })[], prevEnd: number, next: number, speed: number): CoinSpot[] {
  const used: CoinSpot[] = [];
  if (PICKUP_SETTINGS.throughTrailChance <= 0) return used;
  const spacing = coinSpacingAt(speed);
  const low = prevEnd + PICKUP_SETTINGS.coinMargin;
  const high = next - PICKUP_SETTINGS.coinMargin;
  for (const spot of spots) {
    if (spot.avoid !== 'jump' && spot.avoid !== 'slide') continue;
    if (nextRandom(rng) >= PICKUP_SETTINGS.throughTrailChance) continue;
    if (laneTaken(pool, spot.lane, low, high)) continue;
    const before: number[] = [];
    for (let k = 1; k <= PICKUP_SETTINGS.throughCoins && spot.z - k * spacing >= low; k += 1) before.push(spot.z - k * spacing);
    const after: number[] = [];
    const tail = spot.z + spot.length;
    for (let k = 1; k <= PICKUP_SETTINGS.throughCoins && tail + k * spacing <= high; k += 1) after.push(tail + k * spacing);
    if (before.length + after.length === 0) continue;
    const y = spot.avoid === 'jump' ? spot.top + PICKUP_SETTINGS.coinAboveJump : Math.min(PICKUP_SETTINGS.coinUnderSlide, spot.bottom * 0.5);
    for (const z of before) spawnPickup(pool, 'coin', spot.lane, z);
    spawnPickup(pool, 'coin', spot.lane, spot.z, y);
    for (const z of after) spawnPickup(pool, 'coin', spot.lane, z);
    used.push(spot);
  }
  return used;
}
