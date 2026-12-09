import { describe, expect, it } from 'vitest';
import { cycleItem, layerStack, parseAppearance, randomAppearance, setTint, slotOptions } from '../../src/character/appearance';
import { SPRITES, spriteSpec } from '../../src/config/assets';
import { CHAIN_IDS, chainDef } from '../../src/config/chains';
import { CHARACTER_SHEET, DEFAULT_APPEARANCE, ITEMS, LAYERS, TINTS, type ItemSlot } from '../../src/config/character';
import { createState } from '../../src/core/state';
import { createRng } from '../../src/core/rng';
import { buildAdapter } from '../../src/engine-adapter/genesis-adapter';
import { LOCALES } from '../../src/i18n';
import { parseProfile } from '../../src/profile/local-profile';
import { characterFrame, playerAnimation } from '../../src/render/draw-player';

const order = (slot: string) => LAYERS.findIndex((l) => l.slot === slot);
const ITEM_SLOTS = Object.keys(ITEMS) as ItemSlot[];

describe('layer order (configuration)', () => {
  it('declares every slot exactly once', () => {
    const slots = LAYERS.map((l) => l.slot);
    expect(new Set(slots).size).toBe(slots.length);
    // The layers asked by the game brief are all there (more can be added).
    for (const slot of ['accessory', 'body', 'brows', 'chain', 'eyes', 'hair', 'mouth', 'pants', 'shirt', 'shoes']) expect(slots.includes(slot as never)).toBe(true);
  });
  it('stacks shoes < pants < t-shirt < chain < accessory, above the body and face layers', () => {
    const outfits = ['shoes', 'pants', 'shirt', 'chain', 'accessory'].map(order);
    expect([...outfits].sort((a, b) => a - b)).toEqual(outfits);
    for (const base of ['body', 'mouth', 'eyes', 'brows', 'hair']) expect(order(base)).toBeLessThan(order('shoes'));
    expect(order('chain')).toBe(order('accessory') - 1); // two separate layers
  });
});

describe('pieces and pictures', () => {
  it('every piece is a catalog sprite on the shared character grid', () => {
    const keys = [...ITEM_SLOTS.flatMap((slot) => Object.values(ITEMS[slot]).map((d) => d.sprite)), ...CHAIN_IDS.map((id) => chainDef(id).wearSprite)];
    for (const key of keys) {
      expect(key in SPRITES).toBe(true);
      const s = spriteSpec(key);
      expect([s.category, s.frameWidth, s.frameHeight, s.frames]).toEqual(['layer', CHARACTER_SHEET.frameWidth, CHARACTER_SHEET.frameHeight, CHARACTER_SHEET.frames]);
      expect(s.anchor).toEqual(CHARACTER_SHEET.anchor);
    }
  });
  it('every animation uses existing frames and the old single player sprite is gone', () => {
    for (const anim of Object.values(CHARACTER_SHEET.animations)) for (const f of anim.frames) expect(f).toBeLessThan(CHARACTER_SHEET.frames);
    expect('player' in SPRITES).toBe(false);
  });
  it('every slot, item and colour channel has its name in the 5 languages', () => {
    for (const messages of Object.values(LOCALES)) {
      for (const layer of LAYERS) expect(`slot_${layer.slot}` in messages).toBe(true);
      for (const slot of ITEM_SLOTS) for (const id of Object.keys(ITEMS[slot])) expect(`item_${slot}_${id}` in messages).toBe(true);
      for (const channel of Object.keys(TINTS)) expect(`tint_${channel}` in messages).toBe(true);
    }
  });
});

describe('appearance', () => {
  it('the stack follows the configured order and the equipped chain', () => {
    const look = { ...DEFAULT_APPEARANCE, items: { ...DEFAULT_APPEARANCE.items, accessory: 'cap' } };
    const stack = layerStack(look, 'breaker');
    // Same order as LAYERS; only empty optional slots may be missing.
    const expected = LAYERS.filter((l) => l.source === 'equipped-chain' || (look.items as Record<string, string | null | undefined>)[l.slot]).map((l) => l.slot);
    expect(stack.map((e) => e.slot)).toEqual(expected);
    expect(stack.find((e) => e.slot === 'chain')!.sprite).toBe('layer.chain.breaker');
    expect(stack.find((e) => e.slot === 'body')!.tint).toBe(TINTS.skin[look.tints.skin]);
    expect(stack.find((e) => e.slot === 'shoes')!.tint).toBe(null);
  });
  it('an empty optional slot is skipped; a required one never is', () => {
    const look = { ...DEFAULT_APPEARANCE, items: { ...DEFAULT_APPEARANCE.items, hair: null, accessory: null } };
    const slots = layerStack(look, 'spark').map((e) => e.slot);
    expect(slots.includes('hair') || slots.includes('accessory')).toBe(false);
    expect(slotOptions('accessory')[0]).toBe(null);
    expect(slotOptions('shirt').includes(null)).toBe(false);
  });
  it('cycling wraps around in both directions and does not change the original', () => {
    let a = DEFAULT_APPEARANCE;
    const n = slotOptions('pants').length;
    for (let i = 0; i < n; i += 1) a = cycleItem(a, 'pants', 1);
    expect(a.items.pants).toBe(DEFAULT_APPEARANCE.items.pants);
    expect(cycleItem(DEFAULT_APPEARANCE, 'pants', -1).items.pants).toBe(slotOptions('pants')[n - 1]);
    expect(DEFAULT_APPEARANCE.items.pants).toBe('jeans');
    expect(setTint(DEFAULT_APPEARANCE, 'hair', 99).tints.hair).toBe(TINTS.hair.length - 1);
  });
  it('a broken or old save falls back to valid values', () => {
    const a = parseAppearance({ items: { hair: 'mohawk', shirt: 'hoodie', accessory: null, body: null }, tints: { skin: -4, hair: 'x' }, created: true });
    expect([a.items.hair, a.items.shirt, a.items.accessory, a.items.body]).toEqual(['short', 'hoodie', null, 'base']);
    expect([a.tints.skin, a.tints.hair, a.created]).toEqual([0, DEFAULT_APPEARANCE.tints.hair, true]);
    expect(parseAppearance('nonsense')).toEqual(DEFAULT_APPEARANCE);
    // Profiles saved before step 5 get the default look, to be created at the next launch.
    const old = parseProfile(JSON.stringify({ coins: 10, equipped: 'phantom' }));
    expect([old.appearance.created, old.equipped]).toEqual([false, 'spark']);
    // Before step 6 every piece was free to try: an old save keeps only the free pieces.
    const look = { ...DEFAULT_APPEARANCE, items: { ...DEFAULT_APPEARANCE.items, shoes: 'boots', hair: 'afro' }, created: true };
    const oldLook = parseProfile(JSON.stringify({ appearance: look }));
    expect([oldLook.appearance.items.shoes, oldLook.appearance.items.hair, oldLook.appearance.created]).toEqual(['sneakers', 'afro', true]);
    // Current saves keep a bought piece.
    const kept = parseProfile(JSON.stringify({ version: 2, appearance: look, owned: { chains: [], items: ['shoes.boots'] } }));
    expect([kept.appearance.items.shoes, kept.owned.items]).toEqual(['boots', ['shoes.boots']]);
  });
  it('a random look is always valid', () => {
    const rng = createRng(4);
    for (let i = 0; i < 50; i += 1) {
      const a = randomAppearance(rng);
      expect(parseAppearance(JSON.parse(JSON.stringify(a)))).toEqual({ ...a, created: false });
    }
  });
});

describe('choices offered to the player', () => {
  it('the body size is not a choice and clothes cannot be recoloured', () => {
    expect(slotOptions('body').length).toBe(1);
    expect(Object.keys(TINTS).sort()).toEqual(['hair', 'skin']);
    for (const slot of ['shoes', 'pants', 'shirt', 'chain', 'accessory']) expect(LAYERS.find((l) => l.slot === slot)!.tint).toBe(null);
    // Old saves with a top colour or another body still load.
    const old = parseAppearance({ items: { ...DEFAULT_APPEARANCE.items, body: 'broad' }, tints: { skin: 1, hair: 2, shirt: 4 }, created: true });
    expect([old.items.body, old.tints]).toEqual(['base', { skin: 1, hair: 2 }]);
  });
});

describe('animations in a run', () => {
  it('picks run, lane change, jump, slide, attack, dash and hit from the state', () => {
    const s = createState(1, { obstacles: false, chain: 'phantom' });
    expect(playerAnimation(s)).toBe('run');
    s.player.lane = 2; s.player.x = 1.5;
    expect(playerAnimation(s)).toBe('laneRight');
    s.player.lane = 0;
    expect(playerAnimation(s)).toBe('laneLeft');
    s.player.x = 0; s.player.y = 1; s.player.vy = 1;
    expect(playerAnimation(s)).toBe('jump');
    s.player.y = 0; s.player.vy = 0; s.player.slide = 0.3;
    expect(playerAnimation(s)).toBe('slide');
    s.attack.dash = 0.3;
    expect(playerAnimation(s)).toBe('dash');
    s.pursuit.invulnerable = 1;
    expect(playerAnimation(s)).toBe('hit');
    const t = createState(1, { obstacles: false, chain: 'spark' });
    t.attack.cooldown = 1.15; // just fired (cooldown 1.2)
    expect(playerAnimation(t)).toBe('attack');
    expect(characterFrame('front', 0)).toBe(11);
  });
});

describe('GENESIS adapter (version 2)', () => {
  it('lists the layers in drawing order with their pieces, the grid and the colours', () => {
    const adapter = buildAdapter();
    expect(adapter.version).toBe(2);
    expect(adapter.layers.map((l) => l.slot)).toEqual(LAYERS.map((l) => l.slot));
    expect(adapter.layers.find((l) => l.slot === 'chain')!.items).toEqual({ spark: 'layer.chain.spark', breaker: 'layer.chain.breaker', phantom: 'layer.chain.phantom' });
    expect(adapter.layers.find((l) => l.slot === 'shirt')!.tint).toBe(null);
    expect(adapter.character.frames).toBe(CHARACTER_SHEET.frames);
    expect(adapter.tints['skin']?.length).toBe(TINTS.skin.length);
  });
});
