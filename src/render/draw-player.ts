import type { AssetStore } from '../assets/store';
import { PLAYER_SHAPE } from '../config/player';
import type { GameState } from '../core/state';
import { isAirborne, isSliding } from '../entities/player';
import { laneToWorld, type Viewport } from '../world/projection';
import { animationFrame, drawBillboard, drawShadow } from './billboard';
import type { DrawList } from './draw-list';

/** Player sprite (key "player"). The layered character comes in step 5. */
export function drawPlayer(list: DrawList, view: Viewport, store: AssetStore, state: GameState): void {
  const p = state.player;
  const x = laneToWorld(p.x);
  drawShadow(list, view, x, 0, PLAYER_SHAPE.width / (1 + p.y * 0.35), 0.45);
  const protectedNow = state.pursuit.invulnerable > 0;
  let animation = 'run';
  if (protectedNow && state.pursuit.invulnerable > 0.7) animation = 'hit';
  else if (isSliding(p)) animation = 'slide';
  else if (isAirborne(p)) animation = 'jump';
  // Run frames follow the distance so the steps match the speed.
  const frame = animationFrame('player', animation, state.distance * PLAYER_SHAPE.stepsPerUnit * 0.4);
  // Blinks while protected after a hit.
  const alpha = protectedNow && Math.floor(state.tick / 5) % 2 === 0 ? 0.35 : 1;
  drawBillboard(list, view, store, 'player', frame, x, p.y, 0, alpha);
}
