import { CAMERA, CAMERA_VIEWS, type CameraView } from '../config/camera';
import { CHARACTER_SHEET } from '../config/character';
import { LANES } from '../config/lanes';

/** Camera actually used this frame (a blend of two views from src/config/camera.ts). */
export interface ActiveCamera extends CameraView {
  /** 0 = run view, 1 = drive view. */
  blend: number;
  /** Simulation tick of the last update (blending follows game time). */
  tick: number;
}

export interface Viewport {
  width: number;
  height: number;
  /** World sideways position the camera looks at. */
  cameraX: number;
  cam: ActiveCamera;
}

export interface Projected {
  x: number;
  y: number;
  /** Pixels per world unit at this depth. */
  unit: number;
}

export const createCamera = (): ActiveCamera => ({ ...CAMERA_VIEWS[CAMERA.runView], blend: 0, tick: 0 });

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Sets `cam` to the blend `t` (0..1, smoothed) between the run view and the drive view. */
export function blendCamera(cam: ActiveCamera, t: number): void {
  const a = CAMERA_VIEWS[CAMERA.runView];
  const b = CAMERA_VIEWS[CAMERA.driveView];
  const s = t * t * (3 - 2 * t);
  cam.blend = t;
  cam.horizon = mix(a.horizon, b.horizon, s);
  cam.playerLine = mix(a.playerLine, b.playerLine, s);
  cam.playerScreenShare = mix(a.playerScreenShare, b.playerScreenShare, s);
  cam.focal = mix(a.focal, b.focal, s);
  cam.followX = mix(a.followX, b.followX, s);
  cam.farDepth = mix(a.farDepth, b.farDepth, s);
  cam.nearDepth = mix(a.nearDepth, b.nearDepth, s);
}

/** Sideways world position of a lane (0 = road centre). Accepts fractions. */
export const laneToWorld = (lane: number): number => (lane - (LANES.count - 1) / 2) * LANES.width;

export const depthScale = (cam: CameraView, z: number): number => cam.focal / (cam.focal + z);

/** Pixels per world unit at the player's depth. */
export const unitPixels = (view: Viewport): number => (view.height * view.cam.playerScreenShare) / CHARACTER_SHEET.worldSize[1];

/**
 * World to screen. x: sideways, y: height, z: depth ahead of the player.
 * Writes into `out` so that nothing is allocated during a run.
 */
export function project(view: Viewport, x: number, y: number, z: number, out: Projected): Projected {
  const cam = view.cam;
  const scale = depthScale(cam, z);
  const horizon = view.height * cam.horizon;
  const ground = view.height * cam.playerLine;
  out.unit = unitPixels(view) * scale;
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
