import { CHAIN_SETTINGS, type ChainDef, type ChainId, type ChainStats } from '../../config/chains';
import { enemyDef } from '../../config/enemies';
import { obstacleDef } from '../../config/obstacles';
import { PURSUIT } from '../../config/pursuit';
import { pushBack } from '../../core/pursuit';
import type { GameState } from '../../core/state';
import type { AttackPower } from './types';

export interface PlayerShot {
  active: boolean;
  chain: ChainId;
  lane: number;
  z: number;
  /** Road distance where it was fired (its range is counted from there). */
  start: number;
  range: number;
  speed: number;
  power: number;
  destroys: boolean;
  breaksShield: boolean;
}

export const createShotPool = (): PlayerShot[] =>
  Array.from({ length: CHAIN_SETTINGS.shotPoolSize }, () => ({
    active: false, chain: CHAIN_SETTINGS.starter, lane: 0, z: 0, start: 0, range: 0, speed: 0, power: 0, destroys: false, breaksShield: false,
  }));

/** Hits the enemies and obstacles between the old and new position of a shot. */
function collide(state: GameState, shot: PlayerShot, from: number): void {
  const h = CHAIN_SETTINGS.projectileHeight;
  for (const e of state.enemies) {
    if (!e.active || e.hit || e.lane !== shot.lane) continue;
    const d = enemyDef(e.kind);
    if (e.z > shot.z || e.z + d.length < from) continue;
    shot.active = false;
    if (d.frontShield && !shot.breaksShield) return; // blocked by the shield
    e.hp -= shot.power;
    if (e.hp <= 0) {
      e.hit = true;
      e.defeated = true;
      state.stats.defeated += 1;
      pushBack(state.pursuit, PURSUIT.pushBackEnemyHit);
    }
    return;
  }
  for (const o of state.obstacles) {
    if (!o.active || o.hit || o.lane !== shot.lane) continue;
    const d = obstacleDef(o.kind);
    if (o.z > shot.z || o.z + d.length < from) continue;
    if (shot.destroys) {
      o.active = false;
      state.stats.destroyed += 1;
      shot.active = false;
      return;
    }
    // A normal shot flies over low obstacles and under signs; it stops on the rest.
    if (d.bottom <= h && d.top >= h) {
      shot.active = false;
      return;
    }
  }
}

export const projectilePower: AttackPower = {
  trigger(state: GameState, def: ChainDef, stats: ChainStats) {
    const shot = state.shots.find((s) => !s.active);
    if (!shot) return;
    Object.assign(shot, {
      active: true, chain: state.attack.chain, lane: Math.round(state.player.x), z: state.distance, start: state.distance,
      range: stats.range, speed: def.projectileSpeed, power: stats.power,
      destroys: def.destroysObstacles, breaksShield: def.breaksShield,
    });
    state.stats.attacks += 1;
  },
  update(state: GameState, dt: number) {
    for (const shot of state.shots) {
      if (!shot.active) continue;
      const from = shot.z;
      shot.z += (state.speed + shot.speed) * dt;
      collide(state, shot, from);
      // Range is measured ahead of the player, so it means the same at any speed.
      if (shot.active && shot.z - state.distance > shot.range) shot.active = false;
    }
  },
  protects() {
    return false;
  },
};
