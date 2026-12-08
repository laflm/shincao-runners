import { CAMERA } from '../config/camera';
import { ENEMIES, enemyDef, type EnemyKind } from '../config/enemies';
import { LANES } from '../config/lanes';
import { OBSTACLES, obstacleDef, type ObstacleKind } from '../config/obstacles';
import { TRACK } from '../config/track';
import { nextRandom, type RngState } from '../core/rng';
import { speedAt } from '../core/speed';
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
}

const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];
const ENEMY_KINDS = Object.keys(ENEMIES) as EnemyKind[];

export function createTrack(seed: number, enabled: boolean): TrackState {
  // Different stream from the scenery so both can change independently.
  return { rng: (seed ^ 0x9e3779b9) >>> 0, enabled, nextZ: TRACK.safeStart, freeLane: LANES.start, rows: 0 };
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

/** One row: every lane except the free lane may get an obstacle. */
function generateRow(track: TrackState, pool: Obstacle[], enemies: Enemy[], distance: number): boolean {
  if (freeCount(pool) < LANES.count - 1 || freeCount(enemies) < LANES.count - 1) return false; // wait for recycling
  const z = track.nextZ;
  const d = difficultyAt(z);
  if (nextRandom(track) < TRACK.freeLaneShift) {
    const step = nextRandom(track) < 0.5 ? -1 : 1;
    track.freeLane = Math.min(LANES.count - 1, Math.max(0, track.freeLane + step));
  }
  let rowLength = 0;
  const fill = mix(TRACK.fillStart, TRACK.fillEnd, d);
  for (let lane = 0; lane < LANES.count; lane += 1) {
    if (lane === track.freeLane || nextRandom(track) >= fill) continue;
    const enemy = nextRandom(track) < mix(TRACK.enemyStart, TRACK.enemyEnd, d) ? pickEnemy(track, z) : null;
    if (enemy) {
      // Agents run towards the player: spawn them further away so that they reach
      // the player when the player reaches this row. Rows stay fair at any speed.
      const lead = (enemyDef(enemy).approachSpeed * Math.max(0, z - distance)) / speedAt(z);
      spawnEnemy(enemies, enemy, lane, z + lead);
      rowLength = Math.max(rowLength, enemyDef(enemy).length);
      continue;
    }
    const kind = pickKind(track, z);
    // Same rule for moving obstacles (cars driving at the player).
    const carLead = (obstacleDef(kind).approachSpeed * Math.max(0, z - distance)) / speedAt(z);
    spawn(pool, kind, lane, z + carLead);
    rowLength = Math.max(rowLength, obstacleDef(kind).length);
  }
  // The gap is measured in time so that it stays fair at any speed.
  track.nextZ = z + rowLength + speedAt(z) * mix(TRACK.rowGapStart, TRACK.rowGapEnd, d);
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
export function updateTrack(track: TrackState, pool: Obstacle[], enemies: Enemy[], distance: number): void {
  for (const o of pool) {
    if (o.active && o.z + obstacleDef(o.kind).length < distance - TRACK.recycleBehind) o.active = false;
  }
  if (!track.enabled) return;
  const limit = distance + CAMERA.farDepth + TRACK.aheadMargin;
  while (track.nextZ < limit && generateRow(track, pool, enemies, distance)) { /* keep filling */ }
}
