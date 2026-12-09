import { frameRect, gridColumns, gridRows } from '../assets/resolution';
import type { AssetStore, SpriteAsset } from '../assets/store';
import { CHARACTER_SHEET } from '../config/character';
import { RENDER } from '../config/render';
import type { StackEntry } from './appearance';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

let scratch: HTMLCanvasElement | null = null;
let laidOut: HTMLCanvasElement | null = null;

/**
 * Frame size of the composed character: the sharpest piece decides (its exact frame size), capped by
 * RENDER.characterMaxFrameHeight; never smaller than the CHARACTER_SHEET grid.
 */
export function composedFrameSize(pieces: readonly { frameWidth: number; frameHeight: number }[]): { frameWidth: number; frameHeight: number } {
  const { frameWidth, frameHeight } = CHARACTER_SHEET;
  const sharpest = pieces.reduce((best, p) => (p.frameHeight > best.frameHeight ? p : best), { frameWidth, frameHeight });
  if (sharpest.frameHeight <= RENDER.characterMaxFrameHeight) return { frameWidth: sharpest.frameWidth, frameHeight: sharpest.frameHeight };
  const scale = RENDER.characterMaxFrameHeight / sharpest.frameHeight;
  return { frameWidth: Math.round(sharpest.frameWidth * scale), frameHeight: RENDER.characterMaxFrameHeight };
}

/**
 * Draws every layer, lowest first, into ONE sprite sheet with the CHARACTER_SHEET frames.
 * Done once per change of look (not every frame), so a run draws a single sprite.
 * The sheet is as sharp as the sharpest piece (2K pieces give a 2K character); every piece is
 * scaled to that size. Big sheets wrap onto several rows (RENDER.maxTextureSize).
 */
export function composeCharacter(store: AssetStore, stack: readonly StackEntry[]): SpriteAsset {
  const { frames } = CHARACTER_SHEET;
  const pieces = stack.map((entry) => ({ entry, piece: store.get(entry.sprite) }));
  const { frameWidth, frameHeight } = composedFrameSize(pieces.map((p) => p.piece));
  const columns = gridColumns(frameWidth, frames);
  const sheet = { frameWidth, frameHeight, columns };
  const width = frameWidth * columns;
  const height = frameHeight * gridRows(frames, columns);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  if (!scratch) scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = height;
  const t = scratch.getContext('2d')!;
  t.imageSmoothingQuality = 'high';
  if (!laidOut) laidOut = document.createElement('canvas');
  laidOut.width = width;
  laidOut.height = height;
  const l = laidOut.getContext('2d')!;
  l.imageSmoothingQuality = 'high';

  /** Copies every frame of a piece onto the sheet grid, scaled to the sheet frame size. */
  const drawPiece = (target: CanvasRenderingContext2D, piece: SpriteAsset): void => {
    for (let f = 0; f < frames; f += 1) {
      const [sx, sy, sw, sh] = frameRect(piece, f);
      const [dx, dy] = frameRect(sheet, f);
      target.drawImage(piece.image, sx, sy, sw, sh, dx, dy, frameWidth, frameHeight);
    }
  };

  for (const { entry, piece } of pieces) {
    if (entry.tint === null) {
      drawPiece(g, piece);
      continue;
    }
    // Tint: multiply the grey drawing by the colour, then keep only the drawing's own pixels.
    // The piece is first laid out on the sheet grid in ONE picture: 'destination-in' must be drawn in a single
    // call (each call erases everything outside what it draws).
    l.clearRect(0, 0, width, height);
    drawPiece(l, piece);
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, width, height);
    t.drawImage(laidOut, 0, 0);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = hex(entry.tint);
    t.fillRect(0, 0, width, height);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(laidOut, 0, 0);
    g.drawImage(scratch, 0, 0);
  }
  t.globalCompositeOperation = 'source-over';
  // Free the scratch memory of a 2K sheet between recompositions.
  for (const c of [scratch, laidOut]) { c.width = 1; c.height = 1; }
  return { key: 'character', image: out, frameWidth, frameHeight, frames, columns, origin: 'placeholder' };
}
