import { paintPlaceholder } from '../assets/placeholders';
import { SPRITE_KEYS } from '../config/assets';
import { defaultContent } from '../content/export';
import { buildAdapter, buildDefaultManifest, packSize, spriteFileName } from './genesis-adapter';

/**
 * Default pack for GENESIS Engine: every placeholder as a PNG at its catalog size,
 * plus pack.json and adapter.json. Written to disk by tools/export-genesis.mjs.
 */
export function exportGenesis() {
  const files: Record<string, string> = {};
  for (const key of SPRITE_KEYS) files[spriteFileName(key)] = paintPlaceholder(key).toDataURL('image/png');
  return { adapter: buildAdapter(), manifest: buildDefaultManifest(), content: defaultContent(), files };
}

/**
 * 2K templates: the same placeholders painted at their size2K (sharp on a 1440 × 2560 screen), with a
 * pack.json that gives each frame size and, for big sheets, the frames per row ("columns").
 * Drawing over these files gives pictures at the right 2K size and layout. Written to genesis/default-pack-2k/.
 */
export function exportGenesis2K() {
  const manifest = buildDefaultManifest('2k');
  const files: Record<string, string> = {};
  for (const key of SPRITE_KEYS) files[spriteFileName(key)] = paintPlaceholder(key, packSize(key, '2k')).toDataURL('image/png');
  return { manifest, files };
}
