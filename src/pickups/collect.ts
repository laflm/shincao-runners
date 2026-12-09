import { PICKUP_SETTINGS, pickupDef } from '../config/pickups';
import { PLAYER_SHAPE } from '../config/player';
import { PURSUIT } from '../config/pursuit';
import { pushBack } from '../core/pursuit';
import type { GameState } from '../core/state';
import { isSliding } from '../entities/player';
import { coinMultiplier, isOn, startBonus } from './bonuses';

/** Picks up the coins and bonuses the player touches (or that the magnet pulls). */
export function collectPickups(state: GameState): void {
  const { player, distance } = state;
  const top = player.y + (isSliding(player) ? PLAYER_SHAPE.slideHeight : PLAYER_SHAPE.height);
  const magnet = isOn(state.bonuses, 'magnet');
  for (const p of state.pickups) {
    if (!p.active) continue;
    const rel = p.z - distance;
    const def = pickupDef(p.kind);
    const isCoin = def.bonus === null;
    const pulled = magnet && isCoin && rel > -PICKUP_SETTINGS.collectDepth && rel < PICKUP_SETTINGS.magnetReach;
    const touched = Math.abs(rel) < PICKUP_SETTINGS.collectDepth
      && Math.abs(player.x - p.lane) < PICKUP_SETTINGS.collectLanes
      && def.height > player.y - 0.3 && def.height < top + 0.3;
    if (!pulled && !touched) continue;
    p.active = false;
    if (isCoin) {
      state.stats.coins += def.value * coinMultiplier(state.bonuses);
    } else if (def.bonus) {
      startBonus(state.bonuses, def.bonus);
      state.stats.bonuses += 1;
      if (PICKUP_SETTINGS.bonusPushesBack) pushBack(state.pursuit, PURSUIT.pushBackBonus);
    }
  }
}
