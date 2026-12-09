import type { SpriteKey } from '../config/assets';
import { chainDef, type ChainId } from '../config/chains';
import {
  DEFAULT_APPEARANCE, ITEMS, LAYERS, TINTS,
  type Appearance, type ItemSlot, type Slot, type TintChannel,
} from '../config/character';

/** One piece to draw, in drawing order. */
export interface StackEntry {
  slot: Slot;
  sprite: SpriteKey;
  /** Colour multiplied over the piece (0xRRGGBB), or null. */
  tint: number | null;
}

const ITEM_SLOTS = Object.keys(ITEMS) as ItemSlot[];
const TINT_CHANNELS = Object.keys(TINTS) as TintChannel[];

const layerOf = (slot: Slot) => LAYERS.find((l) => l.slot === slot);
const isOptional = (slot: Slot): boolean => layerOf(slot)?.optional ?? false;

/** Item ids of a slot, in the order of ITEMS. */
export const itemIds = (slot: ItemSlot): string[] => Object.keys(ITEMS[slot]);

/** Which items the player may wear (owned ones). Default: every item. */
export type ItemFilter = (slot: ItemSlot, id: string) => boolean;
const everyItem: ItemFilter = () => true;

/** What the editor cycles through: the allowed items, plus "none" for optional slots. */
export const slotOptions = (slot: ItemSlot, allowed: ItemFilter = everyItem): Array<string | null> => {
  const ids = itemIds(slot).filter((id) => allowed(slot, id));
  return isOptional(slot) ? [null, ...ids] : ids;
};

export function itemSprite(slot: ItemSlot, id: string): SpriteKey | null {
  const entry = (ITEMS[slot] as Record<string, { sprite: SpriteKey }>)[id];
  return entry ? entry.sprite : null;
}

export const copyAppearance = (a: Appearance): Appearance => ({ items: { ...a.items }, tints: { ...a.tints }, created: a.created });

/** Next (dir = 1) or previous (dir = -1) option of a slot, wrapping around. */
export function cycleItem(a: Appearance, slot: ItemSlot, dir: 1 | -1, allowed: ItemFilter = everyItem): Appearance {
  const options = slotOptions(slot, allowed);
  const index = Math.max(0, options.indexOf(a.items[slot]));
  const next = copyAppearance(a);
  next.items[slot] = options[(index + dir + options.length) % options.length]!;
  return next;
}

export function setTint(a: Appearance, channel: TintChannel, index: number): Appearance {
  const next = copyAppearance(a);
  next.tints[channel] = Math.min(TINTS[channel].length - 1, Math.max(0, Math.floor(index)));
  return next;
}

/** Random look (deterministic when `random` is a seeded generator). */
export function randomAppearance(random: () => number, base: Appearance = DEFAULT_APPEARANCE, allowed: ItemFilter = everyItem): Appearance {
  let a = copyAppearance(base);
  for (const slot of ITEM_SLOTS) {
    const options = slotOptions(slot, allowed);
    a.items[slot] = options[Math.floor(random() * options.length)]!;
  }
  for (const channel of TINT_CHANNELS) a = setTint(a, channel, Math.floor(random() * TINTS[channel].length));
  return a;
}

/** Reads a saved appearance; unknown ids, missing slots and bad colours fall back to the defaults. */
export function parseAppearance(data: unknown): Appearance {
  const a = copyAppearance(DEFAULT_APPEARANCE);
  if (!data || typeof data !== 'object') return a;
  const raw = data as Partial<{ items: Record<string, unknown>; tints: Record<string, unknown>; created: unknown }>;
  for (const slot of ITEM_SLOTS) {
    const value = raw.items?.[slot];
    if (value === null && isOptional(slot)) a.items[slot] = null;
    else if (typeof value === 'string' && itemSprite(slot, value)) a.items[slot] = value;
  }
  for (const channel of TINT_CHANNELS) {
    const value = raw.tints?.[channel];
    if (typeof value === 'number' && Number.isFinite(value)) a.tints[channel] = setTint(a, channel, value).tints[channel];
  }
  a.created = raw.created === true;
  return a;
}

/** Puts back the default piece in every slot holding an item that is not allowed (not owned). */
export function keepAllowed(a: Appearance, allowed: ItemFilter): Appearance {
  const next = copyAppearance(a);
  for (const slot of ITEM_SLOTS) {
    const id = next.items[slot];
    if (id !== null && !allowed(slot, id)) next.items[slot] = DEFAULT_APPEARANCE.items[slot];
  }
  return next;
}

/** Pieces to draw, from the lowest to the highest layer (order of LAYERS). Empty optional slots are skipped. */
export function layerStack(a: Appearance, chain: ChainId): StackEntry[] {
  const stack: StackEntry[] = [];
  for (const layer of LAYERS) {
    let sprite: SpriteKey | null = null;
    if (layer.source === 'equipped-chain') sprite = chainDef(chain).wearSprite;
    else {
      const id = a.items[layer.slot as ItemSlot];
      sprite = id === null || id === undefined ? null : itemSprite(layer.slot as ItemSlot, id);
    }
    if (!sprite) continue;
    const tint = layer.tint ? TINTS[layer.tint][a.tints[layer.tint]] ?? null : null;
    stack.push({ slot: layer.slot, sprite, tint });
  }
  return stack;
}
