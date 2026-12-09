import { LANES } from '../config/lanes';
import { PICKUP_SETTINGS, PICKUPS, pickupDef, type PickupKind } from '../config/pickups';
import { nextRandom, type RngState } from '../core/rng';

/** A coin or a bonus lying on the road. */
export interface Pickup {
  active: boolean;
  kind: PickupKind;
  lane: number;
  /** Distance along the road. */
  z: number;
  /** Height of its centre above the road (the kind's `height`, or a coin above / under an obstacle). */
  y: number;
}

const KINDS = Object.keys(PICKUPS) as PickupKind[];
const BONUS_KINDS = KINDS.filter((k) => pickupDef(k).bonus !== null);

/** Fixed pool: pickups are reused, never created during a run. */
export const createPickupPool = (bands = 1): Pickup[] =>
  Array.from({ length: PICKUP_SETTINGS.poolSize * bands }, () => ({ active: false, kind: 'coin' as PickupKind, lane: 0, z: 0, y: 0 }));

export function spawnPickup(pool: Pickup[], kind: PickupKind, lane: number, z: number, y = pickupDef(kind).height): boolean {
  for (const p of pool) {
    if (p.active) continue;
    p.active = true;
    p.kind = kind;
    p.lane = lane;
    p.z = z;
    p.y = y;
    return true;
  }
  return false; // pool full: this pickup is skipped
}

export function pickBonus(rng: RngState, z: number): PickupKind | null {
  let total = 0;
  for (const kind of BONUS_KINDS) if (z >= pickupDef(kind).minDistance) total += pickupDef(kind).weight;
  if (total <= 0) return null;
  let roll = nextRandom(rng) * total;
  for (const kind of BONUS_KINDS) {
    if (z < pickupDef(kind).minDistance) continue;
    roll -= pickupDef(kind).weight;
    if (roll < 0) return kind;
  }
  return null;
}

/** Distance between two coins of a trail at this running speed (PICKUP_SETTINGS.coinSpacing / coinSpacingTime). */
export const coinSpacingAt = (speed: number): number =>
  Math.max(PICKUP_SETTINGS.coinSpacing, PICKUP_SETTINGS.coinSpacingTime * speed);

/**
 * Fills the empty stretch [from, to] of one lane: a trail of coins, sometimes a bonus.
 * `speed` is the running speed there (coins spread out when it is high).
 * Uses its own random stream, so pickups never change where the obstacles are.
 */
export function fillGap(rng: RngState, pool: Pickup[], lane: number, from: number, to: number, speed = 0): void {
  const start = from + PICKUP_SETTINGS.coinMargin;
  const end = to - PICKUP_SETTINGS.coinMargin;
  if (end <= start || lane < 0 || lane >= LANES.count) return;
  if (nextRandom(rng) < PICKUP_SETTINGS.bonusChance) {
    const bonus = pickBonus(rng, start);
    if (bonus) {
      spawnPickup(pool, bonus, lane, (start + end) / 2);
      return;
    }
  }
  if (nextRandom(rng) >= PICKUP_SETTINGS.coinTrailChance) return;
  const spacing = coinSpacingAt(speed);
  const count = Math.min(PICKUP_SETTINGS.maxCoinsPerTrail, Math.floor((end - start) / spacing) + 1);
  for (let i = 0; i < count; i += 1) spawnPickup(pool, 'coin', lane, start + i * spacing);
}

/** What a coin on an obstacle needs to know: where it is, how it is passed, how high it is. */
export interface CoinSpot { lane: number; z: number; avoid: string; top: number; bottom: number }

/**
 * Coins on obstacles (PICKUP_SETTINGS.obstacleCoinChance): a coin above what is jumped over, a coin below what
 * is slid under. Same random stream as the trails.
 */
export function coinsOnObstacles(rng: RngState, pool: Pickup[], spots: CoinSpot[]): void {
  if (PICKUP_SETTINGS.obstacleCoinChance <= 0) return;
  for (const spot of spots) {
    if (spot.avoid !== 'jump' && spot.avoid !== 'slide') continue;
    if (nextRandom(rng) >= PICKUP_SETTINGS.obstacleCoinChance) continue;
    const y = spot.avoid === 'jump' ? spot.top + PICKUP_SETTINGS.coinAboveJump : Math.min(PICKUP_SETTINGS.coinUnderSlide, spot.bottom * 0.5);
    spawnPickup(pool, 'coin', spot.lane, spot.z, y);
  }
}

/** Recycles pickups left behind. */
export function recyclePickups(pool: Pickup[], distance: number, behind: number): void {
  for (const p of pool) if (p.active && p.z < distance - behind) p.active = false;
}
