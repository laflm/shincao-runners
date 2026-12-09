import type { AssetStore } from '../assets/store';
import { CAMERA } from '../config/camera';
import { LANES } from '../config/lanes';
import { MULTIPLAYER } from '../config/multiplayer';
import { SIMULATION } from '../config/simulation';
import type { GameState } from '../core/state';
import { blendCamera, laneToWorld, type Viewport } from '../world/projection';
import type { Building } from '../world/scenery';
import { drawDashAura } from './draw-attacks';
import { drawBackground } from './draw-background';
import { drawEntities, type OtherPlayer } from './draw-entities';
import type { DrawList } from './draw-list';
import { drawShieldAura } from './draw-pickups';
import { drawPlayer } from './draw-player';
import { drawPursuers } from './draw-pursuers';
import { drawWorld } from './draw-world';

/**
 * Moves the camera towards the drive view while driving, back to the run view otherwise.
 * Follows game time (ticks), so pausing freezes the transition too. A new run snaps back.
 */
export function updateCamera(view: Viewport, state: GameState): void {
  const cam = view.cam;
  const target = state.car.active ? 1 : 0;
  const ticks = state.tick - cam.tick;
  cam.tick = state.tick;
  const step = ticks < 0 ? 1 : (ticks * SIMULATION.step) / CAMERA.transitionTime;
  const next = target > cam.blend ? Math.min(target, cam.blend + step) : Math.max(target, cam.blend - step);
  blendCamera(cam, next);
  // On the wide road of a multiplayer race the camera always follows the player (he would leave the screen).
  const follow = LANES.count > LANES.band ? MULTIPLAYER.cameraFollow : cam.followX;
  view.cameraX = laneToWorld(state.player.x) * follow;
}

/**
 * Reads the state and fills the draw list. Never modifies the state.
 * `others` = the other players of a multiplayer race (src/render/draw-rivals.ts), none in solo.
 */
export function buildScene(list: DrawList, view: Viewport, state: GameState, buildings: Building[], store: AssetStore,
  others: readonly OtherPlayer[] = []): void {
  updateCamera(view, state);
  list.clear();
  drawBackground(list, view, store);
  drawWorld(list, view, store, buildings, state.distance);
  drawEntities(list, view, store, state, false, others);
  drawPlayer(list, view, store, state);
  drawDashAura(list, view, store, state);
  drawShieldAura(list, view, store, state);
  drawEntities(list, view, store, state, true, others);
  if (state.car.id !== 'system') drawPursuers(list, view, store, state); // a System player is not chased
}
