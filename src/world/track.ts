import { maxFarDepth } from '../config/camera';
import { ENEMIES, enemyDef, type EnemyKind } from '../config/enemies';
import { LANES } from '../config/lanes';
import { OBSTACLES, obstacleDef, type ObstacleKind } from '../config/obstacles';
import { PACING, type ControlKind } from '../config/pacing';
import { TRACK } from '../config/track';
import { nextRandom, type RngState } from '../core/rng';
import { speedAt } from '../core/speed';
import { fillBandGap, throughTrails } from '../pickups/coin-patterns';
import { coinsOnObstacles, recyclePickups, type Pickup } from '../pickups/pickups';
import { createControlHistory, pickControl, type ControlHistory } from './controls';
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
  /** Lane guaranteed free at the last row (band 0; one entry per band in `freeLanes`). */
  freeLane: number;
  /** Free lane of each band (a band = LANES.band lanes; solo = one band). */
  freeLanes: number[];
  rows: number;
  /** End of the last row built (where its longest object ends). */
  prevRowEnd: number;
  /** Pacing (src/config/pacing.ts): seconds of intense action left before the next rest. */
  intenseLeft: number;
  /** Seconds from the current row to the deadline of the next control (wall, jump row, slide row, mixed row). */
  controlIn: number;
  /** Open lane of the last wall in each band (-1 = none yet): the next wall opens another lane. */
  lastWallLanes: number[];
  /** Controls built so far (all kinds) and walls among them. */
  controls: number;
  walls: number;
  /** Kind of the last control and controls since the last wall (src/world/controls.ts). */
  controlHistory: ControlHistory;
  rests: number;
  /** Separate random stream for coins and bonuses: they never change the obstacles. */
  loot: RngState;
}

const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];
const ENEMY_KINDS = Object.keys(ENEMIES) as EnemyKind[];

/** Number of bands of the road (solo: 1; multiplayer: one per player). */
export const bandCount = (): number => Math.max(1, Math.round(LANES.count / LANES.band));

export function createTrack(seed: number, enabled: boolean): TrackState {
  const bands = bandCount();
  const start = LANES.start % LANES.band;
  // Different stream from the scenery so both can change independently.
  return {
    rng: (seed ^ 0x9e3779b9) >>> 0, enabled, nextZ: TRACK.safeStart, freeLane: LANES.start, rows: 0, prevRowEnd: 0,
    freeLanes: Array.from({ length: bands }, (_, b) => b * LANES.band + start),
    intenseLeft: PACING.intenseTime, controlIn: PACING.forceMoveMax, lastWallLanes: Array.from({ length: bands }, () => -1),
    controls: 0, walls: 0, controlHistory: createControlHistory(), rests: 0,
    loot: { rng: (seed ^ 0x51ed270b) >>> 0 },
  };
}

/** Fixed pool: obstacles are reused, never created during a run. Bigger with more bands. */
export function createObstaclePool(bands = 1): Obstacle[] {
  return Array.from({ length: TRACK.poolSize * bands }, () => ({ active: false, kind: KINDS[0]!, lane: 0, z: 0, hit: false }));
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

/** Pick among the wall obstacles allowed at this distance (sometimes a parked car, see PACING.wallVehicleChance). */
function pickWallKind(track: TrackState, z: number): ObstacleKind {
  const car = PACING.wallVehicleKind;
  if (PACING.wallVehicleChance > 0 && z >= OBSTACLES[car].minDistance && nextRandom(track) < PACING.wallVehicleChance) return car;
  const allowed = PACING.wallKinds.filter((k) => z >= OBSTACLES[k].minDistance);
  const list = allowed.length > 0 ? allowed : PACING.wallKinds.slice(0, 1);
  return list[Math.floor(nextRandom(track) * list.length)] ?? list[0]!;
}

/** Wall: an enemy that blocks (avoid 'block') for a blocked lane, or null for a road block (PACING.wallEnemyChance). */
function pickWallEnemy(track: TrackState, z: number): EnemyKind | null {
  if (PACING.wallEnemyChance <= 0 || nextRandom(track) >= PACING.wallEnemyChance) return null;
  const kind = pickEnemy(track, z);
  return kind && ENEMIES[kind].avoid === 'block' ? kind : null;
}

/** Wall: something to jump over or slide under in the open lane, or null (PACING.wallOpenLaneChance). */
function pickOpenLaneThing(track: TrackState, z: number): { kind: ObstacleKind | EnemyKind; enemy: boolean } | null {
  if (PACING.wallOpenLaneChance <= 0 || nextRandom(track) >= PACING.wallOpenLaneChance) return null;
  if (nextRandom(track) < mix(TRACK.enemyStart, TRACK.enemyEnd, difficultyAt(z))) {
    const enemy = pickEnemy(track, z);
    if (enemy && ENEMIES[enemy].avoid !== 'block') return { kind: enemy, enemy: true };
  }
  const kind = pickKind(track, z);
  return OBSTACLES[kind].avoid !== 'block' && OBSTACLES[kind].approachSpeed === 0 ? { kind, enemy: false } : null;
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

/** Open lane of a wall in a band: next to the band's free lane (reachable), never the lane of its previous wall. */
function wallLane(track: TrackState, band: number): number {
  const first = band * LANES.band;
  const free = track.freeLanes[band]!;
  const options: number[] = [];
  for (const lane of [free - 1, free, free + 1]) {
    if (lane >= first && lane < first + LANES.band && lane < LANES.count && lane !== track.lastWallLanes[band]) options.push(lane);
  }
  return options[Math.floor(nextRandom(track) * options.length)] ?? free;
}

/** Ends of a band: first lane and the lane after the last one. */
const bandLanes = (band: number): [number, number] => [band * LANES.band, Math.min(LANES.count, (band + 1) * LANES.band)];

/** Something nothing gets past, for a wall or the blocked lane of a mixed row: road block, van, parked car or enemy. */
function placeBlocker(track: TrackState, pool: Obstacle[], enemies: Enemy[], lane: number, z: number, distance: number): number {
  const enemy = pickWallEnemy(track, z);
  return enemy ? place(pool, enemies, enemy, true, lane, z, distance) : place(pool, enemies, pickWallKind(track, z), false, lane, z, distance);
}

/** Something to jump over or slide under: an obstacle of PACING.jumpKinds / slideKinds, sometimes an enemy with that `avoid`. */
function placePassable(track: TrackState, pool: Obstacle[], enemies: Enemy[], avoid: 'jump' | 'slide', lane: number, z: number, distance: number): number {
  if (PACING.rowEnemyChance > 0 && nextRandom(track) < PACING.rowEnemyChance) {
    const options = ENEMY_KINDS.filter((k) => ENEMIES[k].avoid === avoid && z >= ENEMIES[k].minDistance);
    if (options.length > 0) return place(pool, enemies, options[Math.floor(nextRandom(track) * options.length)]!, true, lane, z, distance);
  }
  const list = avoid === 'jump' ? PACING.jumpKinds : PACING.slideKinds;
  const allowed = list.filter((k) => OBSTACLES[k].avoid === avoid && z >= OBSTACLES[k].minDistance);
  const fallback = KINDS.find((k) => OBSTACLES[k].avoid === avoid && OBSTACLES[k].approachSpeed === 0) ?? KINDS[0]!;
  const kind = allowed.length > 0 ? allowed[Math.floor(nextRandom(track) * allowed.length)]! : fallback;
  return place(pool, enemies, kind, false, lane, z, distance);
}

/**
 * Builds one control in a band and returns the row length.
 * - wall: every lane but one blocked (the open lane differs from the previous wall's);
 * - jumpRow / slideRow: every lane has something to jump over / slide under;
 * - mixed: one lane blocked, the others alternate jump and slide, in a random order.
 */
function buildControl(track: TrackState, pool: Obstacle[], enemies: Enemy[], control: ControlKind, band: number, z: number, distance: number): number {
  const [first, end] = bandLanes(band);
  let length = 0;
  if (control === 'wall') {
    const open = wallLane(track, band);
    track.freeLanes[band] = open;
    track.lastWallLanes[band] = open;
    for (let lane = first; lane < end; lane += 1) {
      if (lane === open) {
        const passable = pickOpenLaneThing(track, z);
        if (passable) length = Math.max(length, place(pool, enemies, passable.kind, passable.enemy, lane, z, distance));
      } else {
        length = Math.max(length, placeBlocker(track, pool, enemies, lane, z, distance));
      }
    }
    return length;
  }
  if (control === 'jumpRow' || control === 'slideRow') {
    const avoid = control === 'jumpRow' ? 'jump' : 'slide';
    for (let lane = first; lane < end; lane += 1) length = Math.max(length, placePassable(track, pool, enemies, avoid, lane, z, distance));
    return length;
  }
  // Mixed: one blocked lane, then jump / slide alternately (the starting action is random).
  const blocked = first + Math.floor(nextRandom(track) * (end - first));
  let jump = nextRandom(track) < 0.5;
  for (let lane = first; lane < end; lane += 1) {
    if (lane === blocked) {
      length = Math.max(length, placeBlocker(track, pool, enemies, lane, z, distance));
      continue;
    }
    length = Math.max(length, placePassable(track, pool, enemies, jump ? 'jump' : 'slide', lane, z, distance));
    jump = !jump;
  }
  // The free lane (coins, next normal row) must stay passable: move it next to the blocked lane if needed.
  if (track.freeLanes[band] === blocked) track.freeLanes[band] = blocked + 1 < end ? blocked + 1 : blocked - 1;
  return length;
}

/** Longest row length, used to know when the next row would come (seconds). */
const MAX_ROW_LENGTH = Math.max(...KINDS.map((k) => OBSTACLES[k].length), ...ENEMY_KINDS.map((k) => ENEMIES[k].length));

/**
 * One row, band by band (solo: one band of 3 lanes; a race: one band per player).
 * Normal row: every lane except the band's free lane may get an obstacle.
 * Control (pacing, src/world/controls.ts): a row the player must react to (wall, jump row, slide row, mixed row).
 */
export function generateRow(track: TrackState, pool: Obstacle[], enemies: Enemy[], distance: number, pickups: Pickup[] | null = null): boolean {
  if (freeCount(pool) < LANES.count - 1 || freeCount(enemies) < LANES.count - 1) return false; // wait for recycling
  const bands = track.freeLanes.length;
  const z = track.nextZ;
  const d = difficultyAt(z);
  const speed = speedAt(z);
  const gap = mix(TRACK.rowGapStart, TRACK.rowGapEnd, d);
  // A control when the next row would come after the control deadline.
  const control: ControlKind | null = PACING.enabled && track.controlIn < gap + MAX_ROW_LENGTH / speed ? pickControl(track, track.controlHistory) : null;
  let rowLength = 0;
  if (control) {
    for (let b = 0; b < bands; b += 1) rowLength = Math.max(rowLength, buildControl(track, pool, enemies, control, b, z, distance));
    track.controlIn = PACING.forceMoveMin + nextRandom(track) * (PACING.forceMoveMax - PACING.forceMoveMin);
    track.controls += 1;
    if (control === 'wall') track.walls += 1;
  } else {
    const fill = Math.min(1, mix(TRACK.fillStart, TRACK.fillEnd, d) + (PACING.enabled ? PACING.intenseFillBonus : 0));
    for (let b = 0; b < bands; b += 1) {
      const first = b * LANES.band;
      const last = Math.min(LANES.count, first + LANES.band) - 1;
      if (nextRandom(track) < TRACK.freeLaneShift) {
        const step = nextRandom(track) < 0.5 ? -1 : 1;
        track.freeLanes[b] = Math.min(last, Math.max(first, track.freeLanes[b]! + step));
      }
      for (let lane = first; lane <= last; lane += 1) {
        if (lane === track.freeLanes[b] || nextRandom(track) >= fill) continue;
        const enemy = nextRandom(track) < mix(TRACK.enemyStart, TRACK.enemyEnd, d) ? pickEnemy(track, z) : null;
        const kind = enemy ?? pickKind(track, z);
        rowLength = Math.max(rowLength, place(pool, enemies, kind, enemy !== null, lane, z, distance));
      }
    }
  }
  track.freeLane = track.freeLanes[0]!;
  // The gap is measured in time so that it stays fair at any speed.
  let next = z + rowLength + speed * gap;
  const elapsed = (next - z) / speed;
  track.controlIn -= elapsed;
  track.intenseLeft -= elapsed;
  if (PACING.enabled && track.intenseLeft <= 0) {
    // Rest: an empty stretch, then a new intense phase that starts with a full control delay.
    next += speed * PACING.restTime;
    track.intenseLeft = PACING.intenseTime;
    track.controlIn = PACING.forceMoveMax;
    track.rests += 1;
  }
  // Coins and bonuses go in the free lane of the empty stretch up to the next row,
  // and sometimes above what is jumped over / under what is slid under in this row.
  // A few obstacles get a trail running through them (coins before, above / under, after).
  if (pickups) {
    track.freeLanes.forEach((lane, b) => {
      const [first, end] = bandLanes(b);
      fillBandGap(track.loot, pickups, lane, first, end, z + rowLength, next, speed);
    });
    const spots = pool.filter((o) => o.active && o.z === z).map((o) => {
      const def = obstacleDef(o.kind);
      return { lane: o.lane, z: o.z, avoid: def.avoid, top: def.top, bottom: def.bottom, length: def.length };
    });
    const through = throughTrails(track.loot, pickups, spots, track.prevRowEnd, next, speed);
    coinsOnObstacles(track.loot, pickups, spots.filter((s) => !through.includes(s)));
  }
  track.prevRowEnd = z + rowLength;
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
  const limit = distance + maxFarDepth() + TRACK.aheadMargin;
  while (track.nextZ < limit && generateRow(track, pool, enemies, distance, pickups)) { /* keep filling */ }
}
