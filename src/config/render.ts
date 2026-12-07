export type BackendName = 'pixi' | 'canvas2d';

export const RENDER = {
  /** Preferred renderer. Canvas 2D is used if PixiJS cannot start. */
  backend: 'pixi' as BackendName,
  /** Upper limit of the device pixel ratio (performance on phones). */
  maxPixelRatio: 2,
  /** Show frames per second and speed (turn off before release). */
  showDebug: true,
};
