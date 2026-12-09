/**
 * Money and rewards of Shin Cao Runners. Prices of the things sold are in their own tables:
 * chains in src/config/chains.ts (`price`), outfits in src/config/character.ts (ITEMS[...].price),
 * special items below (SPECIAL_ITEMS).
 */
export const ECONOMY = {
  /** Coins of a new profile (the first chain is a gift from the story). */
  startCoins: 0,
  /** Score of a run = distance × perMeter + coins × perCoin + agents knocked out × perDefeat. */
  score: { perMeter: 1, perCoin: 10, perDefeat: 25 },
  /** Extra coins at the end of a run: `coins` for every `meters` run. */
  distanceBonus: { meters: 100, coins: 2 },
  /** Extra coins for beating the best distance. */
  recordBonus: 50,
  /** A special item is given when a run reaches this distance (once per run). 0 = never. */
  itemRewardDistance: 2000,
  itemReward: 'revive' as SpecialItemId,
};

/** Special items kept in the inventory. A new item = one entry here + its text `item_<id>` (and its use in the code). */
export type SpecialItemId = 'revive';

export interface SpecialItemDef {
  /** Shop price (0 = not sold). */
  price: number;
  /** Picture in the shop and on the "Continue?" screen. */
  icon: 'icon.revive';
}

export const SPECIAL_ITEMS: Record<SpecialItemId, SpecialItemDef> = {
  revive: { price: 600, icon: 'icon.revive' },
};

export const SHOP = {
  /** Buying a chain equips it and starts a run with it at once. */
  playAfterChainPurchase: true,
  /** Buying an outfit puts it on the character at once. */
  wearAfterOutfitPurchase: true,
};
