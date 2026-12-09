import { MULTIPLAYER } from '../config/multiplayer';
import { PURSUIT } from '../config/pursuit';
import { speedAt } from '../core/speed';
import type { RacePlayer, RaceState } from './race';

/**
 * ONE System for the whole race (rules.sharedSystem), at the same speed for everybody: the running pace of the
 * runner in front (plus his car boost once he has driven for carDelay s), and a very slow catch-up after 2 minutes. Every runner's gauge is his distance to it, on the same scale for everybody:
 *   gap = runner distance - System distance;  gauge = max × (1 - gap / fullGap);  gap <= 0 = caught.
 * A hit slows the runner down (stumble), a car slows a little when it drives through an obstacle: mistakes bring
 * the System closer to him and only to him. Optional extra cost per hit: setbackScale. Settings: MULTIPLAYER.sharedSystem (src/config/multiplayer.ts).
 */
export interface SharedSystem {
  /** Where the System is on the road (world units, same road as the runners). */
  distance: number;
  speed: number;
  /** Race pace of the System (distance a runner without mistakes would have covered). */
  pace: number;
  time: number;
  /** Seconds the runner in front has been driving (the System takes his car boost after carDelay). */
  carTime: number;
}

const SYS = () => MULTIPLAYER.sharedSystem;

/** Units of road for one gauge point. */
export const unitsPerPoint = (): number => SYS().fullGap / PURSUIT.max;

export const gapForGauge = (gauge: number): number => (PURSUIT.max - gauge) * unitsPerPoint();

export const gaugeForGap = (gap: number): number => Math.min(PURSUIT.max, Math.max(0, PURSUIT.max - gap / unitsPerPoint()));

/** At the start, the System is as far behind as the solo starting gauge (PURSUIT.start). */
export const createSharedSystem = (): SharedSystem => ({ distance: -gapForGauge(PURSUIT.start), speed: 0, pace: 0, time: 0, carTime: 0 });

/** Turns the hits of this step into distance to lose (and push-backs into less distance to lose). */
export function takeDebt(p: RacePlayer): void {
  const debt = p.state.pursuit.debt;
  p.state.pursuit.debt = 0;
  if (debt === 0) return;
  p.setback = Math.max(0, p.setback + debt * unitsPerPoint() * SYS().setbackScale);
}

/** Loses some of the distance owed, never faster than setbackSpeed. */
export function applySetback(p: RacePlayer, dt: number): void {
  if (p.setback <= 0) return;
  const lose = Math.min(p.setback, SYS().setbackSpeed * dt);
  p.state.distance -= lose;
  p.setback -= lose;
}

/**
 * Moves the System: the running pace of the runner in front (a runner without mistakes keeps his distance, every
 * hit costs ground). When he drives, the System stays on foot for carDelay seconds, then takes his car boost too. After catchUpAfter seconds, a very slow catch-up is added.
 * It never stays more than fullGap behind the last runner (it keeps the pressure on).
 */
export function stepSharedSystem(race: RaceState, dt: number): void {
  const sys = race.system;
  sys.time += dt;
  const running = race.players.filter((p) => p.role === 'runner');
  let first: RacePlayer | null = null;
  let last: RacePlayer | null = null;
  for (const p of running) {
    if (!first || p.state.distance > first.state.distance) first = p;
    if (!last || p.state.distance < last.state.distance) last = p;
  }
  const late = sys.time - SYS().catchUpAfter;
  const catchUp = late > 0 ? SYS().catchUp + SYS().catchUpGrowth * late : 0;
  sys.carTime = first && first.state.car.active ? sys.carTime + dt : 0;
  const boost = SYS().followCarBoost && first && sys.carTime >= SYS().carDelay ? first.state.car.boost : 0;
  sys.speed = speedAt(sys.pace) + boost + catchUp;
  sys.distance += sys.speed * dt;
  // Pace reached this step (the runners moved with the pace of the step before, like the System just did).
  sys.pace = first ? first.state.pace : sys.pace + speedAt(sys.pace) * dt;
  if (last) sys.distance = Math.max(sys.distance, last.state.distance - SYS().fullGap);
}

/** Every runner's gauge from his distance to the System; reaching it = caught. */
export function updateGauges(race: RaceState): void {
  for (const p of race.players) {
    if (p.role !== 'runner' || p.state.over) continue;
    const gap = p.state.distance - race.system.distance;
    p.state.pursuit.gauge = gaugeForGap(gap);
    if (gap <= 0) {
      p.state.over = true;
      p.state.endCause = 'caught';
    }
  }
}

/** Place of each runner on the shared gauge (HUD markers), with his colour. */
export function gaugeMarkers(race: RaceState): Array<{ id: number; gauge: number; color: number }> {
  return race.players.filter((p) => p.role === 'runner').map((p) => ({ id: p.id, gauge: p.state.pursuit.gauge, color: p.color }));
}
