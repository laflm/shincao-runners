import { PURSUIT } from '../config/pursuit';

export interface PursuitState {
  gauge: number;
  /** Seconds during which new hits are ignored. */
  invulnerable: number;
  /** Seconds since the last hit. */
  calm: number;
  hits: number;
  /** Sprite key of what hit the player last. */
  lastHit: string | null;
  /**
   * Gauge points added by hits (minus push-backs) not yet read. Solo ignores it; a race with a shared System
   * turns it into lost distance (src/multiplayer/shared-system.ts).
   */
  debt: number;
}

export type PursuitLevel = 'calm' | 'warning' | 'danger';

export const createPursuit = (): PursuitState => ({ gauge: PURSUIT.start, invulnerable: 0, calm: 0, hits: 0, lastHit: null, debt: 0 });

/** Adds a penalty (scaled by PURSUIT.penaltyScale). Returns false if the player was still protected after a previous hit. */
export function registerHit(p: PursuitState, amount: number, source: string): boolean {
  if (p.invulnerable > 0) return false;
  p.gauge = Math.min(PURSUIT.max, p.gauge + amount * PURSUIT.penaltyScale);
  p.debt += amount * PURSUIT.penaltyScale;
  p.invulnerable = PURSUIT.hitInvulnerable;
  p.calm = 0;
  p.hits += 1;
  p.lastHit = source;
  return true;
}

/** Small knock (edge bump): adds a scaled penalty without the protection time of a real hit. */
export function registerBump(p: PursuitState, amount: number): void {
  if (p.invulnerable > 0 || amount <= 0) return;
  p.gauge = Math.min(PURSUIT.max, p.gauge + amount * PURSUIT.penaltyScale);
  p.debt += amount * PURSUIT.penaltyScale;
  p.calm = 0;
}

/** Pushes the agents back (enemy hit from afar, bonus). */
export function pushBack(p: PursuitState, amount: number): void {
  p.gauge = Math.max(0, p.gauge - amount);
  p.debt -= amount;
}

export function updatePursuit(p: PursuitState, dt: number): void {
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.calm += dt;
  if (p.calm >= PURSUIT.decayDelay) p.gauge = Math.max(0, p.gauge - PURSUIT.decayPerSecond * dt);
}

export const isCaught = (p: PursuitState): boolean => p.gauge >= PURSUIT.max;

export function pursuitLevel(gauge: number): PursuitLevel {
  if (gauge >= PURSUIT.danger) return 'danger';
  return gauge >= PURSUIT.warning ? 'warning' : 'calm';
}
