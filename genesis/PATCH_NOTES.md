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
