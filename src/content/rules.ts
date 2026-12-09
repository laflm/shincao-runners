import { SPRITES } from '../config/assets';
import { CAMERA_VIEWS } from '../config/camera';
import { CHAINS } from '../config/chains';
import { LAYERS } from '../config/character';
import { SPECIAL_ITEMS } from '../config/economy';
import { ENEMIES } from '../config/enemies';
import { OBSTACLES } from '../config/obstacles';
import { BONUSES } from '../config/pickups';
import { VEHICLES } from '../config/vehicles';
import { LOCALES } from '../i18n';

/**
 * Value rules of the content pack, by path ('*' = any id or list index).
 * Lists are read when needed, so ids added by the same content pack are allowed.
 */
const ids = (table: object) => () => Object.keys(table);
const fixed = (values: string[]) => () => values;

const ENUMS: Array<[pattern: string, values: () => string[], name: string]> = [
  ['sprites.*.category', fixed(['layer', 'obstacle', 'enemy', 'projectile', 'fx', 'vehicle', 'pickup', 'rival', 'scenery', 'background', 'ui']), 'spriteCategories'],
  ['*.sprite', ids(SPRITES), 'spriteKeys'],
  ['chains.*.icon', ids(SPRITES), 'spriteKeys'],
  ['chains.*.projectileSprite', ids(SPRITES), 'spriteKeys'],
  ['chains.*.wearSprite', ids(SPRITES), 'spriteKeys'],
  ['vehicles.*.driveSprite', ids(SPRITES), 'spriteKeys'],
  ['bonuses.*.icon', ids(SPRITES), 'spriteKeys'],
  ['specialItems.*.icon', ids(SPRITES), 'spriteKeys'],
  ['items.*.*.sprite', ids(SPRITES), 'spriteKeys'],
  ['obstacles.*.avoid', fixed(['jump', 'slide', 'block']), 'avoid'],
  ['enemies.*.avoid', fixed(['jump', 'slide', 'block']), 'avoid'],
  ['obstacles.*.vehicle', ids(VEHICLES), 'vehicleIds'],
  ['vehicles.*.smashes.*', fixed(['jump', 'slide']), 'smashable'],
  ['chains.*.rarity', fixed(['common', 'rare', 'epic', 'legendary']), 'rarities'],
  ['chains.*.attack', fixed(['projectile', 'dash']), 'attackKinds'],
  ['chains.*.dashEnemyEffect', fixed(['defeat', 'pass']), 'dashEnemyEffects'],
  ['pickups.*.bonus', ids(BONUSES), 'bonusIds'],
  ['chainSettings.starter', ids(CHAINS), 'chainIds'],
  ['endSequence.*', fixed(['continue', 'rewards', 'shopPrompt']), 'endScreens'],
  ['tutorial.steps.*.id', fixed(['left', 'right', 'jump', 'slide', 'attack']), 'tutorialSteps'],
  ['tutorial.steps.*.place', fixed(['goLeft', 'goRight', 'jump', 'slide', 'attack']), 'tutorialPlacements'],
  ['tutorial.kinds.block', ids(OBSTACLES), 'obstacleKinds'],
  ['tutorial.kinds.jump', ids(OBSTACLES), 'obstacleKinds'],
  ['tutorial.kinds.slide', ids(OBSTACLES), 'obstacleKinds'],
  ['tutorial.kinds.enemy', ids(ENEMIES), 'enemyKinds'],
  ['pacing.wallKinds.*', ids(OBSTACLES), 'obstacleKinds'],
  ['pacing.wallVehicleKind', ids(OBSTACLES), 'obstacleKinds'],
  ['pacing.jumpKinds.*', ids(OBSTACLES), 'obstacleKinds'],
  ['pacing.slideKinds.*', ids(OBSTACLES), 'obstacleKinds'],
  ['economy.itemReward', ids(SPECIAL_ITEMS), 'specialItemIds'],
  ['camera.runView', ids(CAMERA_VIEWS), 'cameraViews'],
  ['camera.driveView', ids(CAMERA_VIEWS), 'cameraViews'],
  ['layerOrder.*', () => LAYERS.map((l) => l.slot), 'layerSlots'],
];

/** Colours: numbers 0xRRGGBB in the code, "#rrggbb" text in the content pack. */
const COLORS = ['obstacles.*.color', 'obstacles.*.stripe', 'enemies.*.color', 'enemies.*.accent', 'theme.colors.*', 'tints.*.*', 'multiplayer.colors.*'];

/** Texts that may also be null (no picture, not a vehicle, not a bonus). */
const NULLABLE = ['chains.*.projectileSprite', 'obstacles.*.vehicle', 'pickups.*.bonus', 'sprites.*.worldSize'];

const matches = (pattern: string, path: readonly string[]): boolean => {
  const parts = pattern.split('.');
  if (parts[0] === '*' && parts.length === 2) return path[path.length - 1] === parts[1];
  return parts.length === path.length && parts.every((p, i) => p === '*' || p === path[i]);
};

export function enumFor(path: readonly string[]): { name: string; values: string[] } | null {
  const found = ENUMS.find(([pattern]) => matches(pattern, path));
  return found ? { name: found[2], values: found[1]() } : null;
}

export const isColor = (path: readonly string[]): boolean => COLORS.some((p) => matches(p, path));
export const isNullable = (path: readonly string[]): boolean => NULLABLE.some((p) => matches(p, path));

/** All enums by name (for the GENESIS adapter). */
export function allEnums(): Record<string, string[]> {
  const out: Record<string, string[]> = { locales: Object.keys(LOCALES) };
  for (const [, values, name] of ENUMS) out[name] = values();
  return out;
}

export const toHex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
export const fromHex = (s: string): number | null => (/^#[0-9a-f]{6}$/i.test(s) ? Number.parseInt(s.slice(1), 16) : null);
