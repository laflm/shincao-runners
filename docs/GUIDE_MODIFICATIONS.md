# Modification guide (steps 1 to 3)

All tunable values are in `src/config/`. After any change run `npm test`, then `npm run dev` and play.

## Where is what

| I want to change | File |
|---|---|
| Lane count, lane width, start lane | `src/config/lanes.ts` |
| Lane change, jump, slide | `src/config/movement.ts` |
| Running speed and acceleration | `src/config/speed.ts` |
| Camera and depth effect | `src/config/camera.ts` |
| Keyboard, swipe, gamepad | `src/config/controls.ts` |
| Colors, title, fonts | `src/config/theme.ts` |
| Buildings | `src/config/scenery.ts` |
| Size and collision box of the character | `src/config/player.ts` |
| Obstacles (kinds, sizes, colors, frequency) | `src/config/obstacles.ts` |
| Course generation and difficulty | `src/config/track.ts` |
| Restart delay, same or new course after a capture | `src/config/run.ts` |
| Enemies and their shots | `src/config/enemies.ts` |
| Pursuit gauge (thresholds, penalties, decay) | `src/config/pursuit.ts` |
| Every picture: keys, frame sizes, anchors, animations | `src/config/assets.ts` |
| Graphics pack (GENESIS Engine) | `public/assets/pack/`, `src/config/pack.ts` |
| Renderer, FPS display | `src/config/render.ts` |
| Simulation step, default seed | `src/config/simulation.ts` |
| Texts | `src/i18n/locales/*.ts` |

## Graphics with GENESIS Engine

Every picture of the game is a **sprite key** in `src/config/assets.ts` (player, obstacles, enemies, shots, building fronts, sky, gauge icon). Colors are in `src/config/theme.ts`. The game draws temporary pictures in code (`src/assets/placeholders.ts`) and replaces them with the images of the pack found in `public/assets/pack/`.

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

### Add an enemy (example: a fast agent)
1. Picture: add `'enemy.runner'` in `src/config/assets.ts` (copy `'enemy.agent'`).
2. `src/config/enemies.ts`:
```ts
runner: { sprite: 'enemy.runner', avoid: 'block', bottom: 0, top: 1.85, length: 0.5, width: 0.5, hp: 1, frontShield: false, contactPenalty: 30, approachSpeed: 6, fireInterval: 0, fireMin: 0, fireRange: 0, weight: 2, minDistance: 800, color: 0x301018, accent: 0xffd34d },
```
- Shooter: `fireInterval: 1` (seconds), `fireMin`/`fireRange` (distance window).
- Flying: `avoid: 'slide'` with `bottom` above 0.95.
- `hp` and `frontShield` are used by the chains (step 4).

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
One lane per row always stays free, and it moves by one lane at most, whatever the values.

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
- `?bot=1` exposes `window.__shincao` (state, replay, test autopilot) for the bots.

## Modules (each one can be moved on its own)
- `core/` fixed-step loop, state, simulation, session phases, replay
- `entities/` player movement rules, collisions
- `assets/` sprite store, placeholders, pack loader
- `engine-adapter/` GENESIS Engine adapter and default pack export
- `core/pursuit.ts` pursuit gauge
- `world/` depth projection, scenery, course generator (`track.ts`), enemies and shots (`enemies.ts`), all with object pools
- `dev/` test autopilot (used only by tests and bots)
- `input/` keyboard, swipe, gamepad, all producing the same actions
- `render/` builds a shape list from the state; `backends/` draws it (PixiJS or Canvas 2D)
- `ui/` HTML overlay; `i18n/` texts; `app.ts` connects everything

If you move a file, update the `import` lines that point to it; `npm run build` lists any broken one.

## Not there yet
Chains and attack button (step 4), outfits and layer order (step 5), economy, bonuses and end sequence (step 6), sounds and remapping screen (step 7), offline PWA and final performance pass (step 8). The GENESIS adapter is already there and grows with each step. This guide grows with each step.
