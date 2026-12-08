import type { AssetStore, SpriteAsset } from '../assets/store';
import { CHARACTER_SHEET } from '../config/character';
import type { StackEntry } from './appearance';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

let scratch: HTMLCanvasElement | null = null;

/**
 * Draws every layer, lowest first, into ONE sprite strip on the CHARACTER_SHEET grid.
 * Done once per change of look (not every frame), so a run draws a single sprite.
 * Pack pictures of any resolution are scaled to the grid.
 */
export function composeCharacter(store: AssetStore, stack: readonly StackEntry[]): SpriteAsset {
  const { frameWidth, frameHeight, frames } = CHARACTER_SHEET;
  const width = frameWidth * frames;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = frameHeight;
  const g = out.getContext('2d')!;
  if (!scratch) scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = frameHeight;
  const t = scratch.getContext('2d')!;

  for (const entry of stack) {
    const piece = store.get(entry.sprite);
    const sourceWidth = piece.frameWidth * frames;
    if (entry.tint === null) {
      g.drawImage(piece.image, 0, 0, sourceWidth, piece.frameHeight, 0, 0, width, frameHeight);
      continue;
    }
    // Tint: multiply the grey drawing by the colour, then keep only the drawing's own pixels.
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, width, frameHeight);
    t.drawImage(piece.image, 0, 0, sourceWidth, piece.frameHeight, 0, 0, width, frameHeight);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = hex(entry.tint);
    t.fillRect(0, 0, width, frameHeight);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(piece.image, 0, 0, sourceWidth, piece.frameHeight, 0, 0, width, frameHeight);
    g.drawImage(scratch, 0, 0);
  }
  t.globalCompositeOperation = 'source-over';
  return { key: 'character', image: out, frameWidth, frameHeight, frames, origin: 'placeholder' };
}
