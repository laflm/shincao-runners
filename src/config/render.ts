export type BackendName = 'pixi' | 'canvas2d';

/**
 * Rendering and picture resolution (src/assets/resolution.ts uses these values).
 * The game is laid out on a virtual 720-wide portrait view (src/config/camera.ts), then drawn at the screen's
 * real pixel density, up to 2K portrait (1440 × 2560). Pack pictures can be drawn at 2K: the adapter gives every
 * sprite its 2K frame size (`size2K`), and big strips may be laid out on several rows (`columns`).
 */
export const RENDER = {
  /** Preferred renderer. Canvas 2D is used if PixiJS cannot start. */
  backend: 'pixi' as BackendName,
  /** Upper limit of the device pixel ratio (performance on phones). */
  maxPixelRatio: 4,
  /** Largest drawing size in real pixels: 2K portrait. The canvas never gets bigger than this. */
  maxRenderWidth: 1440,
  maxRenderHeight: 2560,
  /**
   * Largest picture side in pixels. A sprite strip wider than this is laid out on several rows
   * (4096 works on nearly every phone GPU).
   */
  maxTextureSize: 4096,
  /** Largest frame height of the composed character (all layers in one picture). 2K pieces are about 870 px high. */
  characterMaxFrameHeight: 1024,
  /** Smoother downscaling of big pictures in WebGL (PixiJS mipmaps). */
  mipmaps: true,
  /** Show frames per second and speed (turn off before release). */
  showDebug: true,
};
