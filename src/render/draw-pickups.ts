import type { AssetStore } from '../assets/store';
import { pickupDef } from '../config/pickups';
import { SIMULATION } from '../config/simulation';
import type { GameState } from '../core/state';
import { laneToWorld, type Viewport } from '../world/projection';
import { animationFrame, drawBillboard, drawShadow } from './billboard';
import type { DrawList } from './draw-list';

/** One coin or bonus (called by the depth-sorted entity drawing). Bonuses bob a little. */
export function drawPickup(list: DrawList, view: Viewport, store: AssetStore, state: GameState, index: number, z: number, alpha: number): void {
  const p = state.pickups[index]!;
  const def = pickupDef(p.kind);
  const time = state.tick * SIMULATION.step;
  const x = laneToWorld(p.lane);
  const coin = def.bonus === null;
  const bob = coin ? 0 : Math.sin(time * 4 + p.z) * 0.08;
  drawShadow(list, view, x, z, coin ? 0.35 : 0.6, 0.25 * alpha);
  drawBillboard(list, view, store, def.sprite, animationFrame(def.sprite, coin ? 'spin' : 'glow', time + p.z * 0.1), x, def.height + bob, z, alpha);
}

/** Bubble over the player while the shield bonus is on (sprite fx.shield). */
export function drawShieldAura(list: DrawList, view: Viewport, store: AssetStore, state: GameState): void {
  if (state.bonuses.shield <= 0) return;
  const time = state.tick * SIMULATION.step;
  drawBillboard(list, view, store, 'fx.shield', animationFrame('fx.shield', 'pulse', time), laneToWorld(state.player.x), state.player.y, 0);
}
