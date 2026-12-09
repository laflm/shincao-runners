import { SPRITE_KEYS, spriteSpec, type SpriteKey } from '../config/assets';
import { CHARACTER_SHEET } from '../config/character';

export interface SpriteAsset {
  /** Catalog key, or 'character' for the composed player (all layers in one strip). */
  key: SpriteKey | 'character';
  /** Canvas (placeholder) or loaded image (pack). */
  image: CanvasImageSource;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  /** Frames per row: frames = one strip; fewer = big sheets on several rows (see src/assets/resolution.ts). */
  columns: number;
  origin: 'placeholder' | 'pack';
}

/** Empty character strip, until the layers are composed (and in tests). */
const blankCharacter = (): SpriteAsset => ({
  key: 'character', image: null as unknown as CanvasImageSource, frameWidth: CHARACTER_SHEET.frameWidth,
  frameHeight: CHARACTER_SHEET.frameHeight, frames: CHARACTER_SHEET.frames, columns: CHARACTER_SHEET.frames, origin: 'placeholder',
});

/** All sprites by key. Placeholders first, pack images replace them. */
export class AssetStore {
  /** The player: every layer composed into one strip (src/character/compose.ts). */
  character: SpriteAsset = blankCharacter();

  constructor(private readonly assets: Map<SpriteKey, SpriteAsset>) {}

  get(key: SpriteKey): SpriteAsset {
    const asset = this.assets.get(key);
    if (!asset) throw new Error(`Missing sprite ${key}`);
    return asset;
  }

  set(asset: SpriteAsset & { key: SpriteKey }): void {
    this.assets.set(asset.key, asset);
  }

  origins(): Record<string, SpriteAsset['origin']> {
    return Object.fromEntries([...this.assets].map(([k, a]) => [k, a.origin]));
  }
}

/** Store without real images, for tests that run outside a browser. */
export function createStubStore(): AssetStore {
  const map = new Map<SpriteKey, SpriteAsset>();
  for (const key of SPRITE_KEYS) {
    const s = spriteSpec(key);
    map.set(key, { key, image: null as unknown as CanvasImageSource, frameWidth: s.frameWidth, frameHeight: s.frameHeight, frames: s.frames, columns: s.frames, origin: 'placeholder' });
  }
  return new AssetStore(map);
}
