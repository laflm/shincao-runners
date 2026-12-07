import { CAMERA } from '../config/camera';
import { LANES } from '../config/lanes';

export interface Viewport {
  width: number;
  height: number;
  /** World sideways position the camera looks at. */
  cameraX: number;
}

export interface Projected {
  x: number;
  y: number;
  /** Pixels per world unit at this depth. */
  unit: number;
}

/** Sideways world position of a lane (0 = road centre). Accepts fractions. */
export const laneToWorld = (lane: number): number => (lane - (LANES.count - 1) / 2) * LANES.width;

export const depthScale = (z: number): number => CAMERA.focal / (CAMERA.focal + z);

/**
 * World to screen. x: sideways, y: height, z: depth ahead of the player.
 * Writes into `out` so that nothing is allocated during a run.
 */
export function project(view: Viewport, x: number, y: number, z: number, out: Projected): Projected {
  const scale = depthScale(z);
  const horizon = view.height * CAMERA.horizon;
  const ground = view.height * CAMERA.playerLine;
  out.unit = CAMERA.unitPixels * scale;
  out.x = view.width / 2 + (x - view.cameraX) * out.unit;
  out.y = horizon + (ground - horizon) * scale - y * out.unit;
  return out;
}

/** Fits the portrait view inside the window (letterboxed on wide screens). */
export function fitViewport(windowWidth: number, windowHeight: number) {
  const ratio = windowHeight / Math.max(1, windowWidth);
  const height = Math.round(
    Math.min(CAMERA.maxViewHeight, Math.max(CAMERA.minViewHeight, CAMERA.viewWidth * ratio)),
  );
  const scale = Math.min(windowWidth / CAMERA.viewWidth, windowHeight / height);
  return {
    width: CAMERA.viewWidth,
    height,
    cssWidth: Math.floor(CAMERA.viewWidth * scale),
    cssHeight: Math.floor(height * scale),
    scale,
  };
}
