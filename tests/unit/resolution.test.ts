import { describe, expect, it } from 'vitest';
import { sheetLayout } from '../../src/assets/pack-loader';
import { frameRect, gridColumns, gridRows, pixelRatio, size2K } from '../../src/assets/resolution';
import { composedFrameSize } from '../../src/character/compose';
import { SPRITE_KEYS, spriteSpec } from '../../src/config/assets';
import { CHARACTER_SHEET } from '../../src/config/character';
import { RENDER } from '../../src/config/render';
import { buildAdapter, buildDefaultManifest } from '../../src/engine-adapter/genesis-adapter';

describe('2K rendering density', () => {
  it('follows the screen density up to 2K', () => {
    expect(pixelRatio(360, 640, 1)).toBe(1);
    expect(pixelRatio(360, 640, 3)).toBe(3);
    expect(pixelRatio(360, 640, 4)).toBe(4); // 1440 × 2560: exactly 2K
  });
  it('never draws more than 1440 × 2560 real pixels', () => {
    expect(360 * pixelRatio(360, 640, 8)).toBeLessThanOrEqual(RENDER.maxRenderWidth);
    expect(1080 * pixelRatio(1080, 1920, 3)).toBeLessThanOrEqual(RENDER.maxRenderWidth);
    expect(1600 * pixelRatio(900, 1600, 3)).toBeLessThanOrEqual(RENDER.maxRenderHeight);
    expect(pixelRatio(2000, 3000, 2)).toBe(1); // a huge window is never drawn below 1×
  });
});

describe('sheet layout (strip or rows)', () => {
  it('cuts a strip as before', () => {
    expect(frameRect({ frameWidth: 96, frameHeight: 160, columns: 12 }, 5)).toEqual([480, 0, 96, 160]);
    expect(frameRect({ frameWidth: 96, frameHeight: 160 }, 5)).toEqual([480, 0, 96, 160]);
  });
  it('wraps big sheets onto rows, frame 0 top left', () => {
    const sheet = { frameWidth: 524, frameHeight: 872, columns: 7 };
    expect(frameRect(sheet, 0)).toEqual([0, 0, 524, 872]);
    expect(frameRect(sheet, 6)).toEqual([6 * 524, 0, 524, 872]);
    expect(frameRect(sheet, 7)).toEqual([0, 872, 524, 872]);
    expect(frameRect(sheet, 11)).toEqual([4 * 524, 872, 524, 872]);
  });
  it('keeps every sheet under the texture limit', () => {
    expect(gridColumns(96, 12)).toBe(12);
    expect(gridColumns(524, 12) * 524).toBeLessThanOrEqual(RENDER.maxTextureSize);
    expect(gridRows(12, 7)).toBe(2);
    for (const key of SPRITE_KEYS) {
      const z = size2K(key);
      expect(z.frameWidth * z.columns).toBeLessThanOrEqual(RENDER.maxTextureSize);
      expect(z.frameHeight * gridRows(spriteSpec(key).frames, z.columns)).toBeLessThanOrEqual(RENDER.maxTextureSize);
    }
  });
});

describe('pack pictures of any size', () => {
  it('reads a strip without columns (old packs unchanged)', () => {
    expect(sheetLayout(1152, 160, 12, {})).toEqual({ frameWidth: 96, frameHeight: 160, columns: 12 });
  });
  it('reads a 2K sheet on rows', () => {
    expect(sheetLayout(524 * 7, 872 * 2, 12, { columns: 7 })).toEqual({ frameWidth: 524, frameHeight: 872, columns: 7 });
    expect(sheetLayout(4000, 2000, 12, { columns: 7, frameWidth: 524, frameHeight: 872 })).toEqual({ frameWidth: 524, frameHeight: 872, columns: 7 });
  });
  it('warns when frames are missing', () => {
    expect(typeof sheetLayout(524 * 7, 872, 12, { columns: 7, frameHeight: 872 })).toBe('string');
    expect(typeof sheetLayout(500, 160, 12, { frameWidth: 96 })).toBe('string');
  });
});

describe('2K sizes for GENESIS Engine', () => {
  it('a 2K character frame fills its share of a 2560 px tall screen', () => {
    const z = size2K('layer.body.base');
    expect(z.frameHeight).toBeGreaterThan(800);
    expect(z.frameHeight).toBeLessThanOrEqual(RENDER.characterMaxFrameHeight);
    expect(z.frameWidth / z.frameHeight).toBeCloseTo(CHARACTER_SHEET.frameWidth / CHARACTER_SHEET.frameHeight, 2);
  });
  it('2K is never smaller than the catalog size', () => {
    for (const key of SPRITE_KEYS) {
      const s = spriteSpec(key);
      expect(size2K(key).frameWidth).toBeGreaterThanOrEqual(s.frameWidth);
      expect(size2K(key).frameHeight).toBeGreaterThanOrEqual(s.frameHeight);
    }
  });
  it('the adapter gives every sprite its 2K size; the catalog manifest stays a strip', () => {
    const adapter = buildAdapter();
    for (const s of adapter.sprites) expect(s.size2K.frameWidth).toBeGreaterThan(0);
    expect(adapter.pack.render2K.width).toBe(1440);
    const catalog = buildDefaultManifest();
    for (const entry of Object.values(catalog.sprites)) expect('columns' in entry).toBe(false);
    const big = buildDefaultManifest('2k').sprites['layer.body.base'] as { columns?: number; frameHeight: number };
    expect(big.columns).toBe(size2K('layer.body.base').columns);
    expect(big.frameHeight).toBe(size2K('layer.body.base').frameHeight);
  });
});

describe('composed character resolution', () => {
  it('as sharp as the sharpest piece, capped', () => {
    const grid = { frameWidth: 96, frameHeight: 160 };
    expect(composedFrameSize([grid, grid])).toEqual(grid);
    expect(composedFrameSize([grid, { frameWidth: 524, frameHeight: 872 }])).toEqual({ frameWidth: 524, frameHeight: 872 });
    expect(composedFrameSize([{ frameWidth: 2400, frameHeight: 4000 }]).frameHeight).toBe(RENDER.characterMaxFrameHeight);
    expect(composedFrameSize([{ frameWidth: 48, frameHeight: 80 }])).toEqual(grid); // never below the catalog grid
  });
});
