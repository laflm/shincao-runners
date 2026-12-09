import { MAX_FAR_DEPTH } from '../config/camera';
import { ENEMIES, enemyDef, type EnemyKind } from '../config/enemies';
import { LANES } from '../config/lanes';
import { OBSTACLES, obstacleDef, type ObstacleKind } from '../config/obstacles';
import { PACING } from '../config/pacing';
import { TRACK } from '../config/track';
import { nextRandom, type RngState } from '../core/rng';
import { speedAt } from '../core/speed';
import { fillGap, recyclePickups, type Pickup } from '../pickups/pickups';
import { freeCount, spawnEnemy, type Enemy } from './enemies';

export interface Obstacle {
  active: boolean;
  kind: ObstacleKind;
  lane: number;
  /** Distance along the road of the obstacle's near edge. */
  z: number;
  /** Already hit by the player (counted once). */
  hit: boolean;
}

export interface TrackState extends RngState {
  enabled: boolean;
  /** Where the next row of obstacles goes. */
  nextZ: number;
  /** Lane guaranteed free at the last row. */
  freeLane: number;
  rows: number;
  /** Pacing (src/config/pacing.ts): seconds of intense action left before the next rest. */
  intenseLeft: number;
  /** Seconds from the current row to the deadline of the next wall (forced lane change). */
  wallIn: number;
  /** Open lane of the last wall (-1 = none yet): the next wall opens another lane. */
  lastWallLane: number;
  walls: number;
  rests: number;
  /** Separate random stream for coins and bonuses: they never change the obstacles. */
  loot: RngState;
}

const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];
const ENEMY_KINDS = Object.keys(ENEMIES) as EnemyKind[];

export function createTrack(seed: number, enabled: boolean): TrackState {
  // Different stream from the scenery so both can change independently.
  return {
    rng: (seed ^ 0x9e3779b9) >>> 0, enabled, nextZ: TRACK.safeStart, freeLane: LANES.start, rows: 0,
    intenseLeft: PACING.intenseTime, wallIn: PACING.forceMoveMax, lastWallLane: -1, walls: 0, rests: 0,
    loot: { rng: (seed ^ 0x51ed270b) >>> 0 },
  };
}

/** Fixed pool: obstacles are reused, never created during a run. */
export function createObstaclePool(): Obstacle[] {
  return Array.from({ length: TRACK.poolSize }, () => ({ active: false, kind: KINDS[0]!, lane: 0, z: 0, hit: false }));
}

/** 0 at the safe start, 1 after the ramp distance. */
export function difficultyAt(z: number): number {
  return Math.min(1, Math.max(0, (z - TRACK.safeStart) / TRACK.rampDistance));
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function pickKind(track: TrackState, z: number): ObstacleKind {
  let total = 0;
  for (const kind of KINDS) if (z >= OBSTACLES[kind].minDistance) total += OBSTACLES[kind].weight;
  let roll = nextRandom(track) * total;
  for (const kind of KINDS) {
    if (z < OBSTACLES[kind].minDistance) continue;
    roll -= OBSTACLES[kind].weight;
    if (roll < 0) return kind;
  }
  return KINDS[0]!;
}

/** Weighted pick among enemies allowed at this distance, or null if none is. */
function pickEnemy(track: TrackState, z: number): EnemyKind | null {
  let total = 0;
  for (const kind of ENEMY_KINDS) if (z >= ENEMIES[kind].minDistance) total += ENEMIES[kind].weight;
  if (total <= 0) return null;
  let roll = nextRandom(track) * total;
  for (const kind of ENEMY_KINDS) {
    if (z < ENEMIES[kind].minDistance) continue;
    roll -= ENEMIES[kind].weight;
    if (roll < 0) return kind;
  }
  return null;
}

function spawn(pool: Obstacle[], kind: ObstacleKind, lane: number, z: number): void {
  for (const o of pool) {
    if (o.active) continue;
    o.active = true;
    o.kind = kind;
    o.lane = lane;
    o.z = z;
    o.hit = false;
    return;
  }
}

/** Weighted pick among the wall obstacles allowed at this distance. */
function pickWallKind(track: TrackState, z: number): ObstacleKind {
  const allowed = PACING.wallKinds.filter((k) => z >= OBSTACLES[k].minDistance);
  const list = allowed.length > 0 ? allowed : PACING.wallKinds.slice(0, 1);
  return list[Math.floor(nextRandom(track) * list.length)] ?? list[0]!;
}

/** Puts an obstacle or an enemy in a lane. Moving things spawn further so they arrive with the row. */
function place(pool: Obstacle[], enemies: Enemy[], kind: ObstacleKind | EnemyKind, isEnemy: boolean,
  lane: number, z: number, distance: number): number {
  if (isEnemy) {
    const def = enemyDef(kind as EnemyKind);
    // Agents run towards the player: spawn them further away so that they reach
    // the player when the player reaches this row. Rows stay fair at any speed.
    spawnEnemy(enemies, kind as EnemyKind, lane, z + (def.approachSpeed * Math.max(0, z - distance)) / speedAt(z));
    return def.length;
  }
  const def = obstacleDef(kind as ObstacleKind);
  spawn(pool, kind as ObstacleKind, lane, z + (def.approachSpeed * Math.max(0, z - distance)) / speedAt(z));
  return def.length;
}

/** Open lane of a wall: next to the current free lane (reachable) and never the lane of the previous wall. */
function wallLane(track: TrackState): number {
  const options: number[] = [];
  for (const lane of [track.freeLane - 1, track.freeLane, track.freeLane + 1]) {
    if (lane >= 0 && lane < LANES.count && lane !== track.lastWallLane) options.push(lane);
  }
  return options[Math.floor(nextRandom(track) * options.length)] ?? track.freeLane;
}

/** Longest row length, used to know when the next row would come (seconds). */
const MAX_ROW_LENGTH = Math.max(...KINDS.map((k) => OBSTACLES[k].length), ...ENEMY_KINDS.map((k) => ENEMIES[k].length));

/**
 * One row. Normal row: every lane except the free lane may get an obstacle.
 * Wall (pacing): every lane except one is blocked, so the player has to change lane.
 */
export function generateRow(track: TrackState, pool: Obstacle[], enemies: Enemy[], distance: number, pickups: Pickup[] | null = null): boolean {
  if (freeCount(pool) < LANES.count - 1 || freeCount(enemies) < LANES.count - 1) return false; // wait for recycling
  const z = track.nextZ;
  const d = difficultyAt(z);
  const speed = speedAt(z);
  const gap = mix(TRACK.rowGapStart, TRACK.rowGapEnd, d);
  // A wall when the next row would come after the wall deadline.
  const wall = PACING.enabled && track.wallIn < gap + MAX_ROW_LENGTH / speed;
  let rowLength = 0;
  if (wall) {
    track.freeLane = wallLane(track);
    track.lastWallLane = track.freeLane;
    for (let lane = 0; lane < LANES.count; lane += 1) {
      if (lane !== track.freeLane) rowLength = Math.max(rowLength, place(pool, enemies, pickWallKind(track, z), false, lane, z, distance));
    }
    track.wallIn = PACING.forceMoveMin + nextRandom(track) * (PACING.forceMoveMax - PACING.forceMoveMin);
    track.walls += 1;
  } else {
    if (nextRandom(track) < TRACK.freeLaneShift) {
      const step = nextRandom(track) < 0.5 ? -1 : 1;
      track.freeLane = Math.min(LANES.count - 1, Math.max(0, track.freeLane + step));
    }
    const fill = Math.min(1, mix(TRACK.fillStart, TRACK.fillEnd, d) + (PACING.enabled ? PACING.intenseFillBonus : 0));
    for (let lane = 0; lane < LANES.count; lane += 1) {
      if (lane === track.freeLane || nextRandom(track) >= fill) continue;
      const enemy = nextRandom(track) < mix(TRACK.enemyStart, TRACK.enemyEnd, d) ? pickEnemy(track, z) : null;
      const kind = enemy ?? pickKind(track, z);
      rowLength = Math.max(rowLength, place(pool, enemies, kind, enemy !== null, lane, z, distance));
    }
  }
  // The gap is measured in time so that it stays fair at any speed.
  let next = z + rowLength + speed * gap;
  const elapsed = (next - z) / speed;
  track.wallIn -= elapsed;
  track.intenseLeft -= elapsed;
  if (PACING.enabled && track.intenseLeft <= 0) {
    // Rest: an empty stretch, then a new intense phase that starts with a full wall delay.
    next += speed * PACING.restTime;
    track.intenseLeft = PACING.intenseTime;
    track.wallIn = PACING.forceMoveMax;
    track.rests += 1;
  }
  // Coins and bonuses go in the free lane of the empty stretch up to the next row.
  if (pickups) fillGap(track.loot, pickups, track.freeLane, z + rowLength, next);
  track.nextZ = next;
  track.rows += 1;
  return true;
}

/** Moves the obstacles that drive towards the player (cars). */
export function moveObstacles(pool: Obstacle[], dt: number): void {
  for (const o of pool) {
    const speed = obstacleDef(o.kind).approachSpeed;
    if (o.active && speed > 0 && !o.hit) o.z -= speed * dt;
  }
}

/** Recycles obstacles left behind and generates rows ahead. Deterministic. */
export function updateTrack(track: TrackState, pool: Obstacle[], enemies: Enemy[], distance: number, pickups: Pickup[] | null = null): void {
  for (const o of pool) {
    if (o.active && o.z + obstacleDef(o.kind).length < distance - TRACK.recycleBehind) o.active = false;
  }
  if (pickups) recyclePickups(pickups, distance, TRACK.recycleBehind);
  if (!track.enabled) return;
  const limit = distance + MAX_FAR_DEPTH + TRACK.aheadMargin;
  while (track.nextZ < limit && generateRow(track, pool, enemies, distance, pickups)) { /* keep filling */ }
}
