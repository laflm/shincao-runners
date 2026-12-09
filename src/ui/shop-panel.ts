import type { AssetStore } from '../assets/store';
import { frameRect } from '../assets/resolution';
import { CHAIN_IDS, chainDef, type ChainId } from '../config/chains';
import { CHARACTER_SHEET, ITEMS, LAYERS, type ItemSlot } from '../config/character';
import { SPECIAL_ITEMS, type SpecialItemId } from '../config/economy';
import type { SpriteKey } from '../config/assets';
import { VEHICLE_IDS, vehicleDef, vehicleStats, vehicleUpgradeCost, type VehicleId } from '../config/vehicles';
import { translate, type Locale } from '../i18n';
import type { SharedProfile } from '../profile/shared-profile';
import { itemPrice } from '../shop/ownership';
import { onPress } from './press-button';

export interface ShopCallbacks {
  onBuyChain(id: ChainId): void;
  onBuyItem(slot: ItemSlot, id: string): void;
  onBuySpecial(id: SpecialItemId): void;
  onUpgradeVehicle(id: VehicleId): void;
  onClose(): void;
}

export type ShopTab = 'chains' | 'outfits' | 'vehicles' | 'items';
const TABS: ShopTab[] = ['chains', 'outfits', 'vehicles', 'items'];
/** Outfit slots sold in the shop, in layer order (pieces with a price). */
const SOLD_SLOTS = LAYERS.map((l) => l.slot).filter((s): s is ItemSlot => s in ITEMS
  && Object.values(ITEMS[s as ItemSlot]).some((d) => d.price > 0));
const FRONT = CHARACTER_SHEET.animations.front.frames[0]!;

/** Smallest box [x, y, w, h] holding the visible pixels of an image, with a small margin. */
function visibleBox(img: ImageData): [number, number, number, number] | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      if (img.data[(y * img.width + x) * 4 + 3]! < 16) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const m = 2;
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
  x1 = Math.min(img.width - 1, x1 + m); y1 = Math.min(img.height - 1, y1 + m);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

/** Shop: chains, outfits and special items, bought with the coins of the profile. */
export function createShopPanel(root: HTMLElement, store: AssetStore, callbacks: ShopCallbacks) {
  const panel = document.createElement('div');
  panel.className = 'panel shop';
  panel.hidden = true;
  root.appendChild(panel);
  for (const type of ['pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let locale: Locale = 'en';
  let profile: SharedProfile | null = null;
  let tab: ShopTab = 'chains';
  const t = (key: string, value?: number) => translate(locale, key as 'close', value);

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  /** Draws one frame; `crop` zooms on its visible pixels (outfit pieces are small on the character grid). */
  const picture = (parent: HTMLElement, key: SpriteKey, frame = 0, crop = false) => {
    const c = el('canvas', 'shop-icon', parent);
    const a = store.get(key);
    const size = 64;
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return;
    let [sx, sy, sw, sh] = frameRect(a, frame);
    if (crop) {
      const tmp = document.createElement('canvas');
      tmp.width = a.frameWidth;
      tmp.height = a.frameHeight;
      const tg = tmp.getContext('2d');
      tg?.drawImage(a.image, sx, sy, sw, sh, 0, 0, sw, sh);
      const box = tg ? visibleBox(tg.getImageData(0, 0, sw, sh)) : null;
      if (box) [sx, sy, sw, sh] = [sx + box[0], sy + box[1], box[2], box[3]];
    }
    const scale = Math.min(size / sw, size / sh);
    g.drawImage(a.image, sx, sy, sw, sh, (size - sw * scale) / 2, (size - sh * scale) / 2, sw * scale, sh * scale);
  };

  function card(list: HTMLElement, id: string, name: string, icon: SpriteKey, frame: number, price: number,
    state: 'owned' | 'max' | 'buy', buy: () => void, extra?: string, crop = false): void {
    const c = el('div', `shop-card ${state}`, list);
    c.dataset['id'] = id;
    picture(c, icon, frame, crop);
    const info = el('div', 'shop-info', c);
    el('strong', '', info, name);
    if (extra) el('span', 'shop-extra', info, extra);
    const p = profile!;
    if (state !== 'buy') {
      el('span', 'shop-owned', c, t(state === 'max' ? 'maxLevel' : 'owned'));
      return;
    }
    const b = el('button', 'buy', c, t('buy', price));
    b.disabled = p.coins < price;
    if (b.disabled) b.title = t('notEnough');
    onPress(b, buy);
  }

  function render(): void {
    if (!profile) return;
    const p = profile;
    panel.replaceChildren();
    el('h1', '', panel, t('shop'));
    el('div', 'coins', panel, t('coins', p.coins));
    const tabs = el('div', 'shop-tabs', panel);
    for (const id of TABS) {
      const b = el('button', 'shop-tab', tabs, t(`shopTab_${id}`));
      b.dataset['tab'] = id;
      b.setAttribute('aria-pressed', String(id === tab));
      onPress(b, () => { tab = id; render(); });
    }
    const list = el('div', 'shop-list', panel);
    if (tab === 'chains') {
      for (const id of CHAIN_IDS) {
        const def = chainDef(id);
        card(list, id, t(`chain_${id}`), def.icon, 0, def.price, p.ownsChain(id) ? 'owned' : 'buy',
          () => callbacks.onBuyChain(id), `${t(`rarity_${def.rarity}`)} · ${t(`type_${def.attack}`)}`);
      }
    } else if (tab === 'outfits') {
      for (const slot of SOLD_SLOTS) {
        el('h2', 'shop-slot', list, t(`slot_${slot}`));
        for (const [id, def] of Object.entries(ITEMS[slot] as Record<string, { sprite: SpriteKey; price: number }>)) {
          if (def.price <= 0) continue;
          card(list, `${slot}.${id}`, t(`item_${slot}_${id}`), def.sprite, FRONT, itemPrice(slot, id),
            p.ownsItem(slot, id) ? 'owned' : 'buy', () => callbacks.onBuyItem(slot, id), undefined, true);
        }
      }
    } else if (tab === 'vehicles') {
      for (const id of VEHICLE_IDS.filter((v) => vehicleDef(v).shop)) {
        const level = p.data.vehicleLevels[id];
        const cost = vehicleUpgradeCost(id, level);
        const now = vehicleStats(id, level);
        const next = cost === null ? null : vehicleStats(id, level + 1);
        const extra = `${t('level', level)} · ${t('fuel')} ${now.fuel}s${next ? ` → ${next.fuel}s` : ''} · ${t('boost')} +${now.speedBoost}${next ? ` → +${next.speedBoost}` : ''}`;
        card(list, id, t(`vehicle_${id}`), vehicleDef(id).driveSprite, 0, cost ?? 0, cost === null ? 'max' : 'buy',
          () => callbacks.onUpgradeVehicle(id), extra);
      }
    } else {
      for (const id of Object.keys(SPECIAL_ITEMS) as SpecialItemId[]) {
        const def = SPECIAL_ITEMS[id];
        if (def.price <= 0) continue;
        card(list, id, t(`special_${id}`), def.icon, 0, def.price, 'buy', () => callbacks.onBuySpecial(id),
          t('inStock', p.itemCount(id)));
      }
    }
    const close = el('button', 'close', panel, t('close'));
    onPress(close, () => { panel.hidden = true; callbacks.onClose(); });
  }

  return {
    open(current: SharedProfile, startTab: ShopTab = tab) { profile = current; tab = startTab; panel.hidden = false; render(); },
    refresh() { if (!panel.hidden) render(); },
    close() { panel.hidden = true; },
    isOpen: () => !panel.hidden,
    setLocale(next: Locale) { locale = next; if (!panel.hidden) render(); },
  };
}
