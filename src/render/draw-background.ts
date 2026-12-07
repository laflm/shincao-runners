import type { AssetStore } from '../assets/store';
import { CAMERA } from '../config/camera';
import { THEME } from '../config/theme';
import type { Viewport } from '../world/projection';
import type { DrawList } from './draw-list';

/** Sky sprite stretched above the horizon, ground color below. */
export function drawBackground(list: DrawList, view: Viewport, store: AssetStore): void {
  const horizon = view.height * CAMERA.horizon;
  list.sprite(store.get('background.sky'), 0, 0, 0, view.width, horizon + 1);
  list.rect(THEME.colors.ground, 0, horizon, view.width, view.height - horizon);
}
