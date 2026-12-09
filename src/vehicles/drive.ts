import { PURSUIT } from '../config/pursuit';
import { VEHICLES, vehicleStats, type VehicleId } from '../config/vehicles';
import type { GameState } from '../core/state';
import { pushBack } from '../core/pursuit';

/** The vehicle the player is driving (plain data, part of the game state). */
export interface VehicleState {
  active: boolean;
  id: VehicleId;
  /** Seconds of fuel left and at the start (the fuel gauge is the timer). */
  fuel: number;
  maxFuel: number;
  /** Speed added while driving. */
  boost: number;
  /** Upgrade level of every vehicle for this run (shop from step 6). */
  levels: Record<VehicleId, number>;
}

const FIRST = Object.keys(VEHICLES)[0] as VehicleId;

export function createVehicleState(levels: Partial<Record<VehicleId, number>> = {}): VehicleState {
  const all = Object.fromEntries(Object.keys(VEHICLES).map((id) => [id, levels[id as VehicleId] ?? 1])) as Record<VehicleId, number>;
  return { active: false, id: FIRST, fuel: 0, maxFuel: 0, boost: 0, levels: all };
}

export const isDriving = (state: GameState): boolean => state.car.active;

/** Fuel left from 1 (full) to 0 (empty). */
export const fuelLevel = (car: VehicleState): number => (car.active && car.maxFuel > 0 ? car.fuel / car.maxFuel : 0);

/** The player gets into a parked vehicle. */
export function startDriving(state: GameState, id: VehicleId): void {
  const stats = vehicleStats(id, state.car.levels[id]);
  Object.assign(state.car, { active: true, id, fuel: stats.fuel, maxFuel: stats.fuel, boost: stats.speedBoost });
  const p = state.player;
  p.y = 0;
  p.vy = 0;
  p.slide = 0;
  p.jumpBuffer = 0;
  p.slideQueued = false;
  pushBack(state.pursuit, VEHICLES[id].pushBackOnSteal);
  state.stats.steals += 1;
}

/** Leaves the vehicle (out of fuel or wrecked). The player gets a short protection. */
export function stopDriving(state: GameState, wrecked: boolean): void {
  const def = VEHICLES[state.car.id];
  state.car.active = false;
  state.car.fuel = 0;
  state.car.boost = 0;
  state.pursuit.invulnerable = Math.max(state.pursuit.invulnerable, def.exitProtection);
  if (wrecked) {
    state.stats.wrecks += 1;
    state.pursuit.gauge = Math.min(PURSUIT.max, state.pursuit.gauge + def.wreckPenalty * PURSUIT.penaltyScale);
  }
}

/** Burns fuel; an empty tank ends the ride. */
export function updateVehicle(state: GameState, dt: number): void {
  if (!state.car.active || state.rules.keepVehicle) return; // race rule: the vehicle is kept until the end
  state.car.fuel = Math.max(0, state.car.fuel - dt);
  if (state.car.fuel <= 0) stopDriving(state, false);
}
