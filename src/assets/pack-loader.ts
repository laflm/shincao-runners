import { SPRITES, spriteSpec, type SpriteKey } from '../config/assets';
import { THEME } from '../config/theme';
import type { AssetStore } from './store';

/** Format of pack.json, written by GENESIS Engine (see genesis/adapter.json). */
export interface PackManifest {
  format?: string;
  version?: number;
  game?: string;
  /** Theme color overrides: key of THEME.colors -> "#rrggbb". */
  palette?: Record<string, string>;
  /** Sprite overrides: catalog key -> PNG file (relative to pack.json). */
  sprites?: Record<string, { file: string; frameWidth?: number; frameHeight?: number }>;
}

export interface PackReport {
  loaded: boolean;
  palette: string[];
  sprites: string[];
  warnings: string[];
}

const isSpriteKey = (key: string): key is SpriteKey => Object.hasOwn(SPRITES, key);

export async function fetchManifest(url: string, timeoutMs: number): Promise<PackManifest | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    return response.ok ? ((await response.json()) as PackManifest) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Palette first: placeholders are painted with the final colors. */
export function applyPalette(manifest: PackManifest, report: PackReport): void {
  const colors = THEME.colors as Record<string, number>;
  for (const [key, value] of Object.entries(manifest.palette ?? {})) {
    if (!Object.hasOwn(colors, key) || !/^#[0-9a-f]{6}$/i.test(value)) {
      report.warnings.push(`palette.${key} ignored`);
      continue;
    }
    colors[key] = Number.parseInt(value.slice(1), 16);
    report.palette.push(key);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

/** Replaces placeholder sprites with the pack's images. Bad entries keep their placeholder. */
export async function applySprites(manifest: PackManifest, baseUrl: string, store: AssetStore, report: PackReport): Promise<void> {
  const entries = Object.entries(manifest.sprites ?? {});
  await Promise.all(entries.map(async ([key, entry]) => {
    if (!isSpriteKey(key) || typeof entry?.file !== 'string') {
      report.warnings.push(`sprite ${key} ignored (unknown key or no file)`);
      return;
    }
    try {
      const image = await loadImage(new URL(entry.file, baseUrl).href);
      const spec = spriteSpec(key);
      const frameWidth = entry.frameWidth ?? Math.floor(image.naturalWidth / spec.frames);
      const frameHeight = entry.frameHeight ?? image.naturalHeight;
      const frames = Math.floor(image.naturalWidth / frameWidth);
      if (frames < spec.frames) {
        report.warnings.push(`sprite ${key}: ${frames} frame(s), ${spec.frames} expected`);
        return;
      }
      store.set({ key, image, frameWidth, frameHeight, frames: spec.frames, origin: 'pack' });
      report.sprites.push(key);
    } catch {
      report.warnings.push(`sprite ${key}: image not found (${entry.file})`);
    }
  }));
}
