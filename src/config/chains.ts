import type { SpriteKey } from './assets';

/**
 * Shincao chains: the equipped chain decides the attack.
 * A new chain = one entry here + its sprite keys in src/config/assets.ts
 * + its name in src/i18n/locales/*.ts (key `chain_<id>`). No other code.
 */
export type AttackKind = 'projectile' | 'dash';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** Stats that improve with the level. */
export interface ChainStats {
  /** Damage per projectile hit (projectile chains). */
  power: number;
  /** Projectile reach, or distance covered by the dash (world units). */
  range: number;
  /** Seconds between two attacks (no ammunition: only this limits use). */
  cooldown: number;
  /** Dash: seconds of invincibility. */
  duration: number;
}

export interface ChainDef {
  rarity: Rarity;
  /** Shop price in coins. 0 = starter chain (given by the story). */
  price: number;
  /** Attack module used (src/chains/powers). */
  attack: AttackKind;
  /** Stats at level 1. */
  base: ChainStats;
  /** Change per level above 1, as a fraction of the base (cooldown is negative = faster). */
  growth: ChainStats;
  maxLevel: number;
  /** Coins to go from level 1 to 2, 2 to 3, ... (length = maxLevel - 1). */
  upgradeCosts: number[];
  /** Projectile chains: speed of the shot ahead of the player (units/s). */
  projectileSpeed: number;
  /** Projectile chains: destroys the obstacles it meets. */
  destroysObstacles: boolean;
  /** Gets through the front shield of shield agents. */
  breaksShield: boolean;
  /** Dash chains: 'defeat' knocks out the agents met, 'pass' goes through them. */
  dashEnemyEffect: 'defeat' | 'pass';
  /** Pictures (GENESIS Engine keys). */
  icon: SpriteKey;
  projectileSprite: SpriteKey | null;
  /** The chain as worn by the character (layer "chain", see src/config/character.ts). */
  wearSprite: SpriteKey;
}

export const CHAINS = {
  spark: {
    rarity: 'common', price: 0, attack: 'projectile',
    base: { power: 1, range: 26, cooldown: 1.2, duration: 0 },
    growth: { power: 0.25, range: 0.08, cooldown: -0.08, duration: 0 },
    maxLevel: 5, upgradeCosts: [200, 400, 800, 1600],
    projectileSpeed: 30, destroysObstacles: false, breaksShield: false, dashEnemyEffect: 'pass',
    icon: 'icon.chain_spark', projectileSprite: 'projectile.spark', wearSprite: 'layer.chain.spark',
  },
  breaker: {
    rarity: 'rare', price: 1500, attack: 'projectile',
    base: { power: 2, range: 20, cooldown: 2.2, duration: 0 },
    growth: { power: 0.25, range: 0.08, cooldown: -0.08, duration: 0 },
    maxLevel: 5, upgradeCosts: [300, 600, 1200, 2400],
    projectileSpeed: 24, destroysObstacles: true, breaksShield: true, dashEnemyEffect: 'pass',
    icon: 'icon.chain_breaker', projectileSprite: 'projectile.breaker', wearSprite: 'layer.chain.breaker',
  },
  phantom: {
    rarity: 'epic', price: 3000, attack: 'dash',
    base: { power: 0, range: 14, cooldown: 4, duration: 0.6 },
    growth: { power: 0, range: 0.1, cooldown: -0.08, duration: 0.1 },
    maxLevel: 5, upgradeCosts: [400, 800, 1600, 3200],
    projectileSpeed: 0, destroysObstacles: false, breaksShield: true, dashEnemyEffect: 'defeat',
    icon: 'icon.chain_phantom', projectileSprite: null, wearSprite: 'layer.chain.phantom',
  },
} satisfies Record<string, ChainDef>;

export type ChainId = keyof typeof CHAINS;
export const CHAIN_IDS = Object.keys(CHAINS) as ChainId[];
export const chainDef = (id: ChainId): ChainDef => CHAINS[id];
export const isChainId = (value: string): value is ChainId => Object.hasOwn(CHAINS, value);

export const CHAIN_SETTINGS = {
  /** Chain given by the story at the first launch (step 6) and equipped by default. */
  starter: 'spark' as ChainId,
  /** Shortest cooldown allowed, whatever the level. */
  minCooldown: 0.3,
  /** Height of player projectiles (they fly over barriers and under signs). */
  projectileHeight: 1,
  /** Player projectiles alive at the same time (object pool). */
  shotPoolSize: 12,
  /** Seconds of extra protection right after a dash ends. */
  dashGrace: 0.25,
  /** Test switch: true = every chain can be equipped without buying it. Keep false in the game. */
  unlockAllForTesting: false,
};
