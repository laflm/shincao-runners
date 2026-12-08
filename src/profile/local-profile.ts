import { CHAIN_IDS, CHAIN_SETTINGS, isChainId, type ChainId } from '../config/chains';
import { upgradeCost } from '../chains/stats';
import { copyAppearance, parseAppearance } from '../character/appearance';
import { DEFAULT_APPEARANCE, type Appearance } from '../config/character';

/**
 * Temporary local profile (coins, chain levels, equipped chain, character look).
 * Step 6 replaces its storage with the SharedProfile interface; the functions stay.
 */
export interface Profile {
  coins: number;
  equipped: ChainId;
  levels: Record<ChainId, number>;
  /** Character look (step 5). */
  appearance: Appearance;
}

export const PROFILE_SETTINGS = {
  storageKey: 'shincao.profile.v1',
  /** Step 4 only: coins given to try the upgrades before the economy exists (step 6). */
  testCoins: 5000,
};

export function defaultProfile(): Profile {
  return {
    coins: PROFILE_SETTINGS.testCoins,
    equipped: CHAIN_SETTINGS.starter,
    levels: Object.fromEntries(CHAIN_IDS.map((id) => [id, 1])) as Record<ChainId, number>,
    appearance: copyAppearance(DEFAULT_APPEARANCE),
  };
}

/** Reads the saved profile; anything missing or broken falls back to the defaults. */
export function parseProfile(raw: string | null): Profile {
  const profile = defaultProfile();
  if (!raw) return profile;
  try {
    const data = JSON.parse(raw) as Partial<Profile>;
    if (typeof data.coins === 'number' && data.coins >= 0) profile.coins = Math.floor(data.coins);
    if (typeof data.equipped === 'string' && isChainId(data.equipped)) profile.equipped = data.equipped;
    for (const id of CHAIN_IDS) {
      const level = data.levels?.[id];
      if (typeof level === 'number' && level >= 1) profile.levels[id] = Math.floor(level);
    }
    profile.appearance = parseAppearance(data.appearance);
  } catch { /* broken save: defaults */ }
  return profile;
}

export function loadProfile(): Profile {
  try { return parseProfile(localStorage.getItem(PROFILE_SETTINGS.storageKey)); } catch { return defaultProfile(); }
}

export function saveProfile(profile: Profile): void {
  try { localStorage.setItem(PROFILE_SETTINGS.storageKey, JSON.stringify(profile)); } catch { /* storage blocked */ }
}

export type UpgradeResult = 'ok' | 'max' | 'coins';

/** Spends the coins and raises the level. Does not save (call saveProfile). */
export function upgradeChain(profile: Profile, id: ChainId): UpgradeResult {
  const cost = upgradeCost(id, profile.levels[id]);
  if (cost === null) return 'max';
  if (profile.coins < cost) return 'coins';
  profile.coins -= cost;
  profile.levels[id] += 1;
  return 'ok';
}
