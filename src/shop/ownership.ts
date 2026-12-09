import { CHAIN_SETTINGS, type ChainId } from '../config/chains';
import { CHARACTER_SETTINGS, ITEMS, type ItemSlot } from '../config/character';
import type { Profile } from '../profile/local-profile';

/** Key of an outfit in Profile.owned.items. */
export const itemKey = (slot: ItemSlot, id: string): string => `${slot}.${id}`;

export const itemPrice = (slot: ItemSlot, id: string): number =>
  (ITEMS[slot] as Record<string, { price: number }>)[id]?.price ?? 0;

/** Can the player equip this chain? (bought, given by the story, or test switch on) */
export const ownsChain = (profile: Profile, id: ChainId): boolean =>
  CHAIN_SETTINGS.unlockAllForTesting || profile.owned.chains.includes(id);

/** Can the player wear this outfit? (free, bought, or test switch on) */
export const ownsItem = (profile: Profile, slot: ItemSlot, id: string): boolean =>
  CHARACTER_SETTINGS.unlockAllForTesting || itemPrice(slot, id) === 0 || profile.owned.items.includes(itemKey(slot, id));
