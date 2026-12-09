import { allEnums, enumFor, isColor, isNullable, toHex } from './rules';
import { CONTENT_SECTIONS, LAYER_ORDER_SECTION, layerOrder, type SectionKind } from './sections';

export const CONTENT_FORMAT = { format: 'shincao-content', version: 1, game: 'shin-cao-runners' } as const;

/** Copy of a value as it is written in a content pack (colours as "#rrggbb"). */
function dump(value: unknown, path: string[]): unknown {
  if (typeof value === 'number' && isColor(path)) return toHex(value);
  if (Array.isArray(value)) return value.map((v) => dump(v, [...path, '*']));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, dump(v, [...path, k])]));
  }
  return value;
}

/** Everything the game uses now, in content pack form: the starting point for GENESIS Engine. */
export function defaultContent(): Record<string, unknown> {
  const out: Record<string, unknown> = { ...CONTENT_FORMAT };
  for (const [name, section] of Object.entries(CONTENT_SECTIONS)) out[name] = dump(section.target, [name]);
  out[LAYER_ORDER_SECTION] = layerOrder();
  return out;
}

export type FieldSchema =
  | { type: 'number' | 'color' | 'boolean' }
  | { type: 'string'; nullable?: true; enum?: string }
  | { type: 'array'; items: FieldSchema | null; nullable?: true }
  | { type: 'object'; fields: Record<string, FieldSchema> }
  | { type: 'table'; entry: FieldSchema; newEntries: boolean };

function schemaOf(value: unknown, path: string[]): FieldSchema {
  if (typeof value === 'number') return { type: isColor(path) ? 'color' : 'number' };
  if (typeof value === 'boolean') return { type: 'boolean' };
  if (typeof value === 'string' || value === null) {
    const e = enumFor(path);
    return { type: 'string', ...(value === null || isNullable(path) ? { nullable: true as const } : {}), ...(e ? { enum: e.name } : {}) };
  }
  if (Array.isArray(value)) return { type: 'array', items: value.length ? schemaOf(value[0], [...path, '*']) : null, ...(isNullable(path) ? { nullable: true as const } : {}) };
  const entries = Object.entries(value as Record<string, unknown>);
  return { type: 'object', fields: Object.fromEntries(entries.map(([k, v]) => [k, schemaOf(v, [...path, k])])) };
}

/** Schema of one table entry: the first entry, with the fields of the others merged in. */
function tableSchema(table: Record<string, unknown>, path: string[], kind: SectionKind): FieldSchema {
  const first = Object.values(table)[0];
  return { type: 'table', entry: schemaOf(first, [...path, '*']), newEntries: kind === 'table' || kind === 'nested' };
}

/** What GENESIS Engine needs to build its forms: sections, fields, types and allowed values. */
export function contentSchema() {
  const sections: Record<string, { kind: SectionKind; file: string; note: string; schema: FieldSchema }> = {};
  for (const [name, s] of Object.entries(CONTENT_SECTIONS)) {
    let schema: FieldSchema;
    if (s.kind === 'table' || s.kind === 'fixed') schema = tableSchema(s.target as Record<string, unknown>, [name], s.kind);
    else if (s.kind === 'nested') {
      schema = { type: 'object', fields: Object.fromEntries(Object.entries(s.target as Record<string, Record<string, unknown>>)
        .map(([group, table]) => [group, tableSchema(table, [name, group], 'nested')])) };
    } else schema = schemaOf(s.target, [name]);
    sections[name] = { kind: s.kind, file: s.file, note: s.note, schema };
  }
  return {
    ...CONTENT_FORMAT,
    file: 'content/content.json',
    sections,
    layerOrder: { note: 'Drawing order of the character layers, lowest first: every slot once.', enum: 'layerSlots' },
    enums: allEnums(),
    rules: [
      'Only the sections and fields you change are needed; everything else keeps the game value.',
      'Colours are "#rrggbb". Lists replace the whole list. Bad values are skipped with a warning (CONTENT_REPORT in the console).',
      'New entry in a table (newEntries: true): give an id and the fields to change; the rest is copied from "like" (an existing id) or from the first entry.',
      'A new chain, obstacle, enemy or outfit needs its pictures: add them in "sprites" ({ "like": "<existing key>" }) and draw them in the graphics pack.',
      'Names of new things go in "texts" (chain_<id>, item_<slot>_<id>, ...), in every language you can.',
    ],
  };
}
