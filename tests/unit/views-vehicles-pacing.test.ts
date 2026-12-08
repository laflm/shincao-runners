import { describe, expect, it } from 'vitest';
import { CAMERA } from '../../src/config/camera';
import { LANES } from '../../src/config/lanes';
import { obstacleDef, type ObstacleKind } from '../../src/config/obstacles';
import { PACING } from '../../src/config/pacing';
import { PURSUIT } from '../../src/config/pursuit';
import { SIDE_COLLISIONS } from '../../src/config/side-collisions';
import { SIMULATION } from '../../src/config/simulation';
import { VEHICLES, vehicleStats } from '../../src/config/vehicles';
import { createStubStore } from '../../src/assets/store';
import { speedAt } from '../../src/core/speed';
import { stepSimulation } from '../../src/core/simulation';
import { createState, type GameState } from '../../src/core/state';
import { autopilot } from '../../src/dev/autopilot';
import type { MoveAction } from '../../src/input/actions';
import { DrawList } from '../../src/render/draw-list';
import { buildScene } from '../../src/render/scene';
import { createEnemyPool } from '../../src/world/enemies';
import { createCamera } from '../../src/world/projection';
import { createScenery } from '../../src/world/scenery';
import { createObstaclePool, createTrack, generateRow } from '../../src/world/track';

const dt = SIMULATION.step;
/** Road with hazards turned on but no generated rows (rows start far away). */
function road(): GameState {
  const s = createState(3);
  for (const o of s.obstacles) o.active = false;
  for (const e of s.enemies) e.active = false;
  s.track.nextZ = 1e9;
  return s;
}
const put = (s: GameState, kind: ObstacleKind, lane: number, ahead: number) => {
  Object.assign(s.obstacles[0]!, { active: true, kind, lane, z: s.distance + ahead, hit: false });
  return s.obstacles[0]!;
};
const run = (s: GameState, seconds: number, first: MoveAction[] = []) => {
  for (let i = 0; i < Math.round(seconds / dt); i += 1) stepSimulation(s, i === 0 ? first : []);
};

describe('side collisions', () => {
  it('moving left in the left lane bumps the side of the road', () => {
    const s = road();
    run(s, 0.4, ['left']);
    expect(s.player.lane).toBe(0);
    const before = s.pursuit.gauge;
    run(s, 0.05, ['left']);
    expect(s.stats.bumps).toBe(1);
    expect(s.player.lane).toBe(0);
    expect(s.pursuit.gauge).toBeCloseTo(before + SIDE_COLLISIONS.edgePenalty * PURSUIT.penaltyScale, 5);
    expect(s.player.bump).toBeGreaterThan(0);
    // Same on the right side.
    run(s, 0.6, ['right']);
    run(s, 0.4, ['right']);
    run(s, 0.05, ['right']);
    expect(s.stats.bumps).toBe(2);
    expect(s.player.lane).toBe(LANES.count - 1);
  });
  it('on the empty practice road an edge bump costs nothing', () => {
    const s = createState(3, { obstacles: false });
    run(s, 0.4, ['left']);
    const before = s.pursuit.gauge;
    run(s, 0.05, ['left']);
    expect(s.stats.bumps).toBe(1);
    expect(s.pursuit.gauge).toBe(before);
  });
  it('changing lane into the side of an obstacle bounces back with the side penalty', () => {
    const s = road();
    put(s, 'roadblock', 0, 0.5); // beside the player when the lane change reaches it
    const before = s.pursuit.gauge;
    run(s, 0.3, ['left']);
    expect(s.stats.sideHits).toBe(1);
    expect(s.player.lane).toBe(SIDE_COLLISIONS.bounceBack ? 1 : 0);
    expect(s.pursuit.hits).toBe(1);
    expect(s.pursuit.gauge).toBeCloseTo(before + SIDE_COLLISIONS.sidePenalty * PURSUIT.penaltyScale, 5);
    expect(s.obstacles[0]!.hit).toBe(false);
  });
  it('running into the front of an obstacle is still a normal hit', () => {
    const s = road();
    put(s, 'roadblock', 1, 2);
    const before = s.pursuit.gauge;
    run(s, 0.4);
    expect(s.stats.sideHits).toBe(0);
    expect(s.pursuit.gauge).toBeCloseTo(before + obstacleDef('roadblock').penalty * PURSUIT.penaltyScale, 5);
  });
});

describe('stolen cars', () => {
  it('touching the side of a parked car steals it: boost, wide view, fuel timer, then back on foot', () => {
    const s = road();
    put(s, 'parked', 0, -0.6);
    s.pursuit.gauge = 50;
    run(s, 0.2, ['left']);
    expect(s.car.active).toBe(true);
    expect(s.stats.steals).toBe(1);
    expect(s.obstacles[0]!.active).toBe(false);
    expect(s.pursuit.hits).toBe(0);
    expect(s.pursuit.gauge).toBeLessThanOrEqual(50 - VEHICLES.car.pushBackOnSteal + 0.01);
    expect(s.speed).toBeCloseTo(speedAt(s.distance - s.speed * dt) + vehicleStats('car', 1).speedBoost, 0);
    // Jump and slide do nothing while driving.
    run(s, 0.1, ['jump']);
    run(s, 0.1, ['slide']);
    expect(s.player.y).toBe(0);
    expect(s.player.slide).toBe(0);
    // The fuel gauge is the timer.
    const fuel = s.car.fuel;
    run(s, 1);
    expect(s.car.fuel).toBeCloseTo(fuel - 1, 1);
    let ticks = 0;
    while (s.car.active && ticks < 2000) { stepSimulation(s, []); ticks += 1; }
    expect(s.car.active).toBe(false);
    expect(ticks * dt).toBeLessThan(vehicleStats('car', 1).fuel);
    expect(s.pursuit.invulnerable).toBeGreaterThan(0);
  });
  it('running into the back of a parked car is a hit, not a steal', () => {
    const s = road();
    put(s, 'parked', 1, 2);
    run(s, 0.4);
    expect(s.car.active).toBe(false);
    expect(s.pursuit.hits).toBe(1);
  });
  it('touching anything while driving wrecks the car without a pursuit hit', () => {
    const s = road();
    put(s, 'parked', 0, -0.6);
    run(s, 0.2, ['left']);
    Object.assign(s.obstacles[1]!, { active: true, kind: 'barrier', lane: 0, z: s.distance + 6, hit: false });
    run(s, 1);
    expect(s.car.active).toBe(false);
    expect(s.stats.wrecks).toBe(1);
    expect(s.pursuit.hits).toBe(0);
  });
  it('vehicle levels give more fuel and more boost (shop from step 6)', () => {
    const one = vehicleStats('car', 1);
    const top = vehicleStats('car', VEHICLES.car.maxLevel);
    expect(top.fuel).toBeGreaterThan(one.fuel);
    expect(top.speedBoost).toBeGreaterThan(one.speedBoost);
    expect(vehicleStats('car', 99)).toEqual(top);
    const s = createState(1, { vehicleLevels: { car: 3 } });
    expect(s.car.levels.car).toBe(3);
  });
  it('the steal bot steals cars in real runs and still never gets hit', () => {
    let steals = 0;
    for (const seed of [4, 8, 15]) {
      const s = createState(seed);
      while (s.distance < 2500 && !s.over) {
        const a = autopilot(s, false, true);
        stepSimulation(s, a ? [a] : []);
      }
      expect(s.pursuit.hits === 0 ? 'ok' : `seed ${seed}: ${s.pursuit.lastHit} at ${Math.round(s.distance)}`).toBe('ok');
      steals += s.stats.steals;
    }
    expect(steals).toBeGreaterThan(0);
  });
});

describe('pacing', () => {
  /** Generates rows one by one and returns them with their time. */
  function rows(seed: number, count: number) {
    const track = createTrack(seed, true);
    const pool = createObstaclePool();
    const enemies = createEnemyPool();
    const out: { z: number; t: number; wall: boolean; rest: boolean; lanes: Map<number, ObstacleKind> }[] = [];
    let t = 0;
    let prevZ = track.nextZ;
    for (let i = 0; i < count; i += 1) {
      for (const o of pool) o.active = false;
      for (const e of enemies) e.active = false;
      const z = track.nextZ;
      t += (z - prevZ) / speedAt(prevZ);
      prevZ = z;
      const walls = track.walls;
      const rests = track.rests;
      generateRow(track, pool, enemies, z);
      const lanes = new Map<number, ObstacleKind>();
      for (const o of pool) if (o.active) lanes.set(o.lane, o.kind);
      out.push({ z, t, wall: track.walls > walls, rest: track.rests > rests, lanes });
    }
    return out;
  }
  it(`forces a lane change at least every ${PACING.forceMoveMax} s during intense phases`, () => {
    if (!PACING.enabled) return; // pacing turned off in src/config/pacing.ts
    for (const seed of [1, 2, 3, 77]) {
      const list = rows(seed, 600);
      let previous: (typeof list)[number] | null = null;
      let walls = 0;
      for (const row of list) {
        if (!row.wall) continue;
        walls += 1;
        // Every lane but one is blocked by an obstacle nothing gets past.
        expect(row.lanes.size).toBe(LANES.count - 1);
        for (const kind of row.lanes.values()) expect(obstacleDef(kind).avoid).toBe('block');
        const open = [...Array(LANES.count).keys()].find((l) => !row.lanes.has(l))!;
        if (previous) {
          const previousOpen = [...Array(LANES.count).keys()].find((l) => !previous!.lanes.has(l))!;
          expect(open === previousOpen).toBe(false);
          const restBetween = list.some((r) => r.rest && r.t >= previous!.t && r.t < row.t);
          if (!restBetween) expect(row.t - previous.t).toBeLessThanOrEqual(PACING.forceMoveMax + 1e-6);
        }
        previous = row;
      }
      expect(walls).toBeGreaterThan(50);
    }
  });
  it(`leaves at least ${PACING.restTime} s of empty road after every ${PACING.intenseTime} s of action`, () => {
    if (!PACING.enabled) return; // pacing turned off in src/config/pacing.ts
    const list = rows(5, 600);
    const restRows = list.map((r, i) => ({ r, i })).filter(({ r }) => r.rest);
    expect(restRows.length).toBeGreaterThan(10);
    let lastRestEnd = 0;
    for (const { r, i } of restRows) {
      const next = list[i + 1]!;
      expect(next.t - r.t).toBeGreaterThanOrEqual(PACING.restTime);
      // Intense phases last about intenseTime (one row more at most).
      expect(r.t - lastRestEnd).toBeLessThanOrEqual(PACING.intenseTime + 2);
      lastRestEnd = next.t;
    }
  });
});

describe('camera views', () => {
  it('switches to the wide view while driving and back after, following game time', () => {
    const s = road();
    const view = { width: 720, height: 1400, cameraX: 0, cam: createCamera() };
    const list = new DrawList();
    const store = createStubStore();
    const buildings = createScenery(3);
    buildScene(list, view, s, buildings, store);
    expect(view.cam.blend).toBe(0);
    put(s, 'parked', 0, -0.6);
    run(s, 0.2, ['left']);
    expect(s.car.active).toBe(true);
    buildScene(list, view, s, buildings, store);
    expect(view.cam.blend).toBeGreaterThan(0);
    expect(view.cam.blend).toBeLessThan(1);
    run(s, CAMERA.transitionTime);
    buildScene(list, view, s, buildings, store);
    expect(view.cam.blend).toBe(1);
    run(s, vehicleStats('car', 1).fuel + CAMERA.transitionTime);
    buildScene(list, view, s, buildings, store);
    expect(s.car.active).toBe(false);
    expect(view.cam.blend).toBe(0);
    for (let i = 0; i < list.length; i += 1) expect(list.shapes[i]!.p.every(Number.isFinite)).toBe(true);
  });
});
