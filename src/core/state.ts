import { createAttack, type AttackState } from '../chains/attack';
import { createShotPool, type PlayerShot } from '../chains/powers/projectile';
import { CHAIN_SETTINGS, type ChainId } from '../config/chains';
import { SPEED } from '../config/speed';
import type { VehicleId } from '../config/vehicles';
import { createPlayer, type PlayerState } from '../entities/player';
import { createBulletPool, createEnemyPool, type Bullet, type Enemy } from '../world/enemies';
import { createVehicleState, type VehicleState } from '../vehicles/drive';
import { createObstaclePool, createTrack, updateTrack, type Obstacle, type TrackState } from '../world/track';
import { createPursuit, type PursuitState } from './pursuit';

export interface StateOptions {
  /** false = empty road, no obstacle and no enemy (input tests, future practice mode). */
  obstacles?: boolean;
  /** Equipped chain and its level (default: starter chain, level 1). */
  chain?: ChainId;
  chainLevel?: number;
  /** Upgrade level of each vehicle (default 1). */
  vehicleLevels?: Partial<Record<VehicleId, number>>;
}

export interface RunStats {
  attacks: number;
  defeated: number;
  destroyed: number;
  /** Vehicles stolen, vehicles wrecked, edge bumps, side hits. */
  steals: number;
  wrecks: number;
  bumps: number;
  sideHits: number;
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
  stats: RunStats;
  over: boolean;
  endCause: EndCause | null;
}

export function createState(seed: number, options: StateOptions = {}): GameState {
  const state: GameState = {
    seed, tick: 0, distance: 0, speed: SPEED.start, player: createPlayer(),
    track: createTrack(seed, options.obstacles ?? true),
    obstacles: createObstaclePool(), enemies: createEnemyPool(), bullets: createBulletPool(),
    pursuit: createPursuit(),
    attack: createAttack(options.chain ?? CHAIN_SETTINGS.starter, options.chainLevel ?? 1),
    shots: createShotPool(), car: createVehicleState(options.vehicleLevels),
    stats: { attacks: 0, defeated: 0, destroyed: 0, steals: 0, wrecks: 0, bumps: 0, sideHits: 0 },
    over: false, endCause: null,
  };
  updateTrack(state.track, state.obstacles, state.enemies, 0);
  return state;
}
