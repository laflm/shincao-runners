import { CHAIN_SETTINGS, chainDef, type ChainDef, type ChainStats } from '../../config/chains';
import { enemyDef } from '../../config/enemies';
import { PURSUIT } from '../../config/pursuit';
import { pushBack } from '../../core/pursuit';
import type { GameState } from '../../core/state';
import { touches } from '../../entities/collision';
import type { AttackPower } from './types';

/** Dash: the player rushes forward over `range` units during `duration`, invincible. */
export const dashPower: AttackPower = {
  trigger(state: GameState, _def: ChainDef, stats: ChainStats) {
    state.attack.dash = stats.duration;
    state.attack.dashBoost = stats.duration > 0 ? stats.range / stats.duration : 0;
    state.attack.grace = 0;
    state.stats.attacks += 1;
  },
  update(state: GameState, dt: number) {
    const a = state.attack;
    if (a.grace > 0) a.grace = Math.max(0, a.grace - dt);
    if (a.dash <= 0) return;
    if (chainDef(a.chain).dashEnemyEffect === 'defeat') {
      for (const e of state.enemies) {
        if (!e.active || e.hit) continue;
        const d = enemyDef(e.kind);
        if (!touches(state.player, state.distance, e.lane, e.z, d.length, d.width, d.bottom, d.top)) continue;
        e.hit = true;
        e.defeated = true;
        state.stats.defeated += 1;
        pushBack(state.pursuit, PURSUIT.pushBackEnemyHit);
      }
    }
    a.dash = Math.max(0, a.dash - dt);
    if (a.dash === 0) {
      a.dashBoost = 0;
      a.grace = CHAIN_SETTINGS.dashGrace;
    }
  },
  protects(state: GameState) {
    return state.attack.dash > 0 || state.attack.grace > 0;
  },
};
