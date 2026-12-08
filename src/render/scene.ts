import type { AssetStore } from '../assets/store';
import { CAMERA } from '../config/camera';
import type { GameState } from '../core/state';
import { laneToWorld, type Viewport } from '../world/projection';
import type { Building } from '../world/scenery';
import { drawDashAura } from './draw-attacks';
import { drawBackground } from './draw-background';
import { drawEntities } from './draw-entities';
import type { DrawList } from './draw-list';
import { drawPlayer } from './draw-player';
import { drawPursuers } from './draw-pursuers';
import { drawWorld } from './draw-world';

/** Reads the state and fills the draw list. Never modifies the state. */
export function buildScene(list: DrawList, view: Viewport, state: GameState, buildings: Building[], store: AssetStore): void {
  view.cameraX = laneToWorld(state.player.x) * CAMERA.followX;
  list.clear();
  drawBackground(list, view, store);
  drawWorld(list, view, store, buildings, state.distance);
  drawEntities(list, view, store, state, false);
  drawPlayer(list, view, store, state);
  drawDashAura(list, view, store, state);
  drawEntities(list, view, store, state, true);
  drawPursuers(list, view, store, state);
}
