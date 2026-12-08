import type { ChainDef, ChainStats } from '../../config/chains';
import type { GameState } from '../../core/state';

/**
 * One kind of attack. New attack kinds = a new module implementing this
 * interface, added to the registry in ./index.ts. The core does not change.
 */
export interface AttackPower {
  /** Called when the attack button is pressed and the cooldown is over. */
  trigger(state: GameState, def: ChainDef, stats: ChainStats): void;
  /** Called every simulation step (moves shots, ends the dash...). */
  update(state: GameState, dt: number): void;
  /** True while this attack makes the player ignore hits. */
  protects(state: GameState): boolean;
}
