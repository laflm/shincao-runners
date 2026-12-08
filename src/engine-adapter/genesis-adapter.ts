import { SPRITE_KEYS, spriteSpec, type SpriteKey } from '../config/assets';
import { CHAINS } from '../config/chains';
import { ENEMIES } from '../config/enemies';
import { OBSTACLES } from '../config/obstacles';
import { THEME } from '../config/theme';

/** Adapter format version: GENESIS Engine checks it. Bump when the format changes. */
export const ADAPTER_VERSION = 1;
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
      obstacles: Object.fromEntries(Object.entries(OBSTACLES).map(([k, d]) => [k, { sprite: d.sprite, avoid: d.avoid }])),
      enemies: Object.fromEntries(Object.entries(ENEMIES).map(([k, d]) => [k, { sprite: d.sprite, avoid: d.avoid }])),
      chains: Object.fromEntries(Object.entries(CHAINS).map(([k, d]) => [k, { icon: d.icon, projectile: d.projectileSprite, attack: d.attack }])),
    },
    /** Character layers (bottom to top) arrive with step 5. */
    layers: [] as string[],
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
