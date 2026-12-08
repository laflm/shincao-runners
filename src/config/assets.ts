/**
 * Sprite catalog: every visual of the game has a stable key here.
 * GENESIS Engine reads this catalog (through genesis/adapter.json) to know
 * what to draw, at which frame size, with which anchor and animations.
 * Images are horizontal strips: frame 0 on the left.
 */
export type SpriteCategory = 'player' | 'obstacle' | 'enemy' | 'projectile' | 'fx' | 'scenery' | 'background' | 'ui';

export interface SpriteSpec {
  category: SpriteCategory;
  /** Size of one frame in the default (placeholder) image, in pixels. */
  frameWidth: number;
  frameHeight: number;
  frames: number;
  /** Named animations: frame indexes and speed. */
  animations: Record<string, { frames: number[]; fps: number }>;
  /** Point of the frame placed on the object's position (0..1, x then y). */
  anchor: [number, number];
  /** Size drawn in world units (width, height). null = stretched over an area. */
  worldSize: [number, number] | null;
  /** What the drawing must show (for the artist). */
  notes: string;
}

const still = { idle: { frames: [0], fps: 1 } };

export const SPRITES = {
  player: {
    category: 'player', frameWidth: 96, frameHeight: 160, frames: 7,
    animations: { run: { frames: [0, 1, 2, 3], fps: 10 }, jump: { frames: [4], fps: 1 }, slide: { frames: [5], fps: 1 }, hit: { frames: [6], fps: 1 } },
    anchor: [0.5, 1], worldSize: [1.1, 1.85],
    notes: 'Seen from behind. Feet on the bottom edge. Slide frame drawn low in the same frame size.',
  },
  'obstacle.barrier': { category: 'obstacle', frameWidth: 160, frameHeight: 80, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.8, 0.9], notes: 'Low barrier, jumped over. Seen from the front.' },
  'obstacle.cone': { category: 'obstacle', frameWidth: 96, frameHeight: 80, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.0, 0.8], notes: 'Traffic cone or bollard, jumped over.' },
  'obstacle.sign': { category: 'obstacle', frameWidth: 160, frameHeight: 208, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.9, 2.5], notes: 'Hanging sign on two posts; empty space under it (slide under). Panel from 42% to 100% of the height from the bottom.' },
  'obstacle.van': { category: 'obstacle', frameWidth: 160, frameHeight: 192, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.8, 2.3], notes: 'Front of a van driving fast towards the player (headlights on).' },
  'enemy.agent': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 6 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'System agent running towards the player (seen from the front).' },
  'enemy.pursuer': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 6 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'System agent chasing the player, seen from behind (drawn between the camera and the player).' },
  'enemy.gunner': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { idle: { frames: [0], fps: 1 }, shoot: { frames: [1], fps: 1 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'Agent aiming at the player; frame 1 = firing.' },
  'enemy.drone': { category: 'enemy', frameWidth: 128, frameHeight: 80, frames: 2, animations: { fly: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 0.5], worldSize: [1.4, 0.8], notes: 'Flying drone; the player slides under it. Anchor at its centre.' },
  'enemy.shield': { category: 'enemy', frameWidth: 112, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 5 } }, anchor: [0.5, 1], worldSize: [1.2, 1.85], notes: 'Agent behind a riot shield.' },
  'projectile.bullet': { category: 'projectile', frameWidth: 32, frameHeight: 32, frames: 2, animations: { fly: { frames: [0, 1], fps: 16 } }, anchor: [0.5, 0.5], worldSize: [0.4, 0.4], notes: 'Enemy energy shot coming towards the player.' },
  'projectile.spark': { category: 'projectile', frameWidth: 32, frameHeight: 32, frames: 2, animations: { fly: { frames: [0, 1], fps: 16 } }, anchor: [0.5, 0.5], worldSize: [0.5, 0.5], notes: 'Shot of the Spark chain, flying away from the player.' },
  'projectile.breaker': { category: 'projectile', frameWidth: 48, frameHeight: 48, frames: 2, animations: { fly: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 0.5], worldSize: [0.8, 0.8], notes: 'Heavy shot of the Breaker chain (destroys obstacles).' },
  'fx.dash': { category: 'fx', frameWidth: 96, frameHeight: 160, frames: 2, animations: { dash: { frames: [0, 1], fps: 14 } }, anchor: [0.5, 1], worldSize: [1.6, 2.1], notes: 'Aura around the player during the invincible dash (transparent centre).' },
  'scenery.facade_a': { category: 'scenery', frameWidth: 128, frameHeight: 256, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Building front facing the camera; stretched to the building size.' },
  'scenery.facade_b': { category: 'scenery', frameWidth: 128, frameHeight: 256, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Second building front variant.' },
  'background.sky': { category: 'background', frameWidth: 360, frameHeight: 220, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Sky above the horizon, stretched to the screen width.' },
  'icon.chain_spark': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Spark chain (attack button, chains screen).' },
  'icon.chain_breaker': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Breaker chain.' },
  'icon.chain_phantom': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Phantom chain (dash).' },
  'ui.pursuit_icon': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon next to the pursuit gauge.' },
} satisfies Record<string, SpriteSpec>;

export type SpriteKey = keyof typeof SPRITES;
export const SPRITE_KEYS = Object.keys(SPRITES) as SpriteKey[];
export const spriteSpec = (key: SpriteKey): SpriteSpec => SPRITES[key];
