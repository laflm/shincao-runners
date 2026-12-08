# Modification guide (steps 1 to 5, plus views, cars and pacing)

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
| Saved profile (coins, equipped chain, levels), test coins | `src/profile/local-profile.ts` |
| Attack button look | `src/ui/attack-button.ts`, `src/ui/styles.css` |
| Cooldown text on the attack button (rounding, when it disappears) | `src/ui/cooldown-display.ts` |
| Chains screen | `src/ui/chains-panel.ts`, `src/ui/styles.css` |
| Character: layer order, outfits, colours, sprite grid | `src/config/character.ts` |
| Character screen (creation, customization) | `src/ui/character-panel.ts`, `src/ui/styles.css` |
| Character placeholder drawings | `src/assets/character-placeholders.ts` |
| Every picture: keys, frame sizes, anchors, animations | `src/config/assets.ts` |
| Graphics pack (GENESIS Engine) | `public/assets/pack/`, `src/config/pack.ts` |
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
Rules: PNG in a horizontal strip (frame 0 on the left), as many frames as `frames` in the catalog. Any resolution works; keep the frame proportions. To try a pack elsewhere: `?pack=https://.../pack.json`; `?pack=none` shows the placeholders.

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

### Rhythm: walls and rests
`src/config/pacing.ts`:
```ts
forceMoveMax: 3,     // forced lane change at least every 3 s (was 4)
forceMoveMin: 2,     // walls can come every 2 s (was 2.5)
intenseTime: 20,     // 20 s of action before a rest (was 15)
restTime: 3,         // 3 s of empty road (was 2)
intenseFillBonus: 0, // no extra objects in normal rows (was 0.15)
wallKinds: ['roadblock'], // walls without cars driving at you
enabled: false,      // back to the course of steps 2 to 5
```
A wall blocks every lane but one with 'block' obstacles, and its open lane is never the one of the previous wall: the player must move at least once between two walls. The open lane is always next to the previous free lane, so it can be reached. Unit tests check the timing (`tests/unit/views-vehicles-pacing.test.ts`).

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

### Test coins and unlocked chains (temporary)
`src/profile/local-profile.ts`: `testCoins: 5000` (coins given on a new profile). `src/config/chains.ts`: `unlockAllForTesting: true`. Both go away at step 6 (real economy and shop). To reset the profile: in the browser console `localStorage.removeItem('shincao.profile.v1')`.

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
- `profile/` saved profile (coins, equipped chain, levels, look)
- `dev/` test autopilot (used only by tests and bots)
- `input/` keyboard, swipe, gamepad, all producing the same actions
- `render/` builds a shape list from the state; `backends/` draws it (PixiJS or Canvas 2D)
- `ui/` HTML overlay; `i18n/` texts; `app.ts` connects everything

If you move a file, update the `import` lines that point to it; `npm run build` lists any broken one.

## Not there yet
Economy, bonuses, end sequence and vehicle upgrades in the shop (step 6), planes (later), sounds and remapping screen (step 7), offline PWA and final performance pass (step 8). The GENESIS adapter is already there and grows with each step. This guide grows with each step.
