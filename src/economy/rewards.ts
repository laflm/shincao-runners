import { ECONOMY, type SpecialItemId } from '../config/economy';
import type { GameState } from '../core/state';
import type { Profile } from '../profile/local-profile';

/** What a finished run gives (shown on the rewards screen). */
export interface RunRewards {
  score: number;
  distance: number;
  /** Coins picked up during the run. */
  coins: number;
  /** Extra coins for the distance run. */
  distanceBonus: number;
  /** Extra coins for a new best distance (0 if no record). */
  recordBonus: number;
  newRecord: boolean;
  /** Special item won (or null). */
  item: SpecialItemId | null;
}

export function runScore(state: GameState): number {
  const s = ECONOMY.score;
  return Math.floor(state.distance * s.perMeter + state.stats.coins * s.perCoin + state.stats.defeated * s.perDefeat);
}

/** Works out the rewards of a finished run. Does not change anything. */
export function computeRewards(state: GameState, profile: Profile): RunRewards {
  const distance = Math.floor(state.distance);
  const newRecord = distance > profile.progress.bestDistance && profile.progress.runs > 0;
  const reachedItem = ECONOMY.itemRewardDistance > 0 && distance >= ECONOMY.itemRewardDistance;
  return {
    score: runScore(state),
    distance,
    coins: state.stats.coins,
    distanceBonus: Math.floor(distance / ECONOMY.distanceBonus.meters) * ECONOMY.distanceBonus.coins,
    recordBonus: newRecord ? ECONOMY.recordBonus : 0,
    newRecord,
    item: reachedItem ? ECONOMY.itemReward : null,
  };
}

/**
 * Gives the end-of-run extras to the profile (the picked-up coins are already credited
 * when the player is caught, so that they count for a revive). Updates the records.
 */
export function grantRewards(profile: Profile, rewards: RunRewards): void {
  profile.coins += rewards.distanceBonus + rewards.recordBonus;
  if (rewards.item) profile.inventory[rewards.item] += 1;
  profile.progress.bestDistance = Math.max(profile.progress.bestDistance, rewards.distance);
  profile.progress.bestScore = Math.max(profile.progress.bestScore, rewards.score);
  profile.progress.runs += 1;
}
