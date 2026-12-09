import { BULLET, ENEMIES, enemyDef, type EnemyKind } from '../config/enemies';
import { TRACK } from '../config/track';

export interface Enemy {
  active: boolean;
  kind: EnemyKind;
  lane: number;
  /** Distance along the road of its near edge. */
  z: number;
  hp: number;
  /** Seconds until the next shot. */
  cooldown: number;
  /** Already touched the player or knocked out (passes through, drawn faded). */
  hit: boolean;
  /** Knocked out by a chain attack. */
  defeated: boolean;
}

export interface Bullet {
  active: boolean;
  lane: number;
  z: number;
}

const FIRST = Object.keys(ENEMIES)[0] as EnemyKind;

export const createEnemyPool = (bands = 1): Enemy[] =>
  Array.from({ length: TRACK.enemyPoolSize * bands }, () => ({ active: false, kind: FIRST, lane: 0, z: 0, hp: 0, cooldown: 0, hit: false, defeated: false }));

export const createBulletPool = (bands = 1): Bullet[] =>
  Array.from({ length: TRACK.bulletPoolSize * bands }, () => ({ active: false, lane: 0, z: 0 }));

export function freeCount(pool: ReadonlyArray<{ active: boolean }>): number {
  let n = 0;
  for (const item of pool) if (!item.active) n += 1;
  return n;
}

export function spawnEnemy(pool: Enemy[], kind: EnemyKind, lane: number, z: number): void {
  for (const e of pool) {
    if (e.active) continue;
    const def = enemyDef(kind);
    Object.assign(e, { active: true, kind, lane, z, hp: def.hp, cooldown: 0.3, hit: false, defeated: false });
    return;
  }
}

function fire(bullets: Bullet[], lane: number, z: number): void {
  for (const b of bullets) {
    if (b.active) continue;
    b.active = true;
    b.lane = lane;
    b.z = z;
    return;
  }
}

/** Moves agents and shots, makes gunners fire, recycles what is behind. Deterministic. */
export function updateEnemies(enemies: Enemy[], bullets: Bullet[], distance: number, dt: number): void {
  for (const e of enemies) {
    if (!e.active) continue;
    const def = enemyDef(e.kind);
    if (!e.hit) e.z -= def.approachSpeed * dt;
    const rel = e.z - distance;
    if (rel + def.length < -TRACK.recycleBehind) {
      e.active = false;
      continue;
    }
    if (def.fireInterval > 0 && !e.hit && rel > def.fireMin && rel < def.fireRange) {
      e.cooldown -= dt;
      if (e.cooldown <= 0) {
        fire(bullets, e.lane, e.z - 0.4);
        e.cooldown = def.fireInterval;
      }
    }
  }
  for (const b of bullets) {
    if (!b.active) continue;
    b.z -= BULLET.speed * dt;
    if (b.z + BULLET.length < distance - TRACK.recycleBehind) b.active = false;
  }
}
