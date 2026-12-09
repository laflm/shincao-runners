import { describe, expect, it } from 'vitest';
import { LANES } from '../../src/config/lanes';
import { MULTIPLAYER } from '../../src/config/multiplayer';
import { obstacleDef } from '../../src/config/obstacles';
import { SIMULATION } from '../../src/config/simulation';
import { stepSimulation } from '../../src/core/simulation';
import { createState } from '../../src/core/state';
import { botActions } from '../../src/multiplayer/bots';
import { resolveContacts } from '../../src/multiplayer/contacts';
import { useSoloLanes } from '../../src/multiplayer/lanes';
import { createRace, position, stepRace, type RaceEntrant, type RaceState } from '../../src/multiplayer/race';
import { RaceSession, runRaceReplay } from '../../src/multiplayer/race-session';
import { computeRanking, raceReward } from '../../src/multiplayer/ranking';
import { becomeSystem } from '../../src/multiplayer/system-car';
import { gapForGauge, gaugeForGap, gaugeMarkers } from '../../src/multiplayer/shared-system';
import { PURSUIT } from '../../src/config/pursuit';
import { penalize } from '../../src/core/simulation';
import { VEHICLES } from '../../src/config/vehicles';
import { bandCount } from '../../src/world/track';

const bots = (n: number): RaceEntrant[] => Array.from({ length: n }, (_, i) => ({ name: `bot${i}`, human: false }));
const playOut = (race: RaceState, maxSeconds = 600) => {
  for (let i = 0; i < maxSeconds * 60 && !race.over; i += 1) stepRace(race, race.players.map((p) => botActions(race, p)));
};
/** A race with nothing on the road: players are placed by hand. */
function emptyRace(n: number): RaceState {
  const race = createRace(5, bots(n));
  for (const p of race.players) {
    p.state.track.enabled = false;
    for (const list of [p.state.obstacles, p.state.enemies, p.state.pickups]) for (const o of list) o.active = false;
  }
  return race;
}
const idle = (race: RaceState, ticks: number) => { for (let i = 0; i < ticks; i += 1) stepRace(race, race.players.map(() => [])); };
/** Catches a runner: shared System = puts him just behind the System; solo-style rules = fills his gauge. Then one step (unless step=false). */
const catchNow = (race: RaceState, p: RaceState['players'][number], step = true) => {
  if (MULTIPLAYER.rules.sharedSystem) { p.state.distance = race.system.distance - 0.5; p.setback = 0; } else { p.state.pursuit.gauge = 100; p.state.pursuit.calm = 0; }
  if (step) idle(race, 1);
};

describe('road of a race', () => {
  it('3 lanes per player: 2 = 6, 3 = 9, 4 = 12 (maximum); each player starts in the middle of his band', () => {
    for (const n of [2, 3, 4]) {
      const race = createRace(1, bots(n));
      const k = MULTIPLAYER.lanesPerPlayer;
      expect([LANES.count, bandCount()]).toEqual([k * n, n]);
      expect(race.players.map((p) => p.state.player.lane)).toEqual(Array.from({ length: n }, (_, i) => i * k + Math.floor(k / 2)));
    }
    createRace(1, bots(MULTIPLAYER.maxPlayers + 2));
    expect(LANES.count).toBe(MULTIPLAYER.lanesPerPlayer * MULTIPLAYER.maxPlayers); // never more than the maximum
    useSoloLanes();
    expect([LANES.count, createState(1).player.lane]).toEqual([3, 1]);
  });
  it('every player has the same course, and every band keeps a free lane in each row (walls included)', () => {
    const race = createRace(9, bots(4));
    const layout = (i: number) => race.players[i]!.state.obstacles.filter((o) => o.active).map((o) => `${o.kind}${o.lane}@${o.z.toFixed(2)}`).sort().join();
    expect(layout(0)).toBe(layout(3));
    const s = race.players[0]!.state;
    const rows = new Map<number, Set<number>>();
    for (let i = 0; i < 60 * 90; i += 1) {
      s.pursuit.gauge = 0;
      stepSimulation(s, []);
      for (const o of s.obstacles) if (o.active && obstacleDef(o.kind).approachSpeed === 0 && obstacleDef(o.kind).avoid === 'block') (rows.get(o.z) ?? rows.set(o.z, new Set()).get(o.z)!).add(o.lane);
    }
    expect(s.track.walls).toBeGreaterThan(3);
    for (const lanes of rows.values()) for (let b = 0; b < 4; b += 1) expect([0, 1, 2].some((k) => !lanes.has(b * 3 + k))).toBe(true);
    useSoloLanes();
  });
});

describe('race rules', () => {
  it('everyone runs at the race pace: no mistake = nobody overtakes', () => {
    if (!MULTIPLAYER.rules.paceByTime) return; // rule turned off in the configuration
    const race = emptyRace(3);
    idle(race, 600);
    const d = race.players.map((p) => p.state.distance);
    expect(Math.max(...d) - Math.min(...d)).toBeLessThan(1e-6);
    useSoloLanes();
  });
  it('a mistake slows a runner down: the others get ahead', () => {
    const race = emptyRace(2);
    idle(race, 60);
    race.players[0]!.state.pursuit.invulnerable = 0;
    Object.assign(race.players[0]!.state.obstacles[0]!, { active: true, kind: 'barrier', lane: 1, z: race.players[0]!.state.distance + 3, hit: false });
    idle(race, 120);
    expect(race.players[0]!.state.pursuit.hits).toBe(1);
    expect(race.players[1]!.state.distance - race.players[0]!.state.distance).toBeGreaterThan(1);
    useSoloLanes();
  });
  it('a stolen car is kept until the end: no fuel, a hit slows it down instead of wrecking it', () => {
    if (!MULTIPLAYER.rules.keepVehicle) return;
    const race = emptyRace(2);
    const s = race.players[0]!.state;
    Object.assign(s.obstacles[0]!, { active: true, kind: 'parked', lane: 0, z: s.distance + 0.8, hit: false });
    stepRace(race, [['left'], []]);
    idle(race, 60);
    expect(s.car.active).toBe(true);
    idle(race, 60 * 20);
    expect(s.car.active).toBe(true); // 20 s later, still driving
    Object.assign(s.obstacles[1]!, { active: true, kind: 'roadblock', lane: 0, z: s.distance + 3, hit: false });
    idle(race, 60);
    expect([s.car.active, s.pursuit.hits, s.stats.wrecks]).toEqual([true, 1, 0]);
    useSoloLanes();
  });
  it('side contact between two players: a hit for both', () => {
    const race = emptyRace(2);
    const [a, b] = race.players as [NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>];
    a.state.player.lane = 3; a.state.player.x = 3.4; // a is moving into lane 3, where b runs
    b.state.player.lane = 3; b.state.player.x = 3;
    resolveContacts(race);
    expect([a.state.pursuit.hits, b.state.pursuit.hits]).toEqual([1, 1]);
    useSoloLanes();
  });
  it('contact from behind: a hit for the player in front only, the one behind stays behind', () => {
    const race = emptyRace(2);
    const [a, b] = race.players as [NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>];
    for (const p of [a, b]) { p.state.player.lane = 4; p.state.player.x = 4; }
    a.state.distance = 100.5; // a is behind, running into b
    b.state.distance = 101;
    resolveContacts(race);
    expect([a.state.pursuit.hits, b.state.pursuit.hits]).toEqual([0, MULTIPLAYER.contacts.rearPenalty > 0 ? 1 : 0]);
    expect(a.state.distance).toBeLessThan(b.state.distance);
    useSoloLanes();
  });
  it('caught = out (waiting with the System) until ONE runner is left; then every player out becomes a System player; hitting the leader wins a place', () => {
    const race = emptyRace(3);
    const [a, b, c] = race.players as [NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>];
    idle(race, 300);
    catchNow(race, c);
    expect([c.role, race.caught]).toEqual([MULTIPLAYER.rules.sharedSystem ? 'out' : 'system', [2]]);
    if (!MULTIPLAYER.rules.sharedSystem) return;
    expect(race.lastStand).toBe(-1); // two runners left: no System player yet
    idle(race, 60);
    expect(c.role).toBe('out');
    catchNow(race, b);
    expect([b.role, c.role]).toEqual(['system', 'system']);
    expect(race.lastStand).toBeCloseTo(MULTIPLAYER.sharedSystem.lastStandTime, 1);
    expect(a.state.distance - c.state.distance).toBeCloseTo(MULTIPLAYER.system.startBehind, 0);
    // The System player drives faster than the leader and hits him.
    c.state.player.lane = c.state.player.x = a.state.player.lane;
    b.state.player.lane = b.state.player.x = (a.state.player.lane + 3) % 9;
    c.cooldown = 0;
    let gained = false;
    for (let i = 0; i < 60 * 10 && !gained && !race.over; i += 1) { idle(race, 1); gained = c.hitsOnLeader > 0; }
    expect(gained).toBe(true);
    expect(race.hits[0]!.by).toBe(2);
    expect(a.state.pursuit.hits).toBe(1);
    // System players go through obstacles and other runners.
    expect(c.state.pursuit.hits).toBe(0);
    useSoloLanes();
  });
  it('last runner not caught within lastStandTime: the race ends, he is first ("escaped")', () => {
    if (!MULTIPLAYER.rules.sharedSystem || MULTIPLAYER.sharedSystem.lastStandTime <= 0) return;
    const race = emptyRace(2);
    idle(race, 60);
    catchNow(race, race.players[1]!);
    expect(race.players[1]!.role).toBe('system');
    race.players[1]!.state.player.lane = race.players[1]!.state.player.x = (race.players[0]!.state.player.lane + 3) % 6; // never in his lane
    const ticks = Math.round(MULTIPLAYER.sharedSystem.lastStandTime / SIMULATION.step);
    idle(race, ticks - 2);
    expect(race.over).toBe(false);
    idle(race, 3);
    expect([race.over, race.timedOut, race.ranking, race.players[0]!.role]).toEqual([true, true, [0, 1], 'runner']);
    useSoloLanes();
  });
  it('ranking: last caught is first, then each hit on the leader moves its System player up one place', () => {
    const race = emptyRace(3);
    race.caught = [2, 0, 1];
    race.hits = [];
    expect(computeRanking(race)).toEqual([1, 0, 2]);
    race.hits = [{ by: 0, on: 1, tick: 5 }];
    expect(computeRanking(race)).toEqual([0, 1, 2]); // the 2nd became 1st
    race.hits = [{ by: 2, on: 1, tick: 5 }, { by: 2, on: 1, tick: 9 }];
    expect(computeRanking(race)).toEqual([2, 1, 0]);
    race.ranking = computeRanking(race);
    race.leaderBonus = 1;
    expect(raceReward(race, 2)).toEqual({ place: 1, placeCoins: MULTIPLAYER.placeRewards[0], bonus: 0 });
    expect(raceReward(race, 1)).toEqual({ place: 2, placeCoins: MULTIPLAYER.placeRewards[1], bonus: MULTIPLAYER.leaderCaughtBonus });
    useSoloLanes();
  });
  it('leader caught by the System itself (not by a System player) gets the bonus; race over when nobody runs', () => {
    const race = emptyRace(2);
    idle(race, 30);
    catchNow(race, race.players[1]!);
    catchNow(race, race.players[0]!);
    expect([race.over, race.leaderBonus, race.ranking]).toEqual([true, 0, [0, 1]]);
    expect(position(race, 0)).toBe(1);
    useSoloLanes();
  });
});

describe('one System for everybody (shared gauge)', () => {
  it('the same gauge for every runner: same distance = same gauge; the one behind is closer to the System', () => {
    if (!MULTIPLAYER.rules.sharedSystem) return;
    const race = emptyRace(3);
    idle(race, 120);
    const g = race.players.map((p) => p.state.pursuit.gauge);
    expect(Math.max(...g) - Math.min(...g)).toBeLessThan(1e-6);
    expect(g[0]).toBeCloseTo(gaugeForGap(race.players[0]!.state.distance - race.system.distance), 6);
    race.players[2]!.state.distance -= 10;
    idle(race, 1);
    expect(race.players[2]!.state.pursuit.gauge).toBeGreaterThan(race.players[0]!.state.pursuit.gauge);
    const pins = gaugeMarkers(race);
    expect(pins.map((m) => m.id)).toEqual([0, 1, 2]);
    expect(pins[2]!.gauge).toBe(race.players[2]!.state.pursuit.gauge);
    useSoloLanes();
  });
  it('starts as far as the solo gauge; no mistake = never closer (catch-up only after catchUpAfter, very slow)', () => {
    if (!MULTIPLAYER.rules.sharedSystem) return;
    const race = emptyRace(2);
    const start = gapForGauge(PURSUIT.start);
    const gap = () => race.players[0]!.state.distance - race.system.distance;
    expect(gap()).toBeCloseTo(start, 6);
    const before = Math.round((MULTIPLAYER.sharedSystem.catchUpAfter - 1) / SIMULATION.step);
    idle(race, before);
    expect(gap()).toBeCloseTo(start, 3); // same speed for everybody: a runner without mistakes keeps his distance
    idle(race, 60 * 30);
    if (MULTIPLAYER.sharedSystem.catchUp > 0) expect(gap()).toBeLessThan(start);
    expect(gap()).toBeGreaterThan(start * 0.5); // very slow
    useSoloLanes();
  });
  it('a hit slows the runner down: he loses ground to the System, the others do not', () => {
    if (!MULTIPLAYER.rules.sharedSystem) return;
    const race = emptyRace(2);
    idle(race, 60);
    penalize(race.players[0]!.state, 20, 'test');
    idle(race, 60 * 3);
    const [a, b] = race.players as [NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>];
    expect(a.state.pursuit.gauge).toBeGreaterThan(b.state.pursuit.gauge);
    expect(b.state.pursuit.gauge).toBeCloseTo(PURSUIT.start, 3);
    expect(a.state.speed).toBeGreaterThan(0); // never pushed backwards
    useSoloLanes();
  });
  it('the leader drives: the System stays on foot for carDelay s, then takes his car boost (a clean car keeps its distance)', () => {
    if (!MULTIPLAYER.rules.sharedSystem || !MULTIPLAYER.sharedSystem.followCarBoost) return;
    const race = emptyRace(2);
    const car = race.players[0]!;
    for (const p of race.players) Object.assign(p.state.car, { active: true, id: 'car', boost: 8 }); // both drive (a runner on foot would be caught)
    idle(race, Math.round((MULTIPLAYER.sharedSystem.carDelay - 0.5) / SIMULATION.step));
    expect(race.system.speed).toBeLessThan(car.state.speed - 7); // still on foot
    idle(race, 60);
    expect(race.system.speed).toBeCloseTo(car.state.speed, 6); // now driving too
    const gap = car.state.distance - race.system.distance;
    idle(race, 60 * 20);
    expect(car.state.distance - race.system.distance).toBeCloseTo(gap, 3);
    useSoloLanes();
  });
  it('driving through an obstacle slows the car to smashSlow for smashSlowTime s', () => {
    const race = emptyRace(2);
    const s = race.players[0]!.state;
    Object.assign(s.car, { active: true, id: 'car', boost: 8 });
    idle(race, 30);
    const full = s.speed;
    Object.assign(s.obstacles[0]!, { active: true, kind: 'barrier', lane: s.player.lane, z: s.distance + 0.5, hit: false });
    idle(race, 10);
    expect(s.stats.smashed).toBe(1);
    expect(s.speed).toBeCloseTo(full * VEHICLES.car.smashSlow, 1);
    idle(race, Math.round(VEHICLES.car.smashSlowTime / SIMULATION.step) + 5);
    expect(s.speed).toBeGreaterThan(full * 0.99);
    useSoloLanes();
  });
});

describe('full races with bots', () => {
  it('4 bots: they steal cars, make mistakes, get caught one by one, System players hunt the leader; the race ends', () => {
    const race = createRace(2026, bots(4));
    playOut(race);
    expect(race.over).toBe(true);
    expect(race.ranking!.slice().sort()).toEqual([0, 1, 2, 3]);
    // Everyone caught, or the last runner escaped the System players in time.
    expect(race.caught.length).toBe(race.timedOut ? 3 : 4);
    // With the default bots (few mistakes), the race lasts and the bots have time to steal cars.
    if (MULTIPLAYER.bots.freezePerSecond <= 0.15) {
      expect(race.players.some((p) => p.state.stats.steals > 0)).toBe(true);
      expect(race.tick * SIMULATION.step).toBeGreaterThan(20);
    }
    useSoloLanes();
  });
  it('a race with a human is replayed exactly from his inputs (bots decide the same way)', () => {
    const session = new RaceSession(77, [{ name: 'me', human: true }, ...bots(3)]);
    while (session.phase === 'countdown') session.update(0.1);
    const moves = ['left', 'jump', 'right', 'slide', 'attack'] as const;
    for (let i = 0; i < 60 * 40 && session.phase !== 'over'; i += 1) {
      if (i % 50 === 0) session.handle(moves[(i / 50) % moves.length]!);
      session.update(1 / 60);
    }
    const replayed = runRaceReplay(session.replay());
    expect(replayed.players.map((p) => [p.state.distance, p.role, p.state.pursuit.gauge])).toEqual(session.race.players.map((p) => [p.state.distance, p.role, p.state.pursuit.gauge]));
    useSoloLanes();
  });
  it('a caught human becomes a System player and still plays (left and right only)', () => {
    const session = new RaceSession(3, [{ name: 'me', human: true }, ...bots(1)]);
    while (session.phase === 'countdown') session.update(0.1);
    session.update(0.5);
    catchNow(session.race, session.player, false);
    session.update(1 / 30);
    expect(session.player.role).toBe('system');
    const lane = session.player.state.player.lane;
    session.handle(lane > 0 ? 'left' : 'right');
    session.handle('jump');
    session.update(1 / 30);
    expect(session.player.state.player.lane === lane).toBe(false);
    useSoloLanes();
  });
});

void becomeSystem;
