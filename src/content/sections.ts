import { SPRITES } from '../config/assets';
import { CAMERA, CAMERA_VIEWS } from '../config/camera';
import { CHAINS, CHAIN_SETTINGS } from '../config/chains';
import { CHARACTER_SETTINGS, ITEMS, LAYERS, TINTS } from '../config/character';
import { GAMEPAD, KEYBOARD, TOUCH } from '../config/controls';
import { ECONOMY, SHOP, SPECIAL_ITEMS } from '../config/economy';
import { BULLET, ENEMIES } from '../config/enemies';
import { INTRO } from '../config/intro';
import { LANES } from '../config/lanes';
import { MOVEMENT } from '../config/movement';
import { OBSTACLES } from '../config/obstacles';
import { PACING } from '../config/pacing';
import { BONUSES, PICKUP_SETTINGS, PICKUPS } from '../config/pickups';
import { PLAYER_HITBOX, PLAYER_SHAPE } from '../config/player';
import { PURSUIT } from '../config/pursuit';
import { END_SEQUENCE, REVIVE } from '../config/run-flow';
import { RUN } from '../config/run';
import { SCENERY } from '../config/scenery';
import { SIDE_COLLISIONS } from '../config/side-collisions';
import { SPEED } from '../config/speed';
import { THEME } from '../config/theme';
import { TRACK } from '../config/track';
import { TUTORIAL } from '../config/tutorial';
import { VEHICLES } from '../config/vehicles';
import { MULTIPLAYER } from '../config/multiplayer';
import { LOCALES } from '../i18n';

/**
 * Everything GENESIS Engine can edit in the game data (content pack `content/content.json`).
 * Each section points to the config object the game really uses: a content pack changes it in place
 * at start-up, before the game is built. Adding a section here is enough to make a config editable
 * (schema, default content and loading follow by themselves).
 *
 * kind:
 *  settings = plain values (numbers, texts, switches, lists)
 *  table    = entries keyed by id; a content pack may change them AND add new ones (copied from the first entry)
 *  nested   = table of tables (outfits per slot): new ids allowed inside an existing slot
 *  fixed    = entries keyed by id that need code to exist: values editable, no new entries
 */
export type SectionKind = 'settings' | 'table' | 'nested' | 'fixed';

export interface ContentSection {
  target: unknown;
  kind: SectionKind;
  /** Where the values live in the code, and what they do (shown in GENESIS Engine). */
  file: string;
  note: string;
}

export const CONTENT_SECTIONS: Record<string, ContentSection> = {
  // Pictures first: new entries below may use new sprites.
  sprites: { target: SPRITES, kind: 'table', file: 'src/config/assets.ts', note: 'Sprite catalog. New sprite: { "like": "<existing key>", ...fields to change }.' },
  vehicles: { target: VEHICLES, kind: 'table', file: 'src/config/vehicles.ts', note: 'Stealable vehicles: fuel, boost, upgrades.' },
  bonuses: { target: BONUSES, kind: 'fixed', file: 'src/config/pickups.ts', note: 'Bonus durations and HUD icons (a new bonus needs code for its effect).' },
  pickups: { target: PICKUPS, kind: 'fixed', file: 'src/config/pickups.ts', note: 'Coins and bonus pickups on the road.' },
  pickupSettings: { target: PICKUP_SETTINGS, kind: 'settings', file: 'src/config/pickups.ts', note: 'Coin trails, bonus chance, magnet reach.' },
  obstacles: { target: OBSTACLES, kind: 'table', file: 'src/config/obstacles.ts', note: 'Obstacles: geometry, how to get past (avoid), penalty, chance.' },
  enemies: { target: ENEMIES, kind: 'table', file: 'src/config/enemies.ts', note: 'System agents: size, hp, shield, shots, chance.' },
  bullet: { target: BULLET, kind: 'settings', file: 'src/config/enemies.ts', note: 'Enemy shot.' },
  chains: { target: CHAINS, kind: 'table', file: 'src/config/chains.ts', note: 'Shincao chains: attack, stats, growth per level, prices, pictures.' },
  chainSettings: { target: CHAIN_SETTINGS, kind: 'settings', file: 'src/config/chains.ts', note: 'Starter chain and shared chain rules.' },
  items: { target: ITEMS, kind: 'nested', file: 'src/config/character.ts', note: 'Outfit pieces per slot: picture and price (0 = free).' },
  tints: { target: TINTS, kind: 'fixed', file: 'src/config/character.ts', note: 'Skin and hair colours offered.' },
  characterSettings: { target: CHARACTER_SETTINGS, kind: 'settings', file: 'src/config/character.ts', note: 'Character creation switches.' },
  speed: { target: SPEED, kind: 'settings', file: 'src/config/speed.ts', note: 'Running speed curve.' },
  movement: { target: MOVEMENT, kind: 'settings', file: 'src/config/movement.ts', note: 'Lane change, jump, slide.' },
  lanes: { target: LANES, kind: 'settings', file: 'src/config/lanes.ts', note: 'Number of lanes and starting lane.' },
  player: { target: PLAYER_SHAPE, kind: 'settings', file: 'src/config/player.ts', note: 'Player size.' },
  playerHitbox: { target: PLAYER_HITBOX, kind: 'settings', file: 'src/config/player.ts', note: 'Player collision box.' },
  pursuit: { target: PURSUIT, kind: 'settings', file: 'src/config/pursuit.ts', note: 'System gauge: thresholds, penalties, decay.' },
  sideCollisions: { target: SIDE_COLLISIONS, kind: 'settings', file: 'src/config/side-collisions.ts', note: 'Edge and side hits.' },
  pacing: { target: PACING, kind: 'settings', file: 'src/config/pacing.ts', note: 'Controls every N s in intense phases (wall, jump row, slide row, mixed row), what goes in them, and rests.' },
  track: { target: TRACK, kind: 'settings', file: 'src/config/track.ts', note: 'Course generation.' },
  cameraViews: { target: CAMERA_VIEWS, kind: 'fixed', file: 'src/config/camera.ts', note: 'Main (run) and wide (driving) views.' },
  camera: { target: CAMERA, kind: 'settings', file: 'src/config/camera.ts', note: 'Virtual size, view per situation, transition.' },
  scenery: { target: SCENERY, kind: 'settings', file: 'src/config/scenery.ts', note: 'Buildings along the road.' },
  theme: { target: THEME, kind: 'settings', file: 'src/config/theme.ts', note: 'Title and colours.' },
  economy: { target: ECONOMY, kind: 'settings', file: 'src/config/economy.ts', note: 'Start coins, score, rewards.' },
  specialItems: { target: SPECIAL_ITEMS, kind: 'fixed', file: 'src/config/economy.ts', note: 'Special items (revive): price, icon.' },
  shop: { target: SHOP, kind: 'settings', file: 'src/config/economy.ts', note: 'Shop behaviour.' },
  endSequence: { target: END_SEQUENCE, kind: 'settings', file: 'src/config/run-flow.ts', note: 'Order of the end screens.' },
  revive: { target: REVIVE, kind: 'settings', file: 'src/config/run-flow.ts', note: 'Revive rules.' },
  tutorial: { target: TUTORIAL, kind: 'settings', file: 'src/config/tutorial.ts', note: 'Guided first run.' },
  intro: { target: INTRO, kind: 'settings', file: 'src/config/intro.ts', note: 'Story screens (text keys).' },
  run: { target: RUN, kind: 'settings', file: 'src/config/run.ts', note: 'Run options.' },
  multiplayer: { target: MULTIPLAYER, kind: 'settings', file: 'src/config/multiplayer.ts', note: 'Multiplayer race: players, contacts, System players, rewards, bots, colours.' },
  keyboard: { target: KEYBOARD, kind: 'fixed', file: 'src/config/controls.ts', note: 'Keys per action (AZERTY by default).' },
  touch: { target: TOUCH, kind: 'settings', file: 'src/config/controls.ts', note: 'Swipe settings.' },
  gamepad: { target: GAMEPAD, kind: 'settings', file: 'src/config/controls.ts', note: 'Gamepad buttons.' },
  // Texts last: new chains or items need their names.
  texts: { target: LOCALES, kind: 'nested', file: 'src/i18n/locales/*.ts', note: 'Every text in the 5 languages. New keys allowed (names of new chains: chain_<id>, items: item_<slot>_<id>).' },
};

/** Drawing order of the character layers (special section: a list of slots, see LAYERS). */
export const LAYER_ORDER_SECTION = 'layerOrder';
export const layerOrder = (): string[] => LAYERS.map((l) => l.slot);
