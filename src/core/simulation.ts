import { attackProtects, triggerAttack, updateAttacks } from '../chains/attack';
import { BULLET, enemyDef } from '../config/enemies';
import { obstacleDef } from '../config/obstacles';
import { PURSUIT } from '../config/pursuit';
import { SIMULATION } from '../config/simulation';
import { findBulletHit, findEnemyHit, findObstacleHit } from '../entities/collision';
import { applyPlayerAction, updatePlayer } from '../entities/player';
import type { MoveAction } from '../input/actions';
import { updateEnemies } from '../world/enemies';
import { moveObstacles, updateTrack } from '../world/track';
import { isCaught, registerHit, updatePursuit } from './pursuit';
import { speedAt } from './speed';
import type { GameState } from './state';

export { speedAt };

/** Checks what the player touches. Each mistake brings the agents closer. */
function resolveHits(state: GameState): void {
  const { player, distance, pursuit } = state;
  if (pursuit.invulnerable > 0 || attackProtects(state)) return;
  const obstacle = findObstacleHit(player, state.obstacles, distance);
  if (obstacle) {
    obstacle.hit = true;
    registerHit(pursuit, obstacleDef(obstacle.kind).penalty, obstacleDef(obstacle.kind).sprite);
    return;
  }
  const enemy = findEnemyHit(player, state.enemies, distance);
  if (enemy) {
    enemy.hit = true;
    registerHit(pursuit, enemyDef(enemy.kind).contactPenalty, enemyDef(enemy.kind).sprite);
    return;
  }
  const bullet = findBulletHit(player, state.bullets, distance);
  if (bullet) {
    bullet.active = false;
    registerHit(pursuit, BULLET.penalty, BULLET.sprite);
  }
}

/** Advances the game by exactly one fixed step. Deterministic. Does nothing once the run is over. */
export function stepSimulation(state: GameState, actions: readonly MoveAction[]): void {
  if (state.over) return;
  const dt = SIMULATION.step;
  for (const action of actions) {
    if (action === 'attack') triggerAttack(state);
    else applyPlayerAction(state.player, action);
  }
  updatePlayer(state.player, dt);
  const stumble = state.pursuit.invulnerable > 0 && state.attack.dash <= 0 ? PURSUIT.stumbleSpeedFactor : 1;
  state.speed = speedAt(state.distance) * stumble + state.attack.dashBoost;
  state.distance += state.speed * dt;
  updateTrack(state.track, state.obstacles, state.enemies, state.distance);
  moveObstacles(state.obstacles, dt);
  updateEnemies(state.enemies, state.bullets, state.distance, dt);
  updateAttacks(state, dt);
  updatePursuit(state.pursuit, dt);
  resolveHits(state);
  if (isCaught(state.pursuit)) {
    state.over = true;
    state.endCause = 'caught';
  }
  state.tick += 1;
}
