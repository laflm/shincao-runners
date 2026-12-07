import type { SpriteKey } from './assets';
import type { Avoid } from './obstacles';

/**
 * System agents. Same principle as the ENEMY table of Black Boy Go!:
 * a new enemy = one entry here + one sprite key in src/config/assets.ts.
 * Sizes are in world units (width = fraction of a lane), like obstacles.
 */
export interface EnemyDef {
  sprite: SpriteKey;
  avoid: Avoid;
  bottom: number;
  top: number;
  length: number;
  width: number;
  /** Hit points (used by chain attacks, step 4). */
  hp: number;
  /** Frontal shield: only some attacks get through (step 4). */
  frontShield: boolean;
  /** Pursuit gauge added on contact. */
  contactPenalty: number;
  /** Speed towards the player, on top of the running speed (units/s). */
  approachSpeed: number;
  /** Seconds between shots (0 = never shoots), and shooting distance window. */
  fireInterval: number;
  fireMin: number;
  fireRange: number;
  /** Relative chance and first distance where it appears. */
  weight: number;
  minDistance: number;
  /** Colors of the temporary drawing. */
  color: number;
  accent: number;
}

export const ENEMIES = {
  agent: { sprite: 'enemy.agent', avoid: 'block', bottom: 0, top: 1.85, length: 0.5, width: 0.5, hp: 1, frontShield: false, contactPenalty: 30, approachSpeed: 2.5, fireInterval: 0, fireMin: 0, fireRange: 0, weight: 3, minDistance: 100, color: 0x101018, accent: 0xff2d55 },
  gunner: { sprite: 'enemy.gunner', avoid: 'block', bottom: 0, top: 1.85, length: 0.5, width: 0.5, hp: 1, frontShield: false, contactPenalty: 30, approachSpeed: 0, fireInterval: 1.3, fireMin: 6, fireRange: 30, weight: 2, minDistance: 250, color: 0x1a1030, accent: 0xff2d55 },
  drone: { sprite: 'enemy.drone', avoid: 'slide', bottom: 1.1, top: 1.75, length: 0.6, width: 0.7, hp: 1, frontShield: false, contactPenalty: 25, approachSpeed: 1.5, fireInterval: 0, fireMin: 0, fireRange: 0, weight: 2, minDistance: 350, color: 0x4a4870, accent: 0xff2d55 },
  shield: { sprite: 'enemy.shield', avoid: 'block', bottom: 0, top: 1.85, length: 0.5, width: 0.6, hp: 3, frontShield: true, contactPenalty: 35, approachSpeed: 1.5, fireInterval: 0, fireMin: 0, fireRange: 0, weight: 1, minDistance: 500, color: 0x14142a, accent: 0x37f2c8 },
} satisfies Record<string, EnemyDef>;

export type EnemyKind = keyof typeof ENEMIES;
export const enemyDef = (kind: EnemyKind): EnemyDef => ENEMIES[kind];

/** Enemy shot: slide under it, jump over it or change lane. */
export const BULLET = {
  sprite: 'projectile.bullet' as SpriteKey,
  speed: 14,
  bottom: 0.95,
  top: 1.3,
  length: 0.3,
  width: 0.2,
  penalty: 20,
};
