import type { AssetStore } from '../assets/store';
import { chainStats, upgradeCost } from '../chains/stats';
import { CHAIN_IDS, CHAIN_SETTINGS, chainDef, type ChainId, type ChainStats } from '../config/chains';
import { ownsChain } from '../shop/ownership';
import { translate, type Locale } from '../i18n';
import type { Profile } from '../profile/local-profile';
import { onPress } from './press-button';

export interface ChainsPanelCallbacks {
  onEquip(id: ChainId): void;
  onUpgrade(id: ChainId): void;
  /** Locked chain: buy it (same as in the shop). */
  onBuy(id: ChainId): void;
}

const STAT_KEYS = { power: 'stat_power', range: 'stat_range', cooldown: 'stat_cooldown', duration: 'stat_duration' } as const;

/** Stats worth showing for a chain kind. */
const statsFor = (id: ChainId): Array<keyof ChainStats> =>
  chainDef(id).attack === 'dash' ? ['range', 'duration', 'cooldown'] : ['power', 'range', 'cooldown'];

/**
 * Chains screen: list, equip, upgrade with the values before → after.
 * Built again on every change (a handful of cards: no cost during a run).
 */
export function createChainsPanel(root: HTMLElement, store: AssetStore, callbacks: ChainsPanelCallbacks) {
  const panel = document.createElement('div');
  panel.className = 'panel chains';
  panel.hidden = true;
  root.appendChild(panel);
  // The panel takes the touches: they must not start the run behind it.
  for (const type of ['pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let locale: Locale = 'en';
  let profile: Profile | null = null;

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };

  function render(): void {
    if (!profile) return;
    const p = profile;
    panel.replaceChildren();
    el('h1', '', panel, translate(locale, 'chains'));
    el('div', 'coins', panel, translate(locale, 'coins', p.coins));
    if (CHAIN_SETTINGS.unlockAllForTesting) el('p', 'note', panel, translate(locale, 'testCoins'));
    const list = el('div', 'chain-list', panel);
    for (const id of CHAIN_IDS) {
      const def = chainDef(id);
      const level = p.levels[id];
      const card = el('div', `chain-card rarity-${def.rarity}`, list);
      card.dataset['chain'] = id;
      const head = el('div', 'chain-head', card);
      const icon = el('canvas', 'chain-icon', head);
      const asset = store.get(def.icon);
      icon.width = asset.frameWidth;
      icon.height = asset.frameHeight;
      icon.getContext('2d')?.drawImage(asset.image, 0, 0, asset.frameWidth, asset.frameHeight, 0, 0, icon.width, icon.height);
      const title = el('div', 'chain-title', head);
      el('strong', '', title, translate(locale, `chain_${id}` as 'chain_spark'));
      el('span', 'chain-meta', title, `${translate(locale, `rarity_${def.rarity}` as 'rarity_common')} · ${translate(locale, `type_${def.attack}` as 'type_dash')} · ${translate(locale, 'level', level)}`);

      const cost = upgradeCost(id, level);
      const now = chainStats(id, level);
      const next = cost === null ? null : chainStats(id, level + 1);
      const table = el('div', 'chain-stats', card);
      for (const key of statsFor(id)) {
        const row = el('div', 'stat', table);
        el('span', '', row, translate(locale, STAT_KEYS[key]));
        const value = el('span', 'stat-value', row, String(now[key]));
        if (next && next[key] !== now[key]) el('span', 'stat-next', value, ` → ${next[key]}`);
      }
      const traits = [def.destroysObstacles ? translate(locale, 'destroys') : '', def.breaksShield ? translate(locale, 'breaks') : ''].filter(Boolean);
      if (traits.length) el('div', 'chain-traits', card, traits.join(' · '));

      const actions = el('div', 'chain-actions', card);
      if (!ownsChain(p, id)) {
        card.classList.add('locked');
        const buy = el('button', 'buy', actions, translate(locale, 'buy', def.price));
        buy.disabled = p.coins < def.price;
        if (buy.disabled) buy.title = translate(locale, 'notEnough');
        onPress(buy, () => callbacks.onBuy(id));
        continue;
      }
      const equip = el('button', 'equip', actions, p.equipped === id ? translate(locale, 'equipped') : translate(locale, 'equip'));
      equip.disabled = p.equipped === id;
      onPress(equip, () => callbacks.onEquip(id));
      const upgrade = el('button', 'upgrade', actions, cost === null ? translate(locale, 'maxLevel') : translate(locale, 'upgrade', cost));
      upgrade.disabled = cost === null || p.coins < cost;
      if (cost !== null && p.coins < cost) upgrade.title = translate(locale, 'notEnough');
      onPress(upgrade, () => callbacks.onUpgrade(id));
    }
    const close = el('button', 'close', panel, translate(locale, 'close'));
    onPress(close, () => { panel.hidden = true; });
  }

  return {
    open(current: Profile) { profile = current; render(); panel.hidden = false; },
    refresh(current: Profile) { profile = current; if (!panel.hidden) render(); },
    close() { panel.hidden = true; },
    isOpen: () => !panel.hidden,
    setLocale(next: Locale) { locale = next; if (!panel.hidden) render(); },
  };
}
