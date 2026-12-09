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
}

const KINDS = Object.keys(PICKUPS) as PickupKind[];
const BONUS_KINDS = KINDS.filter((k) => pickupDef(k).bonus !== null);

/** Fixed pool: pickups are reused, never created during a run. */
export const createPickupPool = (bands = 1): Pickup[] =>
  Array.from({ length: PICKUP_SETTINGS.poolSize * bands }, () => ({ active: false, kind: 'coin' as PickupKind, lane: 0, z: 0 }));

function spawn(pool: Pickup[], kind: PickupKind, lane: number, z: number): boolean {
  for (const p of pool) {
    if (p.active) continue;
    p.active = true;
    p.kind = kind;
    p.lane = lane;
    p.z = z;
    return true;
  }
  return false; // pool full: this pickup is skipped
}

function pickBonus(rng: RngState, z: number): PickupKind | null {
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

/**
 * Fills the empty stretch [from, to] of one lane: a trail of coins, sometimes a bonus.
 * Uses its own random stream, so pickups never change where the obstacles are.
 */
export function fillGap(rng: RngState, pool: Pickup[], lane: number, from: number, to: number): void {
  const start = from + PICKUP_SETTINGS.coinMargin;
  const end = to - PICKUP_SETTINGS.coinMargin;
  if (end <= start || lane < 0 || lane >= LANES.count) return;
  if (nextRandom(rng) < PICKUP_SETTINGS.bonusChance) {
    const bonus = pickBonus(rng, start);
    if (bonus) {
      spawn(pool, bonus, lane, (start + end) / 2);
      return;
    }
  }
  if (nextRandom(rng) >= PICKUP_SETTINGS.coinTrailChance) return;
  const count = Math.min(PICKUP_SETTINGS.maxCoinsPerTrail, Math.floor((end - start) / PICKUP_SETTINGS.coinSpacing) + 1);
  for (let i = 0; i < count; i += 1) spawn(pool, 'coin', lane, start + i * PICKUP_SETTINGS.coinSpacing);
}

/** Recycles pickups left behind. */
export function recyclePickups(pool: Pickup[], distance: number, behind: number): void {
  for (const p of pool) if (p.active && p.z < distance - behind) p.active = false;
}
