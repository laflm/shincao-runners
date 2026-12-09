/**
 * Vehicles the player can steal. A parked vehicle is an obstacle (src/config/obstacles.ts,
 * `vehicle` field): touching its SIDE while changing lane steals it, running into its BACK is a hit.
 * While driving: speed boost, the camera switches to the wide view, the fuel gauge empties
 * (it is the timer), jump and slide are off. The vehicle smashes through what is usually jumped over or slid
 * under (`smashes`: barriers, cones, signs, drones), and touching anything else wrecks it.
 * A new vehicle = one entry here + a parked obstacle pointing to it. Planes will come the same way.
 */
import type { SpriteKey } from './assets';

export interface VehicleDef {
  /** Picture while driving (seen from behind), animation 'drive'. */
  driveSprite: SpriteKey;
  /** Seconds of fuel at level 1, and added per level. */
  fuel: number;
  fuelPerLevel: number;
  /** Speed added while driving (units/s) at level 1, and added per level. */
  speedBoost: number;
  boostPerLevel: number;
  /** Upgrade levels bought in the shop (tab "Vehicles"). */
  maxLevel: number;
  /** Coins to go from level 1 to 2, 2 to 3, ... (length = maxLevel - 1). */
  upgradeCosts: number[];
  /** Pursuit gauge removed when the vehicle is stolen. */
  pushBackOnSteal: number;
  /** Seconds without hits after the vehicle is wrecked or runs out of fuel. */
  exitProtection: number;
  /** Pursuit gauge added when the vehicle is wrecked (scaled by PURSUIT.penaltyScale). 0 = free. */
  wreckPenalty: number;
  /** HUD: the gauge blinks under this fraction of fuel. */
  lowFuel: number;
  /** Sold (upgraded) in the shop. false = special vehicle (System players' car). */
  shop: boolean;
  /**
   * Things driven through without a hit, by their `avoid` ('jump', 'slide'): a driver cannot jump or slide,
   * so rows to jump over or slide under (src/config/pacing.ts) would be impossible otherwise. [] = they wreck it.
   */
  smashes: ('jump' | 'slide')[];
  /** Multiplayer race (shared System): driving through one of those = speed × smashSlow for smashSlowTime seconds (1 = no slow-down). */
  smashSlow: number;
  smashSlowTime: number;
}

export const VEHICLES = {
  car: { driveSprite: 'vehicle.car', fuel: 6, fuelPerLevel: 1, speedBoost: 8, boostPerLevel: 1.5, maxLevel: 5, upgradeCosts: [400, 800, 1600, 3200], pushBackOnSteal: 15, exitProtection: 1, wreckPenalty: 0, lowFuel: 0.25, shop: true, smashes: ['jump', 'slide'], smashSlow: 0.8, smashSlowTime: 1 },
  /** Black and red car of the System players in a multiplayer race (never parked, never sold). */
  system: { driveSprite: 'vehicle.system_car', fuel: 0, fuelPerLevel: 0, speedBoost: 0, boostPerLevel: 0, maxLevel: 1, upgradeCosts: [], pushBackOnSteal: 0, exitProtection: 0, wreckPenalty: 0, lowFuel: 0, shop: false, smashes: ['jump', 'slide'], smashSlow: 1, smashSlowTime: 0 },
} satisfies Record<string, VehicleDef>;

export type VehicleId = keyof typeof VEHICLES;
export const vehicleDef = (id: VehicleId): VehicleDef => VEHICLES[id];

/** Fuel and boost of a vehicle at a level (clamped to 1..maxLevel). */
export function vehicleStats(id: VehicleId, level: number) {
  const def = vehicleDef(id);
  const l = Math.min(def.maxLevel, Math.max(1, Math.floor(level))) - 1;
  return { fuel: def.fuel + def.fuelPerLevel * l, speedBoost: def.speedBoost + def.boostPerLevel * l };
}

/** Coins for the next level, or null at the maximum. */
export function vehicleUpgradeCost(id: VehicleId, level: number): number | null {
  const def = vehicleDef(id);
  if (level >= def.maxLevel) return null;
  return def.upgradeCosts[Math.max(0, Math.floor(level) - 1)] ?? null;
}

export const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
