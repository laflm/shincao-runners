import { BULLET, enemyDef } from '../config/enemies';
import { LANES } from '../config/lanes';
import { obstacleDef } from '../config/obstacles';
import { PLAYER_HITBOX, PLAYER_SHAPE } from '../config/player';
import { laneToWorld } from '../world/projection';
import type { Bullet, Enemy } from '../world/enemies';
import type { Obstacle } from '../world/track';
import { isSliding, type PlayerState } from './player';

/** Does the player's box touch a box in `lane`, starting at road distance `z`? */
export function touches(player: PlayerState, distance: number, lane: number, z: number,
  length: number, width: number, bottom: number, top: number): boolean {
  const h = PLAYER_HITBOX;
  const rel = z - distance;
  if (rel >= h.halfDepth || rel + length <= -h.halfDepth) return false;
  const reach = h.halfWidth + (width * LANES.width) / 2 - h.sideForgiveness;
  if (Math.abs(laneToWorld(player.x) - laneToWorld(lane)) >= reach) return false;
  const pBottom = player.y + h.verticalForgiveness;
  const pTop = player.y + (isSliding(player) ? PLAYER_SHAPE.slideHeight : PLAYER_SHAPE.height) - h.verticalForgiveness;
  return pTop > bottom && pBottom < top;
}

export function findObstacleHit(player: PlayerState, obstacles: readonly Obstacle[], distance: number): Obstacle | null {
  for (const o of obstacles) {
    if (!o.active || o.hit) continue;
    const d = obstacleDef(o.kind);
    if (touches(player, distance, o.lane, o.z, d.length, d.width, d.bottom, d.top)) return o;
  }
  return null;
}

export function findEnemyHit(player: PlayerState, enemies: readonly Enemy[], distance: number): Enemy | null {
  for (const e of enemies) {
    if (!e.active || e.hit) continue;
    const d = enemyDef(e.kind);
    if (touches(player, distance, e.lane, e.z, d.length, d.width, d.bottom, d.top)) return e;
  }
  return null;
}

export function findBulletHit(player: PlayerState, bullets: readonly Bullet[], distance: number): Bullet | null {
  for (const b of bullets) {
    if (b.active && touches(player, distance, b.lane, b.z, BULLET.length, BULLET.width, BULLET.bottom, BULLET.top)) return b;
  }
  return null;
}
