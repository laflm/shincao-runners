import type { BackendName } from '../../config/render';
import type { DrawList } from '../draw-list';

export interface Renderer {
  readonly name: BackendName;
  /** Virtual size, CSS size and device pixel ratio. */
  resize(width: number, height: number, cssWidth: number, cssHeight: number, pixelRatio: number): void;
  render(list: DrawList): void;
}
