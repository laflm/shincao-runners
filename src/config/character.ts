import type { SpriteKey } from './assets';

/**
 * Customizable character. Every piece (body, face parts, hair, outfits, chain,
 * accessory) is its own sprite sheet on the SAME grid, so any combination lines up.
 * A new outfit = one entry in ITEMS + one sprite key in src/config/assets.ts
 * + its name in src/i18n/locales/*.ts (key `item_<slot>_<id>`). No other code.
 */
export const CHARACTER_SHEET = {
  frameWidth: 96,
  frameHeight: 160,
  frames: 12,
  /** Frame indexes of each animation (same for every piece). */
  animations: {
    run: { frames: [0, 1, 2, 3], fps: 10 },
    jump: { frames: [4], fps: 1 },
    slide: { frames: [5], fps: 1 },
    hit: { frames: [6], fps: 1 },
    attack: { frames: [7], fps: 1 },
    dash: { frames: [8], fps: 1 },
    laneLeft: { frames: [9], fps: 1 },
    laneRight: { frames: [10], fps: 1 },
    /** Facing the camera: customization screen only (face parts are visible here). */
    front: { frames: [11], fps: 1 },
  },
  anchor: [0.5, 1] as [number, number],
  worldSize: [1.1, 1.85] as [number, number],
};

export type CharacterAnimation = keyof typeof CHARACTER_SHEET.animations;

export type Slot = 'body' | 'mouth' | 'eyes' | 'brows' | 'hair' | 'shoes' | 'pants' | 'shirt' | 'chain' | 'accessory';
/** Colour channels the player can choose. A tinted layer is multiplied by the chosen colour.
 * Clothes keep their own colours (no channel): each outfit is its own design. */
export type TintChannel = 'skin' | 'hair';

export interface LayerDef {
  slot: Slot;
  /** Colour applied to this layer (draw it in light grey), or null for its own colours. */
  tint: TintChannel | null;
  /** 'item': chosen in ITEMS. 'equipped-chain': the Shincao chain equipped (its wearSprite). */
  source: 'item' | 'equipped-chain';
  /** Can be left empty ("none"). */
  optional: boolean;
}

/**
 * Drawing order, from the LOWEST layer to the HIGHEST. Change the order here only.
 * Base layers (body and face) first, then the outfits in the required order:
 * shoes, pants, t-shirt, chain, accessory.
 */
export const LAYERS: LayerDef[] = [
  { slot: 'body', tint: 'skin', source: 'item', optional: false },
  { slot: 'mouth', tint: null, source: 'item', optional: false },
  { slot: 'eyes', tint: null, source: 'item', optional: false },
  { slot: 'brows', tint: 'hair', source: 'item', optional: false },
  { slot: 'hair', tint: 'hair', source: 'item', optional: true },
  { slot: 'shoes', tint: null, source: 'item', optional: false },
  { slot: 'pants', tint: null, source: 'item', optional: false },
  { slot: 'shirt', tint: null, source: 'item', optional: false },
  { slot: 'chain', tint: null, source: 'equipped-chain', optional: false },
  { slot: 'accessory', tint: null, source: 'item', optional: true },
];

export type ItemSlot = Exclude<Slot, 'chain'>;

export interface ItemDef {
  /** Picture (GENESIS Engine key), on the CHARACTER_SHEET grid. */
  sprite: SpriteKey;
  /** Shop price (used from step 6). 0 = available from the start. */
  price: number;
}

export const ITEMS = {
  /** One body shape only: its size is not a choice (only the skin colour is). */
  body: {
    base: { sprite: 'layer.body.base', price: 0 },
  },
  mouth: {
    smile: { sprite: 'layer.mouth.smile', price: 0 },
    neutral: { sprite: 'layer.mouth.neutral', price: 0 },
  },
  eyes: {
    round: { sprite: 'layer.eyes.round', price: 0 },
    sharp: { sprite: 'layer.eyes.sharp', price: 0 },
  },
  brows: {
    straight: { sprite: 'layer.brows.straight', price: 0 },
    arched: { sprite: 'layer.brows.arched', price: 0 },
  },
  hair: {
    short: { sprite: 'layer.hair.short', price: 0 },
    afro: { sprite: 'layer.hair.afro', price: 0 },
    braids: { sprite: 'layer.hair.braids', price: 0 },
  },
  shoes: {
    sneakers: { sprite: 'layer.shoes.sneakers', price: 0 },
    boots: { sprite: 'layer.shoes.boots', price: 300 },
  },
  pants: {
    jeans: { sprite: 'layer.pants.jeans', price: 0 },
    cargo: { sprite: 'layer.pants.cargo', price: 300 },
    shorts: { sprite: 'layer.pants.shorts', price: 200 },
  },
  shirt: {
    tee: { sprite: 'layer.shirt.tee', price: 0 },
    hoodie: { sprite: 'layer.shirt.hoodie', price: 400 },
    tank: { sprite: 'layer.shirt.tank', price: 200 },
  },
  accessory: {
    cap: { sprite: 'layer.accessory.cap', price: 250 },
    headphones: { sprite: 'layer.accessory.headphones', price: 500 },
    glasses: { sprite: 'layer.accessory.glasses', price: 250 },
  },
} satisfies Record<ItemSlot, Record<string, ItemDef>>;

/** Colours offered for each channel (0xRRGGBB). The appearance stores the index. */
export const TINTS: Record<TintChannel, number[]> = {
  skin: [0xf3d2b3, 0xe0ac82, 0xc08a5e, 0x9a6a48, 0x6e4a32, 0x4a3020],
  hair: [0x17120f, 0x4a2c1a, 0x8a5a2b, 0xd9b45a, 0xb53a2a, 0x37f2c8],
};

export interface Appearance {
  /** Chosen item id per slot (null = none, only for optional slots). The chain comes from the equipped chain. */
  items: Record<ItemSlot, string | null>;
  /** Index in TINTS for each channel. */
  tints: Record<TintChannel, number>;
  /** false until the player has validated the creation screen once. */
  created: boolean;
}

export const DEFAULT_APPEARANCE: Appearance = {
  items: { body: 'base', mouth: 'smile', eyes: 'round', brows: 'straight', hair: 'short', shoes: 'sneakers', pants: 'jeans', shirt: 'tee', accessory: null },
  tints: { skin: 3, hair: 0 },
  created: false,
};

export const CHARACTER_SETTINGS = {
  /** First launch: the creation screen opens before the first run. */
  openCreatorOnFirstLaunch: true,
  /** Step 5 only: every item can be worn for testing. Step 6 adds buying (ITEMS[...].price). */
  unlockAllForTesting: true,
};
