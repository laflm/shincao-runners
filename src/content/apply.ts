import { SPRITE_KEYS, SPRITES } from '../config/assets';
import { CHAIN_IDS, CHAINS } from '../config/chains';
import { LAYERS } from '../config/character';
import { VEHICLE_IDS, VEHICLES } from '../config/vehicles';
import { enumFor, fromHex, isColor, isNullable } from './rules';
import { CONTENT_SECTIONS, LAYER_ORDER_SECTION } from './sections';

/** What happened while applying a content pack (shown in the console, read by the bots). */
export interface ContentReport {
  applied: string[];
  added: string[];
  warnings: string[];
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * Checks one value against the current one (same type, allowed enum, colour, nullable).
 * Returns the value to store, or undefined if it is refused.
 */
function checkValue(current: unknown, value: unknown, path: string[], report: ContentReport): unknown {
  const where = path.join('.');
  const refuse = (why: string) => { report.warnings.push(`${where}: ${why}`); return undefined; };
  if (value === null) return current === null || isNullable(path) ? null : refuse('cannot be null');
  if (typeof current === 'number') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && isColor(path)) return fromHex(value) ?? refuse(`"${value}" is not a #rrggbb colour`);
    return refuse('number expected');
  }
  if (typeof current === 'string' || (current === null && typeof value === 'string')) {
    if (typeof value !== 'string') return refuse('text expected');
    const allowed = enumFor(path);
    if (allowed && !allowed.values.includes(value)) return refuse(`"${value}" is not one of ${allowed.name}`);
    return value;
  }
  if (typeof current === 'boolean') return typeof value === 'boolean' ? value : refuse('true or false expected');
  if (Array.isArray(current) || (current === null && Array.isArray(value))) {
    if (!Array.isArray(value)) return refuse('list expected');
    const model = Array.isArray(current) ? current[0] : value[0];
    const out: unknown[] = [];
    for (let i = 0; i < value.length; i += 1) {
      const item = model === undefined ? value[i] : checkValue(model, value[i], [...path, '*'], report);
      if (item === undefined) return refuse(`item ${i} refused, list kept`);
      out.push(item);
    }
    return out;
  }
  if (isObject(current)) {
    if (!isObject(value)) return refuse('object expected');
    const next = clone(current);
    mergeInto(next, value, path, report, false);
    return next;
  }
  return refuse('cannot be changed');
}

/** Merges `patch` into `target` field by field. `allowNew` = new ids allowed at this level. */
function mergeInto(target: Record<string, unknown>, patch: Record<string, unknown>, path: string[], report: ContentReport, allowNew: boolean | 'nested'): void {
  for (const [key, value] of Object.entries(patch)) {
    const here = [...path, key];
    if (!Object.hasOwn(target, key)) {
      if (allowNew === false) { report.warnings.push(`${here.join('.')}: unknown field, skipped`); continue; }
      if (allowNew === 'nested') { report.warnings.push(`${here.join('.')}: unknown group, skipped`); continue; }
      addEntry(target, key, value, here, report);
      continue;
    }
    const checked = checkValue(target[key], value, here, report);
    if (checked !== undefined) target[key] = checked;
  }
}

/** New id in a table: a copy of a model entry (the "like" entry, or the first one), then the given fields. */
function addEntry(table: Record<string, unknown>, key: string, value: unknown, path: string[], report: ContentReport): void {
  if (!/^[a-z0-9_.-]+$/i.test(key)) { report.warnings.push(`${path.join('.')}: bad id (letters, digits, _ . - only)`); return; }
  if (typeof value === 'string' && typeof Object.values(table)[0] === 'string') {
    table[key] = value; // new text
    report.added.push(path.join('.'));
    return;
  }
  if (!isObject(value)) { report.warnings.push(`${path.join('.')}: object expected for a new entry`); return; }
  const { like, ...fields } = value;
  const modelKey = typeof like === 'string' && Object.hasOwn(table, like) ? like : Object.keys(table)[0];
  if (modelKey === undefined) { report.warnings.push(`${path.join('.')}: no model to copy`); return; }
  if (typeof like === 'string' && modelKey !== like) report.warnings.push(`${path.join('.')}: "like": "${like}" unknown, copied from "${modelKey}"`);
  const entry = clone(table[modelKey]) as Record<string, unknown>;
  mergeInto(entry, fields, path, report, false);
  table[key] = entry;
  report.added.push(path.join('.'));
}

/** Lists of ids computed from the tables: refreshed in place after new entries. */
function refreshIds(): void {
  const refill = <T>(list: T[], keys: string[]) => { list.splice(0, list.length, ...(keys as T[])); };
  refill(SPRITE_KEYS, Object.keys(SPRITES));
  refill(CHAIN_IDS, Object.keys(CHAINS));
  refill(VEHICLE_IDS, Object.keys(VEHICLES));
}

/** New drawing order of the character layers: every slot once. */
function applyLayerOrder(order: unknown, report: ContentReport): void {
  const slots = LAYERS.map((l) => l.slot as string);
  if (!Array.isArray(order) || order.length !== slots.length || new Set(order).size !== slots.length || !order.every((s) => slots.includes(s as string))) {
    report.warnings.push(`${LAYER_ORDER_SECTION}: must list every slot once (${slots.join(', ')})`);
    return;
  }
  const bySlot = new Map(LAYERS.map((l) => [l.slot as string, l]));
  LAYERS.splice(0, LAYERS.length, ...order.map((s) => bySlot.get(s as string)!));
  report.applied.push(LAYER_ORDER_SECTION);
}

/**
 * Applies a content pack to the game data, in place. Bad values are skipped with a warning;
 * the game keeps its own value for them. Must run before the game is built (src/main.ts).
 */
export function applyContent(pack: unknown): ContentReport {
  const report: ContentReport = { applied: [], added: [], warnings: [] };
  if (!isObject(pack)) {
    report.warnings.push('content pack: object expected');
    return report;
  }
  for (const name of Object.keys(pack)) {
    if (name !== LAYER_ORDER_SECTION && name !== 'format' && name !== 'version' && name !== 'game' && !(name in CONTENT_SECTIONS)) report.warnings.push(`${name}: unknown section, skipped`);
  }
  for (const [name, section] of Object.entries(CONTENT_SECTIONS)) {
    const value = pack[name];
    if (value === undefined) continue;
    if (Array.isArray(section.target)) {
      const checked = checkValue(section.target, value, [name], report);
      if (Array.isArray(checked)) section.target.splice(0, section.target.length, ...checked);
    } else if (!isObject(value) || !isObject(section.target)) {
      report.warnings.push(`${name}: object expected`);
      continue;
    } else if (section.kind === 'nested') {
      for (const [group, entries] of Object.entries(value)) {
        const table = section.target[group];
        if (!isObject(table)) { report.warnings.push(`${name}.${group}: unknown group, skipped`); continue; }
        if (!isObject(entries)) { report.warnings.push(`${name}.${group}: object expected`); continue; }
        mergeInto(table, entries, [name, group], report, true);
      }
    } else {
      mergeInto(section.target, value, [name], report, section.kind === 'table');
    }
    report.applied.push(name);
    if (name === 'sprites') refreshIds(); // the next sections may use the new pictures
  }
  if (pack[LAYER_ORDER_SECTION] !== undefined) applyLayerOrder(pack[LAYER_ORDER_SECTION], report);
  refreshIds();
  return report;
}

export type { Json };
