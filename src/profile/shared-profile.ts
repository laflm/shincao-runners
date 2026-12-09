import type { ChainId } from '../config/chains';
import type { Appearance, ItemSlot } from '../config/character';
import type { SpecialItemId } from '../config/economy';
import { grantRewards, type RunRewards } from '../economy/rewards';
import type { VehicleId } from '../config/vehicles';
import { buyChain, buyItem, buySpecial, upgradeVehicle, type PurchaseResult } from '../shop/purchase';
import { ownsChain, ownsItem } from '../shop/ownership';
import { parseProfile, PROFILE_SETTINGS, upgradeChain, type Profile, type UpgradeResult } from './local-profile';

/** Where the profile is kept. v1: the browser (localStorage). Later: the shared GENESIS ARCADE account. */
export interface ProfileBackend {
  read(): string | null;
  write(raw: string): void;
}

export const localStorageBackend = (key = PROFILE_SETTINGS.storageKey): ProfileBackend => ({
  read: () => { try { return localStorage.getItem(key); } catch { return null; } },
  write: (raw) => { try { localStorage.setItem(key, raw); } catch { /* storage blocked */ } },
});

/** In memory only (tests, private mode). */
export const memoryBackend = (raw: string | null = null): ProfileBackend & { raw: string | null } => {
  const box = { raw, read: () => box.raw, write: (next: string) => { box.raw = next; } };
  return box;
};

/**
 * The ONE interface the game uses for money, progress, account, inventory and chain levels.
 * Every change is saved at once. The game reads `data` but never writes it directly.
 */
export class SharedProfile {
  readonly data: Profile;

  constructor(private readonly backend: ProfileBackend = localStorageBackend()) {
    this.data = parseProfile(backend.read());
  }

  save(): void {
    this.backend.write(JSON.stringify(this.data));
  }

  private commit<T>(result: T): T {
    this.save();
    return result;
  }

  // Account
  get account(): Readonly<Profile['account']> { return this.data.account; }

  // Money
  get coins(): number { return this.data.coins; }
  addCoins(amount: number): void {
    if (amount > 0) this.data.coins += Math.floor(amount);
    this.save();
  }
  /** Spends `amount` if the balance allows it. */
  spendCoins(amount: number): boolean {
    if (amount < 0 || this.data.coins < amount) return false;
    this.data.coins -= amount;
    return this.commit(true);
  }
  /** Spends the whole balance (revive with coins) and returns how much it was. */
  spendAllCoins(): number {
    const all = this.data.coins;
    this.data.coins = 0;
    return this.commit(all);
  }

  // Special items
  itemCount(id: SpecialItemId): number { return this.data.inventory[id]; }
  useItem(id: SpecialItemId): boolean {
    if (this.data.inventory[id] <= 0) return false;
    this.data.inventory[id] -= 1;
    return this.commit(true);
  }

  // Owned things and purchases
  ownsChain(id: ChainId): boolean { return ownsChain(this.data, id); }
  ownsItem(slot: ItemSlot, id: string): boolean { return ownsItem(this.data, slot, id); }
  buyChain(id: ChainId): PurchaseResult { return this.commit(buyChain(this.data, id)); }
  buyItem(slot: ItemSlot, id: string): PurchaseResult { return this.commit(buyItem(this.data, slot, id)); }
  buySpecial(id: SpecialItemId): PurchaseResult { return this.commit(buySpecial(this.data, id)); }
  upgradeVehicle(id: VehicleId): PurchaseResult { return this.commit(upgradeVehicle(this.data, id)); }

  // Chains
  equip(id: ChainId): boolean {
    if (!this.ownsChain(id)) return false;
    this.data.equipped = id;
    return this.commit(true);
  }
  upgradeChain(id: ChainId): UpgradeResult {
    if (!this.ownsChain(id)) return 'max';
    return this.commit(upgradeChain(this.data, id));
  }

  // Look and progress
  setAppearance(look: Appearance): void {
    this.data.appearance = look;
    this.save();
  }
  setProgress(changes: Partial<Profile['progress']>): void {
    Object.assign(this.data.progress, changes);
    this.save();
  }
  finishRun(rewards: RunRewards): void {
    grantRewards(this.data, rewards);
    this.save();
  }
}
