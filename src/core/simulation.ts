import { attackProtects, triggerAttack, updateAttacks } from '../chains/attack';
import { BULLET, enemyDef } from '../config/enemies';
import { obstacleDef } from '../config/obstacles';
import { PURSUIT } from '../config/pursuit';
import { SIDE_COLLISIONS } from '../config/side-collisions';
import { SIMULATION } from '../config/simulation';
import { findBulletHit, findEnemyHit, findObstacleHit } from '../entities/collision';
import { applyPlayerAction, startBump, updatePlayer } from '../entities/player';
import { bounceBack, isSideContact } from '../entities/side-collision';
import type { MoveAction } from '../input/actions';
import { startDriving, stopDriving, updateVehicle } from '../vehicles/drive';
import { updateEnemies } from '../world/enemies';
import { moveObstacles, updateTrack } from '../world/track';
import { isCaught, registerBump, registerHit, updatePursuit } from './pursuit';
import { speedAt } from './speed';
import type { GameState } from './state';

export { speedAt };

/** Touching something in `lane` from the side: bounce back with the side penalty. */
function sideHit(state: GameState, source: string): void {
  if (SIDE_COLLISIONS.bounceBack) bounceBack(state.player);
  startBump(state.player, -Math.sign(state.player.lane - state.player.x) || 1, SIDE_COLLISIONS.bumpTime);
  registerHit(state.pursuit, SIDE_COLLISIONS.sidePenalty, source);
  state.stats.sideHits += 1;
}

/** Checks what the player touches. Each mistake brings the agents closer. */
function resolveHits(state: GameState): void {
  const { player, distance, pursuit } = state;
  if (pursuit.invulnerable > 0 || attackProtects(state)) return;
  const obstacle = findObstacleHit(player, state.obstacles, distance);
  if (obstacle) {
    const def = obstacleDef(obstacle.kind);
    const side = isSideContact(player, obstacle.lane);
    if (state.car.active) {
      obstacle.hit = true;
      stopDriving(state, true);
    } else if (def.vehicle && side) {
      obstacle.active = false; // the player is now in it
      startDriving(state, def.vehicle);
    } else if (side) {
      sideHit(state, def.sprite);
    } else {
      obstacle.hit = true;
      registerHit(pursuit, def.penalty, def.sprite);
    }
    return;
  }
  const enemy = findEnemyHit(player, state.enemies, distance);
  if (enemy) {
    const def = enemyDef(enemy.kind);
    if (state.car.active) {
      enemy.hit = true;
      stopDriving(state, true);
    } else if (isSideContact(player, enemy.lane)) {
      sideHit(state, def.sprite);
    } else {
      enemy.hit = true;
      registerHit(pursuit, def.contactPenalty, def.sprite);
    }
    return;
  }
  const bullet = findBulletHit(player, state.bullets, distance);
  if (bullet) {
    bullet.active = false;
    if (state.car.active) stopDriving(state, true);
    else registerHit(pursuit, BULLET.penalty, BULLET.sprite);
  }
}

/** Applies one input. While driving, jump and slide do nothing. */
function applyAction(state: GameState, action: MoveAction): void {
  if (action === 'attack') {
    triggerAttack(state);
    return;
  }
  if (state.car.active && (action === 'jump' || action === 'slide')) return;
  if (applyPlayerAction(state.player, action) === 'edge') {
    startBump(state.player, action === 'left' ? -1 : 1, SIDE_COLLISIONS.bumpTime);
    state.stats.bumps += 1;
    const costs = state.track.enabled || SIDE_COLLISIONS.edgeCostsOnEmptyRoad;
    if (costs) registerBump(state.pursuit, SIDE_COLLISIONS.edgePenalty);
  }
}

/** Advances the game by exactly one fixed step. Deterministic. Does nothing once the run is over. */
export function stepSimulation(state: GameState, actions: readonly MoveAction[]): void {
  if (state.over) return;
  const dt = SIMULATION.step;
  for (const action of actions) applyAction(state, action);
  updatePlayer(state.player, dt);
  const stumble = state.pursuit.invulnerable > 0 && state.attack.dash <= 0 && !state.car.active ? PURSUIT.stumbleSpeedFactor : 1;
  state.speed = speedAt(state.distance) * stumble + state.attack.dashBoost + state.car.boost;
  state.distance += state.speed * dt;
  updateTrack(state.track, state.obstacles, state.enemies, state.distance);
  moveObstacles(state.obstacles, dt);
  updateEnemies(state.enemies, state.bullets, state.distance, dt);
  updateAttacks(state, dt);
  updateVehicle(state, dt);
  updatePursuit(state.pursuit, dt);
  resolveHits(state);
  if (isCaught(state.pursuit)) {
    state.over = true;
    state.endCause = 'caught';
  }
  state.tick += 1;
}
