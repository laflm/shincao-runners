import type { AssetStore } from '../assets/store';
import { PURSUIT } from '../config/pursuit';
import { SIMULATION } from '../config/simulation';
import type { GameState } from '../core/state';
import { laneToWorld, type Viewport } from '../world/projection';
import { animationFrame, drawBillboard } from './billboard';
import type { DrawList } from './draw-list';

/** System agents behind the player: the fuller the gauge, the closer they are drawn. */
export function drawPursuers(list: DrawList, view: Viewport, store: AssetStore, state: GameState): void {
  const t = Math.min(1, state.pursuit.gauge / PURSUIT.max);
  const time = state.tick * SIMULATION.step;
  const x = laneToWorld(state.player.x);
  PURSUIT.pursuerOffsets.forEach((offset, i) => {
    // The middle one stays a little further back so it hides the player less.
    const z = PURSUIT.pursuerFarZ + (PURSUIT.pursuerNearZ - PURSUIT.pursuerFarZ) * t - (offset === 0 ? 0.7 : 0);
    // Behind the camera's nearest depth they are out of the picture (low run view).
    if (z < view.cam.nearDepth) return;
    drawBillboard(list, view, store, 'enemy.pursuer', animationFrame('enemy.pursuer', 'run', time + i * 0.17), x + offset, 0, z);
  });
}
