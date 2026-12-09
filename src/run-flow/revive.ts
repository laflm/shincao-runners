import { obstacleDef } from '../config/obstacles';
import { REVIVE } from '../config/run-flow';
import type { GameState } from '../core/state';

/** Can this run still be revived (counts only; the cost is checked by the end screens)? */
export const revivesLeft = (state: GameState): number => Math.max(0, REVIVE.maxPerRun - state.revives);

/**
 * Brings a caught player back into the run: agents pushed away, short invincibility,
 * the road just ahead cleared. Deterministic (part of the replay).
 */
export function applyRevive(state: GameState): boolean {
  if (!state.over || revivesLeft(state) <= 0) return false;
  state.over = false;
  state.endCause = null;
  state.revives += 1;
  state.pursuit.gauge = Math.min(state.pursuit.gauge, REVIVE.gaugeAfter);
  state.pursuit.invulnerable = REVIVE.invulnerable;
  state.pursuit.calm = 0;
  const near = (z: number, length: number) => z + length > state.distance - 1 && z < state.distance + REVIVE.clearAhead;
  for (const o of state.obstacles) if (o.active && near(o.z, obstacleDef(o.kind).length)) o.active = false;
  for (const e of state.enemies) if (e.active && near(e.z, 1)) e.active = false;
  for (const b of state.bullets) if (b.active && near(b.z, 0.3)) b.active = false;
  return true;
}
