# Modification guide (steps 1 to 6, multiplayer)

All tunable values are in `src/config/`. After any change run `npm test`, then `npm run dev` and play.

## Where is what

| I want to change | File |
|---|---|
| Lane count, lane width, start lane | `src/config/lanes.ts` |
| Lane change, jump, slide | `src/config/movement.ts` |
| Running speed and acceleration | `src/config/speed.ts` |
| Camera: run view, drive view, transition | `src/config/camera.ts` |
| Side collisions (road edge, side of obstacles) | `src/config/side-collisions.ts` |
| Rhythm: walls (forced lane changes), rests | `src/config/pacing.ts` |
| Stolen vehicles: fuel, boost, levels | `src/config/vehicles.ts` (parked cars: `parked` in `src/config/obstacles.ts`) |
| Fuel gauge look | `src/ui/hud.ts`, `src/ui/styles.css` (`.fuel`) |
| Keyboard, swipe, gamepad | `src/config/controls.ts` |
| Colors, title, fonts | `src/config/theme.ts` |
| Buildings | `src/config/scenery.ts` |
| Size and collision box of the character | `src/config/player.ts` |
| Obstacles (kinds, sizes, colors, frequency) | `src/config/obstacles.ts` |
| Course generation and difficulty | `src/config/track.ts` |
| Restart delay, same or new course after a capture | `src/config/run.ts` |
| Enemies and their shots | `src/config/enemies.ts` |
| Pursuit gauge (thresholds, penalties, decay) | `src/config/pursuit.ts` |
| Chains: attacks, stats, levels, upgrade costs | `src/config/chains.ts` |
| Profile data (coins, owned things, levels, look, progress) | `src/profile/local-profile.ts` |
| Where the profile is stored (SharedProfile, localStorage now, shared account later) | `src/profile/shared-profile.ts` |
| Coins and bonuses on the road (values, trails, chances, durations) | `src/config/pickups.ts` |
| Bonus effects (magnet, shield, double coins) | `src/pickups/bonuses.ts`, `src/pickups/collect.ts` |
| Money: start coins, score, distance and record bonuses, item reward | `src/config/economy.ts` (`ECONOMY`) |
| Special items (revive) and their price | `src/config/economy.ts` (`SPECIAL_ITEMS`) |
| Shop behaviour (play after buying a chain, wear after buying) | `src/config/economy.ts` (`SHOP`) |
| Shop screen | `src/ui/shop-panel.ts`, `src/ui/styles.css` (`.shop`) |
| End of run: screen order, revive rules | `src/config/run-flow.ts` |
| End screens (Continue?, rewards, go to the shop?) | `src/ui/end-screens.ts`, logic in `src/run-flow/end-flow.ts` |
| Which config GENESIS Engine can edit (content pack) | `src/content/sections.ts`, rules in `src/content/rules.ts` |
| Content pack file read at start-up | `src/config/content.ts`, `public/content/content.json` |
| Multiplayer race: players, lanes, contacts, System players, rewards, bots | `src/config/multiplayer.ts` |
| Multiplayer: the ONE System chasing everybody (shared gauge, last runner clock) | `src/config/multiplayer.ts` (`sharedSystem`), logic in `src/multiplayer/shared-system.ts` |
| Multiplayer: pins of the runners on the gauge | `src/ui/hud.ts` (`setGaugeMarkers`), `src/ui/styles.css` (`.gauge-pin`) |
| Multiplayer screens (setup, place, players, results) | `src/ui/race-ui.ts`, `src/ui/styles.css` (`.race-*`) |
| Intro story at the first launch | `src/config/intro.ts`, texts `intro_*` |
| Guided first run (tutorial) | `src/config/tutorial.ts`, logic in `src/run-flow/tutorial.ts` |
| Attack button look | `src/ui/attack-button.ts`, `src/ui/styles.css` |
| Cooldown text on the attack button (rounding, when it disappears) | `src/ui/cooldown-display.ts` |
| Chains screen | `src/ui/chains-panel.ts`, `src/ui/styles.css` |
| Character: layer order, outfits, colours, sprite grid | `src/config/character.ts` |
| Character screen (creation, customization) | `src/ui/character-panel.ts`, `src/ui/styles.css` |
| Character placeholder drawings | `src/assets/character-placeholders.ts` |
| Every picture: keys, frame sizes, anchors, animations | `src/config/assets.ts` |
| Graphics pack (GENESIS Engine) | `public/assets/pack/`, `src/config/pack.ts` |
| Resolution: 2K limit, texture size, character sharpness | `src/config/render.ts`, helpers in `src/assets/resolution.ts` |
| Renderer, FPS display | `src/config/render.ts` |
| Simulation step, default seed | `src/config/simulation.ts` |
| Texts | `src/i18n/locales/*.ts` |
| Deployment on GitHub Pages, boot message | `.github/workflows/deploy-pages.yml`, `index.html`, see `docs/DEPLOY_GITHUB_PAGES.md` |

## Graphics with GENESIS Engine

Every picture of the game is a **sprite key** in `src/config/assets.ts` (character pieces, obstacles, enemies, shots, building fronts, sky, gauge icon). Colors are in `src/config/theme.ts`. The game draws temporary pictures in code (`src/assets/placeholders.ts`) and replaces them with the images of the pack found in `public/assets/pack/`.

### Redraw a picture
1. `npm run genesis`: writes `genesis/adapter.json` and `genesis/default-pack/` (every placeholder as a PNG at the right size).
2. Open the default pack in GENESIS Engine and redraw what you want (example: `obstacle_barrier.png`).
3. Export, copy `pack.json` and the PNG files into `public/assets/pack/`.
4. `npm run dev`: the new picture is used. Nothing to change in the code.

Minimal `public/assets/pack/pack.json` replacing only the barrier and the road color:
```json
{
  "format": "genesis-pack", "version": 1, "game": "shin-cao-runners",
  "palette": { "road": "#2a2240" },
  "sprites": { "obstacle.barrier": { "file": "obstacle_barrier.png" } }
}
```
Rules: PNG in a horizontal strip (frame 0 on the left), as many frames as `frames` in the catalog. Any resolution works, up to 2K (see "2K pictures" below); keep the frame proportions. To try a pack elsewhere: `?pack=https://.../pack.json`; `?pack=none` shows the placeholders.

### 2K pictures (sharp on a 1440 × 2560 screen)
The game draws at the screen's real density, up to 2K portrait (1440 × 2560 real pixels). Pictures can be made at that size:
1. `npm run genesis` also writes `genesis/default-pack-2k/`: every template at its 2K size, with its `pack.json`.
   The 2K size of each sprite is `size2K` in `genesis/adapter.json` (character pieces: 524 × 872 per frame).
2. Draw over these files and export them with their `pack.json` into `public/assets/pack/`, as usual.
3. Big sheets do not fit in one strip (12 frames × 524 px = 6288 px, more than a phone texture). They wrap onto rows:
   `"columns": 7` in pack.json = 7 frames per row, frame 0 top left, left to right then top to bottom.
   ```json
   "layer.body.base": { "file": "layer_body_base.png", "frameWidth": 524, "frameHeight": 872, "columns": 7 }
   ```
   Without `columns`, the picture is read as one strip (old packs work unchanged).
4. The character is composed at the size of its sharpest piece (2K pieces give a 2K character), capped by
   `characterMaxFrameHeight`. Small and 2K pieces can be mixed: small ones are scaled up.

Settings in `src/config/render.ts`:
```ts
maxRenderWidth: 1440,          // most real pixels drawn (width); 1080 = Full HD, lighter on old phones
maxRenderHeight: 2560,
maxTextureSize: 4096,          // widest sheet before wrapping onto rows (4096 works on every phone)
characterMaxFrameHeight: 1024, // sharpest composed character; 512 saves memory
mipmaps: true,                 // smoother big pictures drawn small (PixiJS)
```
Example: limit the game to Full HD. `maxRenderWidth: 1080, maxRenderHeight: 1920`. Then run `npm run genesis`:
`size2K` and the 2K templates follow (they are computed from these numbers and the camera in `src/config/camera.ts`).

Memory: one 2K character piece is about 25 MB once decoded (3668 × 1744 pixels). A full 2K pack of every
outfit is heavy on small phones; redraw in 2K the pictures seen the most (character, obstacles), keep the rest smaller.

### Add a new picture
1. Add a key in `src/config/assets.ts` (size, frames, anchor, worldSize, notes).
2. Optional: a painter in `src/assets/placeholders.ts`. Without one, a grey labelled box is drawn.
3. Use the key (for example `sprite: 'obstacle.pipe'` in an obstacle).
4. `npm run genesis` to update the adapter and the templates. The bots check that `genesis/adapter.json` is up to date.

### Change a placeholder size
Change `frameWidth`/`frameHeight` in `src/config/assets.ts`, then `npm run genesis`. The size in the game is `worldSize` (metres), not the pixels.

## Character (step 5)

The player is made of **layers**, each one its own sprite sheet on the same grid (`CHARACTER_SHEET` in `src/config/character.ts`: 96 × 160 pixels per frame, 12 frames). The game draws them in the order of `LAYERS` (lowest first) into **one** picture each time the look changes, so a run draws a single sprite.

Default order (bottom to top): body, mouth, eyes, eyebrows, hair, **shoes, pants, t-shirt, chain, accessory**.

What the player can choose: face parts, hairstyle, outfits, chain and accessory, plus two colours: **skin** and **hair**. The body has **one shape** (its size is not a choice) and **clothes keep their own colours** (no colour choice for the top). The chain layer shows the **equipped Shincao chain** (its `wearSprite`): equipping a chain changes both the attack and what the character wears.

Frames of every piece: 0–3 run, 4 jump, 5 slide, 6 hit, 7 attack, 8 dash, 9 lane change to the left, 10 to the right, 11 facing the camera (customization screen only: face parts are drawn on this frame only, the player is seen from behind in the run).

### Add an outfit (example: a red bomber jacket)
1. `src/config/assets.ts`, in `LAYER_NOTES`:
```ts
'layer.shirt.bomber': 'Red bomber jacket (own colours).',
```
2. `src/config/character.ts`, in `ITEMS.shirt`:
```ts
bomber: { sprite: 'layer.shirt.bomber', price: 600 },
```
3. Each file of `src/i18n/locales/`: `item_shirt_bomber: 'Bombers',` (one line per language).
4. `npm run genesis`: its template `layer_shirt_bomber.png` (12 frames) appears in `genesis/default-pack/`. Draw it in GENESIS Engine, or add a painter in `src/assets/character-placeholders.ts` (copy `'layer.shirt.tee': shirt('tee')`). Without a painter a grey box is shown.

It appears in the character screen (T-shirt row). `price` is used by the shop (step 6).

### Change the layer order (example: accessory under the chain)
`src/config/character.ts`, move the line `{ slot: 'accessory', ... }` above `{ slot: 'chain', ... }` in `LAYERS`. Nothing else to change. The unit test "stacks shoes < pants < t-shirt < chain < accessory" documents the order asked in the game brief: update it if you change that order on purpose.

### Add a layer (example: a backpack between the t-shirt and the chain)
1. `src/config/character.ts`: add `'backpack'` to the `Slot` type, a line `{ slot: 'backpack', tint: null, source: 'item', optional: true }` at the right place in `LAYERS`, a group `backpack: { small: { sprite: 'layer.backpack.small', price: 300 } }` in `ITEMS`, and `backpack: null` in `DEFAULT_APPEARANCE.items`.
2. `src/config/assets.ts`: `'layer.backpack.small': 'Small backpack seen from behind.',` in `LAYER_NOTES`.
3. Locales: `slot_backpack` and `item_backpack_small` in the 5 files.
4. `npm run genesis`. The screen shows a new row; old saves get "none".

### Add a colour or a colour channel
- New colour: add it to the list in `TINTS` (example: `hair: [..., 0x00a86b]`). A new swatch appears.
- Tinted layers are **multiplied** by the colour: draw them in light grey (GENESIS Engine too). A layer with `tint: null` keeps its own colours.
- New channel (example: give back a top colour): add `'shirt'` to `TintChannel`, a list in `TINTS` (`shirt: [0xf2f2f7, 0xff2d55, ...]`), a default index in `DEFAULT_APPEARANCE.tints` (`shirt: 0`), `tint: 'shirt'` on the shirt line of `LAYERS`, `tint_shirt` in the 5 locales, and draw the tops in light grey (in `src/assets/character-placeholders.ts`, remove their colours from `SHIRT_COLORS`).
- Colour of a top without a choice for the player: `SHIRT_COLORS` in `src/assets/character-placeholders.ts` (placeholders), or redraw the top in GENESIS Engine.

### Give back a body size choice (example: a broad body)
1. `src/config/character.ts`, in `ITEMS.body`: `broad: { sprite: 'layer.body.broad', price: 0 },`.
2. `src/config/assets.ts`, in `LAYER_NOTES`: `'layer.body.broad': 'Broad body. LIGHT GREY, tinted with the skin colour.',`.
3. Locales: `item_body_broad` in the 5 files. Painter (optional): copy `body()` in `src/assets/character-placeholders.ts` with wider shoulders.
4. `npm run genesis`. The "Body" row appears by itself as soon as a slot has two choices or more.
5. The unit test "the body size is not a choice and clothes cannot be recoloured" (`tests/unit/character.test.ts`) documents the current rule: update it when you change that rule on purpose (same for a top colour).

### Other character settings
- Start look: `DEFAULT_APPEARANCE` (item ids and colour indexes).
- Creation screen at the first launch: `CHARACTER_SETTINGS.openCreatorOnFirstLaunch`.
- Character size in the run: `CHARACTER_SHEET.worldSize`. Frame size of the pieces: `frameWidth`/`frameHeight` (then `npm run genesis`).
- Show the creation screen again: in the browser console `localStorage.removeItem('shincao.profile.v1')` (also resets coins and chains).

### Change an animation
`CHARACTER_SHEET.animations` gives the frames of each animation (shared by every piece). The choice of animation during a run is in `playerAnimation` (`src/render/draw-player.ts`), for example how long the attack pose lasts (`ATTACK_POSE`).

## Views, side collisions, stolen cars, rhythm

### The two camera views
`src/config/camera.ts` has two views: `main` (normal run, low camera) and `wide` (the old view, used while driving). Each value is explained in the file. Examples:
```ts
// Character a bit smaller in the run view (fraction of the screen height, was 0.34):
main: { ..., playerScreenShare: 0.3, ... }
// Lower camera still (horizon closer to the player line; was 0.42):
main: { ..., horizon: 0.5, ... }
// Camera follows the player more when changing lanes (1 = always centred, was 0.8):
main: { ..., followX: 1, ... }
```
`CAMERA.transitionTime` sets how long the switch between the views takes (seconds). `CAMERA.runView` and `CAMERA.driveView` choose which view is used when: `driveView: 'main'` keeps the low view while driving.
To add a third view: add an entry in `CAMERA_VIEWS` (same fields), then name it in `runView` or `driveView`.
Keep `nearDepth` above `-focal` (a unit test checks it): closer than that, things behind the camera would be drawn.
Things that passed behind the player fade out (`BEHIND_FADE` in `src/render/draw-entities.ts`) so the low camera never hides the runner.

Building heights: `src/config/scenery.ts` (`buildingMinHeight`, `buildingMaxHeight`). Taller = more building tops out of the picture in the run view.

### Side collisions
`src/config/side-collisions.ts`:
```ts
edgePenalty: 0,        // bumping the road edge costs nothing (was 8)
edgeCostsOnEmptyRoad: true, // also count it on ?obstacles=0
sidePenalty: 25,       // side hits cost as much as a normal hit (was 15)
bounceBack: false,     // stay in the new lane after a side hit
```
A side hit = the player changes lane INTO something already beside them. Running into its front is a normal hit (penalty from `src/config/obstacles.ts`). The rule is in `src/entities/side-collision.ts` (`isSideContact`).

### Stolen cars
A parked car is an obstacle with `vehicle: 'car'` (`parked` in `src/config/obstacles.ts`). Touching its SIDE while changing lane steals it; running into its back is a hit. Parked cars appear more or less often with `weight`, from `minDistance`:
```ts
parked: { ..., weight: 3, minDistance: 60, ... }  // more cars, sooner (was 1.5 and 120)
```
Driving (`src/config/vehicles.ts`):
```ts
car: { ..., fuel: 8, speedBoost: 10, ... }   // longer ride, faster (was 6 s and 8)
car: { ..., pushBackOnSteal: 25, ... }       // stealing pushes the System further back (was 15)
car: { ..., wreckPenalty: 10, ... }          // wrecking the car also brings the System closer (was 0)
```
The fuel gauge is the timer. `fuelPerLevel`, `boostPerLevel` and `maxLevel` are ready for the shop (step 6); a run uses the levels given in `vehicleLevels` (`src/core/state.ts`).
While driving: jump and slide do nothing, touching anything wrecks the car (no hit, short protection `exitProtection`), the camera uses `CAMERA.driveView`.

Add a vehicle (example: a motorbike, planes will work the same way):
1. `src/config/vehicles.ts`: `bike: { driveSprite: 'vehicle.bike', fuel: 4, fuelPerLevel: 1, speedBoost: 12, boostPerLevel: 2, maxLevel: 5, pushBackOnSteal: 10, exitProtection: 1, wreckPenalty: 0, lowFuel: 0.25 }`.
2. `src/config/assets.ts`: add `'vehicle.bike'` (category `vehicle`, animation `drive`) and a parked picture `'obstacle.parked_bike'`.
3. `src/config/obstacles.ts`: `parkedBike: { sprite: 'obstacle.parked_bike', avoid: 'block', vehicle: 'bike', ... }`.
4. Optional: a placeholder drawing in `src/assets/placeholders.ts` (otherwise a labelled box), then `npm run genesis`.

### Rhythm: controls and rests
In an intense phase a "control" comes every `forceMoveMin`..`forceMoveMax` seconds: a row the player must react to.
Its kind is drawn in `controls` (code: `src/world/controls.ts` chooses, `src/world/track.ts` builds):
- `wall`: every lane but one blocked → change lane (the open lane is never the one of the previous wall);
- `jumpRow`: every lane has something to jump over (`jumpKinds`, or an enemy whose `avoid` is 'jump');
- `slideRow`: every lane has something to slide under (`slideKinds`, or a drone);
- `mixed`: one lane blocked, the others alternate jump and slide (the player picks his way).

`src/config/pacing.ts`:
```ts
forceMoveMin: 1.5, forceMoveMax: 1.5,                     // one control every 1.5 s
controls: { wall: 3, jumpRow: 2, slideRow: 2, mixed: 3 }, // relative chances (0 = never)
wallEvery: 3,          // a wall at least every 3 controls (0 = no rule)
noRepeat: true,        // never twice the same control in a row
jumpKinds: ['barrier', 'cone'],
slideKinds: ['sign'],
rowEnemyChance: 0.3,   // a lane of a jump/slide row can be an enemy with the same avoid (drone)
intenseTime: 15,       // seconds of action before a rest
restTime: 2,           // seconds of empty road
```
Examples:
- More jumping: `controls: { wall: 2, jumpRow: 4, slideRow: 1, mixed: 2 }`.
- Walls only (the course before): `controls: { wall: 1, jumpRow: 0, slideRow: 0, mixed: 0 }` and `forceMoveMin: 2.5`, `forceMoveMax: 4`.
- Calmer: `forceMoveMin: 2`, `forceMoveMax: 3`.

What goes into a wall (and into the blocked lane of a mixed row):
```ts
wallKinds: ['roadblock', 'van'],
wallEnemyChance: 0.25,     // a blocked lane holds an enemy that blocks (agent, gunner, shield) instead
wallOpenLaneChance: 0.35,  // the open lane of a wall holds something to jump over or slide under
wallVehicleChance: 0.2,    // a blocked lane is a parked car (steal it from the next lane)
wallVehicleKind: 'parked',
```

A driver cannot jump or slide: the stolen car drives through what is jumped over or slid under
(`smashes: ['jump', 'slide']` in `src/config/vehicles.ts`; `[]` = they wreck it, but then jump and slide rows
become impossible while driving).

Plain walls every 2 s or less (all chances at 0 and `controls` = walls only) fill the whole intense phase
(no jump, no enemy, no car to steal): unit tests then fail on purpose to warn you.
Unit tests check the timing and the kinds of controls (`tests/unit/views-vehicles-pacing.test.ts`).

## Economy, shop, end of run, intro and tutorial (step 6)

### How the money works
- Coins lie on the road in the free lane between two rows of obstacles (`src/config/pickups.ts`). They use their own random stream: changing coins or bonuses never moves an obstacle, and a seed keeps the same course.
- Coins picked up go into the profile as soon as the System catches you (so they can pay a revive).
- At the end of the run: distance bonus, record bonus, and a special item when the run is long enough (`src/config/economy.ts`).
- Everything goes through `SharedProfile` (`src/profile/shared-profile.ts`). The game never writes `localStorage` itself.

### Change the coins on the road
`src/config/pickups.ts`:
```ts
coinTrailChance: 0.25,   // share of gaps with a trail of coins (1 = every gap)
coinSpacing: 4.8,        // smallest distance between two coins of a trail (world units)
coinSpacingTime: 0.44,   // distance between two coins = 0.44 s at the running speed: they spread out as you speed up
maxCoinsPerTrail: 4,
obstacleCoinChance: 0.2, // a coin above a barrier/cone (jump to get it) or under a sign (slide to get it)
coinAboveJump: 0.6,      // height of that coin over the obstacle's top
coinUnderSlide: 0.4,     // height of the coin under a sign
throughTrailChance: 0.15,// a trail that runs THROUGH a barrier/cone/sign: coins before, one above/under, coins after
throughCoins: 2,         // coins before and after the obstacle in such a trail
allLanesTrailChance: 0.04, // rare: a trail of the same length in every lane at once
allLanesItemChance: 0.3,   // rarer: then a bonus ends each of those trails
```
Examples: coins always 3 units apart whatever the speed: `coinSpacing: 3, coinSpacingTime: 0`.
Every-lane trails more often, always with bonuses: `allLanesTrailChance: 0.15, allLanesItemChance: 1`.
No trails through obstacles: `throughTrailChance: 0`.
No coins on obstacles: `obstacleCoinChance: 0`. More coins: `coinTrailChance: 0.5, maxCoinsPerTrail: 6`.
Code: `src/pickups/pickups.ts` (`fillGap` for trails, `coinsOnObstacles` for coins on obstacles) and
`src/pickups/coin-patterns.ts` (`fillBandGap` for every-lane trails, `throughTrails` for trails through obstacles).
Coin value: `PICKUPS.coin.value: 1` (example: `2` = every coin worth two).

### Change a bonus (example: magnet 12 s, shield more frequent)
`src/config/pickups.ts`:
```ts
export const BONUSES = {
  magnet: { duration: 12, icon: 'pickup.magnet' },   // was 8
  ...
};
export const PICKUPS = {
  shield: { ..., weight: 4, minDistance: 150 },      // more often (was 2), sooner (was 250)
};
```
`bonusChance: 0.05` = share of gaps with a bonus instead of coins. `magnetReach: 3` = how far ahead the magnet pulls coins.

### Add a bonus (example: "slow-mo")
1. `src/config/pickups.ts`: add `'slowmo'` to `BonusId`, an entry in `BONUSES` (`{ duration: 6, icon: 'pickup.slowmo' }`) and in `PICKUPS` (`slowmo: { sprite: 'pickup.slowmo', value: 0, bonus: 'slowmo', height: 0.9, weight: 2, minDistance: 300 }`).
2. `src/config/assets.ts`: add the sprite `pickup.slowmo` (copy `pickup.magnet`), and a drawing in `src/assets/pickup-placeholders.ts` (optional: without it a labelled box is drawn).
3. Its effect: read `isOn(state.bonuses, 'slowmo')` where it matters. For slow-mo, in `src/core/simulation.ts` multiply the speed: `state.speed = (...) * (isOn(state.bonuses, 'slowmo') ? 0.7 : 1)`.
4. Texts: `bonus_slowmo` in the 5 files of `src/i18n/locales/`.
The HUD timer, the pickup on the road and the GENESIS adapter follow by themselves.

### Change prices
- Chains: `price` in `src/config/chains.ts` (example: `breaker: { ..., price: 1000 }`).
- Outfits: `price` in `ITEMS` of `src/config/character.ts` (`0` = free from the start).
- Revive item: `SPECIAL_ITEMS.revive.price` in `src/config/economy.ts` (`0` = not sold in the shop).
- Upgrades: `upgradeCosts` of each chain.
- Stolen car upgrades (shop tab "Vehicles"): `upgradeCosts` and `maxLevel` in `src/config/vehicles.ts`; what a level gives: `fuelPerLevel`, `boostPerLevel`.

### Change the rewards
`src/config/economy.ts`:
```ts
score: { perMeter: 1, perCoin: 10, perDefeat: 25 },
distanceBonus: { meters: 100, coins: 2 },   // 2 coins every 100 m
recordBonus: 50,                             // new best distance
itemRewardDistance: 2000,                    // a revive item at 2000 m (0 = never)
```

### Reorder or remove end screens
`src/config/run-flow.ts`:
```ts
export const END_SEQUENCE: EndScreen[] = ['continue', 'rewards', 'shopPrompt'];
```
Examples: `['rewards', 'continue']` asks "Continue?" after the rewards; `['continue', 'rewards']` never asks about the shop; `[]` = no end screen, a tap restarts at once (old behaviour). The rewards are given in every case.

### Change the revive rules
`src/config/run-flow.ts`, `REVIVE`:
```ts
maxPerRun: 1,          // 2 = two revives per run
withItem: true,        // revive with the special item
withAllCoins: true,    // revive by spending the WHOLE balance
minCoins: 1,           // e.g. 100 = the coin option needs at least 100 coins
invulnerable: 2.5,     // seconds of invincibility after the revive
gaugeAfter: 40,        // System gauge after the revive
clearAhead: 14,        // road cleared in front of the player
```

### Shop behaviour
`src/config/economy.ts`, `SHOP`: `playAfterChainPurchase: false` = buying a chain no longer starts a run; `wearAfterOutfitPurchase: false` = a bought outfit is not put on at once.

### Change the intro story
`src/config/intro.ts`: `slides: ['intro_1', 'intro_2', 'intro_3']`. To add a screen, add `'intro_4'` here and the text `intro_4` in the 5 locale files. `enabled: false` = no story (the starter chain is still given). The gift screen uses `giftTitle`, `giftText`, `takeChain` and the chain of `CHAIN_SETTINGS.starter`.

### Change the tutorial
`src/config/tutorial.ts`:
```ts
steps: [
  { id: 'left', place: 'goLeft' },
  { id: 'jump', place: 'jump' },     // reorder or remove steps freely
  { id: 'attack', place: 'attack' },
],
spawnAhead: 28,   // how far ahead each step's row appears
gap: 14,          // distance between two steps
maxGauge: 60,     // nobody gets caught while learning
```
Placements: `goLeft`, `goRight`, `jump`, `slide`, `attack` (what each one puts on the road is in `kinds`). A step ending with a hit is played again. Texts: `tuto_<id>` and `tuto_done`. `enabled: false` = no guided run. To see it again: remove the profile (see "Test switches").

### Connect the shared GENESIS ARCADE account later
`src/profile/shared-profile.ts`: write a new `ProfileBackend` (`read()` returns the saved JSON text, `write(raw)` saves it) for the server, and pass it to `new SharedProfile(myBackend)` in `src/app.ts`. Nothing else in the game changes.

## GENESIS Engine: graphics AND game data

GENESIS Engine edits two things, without touching the code:
- **graphics**: `public/assets/pack/pack.json` + PNG (see "Graphics pack" above);
- **game data**: `public/content/content.json` (content pack). Every config object listed in
  `src/content/sections.ts` can be changed there: chains, prices, obstacles, enemies, speeds, gauge,
  views, economy, revive, tutorial, intro, controls, colours, texts, layer order.

Files for GENESIS Engine (all in `genesis/`, explained in `genesis/README.md`): `adapter.json` (version 3,
with the `content` schema), `default-content.json` (all current values), `example-content.json`, `default-pack/`,
`PATCH_NOTES.md`. After ANY change in `src/config/`, `src/i18n/` or the sprite catalog, run `npm run genesis`
(the bots fail if these files are out of date) and give the whole `genesis/` folder to GENESIS Engine.

### Make a new config editable in GENESIS Engine
1. Keep the values in one exported object in `src/config/` (example: `export const DRIFT = { power: 3, time: 0.5 };`).
2. Add one line in `src/content/sections.ts`:
   ```ts
   drift: { target: DRIFT, kind: 'settings', file: 'src/config/drift.ts', note: 'Drift power and time.' },
   ```
   `kind`: `settings` (values), `table` (entries by id, new ids allowed), `nested` (table of tables), `fixed` (entries by id, no new ids).
3. If a field takes only some values, add its rule in `src/content/rules.ts` (`ENUMS`), a colour in `COLORS`, a field that may be null in `NULLABLE`.
4. `npm run genesis`. The schema, the default content and the loading follow by themselves.

### Try a content pack
`index.html?content=genesis/example-content.json` (served file) or any URL. In the console: `CONTENT_REPORT`
(applied sections, added entries, refused values with the reason). `?content=none` ignores `public/content/content.json`.

### Example: a cheaper Breaker and a new obstacle, without code
`public/content/content.json`:
```json
{
  "chains": { "breaker": { "price": 900 } },
  "sprites": { "obstacle.trash": { "like": "obstacle.cone", "notes": "Trash can" } },
  "obstacles": { "trash": { "like": "cone", "sprite": "obstacle.trash", "weight": 3, "color": "#4caf50" } }
}
```
Then draw `obstacle_trash.png` in the graphics pack (otherwise a labelled box is drawn).

## Multiplayer race (against bots, online later)

### How it works
- `src/multiplayer/race.ts`: a race = one copy of the course per player (same seed, so the same road), each
  simulated by the solo simulation, then `src/multiplayer/contacts.ts` adds the contacts between players.
- The road has `MULTIPLAYER.lanesPerPlayer` lanes per player (`src/multiplayer/lanes.ts`); the course is
  generated band by band (`src/world/track.ts`), so every band keeps a free lane and its own walls.
- Race rules for every runner (`MULTIPLAYER.rules`): `paceByTime` (everybody runs at the race pace; a mistake
  slows you down, it is the only way to overtake) and `keepVehicle` (a stolen car is kept to the end: no fuel,
  a hit slows it instead of wrecking it), and `sharedSystem` (ONE System for everybody, see below).
- One System for everybody (`src/multiplayer/shared-system.ts`), at the same speed for everybody: the running pace
  of the runner in front. When he drives, the System stays on foot for `carDelay` (10 s), then takes his car boost.
  Each runner's gauge is his distance to it, on the same scale for all (the HUD shows one pin per runner).
  A hit slows the runner down (`PURSUIT.stumbleSpeedFactor` for `PURSUIT.hitInvulnerable` s); a car slows to
  `VEHICLES.car.smashSlow` (80 %) for 1 s when it drives through an obstacle. So a runner without mistakes is never
  caught, and too many obstacles = caught. After `catchUpAfter` (2 min) the System also gains very slowly.
- Caught = out: the player waits with the System (role `out`, faded car). When ONE runner is left, every player
  out becomes a System player (`src/multiplayer/system-car.ts`, vehicle `system`) and a clock starts
  (`sharedSystem.lastStandTime`, 15 s): not caught in time = the race ends, he is first ("Escaped!").
- Ranking (`src/multiplayer/ranking.ts`): last caught = 1st, then each hit of a System player on the leader
  moves that System player up one place.
- `src/multiplayer/race-session.ts`: countdown, pause, inputs of each player (`InputSource`: local, bot;
  online = a new remote source), record and replay (`runRaceReplay`).
- Bots: `src/multiplayer/bots.ts` (settings in `MULTIPLAYER.bots`).
- Screens: `src/ui/race-ui.ts` (setup, overlay, results), the app side in `src/multiplayer/race-mode.ts`.
- Other players are drawn by `src/render/draw-rivals.ts` (sprites `rival.runner`, `vehicle.car`, `vehicle.system_car`
  with a coloured ring = `MULTIPLAYER.colors`).
Every value of `src/config/multiplayer.ts` is also editable in GENESIS Engine (content section `multiplayer`).

### Change the number of players or lanes
`src/config/multiplayer.ts`:
```ts
minPlayers: 2,
maxPlayers: 4,        // e.g. 6 (add 2 colours in `colors` and names in `botNames`)
lanesPerPlayer: 3,    // 2 players x 3 = 6 lanes
defaultPlayers: 4,
```

### Change the contacts between players
```ts
contacts: { width: 0.6, depth: 0.9, sidePenalty: 20, rearPenalty: 25 },
```
Side contact = a hit for both (`sidePenalty`), contact from behind = a hit for the one in front (`rearPenalty`).
Example: `rearPenalty: 0` makes contacts from behind harmless.

### Change the System players
```ts
system: { startBehind: 30, speedBonus: 5, aheadSlow: 3, hitPenalty: 30, knockBack: 14, hitCooldown: 2.5 },
leaderCaughtBonus: 300,              // leader caught by the System itself
placeRewards: [400, 200, 100, 50],   // coins per place
```
Example: `speedBonus: 8` = System players catch up faster; `hitCooldown: 5` = fewer hits.

### Change the shared System and the last runner clock
```ts
sharedSystem: {
  fullGap: 60,          // distance System ↔ runner when the gauge is empty (smaller = tighter race)
  followCarBoost: true, // the System takes the leader's car boost...
  carDelay: 10,         // ...10 s after he got in the car (false above = the System never drives: cars get away)
  catchUpAfter: 120,    // seconds before the System starts gaining on a runner without mistakes
  catchUp: 0.1,         // then it gains this much per second...
  catchUpGrowth: 0.002, // ...plus this, every second after that (very slow)
  setbackScale: 0,      // extra distance per hit (0 = a hit only slows down; 1 = as hard as in solo)
  setbackSpeed: 6,      // that extra distance is lost at most this fast (units/s)
  hitCredit: 3,         // a player's hit counts as his catch for 3 s
  lastStandTime: 15,    // seconds to catch the last runner; 0 = no limit
},
```
How much a hit slows down: `src/config/pursuit.ts` (`stumbleSpeedFactor: 0.7`, `hitInvulnerable: 1`, solo too).
How much a car slows down when it drives through an obstacle (races only, not solo): `src/config/vehicles.ts`
(`smashSlow: 0.8, smashSlowTime: 1`; `smashSlow: 1` = no slow-down).
Example: `lastStandTime: 30` gives the System players 30 s. Example: `carDelay: 5` = the System gets in a car faster.
Example: `setbackScale: 1` = every hit also costs distance (2 to 3 hits = caught, as in solo).
Example: `rules: { ..., sharedSystem: false }` = each runner has his own System again and players become
System players as soon as they are caught (no clock).

### Make the bots easier or harder
```ts
bots: { steerRange: 25, attacks: true, steal: true, dodgeSystem: 6, freezePerSecond: 0.06, freezeTime: 0.7 },
```
`freezePerSecond`: chance per second that a bot "freezes" (and makes mistakes): `0.02` = harder, `0.15` = easier.
A control comes every 1.5 s (`src/config/pacing.ts`), so a freeze almost always costs a hit.
`steal: false` = bots never steal cars.

### Keep the solo rules in a race (for a test)
`rules: { paceByTime: false, keepVehicle: false, sharedSystem: false }`: speed follows each player's distance again (the leader gets
faster) and cars run out of fuel.

### Prepare online play
Write a class that implements `InputSource` (`take(race, player)` returns the actions received for that player
this step) and give it to the players that are not on this device, in `RaceSession` (`sources`). Every device
simulates the whole race from the same seed and the same inputs: `runRaceReplay` already does exactly that.

## Examples

### Make the jump higher and longer
`src/config/movement.ts`:
```ts
jumpHeight: 2.2,   // was 1.6
jumpAirTime: 0.75, // was 0.62
```
The bots expect the jump to stay under 1.7: if you go higher, update the bound `player.y > 1.7` in `tests/bots/run-bots.mjs`.

### Make the game faster (speed curve)
`src/config/speed.ts`. By default the speed grows **exponentially**: slow at first, then faster and faster, up to `max`.
```ts
start: 11,               // speed at the start
curve: 'exponential',    // or 'linear'
doublingDistance: 1300,  // the speed doubles every 1300 m: smaller = accelerates sooner
max: 32,                 // ceiling
```
With these values: about 13 at 300 m, 16 at 700 m, 22 at 1300 m, 32 (max) from about 2000 m.
- Steeper curve: `doublingDistance: 900`.
- Old steady acceleration: `curve: 'linear'` with `gainPerUnit: 0.006`.

Row gaps are measured in seconds, so the course stays fair at any speed. Run `npm test` after a change: "the course can always be finished" checks that the bot still gets through.

### Add a key for jumping
`src/config/controls.ts`, add the key (lower case, as printed on the keyboard):
```ts
jump: ['z', 'arrowup', ' ', 'k'],
```
The unit test `maps Q D Z S M` documents the default keys: update it if you remove one of them.

### Make swipes less sensitive
`src/config/controls.ts`:
```ts
swipeDistance: 45, // was 28
```

### Change the road color and the title
`src/config/theme.ts`:
```ts
title: 'SHIN CAO',
colors: { /* ... */ road: 0x302050, /* ... */ },
```

### Use four lanes
`src/config/lanes.ts`:
```ts
count: 4,
width: 1.7, // narrower so the road still fits a phone screen
```
The bots are written for 3 lanes: adjust their expected lane numbers.

### Add a language (example: German)
1. Copy `src/i18n/locales/en.ts` to `de.ts`, rename the constant to `de`, translate the values.
2. In `src/i18n/index.ts`: `import { de } from './locales/de';` and `export const LOCALES = { fr, en, es, ko, ja, de } ...`

The button appears automatically. TypeScript reports any missing text.

### Change a text
Edit the same key in each of the five files of `src/i18n/locales/`.

### Add an obstacle (example: a low pipe to jump over)
1. `src/config/assets.ts`, add its picture:
```ts
'obstacle.pipe': { category: 'obstacle', frameWidth: 160, frameHeight: 64, frames: 1, animations: { idle: { frames: [0], fps: 1 } }, anchor: [0.5, 1], worldSize: [1.8, 0.6], notes: 'Low pipe across the lane.' },
```
2. `src/config/obstacles.ts`, add one entry:
```ts
pipe: { sprite: 'obstacle.pipe', penalty: 20, avoid: 'jump', bottom: 0, top: 0.6, length: 1.2, width: 0.9, weight: 2, minDistance: 300, color: 0x6b7280, stripe: 0xffd34d },
```
3. `npm run genesis` to get its PNG template.

The generator picks it and collisions use its size. Rules to keep it fair:
- `avoid: 'jump'`: `top` below about 1.2 (the jump peaks at `jumpHeight`, 1.6).
- `avoid: 'slide'`: `bottom` above the slide height (0.8 in `src/config/player.ts`) plus 0.15.
- `avoid: 'block'`: `top` above the jump height, so it really blocks the lane.
- `weight: 0` turns an obstacle off; `minDistance` makes it appear later.

Run `npm test`: the test "the course can always be finished" plays 3000 m on 8 seeds and fails if the course becomes impossible.

### Make the cars faster or slower
Cars (the `van`) drive towards the player. `src/config/obstacles.ts`:
```ts
van: { ..., approachSpeed: 9, penalty: 35, minDistance: 150, ... },
```
- `approachSpeed`: units per second towards the player, added to the running speed. `0` = parked.
- Any obstacle can move: give `cone` an `approachSpeed: 4` and cones slide towards you.
- The generator places a moving obstacle further away, so it still arrives on its row: the course stays fair at any speed.

### Add an enemy (example: a fast agent)
1. Picture: add `'enemy.runner'` in `src/config/assets.ts` (copy `'enemy.agent'`).
2. `src/config/enemies.ts`:
```ts
runner: { sprite: 'enemy.runner', avoid: 'block', bottom: 0, top: 1.85, length: 0.5, width: 0.5, hp: 1, frontShield: false, contactPenalty: 30, approachSpeed: 6, fireInterval: 0, fireMin: 0, fireRange: 0, weight: 2, minDistance: 800, color: 0x301018, accent: 0xffd34d },
```
- Shooter: `fireInterval: 1` (seconds), `fireMin`/`fireRange` (distance window).
- Flying: `avoid: 'slide'` with `bottom` above 0.95.
- `hp` and `frontShield` are used by the chains (step 4).

### Change the attack key
`src/config/controls.ts`, in `KEYBOARD`: `attack: ['j']` (add `'k'` for a second key, lower case as printed on the keyboard). Gamepad: `GAMEPAD.buttons.attack: [2, 7]` (X and right trigger).

### Make a chain stronger
`src/config/chains.ts`, in `spark`:
```ts
base: { power: 1, range: 26, cooldown: 1.2, duration: 0 },   // level 1
growth: { power: 0.25, range: 0.08, cooldown: -0.08, duration: 0 },  // per level
```
Level n = base × (1 + growth × (n − 1)). Example: `cooldown: -0.1` makes each level recharge 10 % faster. The cooldown never goes below `CHAIN_SETTINGS.minCooldown` (0.3 s).

### Change upgrade prices or the max level
`maxLevel: 6` and `upgradeCosts: [200, 400, 800, 1600, 3200]` (always `maxLevel − 1` prices).

### Add a chain (example: a fast "Needle" chain)
1. `src/config/assets.ts`, add the icon and the shot (copy `icon.chain_spark` and `projectile.spark`, rename them `icon.chain_needle` and `projectile.needle`), and the chain as worn by the character in `LAYER_NOTES`: `'layer.chain.needle': 'Needle chain worn around the neck.',`.
2. `src/config/chains.ts`, add one entry in `CHAINS`:
```ts
needle: {
  rarity: 'rare', price: 2000, attack: 'projectile',
  base: { power: 1, range: 34, cooldown: 0.8, duration: 0 },
  growth: { power: 0.2, range: 0.05, cooldown: -0.06, duration: 0 },
  maxLevel: 5, upgradeCosts: [250, 500, 1000, 2000],
  projectileSpeed: 45, destroysObstacles: false, breaksShield: false, dashEnemyEffect: 'pass',
  icon: 'icon.chain_needle', projectileSprite: 'projectile.needle', wearSprite: 'layer.chain.needle',
},
```
3. Each file of `src/i18n/locales/`: `chain_needle: 'Chaîne Aiguille'` (one line per language).
4. `npm run genesis` to get its PNG templates.

It appears on the chains screen with its button and upgrades. Try it with `?chain=needle&level=3`.
- `attack: 'dash'`: a dash forward; `range` = distance, `duration` = invincible seconds, `dashEnemyEffect: 'defeat'` knocks out agents met.
- `destroysObstacles: true`: the shot breaks barriers, cones, signs and cars.
- `breaksShield: true`: the shot gets through the front shield of shield agents.

### Add a new kind of attack (beyond projectile and dash)
1. Copy `src/chains/powers/dash.ts` to `src/chains/powers/<name>.ts` and change `trigger`, `update` and `protects`.
2. Register it in `src/chains/powers/index.ts` and add the name to `AttackKind` in `src/config/chains.ts`.
3. Add `type_<name>` in the locales.

### Test switches (unlock everything to try it)
`src/config/chains.ts` → `CHAIN_SETTINGS.unlockAllForTesting: true` (every chain equippable without buying) and `src/config/character.ts` → `CHARACTER_SETTINGS.unlockAllForTesting: true` (every outfit wearable). Keep them `false` in the real game. Coins to test the shop: `src/config/economy.ts` → `startCoins: 5000` (new profiles only). To start again as a new player: in the browser console `localStorage.removeItem('shincao.profile.v1')`, then reload (intro, gift, tutorial again).

### Change how many enemies appear
`src/config/track.ts`: `enemyStart: 0.15`, `enemyEnd: 0.4` (share of filled lanes that get an enemy instead of an obstacle).

### Tune the pursuit gauge
`src/config/pursuit.ts`:
```ts
start: 30,            // gauge at the start
warning: 50, danger: 80, max: 100,
penaltyScale: 1.5,    // multiplies every penalty: the main "fills faster / slower" knob
decayPerSecond: 2,    // agents fall back while you run cleanly
decayDelay: 3,        // seconds without a hit before they fall back
hitInvulnerable: 1,   // protection after a hit
```
Example, gauge fills even faster: `penaltyScale: 2` (two hits from the start). Slower: `penaltyScale: 1`.

Penalties per item (before the scale): `penalty` of each obstacle, `contactPenalty` of each enemy, `BULLET.penalty`.

### Same course every time (instead of a new course each run)
By default every run (first launch and each restart) is a new random course. `src/config/run.ts`: `randomCourse: false` gives always the course of `SIMULATION.defaultSeed`.
To replay or share one course: `?seed=123` in the address bar (the current seed is shown on the FPS line).

### Make the game harder or easier
`src/config/track.ts`:
```ts
safeStart: 30,     // obstacles start sooner (was 45)
rowGapEnd: 0.6,    // rows closer together at high difficulty (seconds, was 0.7)
fillEnd: 0.9,      // more lanes filled per row (was 0.8)
rampDistance: 1500 // full difficulty reached sooner (was 2500)
```
One lane per row always stays free, and it moves by one lane at most, whatever the values. For the walls and rests, see `src/config/pacing.ts` above.

### Make collisions more forgiving
`src/config/player.ts`, `PLAYER_HITBOX`:
```ts
sideForgiveness: 0.25,     // was 0.15
verticalForgiveness: 0.2,  // was 0.12
```

### Change the restart delay
`src/config/run.ts`: `restartDelay: 1` (seconds).

### Hide the FPS line
`src/config/render.ts`: `showDebug: false`.

## Test tools in the address bar
- `?seed=42` forces one course (otherwise each run is random).
- `?renderer=canvas2d` forces the fallback renderer.
- `?obstacles=0` gives an empty road (to try the controls).
- `?chain=phantom&level=5` equips a chain at a level for this visit (the profile is not changed).
- `?endflow=0` turns the end screens off for this visit (a tap restarts at once).
- `?bot=1` exposes `window.__shincao` (state, replay, camera, test autopilot with `autopilot(useAttacks, steal)`) for the bots.

## Modules (each one can be moved on its own)
- `core/` fixed-step loop, state, simulation, session phases, replay
- `entities/` player movement rules, collisions, side collisions (`side-collision.ts`)
- `vehicles/` stolen vehicle state: steal, fuel, wreck (`drive.ts`)
- `assets/` sprite store, placeholders, pack loader
- `engine-adapter/` GENESIS Engine adapter and default pack export
- `core/pursuit.ts` pursuit gauge
- `world/` depth projection, scenery, course generator (`track.ts`), enemies and shots (`enemies.ts`), all with object pools
- `chains/` attack state, stats per level, one file per attack kind in `powers/`
- `character/` look: layer stack and editing (`appearance.ts`), composition into one picture (`compose.ts`)
- `profile/` profile data (`local-profile.ts`) and the ONE interface to it, `SharedProfile` (`shared-profile.ts`)
- `pickups/` coins and bonuses on the road (`pickups.ts`), pick up (`collect.ts`), bonus timers and effects (`bonuses.ts`)
- `economy/` score and rewards of a run (`rewards.ts`)
- `shop/` what is owned (`ownership.ts`) and buying (`purchase.ts`)
- `multiplayer/` race (`race.ts`), contacts (`contacts.ts`), System players (`system-car.ts`), ranking (`ranking.ts`), bots (`bots.ts`), lanes per player (`lanes.ts`), session and replay (`race-session.ts`), app side (`race-mode.ts`)
- `content/` content pack from GENESIS Engine: editable sections (`sections.ts`), value rules (`rules.ts`), applying (`apply.ts`), loading (`load.ts`), default content and schema (`export.ts`)
- `run-flow/` tutorial (`tutorial.ts`), revive (`revive.ts`), end screens sequence (`end-flow.ts`)
- `dev/` test autopilot (used only by tests and bots)
- `input/` keyboard, swipe, gamepad, all producing the same actions
- `render/` builds a shape list from the state; `backends/` draws it (PixiJS or Canvas 2D)
- `ui/` HTML overlay; `i18n/` texts; `app.ts` connects everything

If you move a file, update the `import` lines that point to it; `npm run build` lists any broken one.

## Not there yet
Online multiplayer (the race is ready for it, see "Prepare online play"), planes (later), sounds and remapping screen (step 7), offline PWA and final performance pass (step 8). The GENESIS adapter is already there and grows with each step. This guide grows with each step.
