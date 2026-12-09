# GENESIS Engine: support for Shin Cao Runners

What GENESIS Engine needs to edit this game's graphics. Generated files: `genesis/adapter.json` and `genesis/default-pack/` (run `npm run genesis` to refresh them after a change in `src/config/assets.ts`).

## 1. Read the adapter
`genesis/adapter.json` (`format: "genesis-adapter"`, `version: 2`):
- `sprites[]`: one entry per editable picture: `key`, `file`, `category`, `frameWidth`, `frameHeight`, `frames`, `animations` (frame indexes + fps), `anchor` (0..1, the point placed on the object position), `worldSize` (size in the game, in metres; `null` = stretched), `notes` (what to draw).
- `palette`: every theme color (`#rrggbb`).
- `entities`: which obstacle, enemy and chain uses which sprite. `entities.chains.<id>` = `{ icon, projectile, attack, wear }` (`projectile` is `null` for dash chains).
- `character`: grid shared by every character piece (frame size, 12 frames, animations, anchor, worldSize).
- `layers`: character layers from the LOWEST to the HIGHEST: `slot`, `tint` (colour channel or `null`), `optional`, `source` (`item`, or `equipped-chain`), `items` (id → sprite key).
- `tints`: colours offered per channel (`skin`, `hair`).

## 2. Edit
- Open `genesis/default-pack/`: every PNG is the placeholder at the exact size, a ready template.
- Images are **horizontal strips**, frame 0 on the left, transparent PNG. Any resolution works if the frame aspect ratio is kept; `frameWidth`/`frameHeight` in pack.json then give the new size.
- Animation preview: play `animations[name].frames` at `fps`.
- Palette editor: write changed colors in `pack.json > palette`.

## 3. Export (ZIP or folder)
```
pack.json
<file>.png ...
```
pack.json:
```json
{
  "format": "genesis-pack", "version": 1, "game": "shin-cao-runners",
  "palette": { "road": "#2a2240" },
  "sprites": { "obstacle.barrier": { "file": "obstacle_barrier.png", "frameWidth": 160, "frameHeight": 80 } }
}
```
Only changed sprites need to be listed. Unknown keys and missing images are ignored by the game (warning in the console), so a partial pack never breaks it.

## 4. Install in the game
Copy the exported files into `public/assets/pack/` of the game repository, then build. To try a pack without copying it: `?pack=<url of pack.json>` in the address bar.

## Changes needed in GENESIS Engine (current version made for Black Boy Go!)
- Choose the game from `adapter.json` instead of the fixed Black Boy Go! list.
- Support `anchor`, `worldSize`, `animations` and the `palette` section.
- Export `pack.json` in the format above (`format: "genesis-pack"`).

## Step 4 additions
- 21 sprites now (was 15). New: `projectile.spark`, `projectile.breaker` (player shots, 2-frame `fly` animation), `fx.dash` (dash aura around the player, new category `fx`), `icon.chain_spark`, `icon.chain_breaker`, `icon.chain_phantom` (64×64, attack button and chains screen).
- `obstacle.van` is now seen **from the front** (it drives towards the player): redraw it as a van front with headlights.
- The category list gains `fx`: GENESIS Engine should accept unknown categories and show them as their own group.

## Step 5 additions (adapter version 2)
- `version` is now **2**: `layers` became a list of objects (was an empty list) and `character` and `tints` were added.
- The single `player` sprite is **gone**. The player is made of 24 pieces, category `layer`, keys `layer.<slot>.<id>` (body ×1, mouth ×2, eyes ×2, eyebrows ×2, hair ×3, shoes ×2, pants ×3, t-shirt ×3, chain ×3, accessory ×3).
- Every piece has the SAME grid: 96 × 160 per frame, 12 frames: 0–3 run, 4 jump, 5 slide, 6 hit, 7 attack, 8 dash, 9 lane left, 10 lane right, 11 facing the camera. Pieces must line up on this grid so any combination works.
- Face pieces (mouth, eyes, eyebrows) are only drawn on frame 11; their other frames stay empty.
- Tinted layers (`tint` not null: body, eyebrows, hair) must be drawn in **light grey**: the game multiplies them by the colour the player picks.
- `entities.chains.<id>.wear`: the piece shown in the `chain` layer when that chain is equipped.
- GENESIS Engine should: show the layers stacked in `layers` order with one item per slot (live preview of a combination), let the user pick a tint from `tints` for preview, and export each piece as its own PNG.

## Step 5 changes (asked after the first delivery)
- The body has ONE shape now: `layer.body.slim` and `layer.body.broad` are replaced by `layer.body.base` (still tinted with the skin colour).
- The top is no longer tinted: `tints.shirt` is gone and the shirt layer has `tint: null`. `layer.shirt.tee`, `layer.shirt.hoodie` and `layer.shirt.tank` are drawn in their **own colours** (white tee, navy hoodie, red tank top).
- 44 sprites in total; tinted layers are now body, eyebrows and hair.

## Views, stolen cars and walls (asked after step 5; adapter still version 2, fields only added)
- 47 sprites now (was 44). New:
  - `obstacle.roadblock` (160×160, 1 frame): tall concrete road block used by the walls of the intense sequences.
  - `obstacle.parked_car` (160×160, 1 frame): parked car seen from BEHIND. The player steals it by touching its side.
  - `vehicle.car` (160×144, 2 frames, animation `drive`): the stolen car driven by the player, seen from behind. New category `vehicle`.
- `entities.obstacles.<id>.vehicle`: the vehicle a parked obstacle gives (`null` for normal obstacles).
- `entities.vehicles.<id>` = `{ drive, parked[] }`: picture while driving and the parked pictures that give it. Planes will be added the same way later.
- The game now has two camera views (low run view, wide drive view). Sprites do not change with the view: draw them as before (anchor at the feet, `worldSize` in metres). In the run view the character is about a third of the screen height, so character pieces are seen big: details at 96×160 are worth it.
- GENESIS Engine should: accept the `vehicle` category as its own group, and preview `vehicle.car` with its `drive` animation.


## Step 6: coins, bonuses, revive item (adapter still version 2, fields only added)
- 53 sprites now (was 47). New:
  - `pickup.coin` (48×48, 4 frames, animation `spin`): coin turning on itself (face, three-quarter, edge, three-quarter). Anchor at its centre. New category `pickup`.
  - `pickup.magnet`, `pickup.shield`, `pickup.doubler` (64×64, 2 frames, animation `glow`): bonuses floating above the road. The same pictures are shown in the HUD next to the bonus timer.
  - `fx.shield` (96×160, 2 frames, animation `pulse`): bubble over the player while the shield is on (transparent centre, same anchor as the character).
  - `icon.revive` (64×64): the special "second chance" item (shop, inventory, "Continue?" screen).
- New entity sections: `entities.pickups.<id>` = `{ sprite, bonus }`, `entities.bonuses.<id>` = `{ icon, duration }`, `entities.specialItems.<id>` = `{ icon }`, `entities.effects` = `{ dash, shield }`.
- Outfit pieces are now SOLD in the shop (price in `src/config/character.ts`). The shop shows each piece zoomed on its visible pixels (frame 11, facing the camera): draw frame 11 of every outfit with care.
- GENESIS Engine should: accept the `pickup` category as its own group and preview `pickup.coin` with its `spin` animation.

## Adapter version 3: every game value editable (content pack)
- `adapter.version` is now **3**. Graphics fields are unchanged.
- New `content` field: `sections.<name>` = `{ kind, file, note, schema }` for 38 sections (chains, obstacles, enemies,
  speed, pursuit, pacing, camera views, economy, prices, revive, tutorial, intro, controls, theme, texts in 5 languages...),
  `enums` (allowed values: sprite keys, chain ids, avoid modes, attack kinds, end screens, layer slots, locales...),
  `layerOrder` (character drawing order) and `rules`.
- Field types in a schema: `number`, `color` ("#rrggbb"), `boolean`, `string` (optional `enum` name, `nullable`),
  `array` (`items`), `object` (`fields`), `table` (`entry` schema + `newEntries`).
- New generated file `genesis/default-content.json` (all current values) and hand-written `genesis/example-content.json`.
- New `exports` field: install paths of the graphics pack and of the content pack, and the test URL.
- The game reads `content/content.json` at start-up (or `?content=<url>`), applies it before building anything,
  and writes `CONTENT_REPORT` (applied, added, warnings) in the console.

## Changes needed in GENESIS Engine (version 3)
- Read `content.sections` and build one form per section from its schema (tables as lists of entries with "add from model").
- Colour pickers for `color` fields, drop-downs for `enum` fields (values in `content.enums`; `spriteKeys` must include
  the sprites added in the same pack), a texts table with the 5 languages side by side.
- Export only the sections changed into `content.json`, next to `pack.json`.
- When a new chain/obstacle/enemy/outfit is added, offer to create its sprites (copy of the model's sprite spec).

## Multiplayer race (adapter still version 3, fields only added)
- 55 sprites now (was 53). New:
  - `vehicle.system_car` (160×144, 2 frames, animation `drive`): black and red car of a System player (a player caught by the System), seen from behind.
  - `rival.runner` (96×160, 4 frames, animation `run`): another runner of the race seen from behind, NEUTRAL colours (the game draws a coloured ring under him: `multiplayer.colors`). New category `rival`.
- Other players driving use `vehicle.car`. The local player keeps his layered character.
- New vehicle `system` in `entities.vehicles` (never parked). New field `shop` in vehicles (false = not sold).
- New content section `multiplayer` (players, lanes per player, contacts, System players, rewards, bots, colours `#rrggbb`).
- Scenery: `buildingOffset` is replaced by `buildingGap` (distance from the road EDGE: the road gets wider in a race).
- GENESIS Engine should: accept the `rival` category; preview `rival.runner` with a coloured ring for each of `multiplayer.colors`.

## Faster walls and fewer coins (adapter still version 3, fields only added)
- `pacing.forceMoveMin` and `pacing.forceMoveMax` are now 1.5: a wall every 1.5 s in intense phases.
- New `pacing` fields: `wallEnemyChance`, `wallOpenLaneChance`, `wallVehicleChance` (numbers 0..1) and `wallVehicleKind` (enum `obstacleKinds`). `pacing.wallKinds.*` is now checked against `obstacleKinds` too.
- Fewer coins: `pickupSettings.coinTrailChance` 0.45 (was 0.75), `pickupSettings.maxCoinsPerTrail` 6 (was 8).
- No sprite change.

## Varied controls in intense phases (adapter still version 3, fields only added)
- A control (every `pacing.forceMoveMin`..`forceMoveMax` s, now 1.5) is no longer always a wall. New `pacing` fields:
  - `controls`: object of 4 numbers `wall`, `jumpRow`, `slideRow`, `mixed` (relative chances, 0 = never);
  - `wallEvery` (number: a wall at least every N controls, 0 = no rule), `noRepeat` (boolean);
  - `jumpKinds`, `slideKinds` (lists, enum `obstacleKinds`), `rowEnemyChance` (number 0..1).
- `pacing.wallVehicleChance` is now 0.2 (was 0.12): parked cars also appear in the blocked lane of mixed rows.
- New vehicle field `smashes` (list, enum `smashable`: 'jump', 'slide'): what a vehicle drives through without a hit.
- `multiplayer.bots.freezePerSecond` is now 0.06 (was 0.12): controls come twice as often.
- GENESIS Engine should: show `controls` as 4 sliders, and offer `jumpKinds` / `slideKinds` as multi-selects of obstacles.
- No sprite change.
