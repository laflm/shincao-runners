import type { AssetStore } from '../assets/store';
import { frameRect } from '../assets/resolution';
import { cycleItem, setTint, slotOptions, type ItemFilter } from '../character/appearance';
import { CHAIN_IDS, type ChainId } from '../config/chains';
import { CHARACTER_SHEET, LAYERS, TINTS, type Appearance, type ItemSlot, type TintChannel } from '../config/character';
import { translate, type Locale } from '../i18n';
import { onPress } from './press-button';

export interface CharacterPanelCallbacks {
  /** Look changed (live preview): the app recomposes and saves. */
  onChange(appearance: Appearance): void;
  /** Chain row: equips another Shincao chain (it is the "chain" layer). */
  onEquipChain(id: ChainId): void;
  onRandom(): void;
  /** Validate button. */
  onDone(): void;
}

/** What the player owns: only those pieces and chains are offered. */
export interface CharacterAccess {
  items: ItemFilter;
  chains: ChainId[];
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const TINT_CHANNELS = Object.keys(TINTS) as TintChannel[];
const PREVIEW = { front: CHARACTER_SHEET.animations.front.frames[0]!, run: CHARACTER_SHEET.animations.run };

/**
 * Character creation / customization: one row per layer (in the order of LAYERS),
 * colour swatches per channel, live preview from the front and running from behind.
 */
export function createCharacterPanel(root: HTMLElement, store: AssetStore, callbacks: CharacterPanelCallbacks) {
  const panel = document.createElement('div');
  panel.className = 'panel character';
  panel.hidden = true;
  root.appendChild(panel);
  for (const type of ['pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let locale: Locale = 'en';
  let appearance: Appearance | null = null;
  let chain: ChainId = CHAIN_IDS[0]!;
  let firstTime = false;
  let access: CharacterAccess = { items: () => true, chains: CHAIN_IDS };

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };

  const previews = document.createElement('div');
  previews.className = 'char-previews';
  const front = document.createElement('canvas');
  front.className = 'preview-front';
  const back = document.createElement('canvas');
  back.className = 'preview-back';
  for (const c of [front, back]) { c.width = CHARACTER_SHEET.frameWidth; c.height = CHARACTER_SHEET.frameHeight; }
  previews.append(front, back);

  const drawFrame = (canvas: HTMLCanvasElement, frame: number): void => {
    const g = canvas.getContext('2d');
    const asset = store.character;
    if (!g || !asset.image) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const [sx, sy, sw, sh] = frameRect(asset, frame);
    g.drawImage(asset.image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  };
  /** Redraws the previews (call after the character was recomposed). */
  const drawPreviews = (time = performance.now() / 1000): void => {
    drawFrame(front, PREVIEW.front);
    drawFrame(back, PREVIEW.run.frames[Math.floor(time * PREVIEW.run.fps) % PREVIEW.run.frames.length]!);
  };
  const animate = (now: number): void => {
    if (panel.hidden) return;
    drawFrame(back, PREVIEW.run.frames[Math.floor((now / 1000) * PREVIEW.run.fps) % PREVIEW.run.frames.length]!);
    requestAnimationFrame(animate);
  };

  const itemName = (slot: ItemSlot, id: string | null): string =>
    id === null ? translate(locale, 'none') : translate(locale, `item_${slot}_${id}` as 'none');

  function row(list: HTMLElement, slot: string, label: string, value: string, onPrev: () => void, onNext: () => void): void {
    const line = el('div', 'char-row', list);
    line.dataset['slot'] = slot;
    el('span', 'char-label', line, label);
    const prev = el('button', 'prev', line, '‹');
    el('span', 'char-value', line, value);
    const next = el('button', 'next', line, '›');
    onPress(prev, onPrev);
    onPress(next, onNext);
  }

  function render(): void {
    if (!appearance) return;
    const a = appearance;
    panel.replaceChildren();
    el('h1', '', panel, translate(locale, firstTime ? 'createCharacter' : 'character'));
    panel.appendChild(previews);
    const list = el('div', 'char-list', panel);
    for (const layer of LAYERS) {
      const label = translate(locale, `slot_${layer.slot}` as 'none');
      if (layer.source === 'equipped-chain') {
        const owned = access.chains.length > 0 ? access.chains : [chain];
        const step = (dir: number) => () => callbacks.onEquipChain(owned[(Math.max(0, owned.indexOf(chain)) + dir + owned.length) % owned.length]!);
        row(list, layer.slot, label, translate(locale, `chain_${chain}` as 'none'), step(-1), step(1));
        continue;
      }
      const slot = layer.slot as ItemSlot;
      if (slotOptions(slot, access.items).length < 2) continue;
      row(list, slot, label, itemName(slot, a.items[slot]),
        () => callbacks.onChange(cycleItem(a, slot, -1, access.items)), () => callbacks.onChange(cycleItem(a, slot, 1, access.items)));
    }
    for (const channel of TINT_CHANNELS) {
      const line = el('div', 'tint-row', list);
      el('span', 'char-label', line, translate(locale, `tint_${channel}` as 'none'));
      const swatches = el('div', 'swatches', line);
      TINTS[channel].forEach((color, index) => {
        const b = el('button', 'swatch', swatches);
        b.dataset['tint'] = channel;
        b.dataset['index'] = String(index);
        b.style.background = hex(color);
        b.setAttribute('aria-label', `${translate(locale, `tint_${channel}` as 'none')} ${index + 1}`);
        b.setAttribute('aria-pressed', String(a.tints[channel] === index));
        onPress(b, () => callbacks.onChange(setTint(a, channel, index)));
      });
    }
    el('p', 'note shop-hint', panel, translate(locale, 'moreInShop'));
    const actions = el('div', 'char-actions', panel);
    onPress(el('button', 'random', actions, translate(locale, 'randomize')), callbacks.onRandom);
    onPress(el('button', 'done', actions, translate(locale, 'done')), callbacks.onDone);
    drawPreviews();
  }

  return {
    open(current: Appearance, equipped: ChainId, first = false, owned: CharacterAccess = access) {
      appearance = current; chain = equipped; firstTime = first; access = owned;
      panel.hidden = false;
      render();
      requestAnimationFrame(animate);
    },
    /** New look or chain while open (after recomposing the character). */
    refresh(current: Appearance, equipped: ChainId, owned: CharacterAccess = access) {
      appearance = current; chain = equipped; access = owned;
      if (!panel.hidden) render();
    },
    close() { panel.hidden = true; },
    isOpen: () => !panel.hidden,
    setLocale(next: Locale) { locale = next; if (!panel.hidden) render(); },
  };
}
