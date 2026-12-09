import { BONUSES, type BonusId } from '../config/pickups';

/** Seconds left for each bonus (0 = off). Plain data, part of the game state. */
export type BonusTimers = Record<BonusId, number>;

export const BONUS_IDS = Object.keys(BONUSES) as BonusId[];

export const createBonuses = (): BonusTimers =>
  Object.fromEntries(BONUS_IDS.map((id) => [id, 0])) as BonusTimers;

/** Starts a bonus, or refills it if it is already on. */
export function startBonus(timers: BonusTimers, id: BonusId): void {
  timers[id] = BONUSES[id].duration;
}

export function updateBonuses(timers: BonusTimers, dt: number): void {
  for (const id of BONUS_IDS) timers[id] = Math.max(0, timers[id] - dt);
}

export const isOn = (timers: BonusTimers, id: BonusId): boolean => timers[id] > 0;

/** Shield: absorbs one hit. Returns true if it did (the shield is then used up). */
export function consumeShield(timers: BonusTimers): boolean {
  if (timers.shield <= 0) return false;
  timers.shield = 0;
  return true;
}

/** Value multiplier of the coins picked up now. */
export const coinMultiplier = (timers: BonusTimers): number => (timers.doubler > 0 ? 2 : 1);

/** Share of the bonus time left (0..1), for the HUD. */
export const bonusLevel = (timers: BonusTimers, id: BonusId): number => Math.min(1, timers[id] / BONUSES[id].duration);
