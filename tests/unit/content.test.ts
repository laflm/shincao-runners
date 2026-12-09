import { describe, expect, it } from 'vitest';
import { SPRITE_KEYS, SPRITES } from '../../src/config/assets';
import { CHAIN_IDS, CHAINS, chainDef } from '../../src/config/chains';
import { ITEMS, LAYERS } from '../../src/config/character';
import { KEYBOARD } from '../../src/config/controls';
import { OBSTACLES } from '../../src/config/obstacles';
import { END_SEQUENCE } from '../../src/config/run-flow';
import { SPEED } from '../../src/config/speed';
import { applyContent } from '../../src/content/apply';
import { contentSchema, defaultContent } from '../../src/content/export';
import { CONTENT_SECTIONS } from '../../src/content/sections';
import { stepSimulation } from '../../src/core/simulation';
import { createState } from '../../src/core/state';
import { buildAdapter } from '../../src/engine-adapter/genesis-adapter';
import { translate } from '../../src/i18n';
import { defaultProfile } from '../../src/profile/local-profile';

// One file, one process: the changes below stay inside this test file.
describe('content pack (GENESIS Engine edits the game data)', () => {
  it('the default content describes every section and applies back without any change', () => {
    const before = defaultContent();
    for (const name of Object.keys(CONTENT_SECTIONS)) expect(name in before).toBe(true);
    expect((before.obstacles as Record<string, { color: string }>)['van']!.color).toBe('#3a3f66'); // colours as text
    const report = applyContent(JSON.parse(JSON.stringify(before)));
    expect(report.warnings).toEqual([]);
    expect(report.added).toEqual([]);
    expect(defaultContent()).toEqual(before);
  });

  it('changes values in place: prices, colours, lists, texts, layer order', () => {
    const report = applyContent({
      chains: { spark: { price: 50, base: { range: 30 } } },
      obstacles: { van: { color: '#00ff00', weight: 5 } },
      endSequence: ['rewards'],
      texts: { fr: { shop: 'Magasin' } },
      layerOrder: ['body', 'mouth', 'eyes', 'brows', 'hair', 'shoes', 'pants', 'shirt', 'accessory', 'chain'],
    });
    expect(report.warnings).toEqual([]);
    expect([chainDef('spark').price, chainDef('spark').base.range, chainDef('spark').base.power]).toEqual([50, 30, 1]);
    expect([OBSTACLES.van.color, OBSTACLES.van.weight]).toEqual([0x00ff00, 5]);
    expect([...END_SEQUENCE]).toEqual(['rewards']);
    expect(translate('fr', 'shop')).toBe('Magasin');
    expect(LAYERS.map((l) => l.slot).slice(-2)).toEqual(['accessory', 'chain']);
  });

  it('skips bad values with a warning and keeps the game value', () => {
    const report = applyContent({
      chains: { spark: { attack: 'laser', cooldown: 1 } },
      speed: { start: 'fast' },
      obstacles: { cone: { color: 'red' } },
      keyboard: { dance: ['x'] },
      layerOrder: ['body'],
      nope: {},
    });
    expect(chainDef('spark').attack).toBe('projectile');
    expect(typeof SPEED.start).toBe('number');
    expect(typeof OBSTACLES.cone.color).toBe('number');
    expect('dance' in KEYBOARD).toBe(false);
    const w = report.warnings.join('\n');
    for (const part of ['chains.spark.attack', 'chains.spark.cooldown', 'speed.start', 'obstacles.cone.color', 'keyboard.dance', 'layerOrder', 'nope']) expect(w.includes(part)).toBe(true);
  });

  it('adds new things: pictures, a chain, an obstacle, an outfit, their names; the game uses them', () => {
    const report = applyContent({
      sprites: { 'icon.chain_neon': { like: 'icon.chain_spark', notes: 'Neon chain icon' }, 'layer.chain.neon': { like: 'layer.chain.spark' }, 'obstacle.trash': { like: 'obstacle.cone' } },
      chains: { neon: { like: 'breaker', price: 999, icon: 'icon.chain_neon', wearSprite: 'layer.chain.neon' } },
      obstacles: { trash: { like: 'cone', sprite: 'obstacle.trash', weight: 4 }, ghost: { sprite: 'obstacle.unknown' } },
      items: { shoes: { flip: { sprite: 'layer.shoes.boots', price: 120 } } },
      texts: { fr: { chain_neon: 'Néon' }, en: { chain_neon: 'Neon' } },
    });
    expect(report.added.sort()).toEqual(['chains.neon', 'items.shoes.flip', 'obstacles.ghost', 'obstacles.trash', 'sprites.icon.chain_neon', 'sprites.layer.chain.neon', 'sprites.obstacle.trash', 'texts.en.chain_neon', 'texts.fr.chain_neon'].sort());
    expect(report.warnings.some((x) => x.includes('obstacles.ghost.sprite'))).toBe(true); // unknown picture refused
    expect(SPRITE_KEYS.includes('icon.chain_neon' as never) && 'obstacle.trash' in SPRITES).toBe(true);
    expect(CHAIN_IDS.includes('neon' as never)).toBe(true);
    const neon = (CHAINS as Record<string, ReturnType<typeof chainDef>>)['neon']!;
    expect([neon.attack, neon.price, neon.destroysObstacles, neon.icon]).toEqual(['projectile', 999, true, 'icon.chain_neon']);
    expect((ITEMS.shoes as Record<string, { price: number }>)['flip']!.price).toBe(120);
    expect(translate('ko', 'chain_neon' as never)).toBe('Neon'); // missing language: English
    expect('neon' in defaultProfile().levels).toBe(true);
    const s = createState(4, { chain: 'neon' as never });
    for (let i = 0; i < 600; i += 1) stepSimulation(s, i % 60 === 0 ? ['attack'] : []);
    expect(s.stats.attacks).toBeGreaterThan(0);
  });

  it('the schema lists every section with its fields, types and allowed values', () => {
    const schema = contentSchema();
    expect(Object.keys(schema.sections)).toEqual(Object.keys(CONTENT_SECTIONS));
    const chains = schema.sections['chains']!.schema as { type: string; newEntries: boolean; entry: { fields: Record<string, { type: string; enum?: string }> } };
    expect([chains.type, chains.newEntries, chains.entry.fields['attack']!.enum, chains.entry.fields['price']!.type]).toEqual(['table', true, 'attackKinds', 'number']);
    const bonuses = schema.sections['bonuses']!.schema as { newEntries: boolean };
    expect(bonuses.newEntries).toBe(false);
    const obstacles = schema.sections['obstacles']!.schema as { entry: { fields: Record<string, { type: string }> } };
    expect(obstacles.entry.fields['color']!.type).toBe('color');
    expect(schema.enums['spriteKeys']!.includes('obstacle.trash')).toBe(true);
    const adapter = buildAdapter();
    expect([adapter.version, adapter.content.file, adapter.exports.content.file]).toEqual([3, 'content/content.json', 'public/content/content.json']);
  });
});
