import { chainDef, type ChainId } from '../config/chains';
import type { GameState } from '../core/state';
import { POWERS } from './powers';
import { chainStats } from './stats';

export interface AttackState {
  chain: ChainId;
  level: number;
  /** Seconds before the next attack is allowed. */
  cooldown: number;
  /** Dash: seconds left, extra speed, protection after the dash. */
  dash: number;
  dashBoost: number;
  grace: number;
}

export const createAttack = (chain: ChainId, level: number): AttackState =>
  ({ chain, level, cooldown: 0, dash: 0, dashBoost: 0, grace: 0 });

/** Attack button: uses the equipped chain if its cooldown is over. Returns true if it fired. */
export function triggerAttack(state: GameState): boolean {
  const a = state.attack;
  if (a.cooldown > 0) return false;
  const def = chainDef(a.chain);
  const stats = chainStats(a.chain, a.level);
  POWERS[def.attack].trigger(state, def, stats);
  a.cooldown = stats.cooldown;
  return true;
}

export function updateAttacks(state: GameState, dt: number): void {
  state.attack.cooldown = Math.max(0, state.attack.cooldown - dt);
  for (const power of Object.values(POWERS)) power.update(state, dt);
}

/** True while an attack (dash) makes the player ignore hits. */
export function attackProtects(state: GameState): boolean {
  return Object.values(POWERS).some((power) => power.protects(state));
}

/** 0 = just used, 1 = ready. */
export function attackReadiness(state: GameState): number {
  const total = chainStats(state.attack.chain, state.attack.level).cooldown;
  return total > 0 ? 1 - state.attack.cooldown / total : 1;
}
