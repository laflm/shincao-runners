import { MULTIPLAYER } from '../config/multiplayer';
import { applyPlayerAction, updatePlayer } from '../entities/player';
import type { MoveAction } from '../input/actions';
import { moveObstacles, updateTrack } from '../world/track';
import { leader, type RacePlayer, type RaceState } from './race';

/**
 * A caught runner becomes a System player: a black and red car (vehicle 'system') that appears
 * behind the leader and tries to hit him. It goes through obstacles and other players.
 */
export function becomeSystem(race: RaceState, p: RacePlayer): void {
  const s = p.state;
  p.role = 'system';
  p.cooldown = MULTIPLAYER.system.hitCooldown;
  const target = leader(race);
  if (target) s.distance = Math.max(0, target.state.distance - MULTIPLAYER.system.startBehind);
  Object.assign(s.car, { active: true, id: 'system', fuel: 0, maxFuel: 0, boost: 0 });
  Object.assign(s.player, { y: 0, vy: 0, slide: 0, slideQueued: false, jumpBuffer: 0 });
  s.pursuit.invulnerable = 0;
}

/**
 * Shared System: a caught runner waits with the System (it carries him: same place on the road, no hits)
 * until only one runner is left; then becomeSystem turns him into a System player.
 */
export function waitInSystem(race: RaceState, p: RacePlayer): void {
  const s = p.state;
  p.role = 'out';
  s.distance = race.system.distance;
  s.speed = race.system.speed;
  Object.assign(s.car, { active: true, id: 'system', fuel: 0, maxFuel: 0, boost: 0 });
  Object.assign(s.player, { y: 0, vy: 0, slide: 0, slideQueued: false, jumpBuffer: 0 });
  s.pursuit.gauge = 0;
}

/** A player out rides with the System: he can only steer, his road keeps going (drawn on his screen). */
export function stepWaiting(race: RaceState, p: RacePlayer, actions: readonly MoveAction[], dt: number): void {
  const s = p.state;
  for (const a of actions) if (a === 'left' || a === 'right') applyPlayerAction(s.player, a);
  updatePlayer(s.player, dt);
  s.speed = race.system.speed;
  s.distance = Math.max(s.distance, race.system.distance);
  updateTrack(s.track, s.obstacles, s.enemies, s.distance, s.pickups);
  moveObstacles(s.obstacles, dt);
  s.tick += 1;
}

/** Moves a System player: only left and right; faster than the leader while behind him. */
export function stepSystemCar(race: RaceState, p: RacePlayer, actions: readonly MoveAction[], dt: number): void {
  const s = p.state;
  for (const a of actions) if (a === 'left' || a === 'right') applyPlayerAction(s.player, a);
  updatePlayer(s.player, dt);
  const target = leader(race);
  const base = target ? target.state.speed : s.speed;
  const behind = target ? s.distance < target.state.distance : false;
  s.speed = Math.max(0, base + (behind ? MULTIPLAYER.system.speedBonus : -MULTIPLAYER.system.aheadSlow));
  s.distance += s.speed * dt;
  p.cooldown = Math.max(0, p.cooldown - dt);
  // Its own copy of the road keeps going (drawn on its screen), without collisions.
  updateTrack(s.track, s.obstacles, s.enemies, s.distance, s.pickups);
  moveObstacles(s.obstacles, dt);
  s.tick += 1;
}
