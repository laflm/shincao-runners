import type { ChainId } from '../config/chains';
import { MULTIPLAYER } from '../config/multiplayer';
import { SIMULATION } from '../config/simulation';
import type { VehicleId } from '../config/vehicles';
import { stepSimulation } from '../core/simulation';
import { createState, type GameState } from '../core/state';
import type { MoveAction } from '../input/actions';
import { resolveContacts } from './contacts';
import { startLane, useRaceLanes } from './lanes';
import { computeRanking } from './ranking';
import { applySetback, createSharedSystem, stepSharedSystem, takeDebt, updateGauges, type SharedSystem } from './shared-system';
import { becomeSystem, stepSystemCar, stepWaiting, waitInSystem } from './system-car';

/**
 * runner = still running; out = caught, waiting with the System until one runner is left;
 * system = System player (black and red car) hunting the last runner.
 */
export type RaceRole = 'runner' | 'out' | 'system';

export interface RacePlayer {
  id: number;
  name: string;
  /** Controlled by a person on this device (or later, online). false = bot. */
  human: boolean;
  color: number;
  role: RaceRole;
  /**
   * The player's own copy of the course: every player has the same seed, so the same road.
   * Each one is simulated by the solo simulation, then the race adds the contacts between players.
   */
  state: GameState;
  /** Tick where the player was caught (-1 = still running). */
  caughtAt: number;
  /** Who made the hit that finished him: a player id, or 'system' (obstacle, agent, shot). */
  caughtBy: number | 'system' | null;
  /** Last System player who hit him, and when (tick). */
  lastHitBy: number | null;
  lastHitTick: number;
  /** System player: seconds before he can hit the leader again. */
  cooldown: number;
  /** System player: successful hits on the leader (each one wins a place). */
  hitsOnLeader: number;
  /** Shared System: distance this runner still has to lose because of his hits (units). */
  setback: number;
  /** Bot only: its own random stream (mistakes) and seconds of freeze left. Part of the state: replays stay exact. */
  bot: { rng: number; freeze: number };
}

export interface RaceHit {
  by: number;
  on: number;
  tick: number;
}

export interface RaceState {
  seed: number;
  tick: number;
  players: RacePlayer[];
  /** Hits of System players on the leader, in order (each one = one place won, see ranking.ts). */
  hits: RaceHit[];
  /** Player ids in the order they were caught. */
  caught: number[];
  over: boolean;
  /** Final order (ids, 1st first), when the race is over. */
  ranking: number[] | null;
  /** Leader caught by the System itself (not a System player): he gets MULTIPLAYER.leaderCaughtBonus. */
  leaderBonus: number | null;
  /** The ONE System chasing every runner (rules.sharedSystem). */
  system: SharedSystem;
  /** Seconds left to catch the last runner (-1 = more than one runner, or no limit). */
  lastStand: number;
  /** The last runner was not caught in time: the race ended on the clock. */
  timedOut: boolean;
}

export interface RaceEntrant {
  name: string;
  human: boolean;
  chain?: ChainId;
  chainLevel?: number;
  vehicleLevels?: Partial<Record<VehicleId, number>>;
}

/** Sets the road for this many players and creates every player's copy of the course. */
export function createRace(seed: number, entrants: RaceEntrant[]): RaceState {
  const count = Math.min(MULTIPLAYER.maxPlayers, Math.max(MULTIPLAYER.minPlayers, entrants.length));
  useRaceLanes(count);
  const players = entrants.slice(0, count).map((e, id): RacePlayer => ({
    id, name: e.name, human: e.human, color: MULTIPLAYER.colors[id % MULTIPLAYER.colors.length]!, role: 'runner',
    state: createState(seed, {
      startLane: startLane(id), rules: MULTIPLAYER.rules,
      chain: e.chain, chainLevel: e.chainLevel, vehicleLevels: e.vehicleLevels,
    }),
    caughtAt: -1, caughtBy: null, lastHitBy: null, lastHitTick: -1, cooldown: 0, hitsOnLeader: 0, setback: 0,
    bot: { rng: (seed * 31 + id * 7919 + 1) >>> 0, freeze: 0 },
  }));
  return { seed, tick: 0, players, hits: [], caught: [], over: false, ranking: null, leaderBonus: null,
    system: createSharedSystem(), lastStand: -1, timedOut: false };
}

export const runners = (race: RaceState): RacePlayer[] => race.players.filter((p) => p.role === 'runner');

/** "Le premier": the runner furthest ahead (null when nobody is running any more). */
export function leader(race: RaceState): RacePlayer | null {
  let best: RacePlayer | null = null;
  for (const p of race.players) if (p.role === 'runner' && (!best || p.state.distance > best.state.distance)) best = p;
  return best;
}

/** Current position of a player (1 = first): runners by distance, then the players caught, last caught first. */
export function position(race: RaceState, id: number): number {
  if (race.ranking) return race.ranking.indexOf(id) + 1;
  const running = runners(race).sort((a, b) => b.state.distance - a.state.distance).map((p) => p.id);
  const out = [...race.caught].reverse();
  return [...running, ...out].indexOf(id) + 1;
}

/** One fixed step of the whole race. `inputs[i]` = actions of player i this step. Deterministic. */
export function stepRace(race: RaceState, inputs: ReadonlyArray<readonly MoveAction[]>): void {
  if (race.over) return;
  const dt = SIMULATION.step;
  const shared = MULTIPLAYER.rules.sharedSystem;
  for (const p of race.players) {
    const actions = inputs[p.id] ?? [];
    if (p.role === 'runner') stepSimulation(p.state, actions);
    else if (p.role === 'out') stepWaiting(race, p, actions, dt);
    else stepSystemCar(race, p, actions, dt);
  }
  resolveContacts(race);
  if (shared) {
    for (const p of race.players) {
      if (p.role !== 'runner') continue;
      takeDebt(p);
      applySetback(p, dt);
    }
    stepSharedSystem(race, dt);
    updateGauges(race);
  }
  // Runners caught this step are out (the ones further behind first).
  const credit = Math.round(MULTIPLAYER.sharedSystem.hitCredit / dt);
  const caught = race.players.filter((p) => p.role === 'runner' && p.state.over).sort((a, b) => a.state.distance - b.state.distance);
  for (const p of caught) {
    p.caughtAt = race.tick;
    p.caughtBy = p.lastHitBy !== null && race.tick - p.lastHitTick <= Math.max(1, credit) ? p.lastHitBy : 'system';
    race.caught.push(p.id);
    if (runners(race).length === 1) {
      // The last runner: the race ends. Caught by the System itself = bonus for him.
      race.leaderBonus = p.caughtBy === 'system' ? p.id : null;
    }
    if (shared) waitInSystem(race, p);
    else becomeSystem(race, p);
  }
  // One runner left: every player out becomes a System player, and the clock starts.
  if (shared && runners(race).length === 1 && race.players.some((p) => p.role === 'out')) {
    for (const p of race.players) if (p.role === 'out') becomeSystem(race, p);
    race.lastStand = MULTIPLAYER.sharedSystem.lastStandTime > 0 ? MULTIPLAYER.sharedSystem.lastStandTime : -1;
  }
  race.tick += 1;
  if (race.lastStand > 0 && runners(race).length === 1) {
    race.lastStand = Math.max(0, race.lastStand - dt);
    if (race.lastStand === 0) race.timedOut = true;
  }
  if (runners(race).length === 0 || race.timedOut) {
    race.over = true;
    race.ranking = computeRanking(race);
  }
}
