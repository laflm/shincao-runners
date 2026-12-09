import { SPRITE_KEYS, spriteSpec, type SpriteKey } from '../config/assets';
import { CHAIN_IDS, CHAINS, chainDef } from '../config/chains';
import { CHARACTER_SHEET, ITEMS, LAYERS, TINTS, type ItemSlot } from '../config/character';
import { ENEMIES } from '../config/enemies';
import { OBSTACLES } from '../config/obstacles';
import { BONUSES, PICKUPS } from '../config/pickups';
import { SPECIAL_ITEMS } from '../config/economy';
import { THEME } from '../config/theme';
import { VEHICLES } from '../config/vehicles';
import { contentSchema } from '../content/export';

/**
 * Adapter format version: GENESIS Engine checks it. Bump when the format changes
 * (2: character layers; 3: content pack, every game value editable).
 */
export const ADAPTER_VERSION = 3;
export const GAME_ID = 'shin-cao-runners';

/** Stable file name of a sprite in a pack: lower case, dots become underscores. */
export const spriteFileName = (key: SpriteKey): string => `${key.replace(/\./g, '_')}.png`;

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Everything GENESIS Engine needs to edit this game's graphics. Built from the config. */
export function buildAdapter() {
  return {
    format: 'genesis-adapter',
    version: ADAPTER_VERSION,
    game: GAME_ID,
    pack: {
      format: 'genesis-pack',
      version: 1,
      manifest: 'pack.json',
      installPath: 'public/assets/pack/',
      imageLayout: 'horizontal strip, frame 0 on the left, PNG with transparency',
      resolution: 'any; frames are scaled to worldSize, keep the frame aspect ratio',
    },
    /** Game data editable with GENESIS Engine (content/content.json): sections, fields, types, allowed values. */
    content: contentSchema(),
    /** Files GENESIS Engine writes, and where they go in the game repository. */
    exports: {
      graphics: { manifest: 'public/assets/pack/pack.json', images: 'public/assets/pack/<file>.png' },
      content: { file: 'public/content/content.json', start: 'genesis/default-content.json', example: 'genesis/example-content.json' },
      tryWithoutInstalling: 'index.html?pack=<url of pack.json>&content=<url of content.json>',
    },
    palette: Object.fromEntries(Object.entries(THEME.colors).map(([k, v]) => [k, hex(v)])),
    sprites: SPRITE_KEYS.map((key) => {
      const s = spriteSpec(key);
      return {
        key, file: spriteFileName(key), category: s.category,
        frameWidth: s.frameWidth, frameHeight: s.frameHeight, frames: s.frames,
        animations: s.animations, anchor: s.anchor, worldSize: s.worldSize, notes: s.notes,
      };
    }),
    entities: {
      obstacles: Object.fromEntries(Object.entries(OBSTACLES).map(([k, d]) => [k, { sprite: d.sprite, avoid: d.avoid, vehicle: d.vehicle }])),
      enemies: Object.fromEntries(Object.entries(ENEMIES).map(([k, d]) => [k, { sprite: d.sprite, avoid: d.avoid }])),
      chains: Object.fromEntries(Object.entries(CHAINS).map(([k, d]) => [k, { icon: d.icon, projectile: d.projectileSprite, attack: d.attack, wear: d.wearSprite }])),
      /** Stolen vehicles: picture while driving and the parked obstacles that give it. */
      vehicles: Object.fromEntries(Object.entries(VEHICLES).map(([id, d]) => [id, {
        drive: d.driveSprite,
        parked: Object.values(OBSTACLES).filter((o) => o.vehicle === id).map((o) => o.sprite),
      }])),
      /** Coins and bonuses lying on the road (step 6). */
      pickups: Object.fromEntries(Object.entries(PICKUPS).map(([k, d]) => [k, { sprite: d.sprite, bonus: d.bonus }])),
      /** Bonus timers shown in the HUD with their icon. */
      bonuses: Object.fromEntries(Object.entries(BONUSES).map(([k, d]) => [k, { icon: d.icon, duration: d.duration }])),
      /** Special items (shop, inventory, "Continue?" screen). */
      specialItems: Object.fromEntries(Object.entries(SPECIAL_ITEMS).map(([k, d]) => [k, { icon: d.icon }])),
      /** Effects drawn over the player. */
      effects: { dash: 'fx.dash', shield: 'fx.shield' },
    },
    /** Grid shared by every character piece (category "layer"). */
    character: {
      frameWidth: CHARACTER_SHEET.frameWidth, frameHeight: CHARACTER_SHEET.frameHeight, frames: CHARACTER_SHEET.frames,
      animations: CHARACTER_SHEET.animations, anchor: CHARACTER_SHEET.anchor, worldSize: CHARACTER_SHEET.worldSize,
    },
    /** Character layers from the LOWEST to the HIGHEST, with the pieces of each one. */
    layers: LAYERS.map((layer) => ({
      slot: layer.slot,
      tint: layer.tint,
      optional: layer.optional,
      source: layer.source,
      items: layer.source === 'equipped-chain'
        ? Object.fromEntries(CHAIN_IDS.map((id) => [id, chainDef(id).wearSprite]))
        : Object.fromEntries(Object.entries(ITEMS[layer.slot as ItemSlot]).map(([id, d]) => [id, d.sprite])),
    })),
    /** Colours offered for the tinted layers (skin, hair). */
    tints: Object.fromEntries(Object.entries(TINTS).map(([k, list]) => [k, list.map(hex)])),
  };
}

/** pack.json listing every sprite, for a complete default pack. */
export function buildDefaultManifest() {
  return {
    format: 'genesis-pack', version: 1, game: GAME_ID, palette: {},
    sprites: Object.fromEntries(SPRITE_KEYS.map((key) => {
      const s = spriteSpec(key);
      return [key, { file: spriteFileName(key), frameWidth: s.frameWidth, frameHeight: s.frameHeight }];
    })),
  };
}
