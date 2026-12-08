import type { AssetStore } from '../assets/store';
import { CHAIN_SETTINGS, chainDef } from '../config/chains';
import { SIMULATION } from '../config/simulation';
import type { GameState } from '../core/state';
import { laneToWorld, type Viewport } from '../world/projection';
import { animationFrame, drawBillboard } from './billboard';
import type { DrawList } from './draw-list';

/** Dash aura drawn over the player (sprite fx.dash). */
export function drawDashAura(list: DrawList, view: Viewport, store: AssetStore, state: GameState): void {
  if (state.attack.dash <= 0) return;
  const time = state.tick * SIMULATION.step;
  drawBillboard(list, view, store, 'fx.dash', animationFrame('fx.dash', 'dash', time), laneToWorld(state.player.x), state.player.y, 0);
}

/** One player shot (called by the depth-sorted entity drawing). */
export function drawShot(list: DrawList, view: Viewport, store: AssetStore, state: GameState, index: number, z: number): void {
  const shot = state.shots[index]!;
  const sprite = chainDef(shot.chain).projectileSprite;
  if (!sprite) return;
  const time = state.tick * SIMULATION.step;
  drawBillboard(list, view, store, sprite, animationFrame(sprite, 'fly', time), laneToWorld(shot.lane), CHAIN_SETTINGS.projectileHeight, z);
}
