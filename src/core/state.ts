import { createAttack, type AttackState } from '../chains/attack';
import { createShotPool, type PlayerShot } from '../chains/powers/projectile';
import { CHAIN_SETTINGS, type ChainId } from '../config/chains';
import { SPEED } from '../config/speed';
import type { VehicleId } from '../config/vehicles';
import { createPlayer, type PlayerState } from '../entities/player';
import { createBulletPool, createEnemyPool, type Bullet, type Enemy } from '../world/enemies';
import { createVehicleState, type VehicleState } from '../vehicles/drive';
import { bandCount, createObstaclePool, createTrack, updateTrack, type Obstacle, type TrackState } from '../world/track';
import { createBonuses, type BonusTimers } from '../pickups/bonuses';
import { createPickupPool, type Pickup } from '../pickups/pickups';
import { createTutorial, type TutorialState } from '../run-flow/tutorial';
import { TUTORIAL } from '../config/tutorial';
import { createPursuit, type PursuitState } from './pursuit';

export interface StateOptions {
  /** false = empty road, no obstacle and no enemy (input tests, future practice mode). */
  obstacles?: boolean;
  /** Equipped chain and its level (default: starter chain, level 1). */
  chain?: ChainId;
  chainLevel?: number;
  /** Upgrade level of each vehicle (default 1). */
  vehicleLevels?: Partial<Record<VehicleId, number>>;
  /** Guided first run (src/config/tutorial.ts): the normal course starts after its steps. */
  tutorial?: boolean;
  /** Lane where the player starts (default LANES.start). Used by multiplayer races. */
  startLane?: number;
  /** Rules of a multiplayer race (src/config/multiplayer.ts). Default: solo rules. */
  rules?: Partial<RunRules>;
}

/** Rules that change between solo and a multiplayer race. */
export interface RunRules {
  /** true = the running speed follows the race time (same for everyone), not the player's own distance. */
  paceByTime: boolean;
  /** true = a stolen vehicle is kept until the end: no fuel, a hit slows instead of wrecking it. */
  keepVehicle: boolean;
  /** true = one System shared by every runner of a race: the race sets the gauge from the distance to it (no solo catch). */
  sharedSystem: boolean;
}

export interface RunStats {
  attacks: number;
  defeated: number;
  destroyed: number;
  /** Things a vehicle drove through (VEHICLES.*.smashes). */
  smashed: number;
  /** Vehicles stolen, vehicles wrecked, edge bumps, side hits. */
  steals: number;
  wrecks: number;
  bumps: number;
  sideHits: number;
  /** Coins picked up (already doubled by the doubler) and bonuses picked up. */
  coins: number;
  bonuses: number;
}

export type EndCause = 'caught';

/** Everything the simulation knows. Plain data, no rendering objects. */
export interface GameState {
  seed: number;
  tick: number;
  distance: number;
  speed: number;
  player: PlayerState;
  track: TrackState;
  obstacles: Obstacle[];
  enemies: Enemy[];
  bullets: Bullet[];
  pursuit: PursuitState;
  attack: AttackState;
  shots: PlayerShot[];
  car: VehicleState;
  pickups: Pickup[];
  bonuses: BonusTimers;
  /** Seconds without new hits after the shield absorbed one (no stumble, unlike a real hit). */
  grace: number;
  /** Seconds left of the slow-down after driving through an obstacle (VEHICLES.*.smashSlow). */
  smashSlow: number;
  /** Guided first run, or null. */
  tutorial: TutorialState | null;
  /** Revives used in this run (src/run-flow/revive.ts). */
  revives: number;
  rules: RunRules;
  /** Distance a runner without any mistake would have covered (speed reference when rules.paceByTime). */
  pace: number;
  stats: RunStats;
  over: boolean;
  endCause: EndCause | null;
}

export function createState(seed: number, options: StateOptions = {}): GameState {
  const hazards = options.obstacles ?? true;
  const tutorial = hazards && (options.tutorial ?? false) && TUTORIAL.enabled;
  const bands = bandCount();
  const player = createPlayer();
  if (options.startLane !== undefined) player.lane = player.x = options.startLane;
  const state: GameState = {
    seed, tick: 0, distance: 0, speed: SPEED.start, player,
    // During the tutorial the course is off: the tutorial places its own rows, then turns it on.
    track: createTrack(seed, hazards && !tutorial),
    obstacles: createObstaclePool(bands), enemies: createEnemyPool(bands), bullets: createBulletPool(bands),
    pursuit: createPursuit(),
    attack: createAttack(options.chain ?? CHAIN_SETTINGS.starter, options.chainLevel ?? 1),
    shots: createShotPool(), car: createVehicleState(options.vehicleLevels),
    pickups: createPickupPool(bands), bonuses: createBonuses(), grace: 0, smashSlow: 0, tutorial: tutorial ? createTutorial() : null, revives: 0,
    rules: { paceByTime: false, keepVehicle: false, sharedSystem: false, ...options.rules }, pace: 0,
    stats: { attacks: 0, defeated: 0, destroyed: 0, smashed: 0, steals: 0, wrecks: 0, bumps: 0, sideHits: 0, coins: 0, bonuses: 0 },
    over: false, endCause: null,
  };
  updateTrack(state.track, state.obstacles, state.enemies, 0, state.pickups);
  return state;
}
