import { CHARACTER_SHEET } from './character';

/**
 * Sprite catalog: every visual of the game has a stable key here.
 * GENESIS Engine reads this catalog (through genesis/adapter.json) to know
 * what to draw, at which frame size, with which anchor and animations.
 * Images are horizontal strips: frame 0 on the left.
 */
export type SpriteCategory = 'layer' | 'obstacle' | 'enemy' | 'projectile' | 'fx' | 'vehicle' | 'pickup' | 'rival' | 'scenery' | 'background' | 'ui';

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

const BASE_SPRITES = {
  'obstacle.barrier': { category: 'obstacle', frameWidth: 160, frameHeight: 80, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.8, 0.9], notes: 'Low barrier, jumped over. Seen from the front.' },
  'obstacle.cone': { category: 'obstacle', frameWidth: 96, frameHeight: 80, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.0, 0.8], notes: 'Traffic cone or bollard, jumped over.' },
  'obstacle.sign': { category: 'obstacle', frameWidth: 160, frameHeight: 208, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.9, 2.5], notes: 'Hanging sign on two posts; empty space under it (slide under). Panel from 42% to 100% of the height from the bottom.' },
  'obstacle.van': { category: 'obstacle', frameWidth: 160, frameHeight: 192, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.8, 2.3], notes: 'Front of a van driving fast towards the player (headlights on).' },
  'obstacle.roadblock': { category: 'obstacle', frameWidth: 160, frameHeight: 160, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.9, 1.95], notes: 'Tall concrete road block (walls of the intense sequences). Too high to jump, nothing to slide under.' },
  'obstacle.parked_car': { category: 'obstacle', frameWidth: 160, frameHeight: 160, frames: 1, animations: still, anchor: [0.5, 1], worldSize: [1.8, 1.9], notes: 'Parked car seen from BEHIND (rear window, rear lights). Can be stolen by touching its side.' },
  'enemy.agent': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 6 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'System agent running towards the player (seen from the front).' },
  'enemy.pursuer': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 6 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'System agent chasing the player, seen from behind (drawn between the camera and the player).' },
  'enemy.gunner': { category: 'enemy', frameWidth: 96, frameHeight: 160, frames: 2, animations: { idle: { frames: [0], fps: 1 }, shoot: { frames: [1], fps: 1 } }, anchor: [0.5, 1], worldSize: [1.05, 1.85], notes: 'Agent aiming at the player; frame 1 = firing.' },
  'enemy.drone': { category: 'enemy', frameWidth: 128, frameHeight: 80, frames: 2, animations: { fly: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 0.5], worldSize: [1.4, 0.8], notes: 'Flying drone; the player slides under it. Anchor at its centre.' },
  'enemy.shield': { category: 'enemy', frameWidth: 112, frameHeight: 160, frames: 2, animations: { run: { frames: [0, 1], fps: 5 } }, anchor: [0.5, 1], worldSize: [1.2, 1.85], notes: 'Agent behind a riot shield.' },
  'projectile.bullet': { category: 'projectile', frameWidth: 32, frameHeight: 32, frames: 2, animations: { fly: { frames: [0, 1], fps: 16 } }, anchor: [0.5, 0.5], worldSize: [0.4, 0.4], notes: 'Enemy energy shot coming towards the player.' },
  'projectile.spark': { category: 'projectile', frameWidth: 32, frameHeight: 32, frames: 2, animations: { fly: { frames: [0, 1], fps: 16 } }, anchor: [0.5, 0.5], worldSize: [0.5, 0.5], notes: 'Shot of the Spark chain, flying away from the player.' },
  'projectile.breaker': { category: 'projectile', frameWidth: 48, frameHeight: 48, frames: 2, animations: { fly: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 0.5], worldSize: [0.8, 0.8], notes: 'Heavy shot of the Breaker chain (destroys obstacles).' },
  'fx.dash': { category: 'fx', frameWidth: 96, frameHeight: 160, frames: 2, animations: { dash: { frames: [0, 1], fps: 14 } }, anchor: [0.5, 1], worldSize: [1.6, 2.1], notes: 'Aura around the player during the invincible dash (transparent centre).' },
  'vehicle.car': { category: 'vehicle', frameWidth: 160, frameHeight: 144, frames: 2, animations: { drive: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 1], worldSize: [1.8, 1.6], notes: 'Stolen car driven by the player, seen from behind; frames 0-1 = exhaust/wheel flicker.' },
  'vehicle.system_car': { category: 'vehicle', frameWidth: 160, frameHeight: 144, frames: 2, animations: { drive: { frames: [0, 1], fps: 12 } }, anchor: [0.5, 1], worldSize: [1.8, 1.6], notes: 'Black and red car of a System player (multiplayer: a player caught by the System), seen from behind.' },
  'rival.runner': { category: 'rival', frameWidth: 96, frameHeight: 160, frames: 4, animations: { run: { frames: [0, 1, 2, 3], fps: 10 } }, anchor: [0.5, 1], worldSize: [1.1, 1.85], notes: 'Another runner of a multiplayer race, seen from behind (neutral colours: a coloured ring under him tells who he is).' },
  'pickup.coin': { category: 'pickup', frameWidth: 48, frameHeight: 48, frames: 4, animations: { spin: { frames: [0, 1, 2, 3], fps: 10 } }, anchor: [0.5, 0.5], worldSize: [0.55, 0.55], notes: 'Shincao coin turning on itself (4 frames: face, three-quarter, edge, three-quarter). Anchor at its centre.' },
  'pickup.magnet': { category: 'pickup', frameWidth: 64, frameHeight: 64, frames: 2, animations: { glow: { frames: [0, 1], fps: 4 } }, anchor: [0.5, 0.5], worldSize: [0.8, 0.8], notes: 'Magnet bonus floating above the road (frame 1 = glow). Also shown in the HUD.' },
  'pickup.shield': { category: 'pickup', frameWidth: 64, frameHeight: 64, frames: 2, animations: { glow: { frames: [0, 1], fps: 4 } }, anchor: [0.5, 0.5], worldSize: [0.8, 0.8], notes: 'Shield bonus (absorbs one hit). Frame 1 = glow. Also shown in the HUD.' },
  'pickup.doubler': { category: 'pickup', frameWidth: 64, frameHeight: 64, frames: 2, animations: { glow: { frames: [0, 1], fps: 4 } }, anchor: [0.5, 0.5], worldSize: [0.8, 0.8], notes: 'Double coins bonus ("x2"). Frame 1 = glow. Also shown in the HUD.' },
  'fx.shield': { category: 'fx', frameWidth: 96, frameHeight: 160, frames: 2, animations: { pulse: { frames: [0, 1], fps: 6 } }, anchor: [0.5, 1], worldSize: [1.5, 2.1], notes: 'Bubble around the player while the shield bonus is on (transparent centre).' },
  'scenery.facade_a': { category: 'scenery', frameWidth: 128, frameHeight: 256, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Building front facing the camera; stretched to the building size.' },
  'scenery.facade_b': { category: 'scenery', frameWidth: 128, frameHeight: 256, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Second building front variant.' },
  'background.sky': { category: 'background', frameWidth: 360, frameHeight: 220, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Sky above the horizon, stretched to the screen width.' },
  'icon.chain_spark': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Spark chain (attack button, chains screen).' },
  'icon.chain_breaker': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Breaker chain.' },
  'icon.chain_phantom': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon of the Phantom chain (dash).' },
  'icon.revive': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Special revive item (shop, inventory, "Continue?" screen).' },
  'ui.pursuit_icon': { category: 'ui', frameWidth: 64, frameHeight: 64, frames: 1, animations: still, anchor: [0, 0], worldSize: null, notes: 'Icon next to the pursuit gauge.' },
} satisfies Record<string, SpriteSpec>;

/**
 * Character pieces: all on the CHARACTER_SHEET grid (same frame size, frames and anchor),
 * stacked in the order of LAYERS (src/config/character.ts). Key: layer.<slot>.<id>.
 * Tinted pieces (body, brows, hair) are drawn in light grey: the game multiplies them by the chosen colour.
 */
const LAYER_NOTES = {
  'layer.body.base': 'Body: head, neck, arms, legs. LIGHT GREY, tinted with the skin colour. Frame 11 faces the camera.',
  'layer.mouth.smile': 'Mouth (smile). Only visible on frame 11 (front); other frames empty.',
  'layer.mouth.neutral': 'Mouth (neutral). Frame 11 only.',
  'layer.eyes.round': 'Eyes (round). Frame 11 only.',
  'layer.eyes.sharp': 'Eyes (sharp). Frame 11 only.',
  'layer.brows.straight': 'Eyebrows (straight). Frame 11 only. LIGHT GREY, tinted with the hair colour.',
  'layer.brows.arched': 'Eyebrows (arched). Frame 11 only. LIGHT GREY, tinted with the hair colour.',
  'layer.hair.short': 'Short hair. LIGHT GREY, tinted with the hair colour.',
  'layer.hair.afro': 'Afro. LIGHT GREY, tinted with the hair colour.',
  'layer.hair.braids': 'Braids. LIGHT GREY, tinted with the hair colour.',
  'layer.shoes.sneakers': 'Sneakers (own colours).',
  'layer.shoes.boots': 'Boots (own colours).',
  'layer.pants.jeans': 'Jeans (own colours).',
  'layer.pants.cargo': 'Cargo pants (own colours).',
  'layer.pants.shorts': 'Shorts: legs visible below (own colours).',
  'layer.shirt.tee': 'White t-shirt with short sleeves (own colours, not tinted).',
  'layer.shirt.hoodie': 'Navy hoodie with long sleeves and hood (own colours).',
  'layer.shirt.tank': 'Red tank top (own colours).',
  'layer.chain.spark': 'Spark chain worn around the neck (shown when the Spark chain is equipped).',
  'layer.chain.breaker': 'Breaker chain worn around the neck.',
  'layer.chain.phantom': 'Phantom chain worn around the neck.',
  'layer.accessory.cap': 'Cap (own colours), above everything.',
  'layer.accessory.headphones': 'Headphones (own colours).',
  'layer.accessory.glasses': 'Glasses (own colours): lenses on frame 11, temples from behind.',
} as const;

type LayerKey = keyof typeof LAYER_NOTES;
const LAYER_SPRITES = Object.fromEntries(Object.entries(LAYER_NOTES).map(([key, notes]): [string, SpriteSpec] => [key, {
  category: 'layer', frameWidth: CHARACTER_SHEET.frameWidth, frameHeight: CHARACTER_SHEET.frameHeight,
  frames: CHARACTER_SHEET.frames, animations: CHARACTER_SHEET.animations,
  anchor: CHARACTER_SHEET.anchor, worldSize: CHARACTER_SHEET.worldSize, notes,
}])) as Record<LayerKey, SpriteSpec>;

export const SPRITES: Record<keyof typeof BASE_SPRITES | LayerKey, SpriteSpec> = { ...BASE_SPRITES, ...LAYER_SPRITES };

export type SpriteKey = keyof typeof SPRITES;
export const SPRITE_KEYS = Object.keys(SPRITES) as SpriteKey[];
export const spriteSpec = (key: SpriteKey): SpriteSpec => SPRITES[key];
