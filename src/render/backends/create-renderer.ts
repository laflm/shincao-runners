import type { BackendName } from '../../config/render';
import { createCanvasRenderer } from './canvas2d';
import type { Renderer } from './renderer';

export async function createRenderer(canvas: HTMLCanvasElement, preferred: BackendName): Promise<Renderer> {
  if (preferred === 'pixi') {
    try {
      const { createPixiRenderer } = await import('./pixi');
      return await createPixiRenderer(canvas);
    } catch (error) {
      console.warn('PixiJS unavailable, using Canvas 2D instead.', error);
      // A canvas that already has a WebGL context cannot give a 2D one.
      const fresh = canvas.cloneNode() as HTMLCanvasElement;
      canvas.replaceWith(fresh);
      return createCanvasRenderer(fresh);
    }
  }
  return createCanvasRenderer(canvas);
}
