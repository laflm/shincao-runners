import type { SpriteKey } from './assets';

/**
 * Things the player picks up during a run: coins (the game's money) and temporary bonuses.
 * A new bonus = one entry in BONUSES + one entry in PICKUPS + its sprite in src/config/assets.ts
 * + its name in src/i18n/locales/*.ts (key `bonus_<id>`). Its effect is coded in src/pickups/bonuses.ts.
 */
export type BonusId = 'magnet' | 'shield' | 'doubler';

export interface BonusDef {
  /** Seconds the bonus lasts (the shield also ends when it absorbs a hit). */
  duration: number;
  /** Picture shown in the HUD next to its timer (same as the pickup). */
  icon: SpriteKey;
}

export const BONUSES: Record<BonusId, BonusDef> = {
  /** Picks up the coins of every lane. */
  magnet: { duration: 8, icon: 'pickup.magnet' },
  /** Absorbs the next hit (no pursuit penalty, a stolen car is not wrecked). */
  shield: { duration: 12, icon: 'pickup.shield' },
  /** Every coin is worth double. */
  doubler: { duration: 10, icon: 'pickup.doubler' },
};

export interface PickupDef {
  sprite: SpriteKey;
  /** Coins given (coins only). */
  value: number;
  /** Bonus started (bonuses only). */
  bonus: BonusId | null;
  /** Height of its centre above the road (world units). */
  height: number;
  /** Relative chance among bonuses (coins: unused). */
  weight: number;
  /** Does not appear before this distance. */
  minDistance: number;
}

export const PICKUPS = {
  coin: { sprite: 'pickup.coin', value: 1, bonus: null, height: 0.7, weight: 0, minDistance: 0 },
  magnet: { sprite: 'pickup.magnet', value: 0, bonus: 'magnet', height: 0.9, weight: 3, minDistance: 150 },
  shield: { sprite: 'pickup.shield', value: 0, bonus: 'shield', height: 0.9, weight: 2, minDistance: 250 },
  doubler: { sprite: 'pickup.doubler', value: 0, bonus: 'doubler', height: 0.9, weight: 2, minDistance: 400 },
} satisfies Record<string, PickupDef>;

export type PickupKind = keyof typeof PICKUPS;
export const pickupDef = (kind: PickupKind): PickupDef => PICKUPS[kind];

export const PICKUP_SETTINGS = {
  /** Pickups alive at the same time (object pool). */
  poolSize: 64,
  /** Chance that the gap after a row gets a trail of coins in its free lane. */
  coinTrailChance: 0.25,
  /**
   * Distance between two coins of a trail: `coinSpacingTime` seconds at the running speed, never less than
   * `coinSpacing` world units. So the coins spread out as the game speeds up.
   */
  coinSpacing: 4.8,
  coinSpacingTime: 0.44,
  /** Most coins in one trail. */
  maxCoinsPerTrail: 4,
  /**
   * Coins on obstacles (0 = never): chance that something to jump over gets a coin above it, and something to
   * slide under gets a coin below it. The player picks it up by jumping / sliding at the right time.
   * Heights: `coinAboveJump` over the obstacle's top, `coinUnderSlide` above the road.
   */
  obstacleCoinChance: 0.2,
  coinAboveJump: 0.6,
  coinUnderSlide: 0.4,
  /**
   * Trails through an obstacle (0 = never): chance that something to jump over / slide under gets a trail of
   * coins that runs through it: up to `throughCoins` coins before it, one above / under it, up to `throughCoins` after.
   */
  throughTrailChance: 0.15,
  throughCoins: 2,
  /** Rare: chance that a gap gets a trail of the same length in EVERY lane at once (0 = never). */
  allLanesTrailChance: 0.04,
  /** Rarer: when every lane has a trail, chance that a bonus ends each of them. */
  allLanesItemChance: 0.3,
  /** Coins keep this far from the rows before and after them (world units). */
  coinMargin: 1.2,
  /** Chance that a row's gap gets a bonus instead of coins. */
  bonusChance: 0.05,
  /** Distance ahead and behind the player where a pickup is collected (world units). */
  collectDepth: 0.6,
  /** Sideways reach: a pickup is collected when the player is this close to its lane (lanes). */
  collectLanes: 0.6,
  /** Magnet: coins of every lane up to this far ahead are collected (world units). */
  magnetReach: 3,
  /** Seconds without new hits after the shield absorbed one. */
  shieldGrace: 0.4,
  /** Picking up a bonus pushes the System back (see PURSUIT.pushBackBonus). */
  bonusPushesBack: true,
};
