import type { AssetStore } from '../assets/store';
import { chainStats } from '../chains/stats';
import { CHARACTER_SHEET, type CharacterAnimation } from '../config/character';
import { PLAYER_SHAPE } from '../config/player';
import { SIDE_COLLISIONS } from '../config/side-collisions';
import { SIMULATION } from '../config/simulation';
import { VEHICLES } from '../config/vehicles';
import type { GameState } from '../core/state';
import { isAirborne, isSliding } from '../entities/player';
import { laneToWorld, type Viewport } from '../world/projection';
import { animationFrame, drawBillboard, drawShadow, drawStanding } from './billboard';
import type { DrawList } from './draw-list';

/** Seconds the attack pose stays after a projectile attack. */
const ATTACK_POSE = 0.2;

/** Which animation fits the player right now (drawing only, never changes the state). */
export function playerAnimation(state: GameState): CharacterAnimation {
  const p = state.player;
  const { attack, pursuit } = state;
  if (pursuit.invulnerable > 0.7) return 'hit';
  if (attack.dash > 0) return 'dash';
  if (attack.cooldown > 0 && chainStats(attack.chain, attack.level).cooldown - attack.cooldown < ATTACK_POSE) return 'attack';
  if (isSliding(p)) return 'slide';
  if (isAirborne(p)) return 'jump';
  if (p.lane - p.x > 0.05) return 'laneRight';
  if (p.x - p.lane > 0.05) return 'laneLeft';
  return 'run';
}

export function characterFrame(animation: CharacterAnimation, time: number): number {
  const anim = CHARACTER_SHEET.animations[animation];
  return anim.frames[Math.floor(time * anim.fps) % anim.frames.length]!;
}

/** Sideways shake of a bump (edge or side hit), in world units. Drawing only. */
export function bumpOffset(state: GameState): number {
  const p = state.player;
  if (p.bump <= 0) return 0;
  const t = p.bump / SIDE_COLLISIONS.bumpTime;
  return p.bumpDir * SIDE_COLLISIONS.bumpShake * Math.sin(t * Math.PI);
}

/** The stolen vehicle, drawn instead of the runner. */
function drawVehicle(list: DrawList, view: Viewport, store: AssetStore, state: GameState, x: number): void {
  const sprite = VEHICLES[state.car.id].driveSprite;
  drawShadow(list, view, x, 0, 1.9, 0.5);
  // Flickers when the fuel is almost gone.
  const low = state.car.fuel / Math.max(0.001, state.car.maxFuel) < VEHICLES[state.car.id].lowFuel;
  const alpha = low && Math.floor(state.tick / 6) % 2 === 0 ? 0.6 : 1;
  drawBillboard(list, view, store, sprite, animationFrame(sprite, 'drive', state.tick * SIMULATION.step), x, 0, 0, alpha);
}

/** The composed character (all layers in one strip, see src/character/compose.ts), or the vehicle. */
export function drawPlayer(list: DrawList, view: Viewport, store: AssetStore, state: GameState): void {
  const p = state.player;
  const x = laneToWorld(p.x) + bumpOffset(state);
  if (state.car.active) {
    drawVehicle(list, view, store, state, x);
    return;
  }
  drawShadow(list, view, x, 0, PLAYER_SHAPE.width / (1 + p.y * 0.35), 0.45);
  // Run frames follow the distance so the steps match the speed.
  const frame = characterFrame(playerAnimation(state), state.distance * PLAYER_SHAPE.stepsPerUnit * 0.4);
  // Blinks while protected after a hit.
  const alpha = state.pursuit.invulnerable > 0 && Math.floor(state.tick / 5) % 2 === 0 ? 0.35 : 1;
  drawStanding(list, view, store.character, CHARACTER_SHEET.anchor, CHARACTER_SHEET.worldSize, frame, x, p.y, 0, alpha);
}
