import { chainDef, type ChainId } from '../config/chains';
import type { ItemSlot } from '../config/character';
import { SPECIAL_ITEMS, type SpecialItemId } from '../config/economy';
import { vehicleUpgradeCost, type VehicleId } from '../config/vehicles';
import type { Profile } from '../profile/local-profile';
import { itemKey, itemPrice, ownsChain, ownsItem } from './ownership';

export type PurchaseResult = 'ok' | 'owned' | 'coins' | 'unavailable';

function pay(profile: Profile, price: number): boolean {
  if (profile.coins < price) return false;
  profile.coins -= price;
  return true;
}

/** Buys a chain (it becomes equippable). Does not save: SharedProfile saves. */
export function buyChain(profile: Profile, id: ChainId): PurchaseResult {
  if (profile.owned.chains.includes(id)) return 'owned';
  if (!pay(profile, chainDef(id).price)) return 'coins';
  profile.owned.chains.push(id);
  return 'ok';
}

/** Buys an outfit piece (it appears in the character screen). */
export function buyItem(profile: Profile, slot: ItemSlot, id: string): PurchaseResult {
  if (ownsItem(profile, slot, id) && (itemPrice(slot, id) === 0 || profile.owned.items.includes(itemKey(slot, id)))) return 'owned';
  if (!pay(profile, itemPrice(slot, id))) return 'coins';
  profile.owned.items.push(itemKey(slot, id));
  return 'ok';
}

/** Buys one special item (added to the inventory). */
export function buySpecial(profile: Profile, id: SpecialItemId): PurchaseResult {
  const price = SPECIAL_ITEMS[id].price;
  if (price <= 0) return 'unavailable';
  if (!pay(profile, price)) return 'coins';
  profile.inventory[id] += 1;
  return 'ok';
}

/** Raises a vehicle's level (more fuel and boost when stolen). 'owned' = already at the maximum. */
export function upgradeVehicle(profile: Profile, id: VehicleId): PurchaseResult {
  const cost = vehicleUpgradeCost(id, profile.vehicleLevels[id]);
  if (cost === null) return 'owned';
  if (!pay(profile, cost)) return 'coins';
  profile.vehicleLevels[id] += 1;
  return 'ok';
}

export { ownsChain, ownsItem };
