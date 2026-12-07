import { SPEED } from '../config/speed';
import { createPlayer, type PlayerState } from '../entities/player';
import { createBulletPool, createEnemyPool, type Bullet, type Enemy } from '../world/enemies';
import { createObstaclePool, createTrack, updateTrack, type Obstacle, type TrackState } from '../world/track';
import { createPursuit, type PursuitState } from './pursuit';

export interface StateOptions {
  /** false = empty road, no obstacle and no enemy (input tests, future practice mode). */
  obstacles?: boolean;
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
  over: boolean;
  endCause: EndCause | null;
}

export function createState(seed: number, options: StateOptions = {}): GameState {
  const state: GameState = {
    seed, tick: 0, distance: 0, speed: SPEED.start, player: createPlayer(),
    track: createTrack(seed, options.obstacles ?? true),
    obstacles: createObstaclePool(), enemies: createEnemyPool(), bullets: createBulletPool(),
    pursuit: createPursuit(), over: false, endCause: null,
  };
  updateTrack(state.track, state.obstacles, state.enemies, 0);
  return state;
}
