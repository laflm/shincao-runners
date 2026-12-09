import { CHAIN_IDS, CHAIN_SETTINGS, isChainId, type ChainId } from '../config/chains';
import { upgradeCost } from '../chains/stats';
import { copyAppearance, keepAllowed, parseAppearance } from '../character/appearance';
import { DEFAULT_APPEARANCE, ITEMS, type Appearance, type ItemSlot } from '../config/character';
import { ECONOMY, SPECIAL_ITEMS, type SpecialItemId } from '../config/economy';
import { VEHICLE_IDS, type VehicleId } from '../config/vehicles';

/**
 * Data of the player's profile: money, owned things, chain levels, look, progress.
 * Read and written ONLY through SharedProfile (src/profile/shared-profile.ts), which decides
 * where it is stored (localStorage in v1, the shared GENESIS ARCADE account later).
 */
export interface Profile {
  /** Format version (2 = step 6 economy). Older saves are converted by parseProfile. */
  version: 2;
  /** Identity of the account (local id in v1; the shared account later). */
  account: { id: string; name: string | null };
  coins: number;
  equipped: ChainId;
  levels: Record<ChainId, number>;
  /** Upgrade level of each stealable vehicle (more fuel, more boost). */
  vehicleLevels: Record<VehicleId, number>;
  /** Character look (step 5). */
  appearance: Appearance;
  /** Bought things: chains and outfits (`slot.id`). Free outfits (price 0) are always owned. */
  owned: { chains: ChainId[]; items: string[] };
  /** Special items in stock (revive...). */
  inventory: Record<SpecialItemId, number>;
  progress: {
    /** Intro story seen (the starter chain was given). */
    introSeen: boolean;
    /** Guided first run finished. */
    tutorialDone: boolean;
    bestDistance: number;
    bestScore: number;
    runs: number;
  };
}

export const PROFILE_SETTINGS = {
  storageKey: 'shincao.profile.v1',
};

const SPECIAL_IDS = Object.keys(SPECIAL_ITEMS) as SpecialItemId[];

const newAccountId = (): string => `local-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;

export function defaultProfile(): Profile {
  return {
    version: 2,
    account: { id: newAccountId(), name: null },
    coins: ECONOMY.startCoins,
    equipped: CHAIN_SETTINGS.starter,
    levels: Object.fromEntries(CHAIN_IDS.map((id) => [id, 1])) as Record<ChainId, number>,
    vehicleLevels: Object.fromEntries(VEHICLE_IDS.map((id) => [id, 1])) as Record<VehicleId, number>,
    appearance: copyAppearance(DEFAULT_APPEARANCE),
    owned: { chains: [CHAIN_SETTINGS.starter], items: [] },
    inventory: Object.fromEntries(SPECIAL_IDS.map((id) => [id, 0])) as Record<SpecialItemId, number>,
    progress: { introSeen: false, tutorialDone: false, bestDistance: 0, bestScore: 0, runs: 0 },
  };
}

const itemPrice = (slot: ItemSlot, id: string): number | null =>
  (ITEMS[slot] as Record<string, { price: number }>)[id]?.price ?? null;

const isItemKey = (key: string): boolean => {
  const [slot, id] = key.split('.');
  return !!slot && !!id && slot in ITEMS && itemPrice(slot as ItemSlot, id) !== null;
};

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * Reads the saved profile; anything missing or broken falls back to the defaults.
 * Saves made before step 6 (no version) used test coins: coins, levels and purchases start over,
 * the look is kept (with the free pieces only).
 */
export function parseProfile(raw: string | null): Profile {
  const profile = defaultProfile();
  if (!raw) return profile;
  try {
    const data = JSON.parse(raw) as Partial<Profile> & Record<string, unknown>;
    if (!data || typeof data !== 'object') return profile;
    const current = data.version === 2;
    profile.appearance = parseAppearance(data.appearance);
    if (!current) {
      profile.appearance = keepAllowed(profile.appearance, (slot, id) => itemPrice(slot, id) === 0);
      return profile;
    }
    if (typeof data.account?.id === 'string' && data.account.id) profile.account.id = data.account.id;
    if (typeof data.account?.name === 'string') profile.account.name = data.account.name;
    profile.coins = count(data.coins);
    for (const id of data.owned?.chains ?? []) if (isChainId(id) && !profile.owned.chains.includes(id)) profile.owned.chains.push(id);
    for (const key of data.owned?.items ?? []) if (typeof key === 'string' && isItemKey(key) && !profile.owned.items.includes(key)) profile.owned.items.push(key);
    if (typeof data.equipped === 'string' && isChainId(data.equipped) && profile.owned.chains.includes(data.equipped)) profile.equipped = data.equipped;
    for (const id of CHAIN_IDS) {
      const level = data.levels?.[id];
      if (typeof level === 'number' && level >= 1) profile.levels[id] = Math.floor(level);
    }
    for (const id of VEHICLE_IDS) profile.vehicleLevels[id] = Math.max(1, count(data.vehicleLevels?.[id]));
    for (const id of SPECIAL_IDS) profile.inventory[id] = count(data.inventory?.[id]);
    const p = data.progress;
    profile.progress = {
      introSeen: p?.introSeen === true, tutorialDone: p?.tutorialDone === true,
      bestDistance: count(p?.bestDistance), bestScore: count(p?.bestScore), runs: count(p?.runs),
    };
  } catch { /* broken save: defaults */ }
  return profile;
}

export type UpgradeResult = 'ok' | 'max' | 'coins';

/** Spends the coins and raises the level. Does not save (SharedProfile saves). */
export function upgradeChain(profile: Profile, id: ChainId): UpgradeResult {
  const cost = upgradeCost(id, profile.levels[id]);
  if (cost === null) return 'max';
  if (profile.coins < cost) return 'coins';
  profile.coins -= cost;
  profile.levels[id] += 1;
  return 'ok';
}
