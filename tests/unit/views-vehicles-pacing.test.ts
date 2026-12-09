import { describe, expect, it } from 'vitest';
import { CAMERA } from '../../src/config/camera';
import { LANES } from '../../src/config/lanes';
import { enemyDef } from '../../src/config/enemies';
import { obstacleDef, type ObstacleKind } from '../../src/config/obstacles';
import { PACING, type ControlKind } from '../../src/config/pacing';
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
  it('touching something that blocks while driving wrecks the car without a pursuit hit', () => {
    const s = road();
    put(s, 'parked', 0, -0.6);
    run(s, 0.2, ['left']);
    Object.assign(s.obstacles[1]!, { active: true, kind: 'roadblock', lane: 0, z: s.distance + 6, hit: false });
    run(s, 1);
    expect(s.car.active).toBe(false);
    expect(s.stats.wrecks).toBe(1);
    expect(s.pursuit.hits).toBe(0);
  });
  it('the car drives through what is jumped over or slid under (VEHICLES.car.smashes)', () => {
    const s = road();
    put(s, 'parked', 0, -0.6);
    run(s, 0.2, ['left']);
    Object.assign(s.obstacles[1]!, { active: true, kind: 'barrier', lane: 0, z: s.distance + 6, hit: false });
    Object.assign(s.obstacles[2]!, { active: true, kind: 'sign', lane: 0, z: s.distance + 14, hit: false });
    run(s, 1.5);
    const smash = VEHICLES.car.smashes as string[];
    if (smash.includes('jump') && smash.includes('slide')) {
      expect([s.car.active, s.stats.smashed, s.stats.wrecks, s.pursuit.hits]).toEqual([true, 2, 0, 0]);
    }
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
  /** Generates rows one by one and returns them with their time, their control kind and what is in each lane. */
  function rows(seed: number, count: number) {
    const track = createTrack(seed, true);
    const pool = createObstaclePool();
    const enemies = createEnemyPool();
    const out: { z: number; t: number; control: ControlKind | null; wall: boolean; rest: boolean; lanes: Map<number, string>; avoid: Map<number, string> }[] = [];
    let t = 0;
    let prevZ = track.nextZ;
    for (let i = 0; i < count; i += 1) {
      for (const o of pool) o.active = false;
      for (const e of enemies) e.active = false;
      const z = track.nextZ;
      t += (z - prevZ) / speedAt(prevZ);
      prevZ = z;
      const controls = track.controls;
      const walls = track.walls;
      const rests = track.rests;
      generateRow(track, pool, enemies, z);
      // Lanes blocked by something nothing gets past (a 'block' obstacle or a 'block' enemy).
      const lanes = new Map<number, string>();
      for (const o of pool) if (o.active && obstacleDef(o.kind).avoid === 'block') lanes.set(o.lane, o.kind);
      for (const e of enemies) if (e.active && enemyDef(e.kind).avoid === 'block') lanes.set(e.lane, e.kind);
      // How each occupied lane is passed: 'jump', 'slide' or 'block'.
      const avoid = new Map<number, string>();
      for (const o of pool) if (o.active) avoid.set(o.lane, obstacleDef(o.kind).avoid);
      for (const e of enemies) if (e.active) avoid.set(e.lane, enemyDef(e.kind).avoid);
      const control = track.controls > controls ? track.controlHistory.last : null;
      out.push({ z, t, control, wall: track.walls > walls, rest: track.rests > rests, lanes, avoid });
    }
    return out;
  }
  it(`asks for a reaction every ${PACING.forceMoveMax} s in intense phases, and a lane change at least every ${PACING.wallEvery} controls`, () => {
    if (!PACING.enabled) return; // pacing turned off in src/config/pacing.ts
    for (const seed of [1, 2, 3, 77]) {
      const list = rows(seed, 600);
      let previous: (typeof list)[number] | null = null;
      let previousWall: (typeof list)[number] | null = null;
      let sinceWall = 0;
      let walls = 0;
      for (const row of list) {
        if (!row.control) continue;
        if (previous) {
          const restBetween = list.some((r) => r.rest && r.t >= previous!.t && r.t < row.t);
          if (!restBetween) expect(row.t - previous.t).toBeLessThanOrEqual(PACING.forceMoveMax + 1e-6);
        }
        previous = row;
        if (!row.wall) {
          sinceWall += 1;
          if (PACING.wallEvery > 0 && PACING.controls.wall > 0) expect(sinceWall).toBeLessThan(PACING.wallEvery);
          continue;
        }
        sinceWall = 0;
        walls += 1;
        // Every lane but one is blocked by something nothing gets past, and the open lane changes.
        expect(row.lanes.size).toBe(LANES.count - 1);
        const open = [...Array(LANES.count).keys()].find((l) => !row.lanes.has(l))!;
        if (previousWall) {
          const previousOpen = [...Array(LANES.count).keys()].find((l) => !previousWall!.lanes.has(l))!;
          expect(open === previousOpen).toBe(false);
        }
        previousWall = row;
      }
      if (PACING.controls.wall > 0) expect(walls).toBeGreaterThan(20);
    }
  });
  it('varies the controls: walls, rows to jump, rows to slide, mixed rows (never twice the same in a row)', () => {
    if (!PACING.enabled) return;
    const seen = new Set<string>();
    let last: ControlKind | null = null;
    for (const row of rows(8, 800)) {
      if (!row.control) continue;
      seen.add(row.control);
      if (PACING.noRepeat && row.control !== 'wall' && last !== null) expect(row.control === last).toBe(false);
      last = row.control;
      const actions = [...Array(LANES.count).keys()].map((l) => row.avoid.get(l) ?? 'none');
      if (row.control === 'jumpRow') expect(actions.every((a) => a === 'jump')).toBe(true);
      if (row.control === 'slideRow') expect(actions.every((a) => a === 'slide')).toBe(true);
      if (row.control === 'mixed') {
        expect(actions.filter((a) => a === 'block').length).toBe(1);
        expect(actions.includes('jump') && actions.includes('slide')).toBe(true);
      }
    }
    for (const kind of Object.keys(PACING.controls) as ControlKind[]) if (PACING.controls[kind] > 0) expect(seen.has(kind)).toBe(true);
  });
  it('walls stay varied: blocking enemies, parked cars, and things to jump or slide in the open lane', () => {
    if (!PACING.enabled) return;
    const track = createTrack(4, true);
    const pool = createObstaclePool();
    const enemies = createEnemyPool();
    let enemyBlocks = 0, cars = 0, openThings = 0;
    for (let i = 0; i < 800; i += 1) {
      for (const o of pool) o.active = false;
      for (const e of enemies) e.active = false;
      const walls = track.walls;
      generateRow(track, pool, enemies, track.nextZ);
      if (track.walls === walls) continue;
      for (const e of enemies) if (e.active && enemyDef(e.kind).avoid === 'block') enemyBlocks += 1;
      for (const o of pool) if (o.active && o.kind === PACING.wallVehicleKind) cars += 1;
      for (const o of pool) if (o.active && obstacleDef(o.kind).avoid !== 'block') openThings += 1;
      for (const e of enemies) if (e.active && enemyDef(e.kind).avoid !== 'block') openThings += 1;
    }
    if (PACING.wallEnemyChance > 0) expect(enemyBlocks).toBeGreaterThan(0);
    if (PACING.wallVehicleChance > 0) expect(cars).toBeGreaterThan(0);
    if (PACING.wallOpenLaneChance > 0) expect(openThings).toBeGreaterThan(0);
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
