import { SPRITE_KEYS, spriteSpec, type SpriteKey } from '../config/assets';

export interface SpriteAsset {
  key: SpriteKey;
  /** Canvas (placeholder) or loaded image (pack). */
  image: CanvasImageSource;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  origin: 'placeholder' | 'pack';
}

/** All sprites by key. Placeholders first, pack images replace them. */
export class AssetStore {
  constructor(private readonly assets: Map<SpriteKey, SpriteAsset>) {}

  get(key: SpriteKey): SpriteAsset {
    const asset = this.assets.get(key);
    if (!asset) throw new Error(`Missing sprite ${key}`);
    return asset;
  }

  set(asset: SpriteAsset): void {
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
    map.set(key, { key, image: null as unknown as CanvasImageSource, frameWidth: s.frameWidth, frameHeight: s.frameHeight, frames: s.frames, origin: 'placeholder' });
  }
  return new AssetStore(map);
}
