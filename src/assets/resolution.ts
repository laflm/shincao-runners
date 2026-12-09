import { CAMERA_VIEWS, CAMERA } from '../config/camera';
import { CHARACTER_SHEET } from '../config/character';
import { PURSUIT } from '../config/pursuit';
import { RENDER } from '../config/render';
import { spriteSpec, type SpriteKey } from '../config/assets';

/**
 * Picture resolution helpers (settings in src/config/render.ts).
 * - pixelRatio: drawing density for a canvas shown at cssWidth × cssHeight, capped at 2K;
 * - gridColumns: how many frames per row so that a sheet stays under RENDER.maxTextureSize;
 * - frameRect: where a frame is in a sheet laid out on `columns` columns;
 * - size2K: the frame size a sprite needs to stay sharp on a 2K screen.
 */

/** Real pixels per CSS pixel for the game canvas: the device's density, never more than 2K. */
export function pixelRatio(cssWidth: number, cssHeight: number, devicePixelRatio: number): number {
  const byWidth = RENDER.maxRenderWidth / Math.max(1, cssWidth);
  const byHeight = RENDER.maxRenderHeight / Math.max(1, cssHeight);
  return Math.max(1, Math.min(devicePixelRatio || 1, RENDER.maxPixelRatio, byWidth, byHeight));
}

/** Frames per row of a sheet: all in one row when it fits, else as many as fit under maxTextureSize. */
export function gridColumns(frameWidth: number, frames: number): number {
  return Math.max(1, Math.min(frames, Math.floor(RENDER.maxTextureSize / Math.max(1, frameWidth))));
}

/** Rows of a sheet with `columns` frames per row. */
export const gridRows = (frames: number, columns: number): number => Math.ceil(frames / Math.max(1, columns));

/** [x, y, width, height] of a frame in a sheet. */
export function frameRect(asset: { frameWidth: number; frameHeight: number; columns?: number }, frame: number): [number, number, number, number] {
  const columns = Math.max(1, asset.columns ?? Number.MAX_SAFE_INTEGER);
  return [(frame % columns) * asset.frameWidth, Math.floor(frame / columns) * asset.frameHeight, asset.frameWidth, asset.frameHeight];
}

/** Pixels per world unit at the player's depth on a 2K screen (run view: the closest one). */
export function pixelsPerUnit2K(): number {
  const view = CAMERA_VIEWS[CAMERA.runView];
  return (RENDER.maxRenderHeight * view.playerScreenShare) / CHARACTER_SHEET.worldSize[1];
}

/** How much bigger than at the player's depth a sprite can get (agents chasing the player come near the camera). */
const closestZoom = (key: SpriteKey): number => {
  const view = CAMERA_VIEWS[CAMERA.runView];
  return key === 'enemy.pursuer' ? view.focal / (view.focal + PURSUIT.pursuerNearZ) : 1;
};

export interface Size2K { frameWidth: number; frameHeight: number; columns: number }

/**
 * Frame size for a sharp picture on a 2K screen. Sprites with a world size: their height on screen at the
 * player's depth (or nearer). Stretched pictures and icons: 2K width / virtual width (720 → 1440) × 2.
 * The frame keeps its aspect ratio; sizes are even numbers.
 */
export function size2K(key: SpriteKey): Size2K {
  const s = spriteSpec(key);
  const even = (n: number): number => Math.max(2, Math.ceil(n / 2) * 2);
  const factor = s.worldSize
    ? (s.worldSize[1] * pixelsPerUnit2K() * closestZoom(key)) / s.frameHeight
    : (RENDER.maxRenderWidth / CAMERA.viewWidth) * 2;
  const frameWidth = even(s.frameWidth * factor);
  const frameHeight = even(s.frameHeight * factor);
  return { frameWidth, frameHeight, columns: gridColumns(frameWidth, s.frames) };
}
