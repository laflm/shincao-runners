import { attackProtects, triggerAttack, updateAttacks } from '../chains/attack';
import { BULLET, enemyDef } from '../config/enemies';
import { obstacleDef } from '../config/obstacles';
import { PICKUP_SETTINGS } from '../config/pickups';
import { PURSUIT } from '../config/pursuit';
import { SIDE_COLLISIONS } from '../config/side-collisions';
import { SIMULATION } from '../config/simulation';
import { findBulletHit, findEnemyHit, findObstacleHit } from '../entities/collision';
import { applyPlayerAction, startBump, updatePlayer } from '../entities/player';
import { bounceBack, isSideContact } from '../entities/side-collision';
import type { MoveAction } from '../input/actions';
import { startDriving, stopDriving, updateVehicle } from '../vehicles/drive';
import { vehicleDef } from '../config/vehicles';
import { updateEnemies } from '../world/enemies';
import { moveObstacles, updateTrack } from '../world/track';
import { consumeShield, updateBonuses } from '../pickups/bonuses';
import { collectPickups } from '../pickups/collect';
import { limitTutorialGauge, updateTutorial } from '../run-flow/tutorial';
import { isCaught, registerBump, registerHit, updatePursuit } from './pursuit';
import { speedAt } from './speed';
import type { GameState } from './state';

export { speedAt };

/**
 * A mistake: the shield bonus absorbs it, otherwise the agents come closer and the runner stumbles.
 * Also used by multiplayer races for hits between players. Returns true if the hit counted.
 */
export function penalize(state: GameState, amount: number, source: string): boolean {
  if (consumeShield(state.bonuses)) {
    state.grace = PICKUP_SETTINGS.shieldGrace; // no new hit for a moment, no stumble
    return false;
  }
  return registerHit(state.pursuit, amount, source);
}

/** While driving, a hit wrecks the car (solo) or slows it (race rule keepVehicle), unless the shield absorbs it. */
function crash(state: GameState, amount: number, source: string): void {
  if (state.rules.keepVehicle) {
    penalize(state, amount, source);
    return;
  }
  if (consumeShield(state.bonuses)) {
    state.grace = PICKUP_SETTINGS.shieldGrace; // no new hit for a moment, no stumble
    return;
  }
  stopDriving(state, true);
}

/** Touching something in `lane` from the side: bounce back with the side penalty. */
function sideHit(state: GameState, source: string): void {
  if (SIDE_COLLISIONS.bounceBack) bounceBack(state.player);
  startBump(state.player, -Math.sign(state.player.lane - state.player.x) || 1, SIDE_COLLISIONS.bumpTime);
  penalize(state, SIDE_COLLISIONS.sidePenalty, source);
  state.stats.sideHits += 1;
}

/** True when the vehicle being driven goes through things passed this way (VEHICLES.*.smashes). */
function smashes(state: GameState, avoid: string): boolean {
  return (vehicleDef(state.car.id).smashes as string[]).includes(avoid);
}

/** Driving through something: counted, and the vehicle slows down for a moment (VEHICLES.*.smashSlow). */
function smashed(state: GameState): void {
  state.stats.smashed += 1;
  // Only in a race with a shared System: there, losing speed is what brings the System closer (solo: no slow-down).
  if (state.rules.sharedSystem) state.smashSlow = vehicleDef(state.car.id).smashSlowTime;
}

/** Checks what the player touches. Each mistake brings the agents closer. */
function resolveHits(state: GameState): void {
  const { player, distance, pursuit } = state;
  if (pursuit.invulnerable > 0 || state.grace > 0 || attackProtects(state)) return;
  const obstacle = findObstacleHit(player, state.obstacles, distance);
  if (obstacle) {
    const def = obstacleDef(obstacle.kind);
    const side = isSideContact(player, obstacle.lane);
    if (state.car.active && smashes(state, def.avoid)) {
      obstacle.active = false; // driven through
      smashed(state);
    } else if (state.car.active) {
      obstacle.hit = true;
      crash(state, def.penalty, def.sprite);
    } else if (def.vehicle && side) {
      obstacle.active = false; // the player is now in it
      startDriving(state, def.vehicle);
    } else if (side) {
      sideHit(state, def.sprite);
    } else {
      obstacle.hit = true;
      penalize(state, def.penalty, def.sprite);
    }
    return;
  }
  const enemy = findEnemyHit(player, state.enemies, distance);
  if (enemy) {
    const def = enemyDef(enemy.kind);
    if (state.car.active && smashes(state, def.avoid)) {
      enemy.active = false; // driven through (e.g. a drone)
      smashed(state);
    } else if (state.car.active) {
      enemy.hit = true;
      crash(state, def.contactPenalty, def.sprite);
    } else if (isSideContact(player, enemy.lane)) {
      sideHit(state, def.sprite);
    } else {
      enemy.hit = true;
      penalize(state, def.contactPenalty, def.sprite);
    }
    return;
  }
  const bullet = findBulletHit(player, state.bullets, distance);
  if (bullet) {
    bullet.active = false;
    if (state.car.active) crash(state, BULLET.penalty, BULLET.sprite);
    else penalize(state, BULLET.penalty, BULLET.sprite);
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
  const slowed = !state.car.active || state.rules.keepVehicle;
  const stumble = state.pursuit.invulnerable > 0 && state.attack.dash <= 0 && slowed ? PURSUIT.stumbleSpeedFactor : 1;
  const smash = state.smashSlow > 0 && state.car.active ? vehicleDef(state.car.id).smashSlow : 1;
  state.smashSlow = Math.max(0, state.smashSlow - dt);
  state.speed = (speedAt(state.rules.paceByTime ? state.pace : state.distance) * stumble + state.attack.dashBoost + state.car.boost) * smash;
  state.distance += state.speed * dt;
  state.pace += speedAt(state.pace) * dt;
  updateTrack(state.track, state.obstacles, state.enemies, state.distance, state.pickups);
  updateTutorial(state);
  moveObstacles(state.obstacles, dt);
  updateEnemies(state.enemies, state.bullets, state.distance, dt);
  updateAttacks(state, dt);
  updateVehicle(state, dt);
  updatePursuit(state.pursuit, dt);
  updateBonuses(state.bonuses, dt);
  state.grace = Math.max(0, state.grace - dt);
  resolveHits(state);
  limitTutorialGauge(state);
  collectPickups(state);
  // Shared System (race): the race decides who is caught, from the distance to the System.
  if (!state.rules.sharedSystem && isCaught(state.pursuit)) {
    state.over = true;
    state.endCause = 'caught';
  }
  state.tick += 1;
}
