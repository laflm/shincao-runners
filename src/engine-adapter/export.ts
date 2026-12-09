import { paintPlaceholder } from '../assets/placeholders';
import { SPRITE_KEYS } from '../config/assets';
import { defaultContent } from '../content/export';
import { buildAdapter, buildDefaultManifest, spriteFileName } from './genesis-adapter';

/**
 * Default pack for GENESIS Engine: every placeholder as a PNG at its catalog size,
 * plus pack.json and adapter.json. Written to disk by tools/export-genesis.mjs.
 */
export function exportGenesis() {
  const files: Record<string, string> = {};
  for (const key of SPRITE_KEYS) files[spriteFileName(key)] = paintPlaceholder(key).toDataURL('image/png');
  return { adapter: buildAdapter(), manifest: buildDefaultManifest(), content: defaultContent(), files };
}
