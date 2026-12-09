import { MULTIPLAYER } from '../config/multiplayer';
import type { RaceState } from './race';

/**
 * Final order of a race (ids, 1st first):
 * 1. the last player caught is first, the first caught is last;
 * 2. then every hit of a System player on the leader, in the order they happened,
 *    moves that System player up one place (the 2nd can become 1st).
 */
export function computeRanking(race: RaceState): number[] {
  const order = [...race.caught].reverse();
  for (const id of race.players.map((p) => p.id)) if (!order.includes(id)) order.unshift(id); // safety: still running
  for (const hit of race.hits) {
    const i = order.indexOf(hit.by);
    if (i > 0) [order[i - 1], order[i]] = [order[i]!, order[i - 1]!];
  }
  return order;
}

/** Coins won by a player: reward of his place, plus the leader bonus. */
export function raceReward(race: RaceState, id: number): { place: number; placeCoins: number; bonus: number } {
  const place = (race.ranking ?? computeRanking(race)).indexOf(id) + 1;
  const placeCoins = MULTIPLAYER.placeRewards[place - 1] ?? 0;
  const bonus = race.leaderBonus === id ? MULTIPLAYER.leaderCaughtBonus : 0;
  return { place, placeCoins, bonus };
}
