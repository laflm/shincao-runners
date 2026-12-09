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
import { createRace, leader, position, stepRace, type RaceEntrant, type RaceState } from '../../src/multiplayer/race';
import { RaceSession, runRaceReplay } from '../../src/multiplayer/race-session';
import { computeRanking, raceReward } from '../../src/multiplayer/ranking';
import { becomeSystem } from '../../src/multiplayer/system-car';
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
  it('caught = out, becomes a System player behind the leader; hitting the leader wins a place', () => {
    const race = emptyRace(3);
    const [a, b, c] = race.players as [NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>, NonNullable<RaceState['players'][0]>];
    idle(race, 300);
    c.state.pursuit.gauge = 100; // c is caught
    c.state.pursuit.calm = 0;
    idle(race, 1);
    expect([c.role, c.state.car.id, race.caught]).toEqual(['system', 'system', [2]]);
    expect(leader(race)!.state.distance - c.state.distance).toBeCloseTo(MULTIPLAYER.system.startBehind, 0);
    // The System player drives faster than the leader and hits him.
    const first = leader(race)!;
    c.state.player.lane = c.state.player.x = first.state.player.lane;
    c.cooldown = 0;
    let gained = false;
    for (let i = 0; i < 60 * 20 && !gained; i += 1) { idle(race, 1); gained = c.hitsOnLeader > 0; }
    expect(gained).toBe(true);
    expect(race.hits[0]!.by).toBe(2);
    expect(first.state.pursuit.hits).toBe(1);
    // System players go through obstacles and other runners.
    expect(c.state.pursuit.hits).toBe(0);
    expect(a.role === 'runner' && b.role === 'runner').toBe(true);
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
    race.players[1]!.state.pursuit.gauge = 100;
    idle(race, 1);
    race.players[0]!.state.pursuit.gauge = 100;
    idle(race, 1);
    expect([race.over, race.leaderBonus, race.ranking]).toEqual([true, 0, [0, 1]]);
    expect(position(race, 0)).toBe(1);
    useSoloLanes();
  });
});

describe('full races with bots', () => {
  it('4 bots: they steal cars, make mistakes, get caught one by one, System players hunt the leader; the race ends', () => {
    const race = createRace(2026, bots(4));
    playOut(race);
    expect(race.over).toBe(true);
    expect(race.ranking!.slice().sort()).toEqual([0, 1, 2, 3]);
    expect(race.caught.length).toBe(4);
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
    session.player.state.pursuit.gauge = 100;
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
