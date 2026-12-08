# GENESIS Engine: support for Shin Cao Runners

What GENESIS Engine needs to edit this game's graphics. Generated files: `genesis/adapter.json` and `genesis/default-pack/` (run `npm run genesis` to refresh them after a change in `src/config/assets.ts`).

## 1. Read the adapter
`genesis/adapter.json` (`format: "genesis-adapter"`, `version: 1`):
- `sprites[]`: one entry per editable picture: `key`, `file`, `category`, `frameWidth`, `frameHeight`, `frames`, `animations` (frame indexes + fps), `anchor` (0..1, the point placed on the object position), `worldSize` (size in the game, in metres; `null` = stretched), `notes` (what to draw).
- `palette`: every theme color (`#rrggbb`).
- `entities`: which obstacle, enemy and chain uses which sprite. `entities.chains.<id>` = `{ icon, projectile, attack }` (`projectile` is `null` for dash chains).
- `layers`: empty for now; the character layers (shoes, pants, t-shirt, chain, accessory) arrive with step 5.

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
