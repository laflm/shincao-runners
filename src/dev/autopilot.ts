import { chainStats } from '../chains/stats';
import { chainDef } from '../config/chains';
import { BULLET, enemyDef } from '../config/enemies';
import { LANES } from '../config/lanes';
import { obstacleDef, type Avoid } from '../config/obstacles';
import { PLAYER_HITBOX } from '../config/player';
import { speedAt } from '../core/speed';
import type { GameState } from '../core/state';
import { isAirborne, isSliding } from '../entities/player';
import type { MoveAction } from '../input/actions';

/** Test bot only: plays the game from the state. Not used by the game itself. */
export const AUTOPILOT = {
  lookAhead: 1.1, // seconds
  jumpLead: 0.3, // seconds before the threat
  slideLead: 0.2,
  /** Do not enter a lane with a block closer than this (seconds)... */
  enterLead: 0.45,
  /** ...or with an obstacle to jump or slide closer than this. */
  enterPassable: 0.15,
  /** Steal mode: starts the lane change when the parked car is this close (seconds). */
  stealLead: 0.04,
  /** Multiplayer: never move next to another player closer than this along the road (world units). */
  rivalGap: 1.6,
};

/** Other players of a race, as seen by the bot (lane they are in or going to, and distance). */
export interface Rival { lane: number; x: number; distance: number }
let rivals: readonly Rival[] = [];
const rivalNear = (state: GameState, lane: number): boolean =>
  rivals.some((r) => (r.lane === lane || Math.round(r.x) === lane) && Math.abs(r.distance - state.distance) < AUTOPILOT.rivalGap);

interface Threat { rel: number; time: number; length: number; closing: number; avoid: Avoid }
const found: Threat = { rel: 0, time: 0, length: 0, closing: 1, avoid: 'block' };

/**
 * Speed to plan with: the speed of the NEXT steps. A dash about to end (or that just ended,
 * while state.speed still holds the dash speed) gives its boost back.
 */
function planSpeed(state: GameState): number {
  const base = speedAt(state.rules.paceByTime ? state.pace : state.distance) + state.car.boost;
  const a = state.attack;
  if (a.dash > AUTOPILOT.jumpLead + 0.2) return state.speed;
  return Math.min(state.speed, base);
}

/** Nearest threat in a lane, in time to reach it. */
function nearest(state: GameState, lane: number, blocksOnly: boolean): Threat | null {
  let best = Infinity;
  const driving = state.car.active;
  const speed = planSpeed(state);
  const consider = (z: number, length: number, closing: number, kind: Avoid, shooter = false): void => {
    // While driving nothing can be jumped or slid under: everything is a block.
    const avoid: Avoid = driving ? 'block' : kind;
    if (blocksOnly && avoid !== 'block') return;
    const rel = z - state.distance;
    if (rel + length <= -PLAYER_HITBOX.halfDepth) return;
    // A gunner in range fills its lane with shots: treat that lane as nearly blocked.
    const time = shooter ? Math.min(rel / closing, AUTOPILOT.lookAhead / 2) : rel / closing;
    if (time > AUTOPILOT.lookAhead || time >= best) return;
    best = time;
    Object.assign(found, { rel, time, length, closing, avoid });
  };
  for (const o of state.obstacles) {
    if (o.active && !o.hit && o.lane === lane) {
      const d = obstacleDef(o.kind);
      consider(o.z, d.length, speed + d.approachSpeed, d.avoid);
    }
  }
  for (const e of state.enemies) {
    if (e.active && !e.hit && e.lane === lane) {
      const d = enemyDef(e.kind);
      consider(e.z, d.length, speed + d.approachSpeed, d.avoid, d.fireInterval > 0 && e.z - state.distance < d.fireRange);
    }
  }
  for (const b of state.bullets) {
    if (b.active && b.lane === lane) consider(b.z, BULLET.length, speed + BULLET.speed, 'slide');
  }
  return best === Infinity ? null : { ...found };
}

const clearance = (state: GameState, lane: number): number => nearest(state, lane, true)?.time ?? Infinity;

function safeToEnter(state: GameState, lane: number): boolean {
  if (rivalNear(state, lane)) return false;
  if (clearance(state, lane) <= AUTOPILOT.enterLead) return false;
  const ahead = nearest(state, lane, false);
  return !ahead || ahead.time > AUTOPILOT.enterPassable;
}

/** Uses the chain: shoots the first agent ahead in range, or dashes through a block. */
function attackChoice(state: GameState): MoveAction | null {
  const a = state.attack;
  if (a.cooldown > 0 || a.dash > 0) return null;
  const def = chainDef(a.chain);
  const stats = chainStats(a.chain, a.level);
  const lane = Math.round(state.player.x);
  if (def.attack === 'projectile') {
    for (const e of state.enemies) {
      if (!e.active || e.hit || e.lane !== lane) continue;
      const rel = e.z - state.distance;
      if (rel > 2 && rel < stats.range * 0.9 && (!enemyDef(e.kind).frontShield || def.breaksShield)) return 'attack';
    }
    if (def.destroysObstacles) {
      for (const o of state.obstacles) {
        const rel = o.z - state.distance;
        if (o.active && !o.hit && o.lane === lane && rel > 2 && rel < stats.range * 0.6) return 'attack';
      }
    }
    return null;
  }
  const block = nearest(state, state.player.lane, true);
  // Dash through the block instead of dodging it.
  return block && block.time < AUTOPILOT.lookAhead ? 'attack' : null;
}

/** Steal mode: moves into the side of a parked car in the next lane when it comes alongside. */
function stealChoice(state: GameState): MoveAction | null {
  const p = state.player;
  if (state.car.active || p.x !== p.lane || isAirborne(p) || state.pursuit.invulnerable > 0) return null;
  for (const o of state.obstacles) {
    const d = obstacleDef(o.kind);
    if (!o.active || o.hit || !d.vehicle || Math.abs(o.lane - p.lane) !== 1) continue;
    const time = (o.z - state.distance - PLAYER_HITBOX.halfDepth) / state.speed;
    if (time > AUTOPILOT.stealLead || o.z + d.length - state.distance < 0.5) continue;
    // Only if nothing else blocks that lane right after the car.
    const others = state.obstacles.some((x) => x !== o && x.active && !x.hit && x.lane === o.lane
      && x.z > o.z && x.z - state.distance < state.speed * 1.2);
    if (!others && !rivalNear(state, o.lane)) return o.lane < p.lane ? 'left' : 'right';
  }
  return null;
}

/** Test bot only. `useAttacks` uses the chain, `steal` steals parked cars when possible. */
export function autopilot(state: GameState, useAttacks = false, steal = false, others: readonly Rival[] = []): MoveAction | null {
  rivals = others;
  const p = state.player;
  if (steal) {
    const take = stealChoice(state);
    if (take) return take;
  }
  if (useAttacks) {
    const attack = attackChoice(state);
    if (attack) return attack;
  }
  // Never change lane while sliding under or jumping over something right now.
  const here = nearest(state, p.lane, false);
  const passing = here !== null && (
    (isSliding(p) && here.avoid === 'slide' && here.time <= p.slide)
    || (isAirborne(p) && here.avoid === 'jump' && here.rel <= PLAYER_HITBOX.halfDepth + 1));
  if (p.x === p.lane && !passing) {
    // Lane with the most time before a block; ties go to the closest lane.
    let target = p.lane;
    for (let lane = 0; lane < LANES.count; lane += 1) {
      if (lane !== p.lane && rivalNear(state, lane)) continue;
      const better = clearance(state, lane) - clearance(state, target);
      if (better > 0.1 || (Math.abs(better) <= 0.1 && Math.abs(lane - p.lane) < Math.abs(target - p.lane))) target = lane;
    }
    if (clearance(state, target) <= clearance(state, p.lane) + 0.1) target = p.lane;
    if (target !== p.lane) {
      const step = target < p.lane ? -1 : 1;
      if (safeToEnter(state, p.lane + step)) return step < 0 ? 'left' : 'right';
    }
  }
  const next = nearest(state, p.lane, false);
  if (!next) return null;
  if (next.avoid === 'jump' && !isAirborne(p) && next.time <= AUTOPILOT.jumpLead) return 'jump';
  if (next.avoid === 'slide' && next.time <= AUTOPILOT.slideLead) {
    const needed = (next.rel + next.length + PLAYER_HITBOX.halfDepth) / next.closing;
    if (!isSliding(p) || p.slide < needed) return 'slide';
  }
  return null;
}
