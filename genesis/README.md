# Shin Cao Runners: files for GENESIS Engine

Everything GENESIS Engine needs to edit this game is in this folder. All files except
`PATCH_NOTES.md`, `README.md` and `example-content.json` are generated (`npm run genesis`):
never edit them by hand. A bot test fails if they are out of date.

| File | What it is |
|---|---|
| `adapter.json` | What GENESIS Engine can edit. Format `genesis-adapter`, version 3. Graphics: `sprites[]` (key, file, category, frame size, frames, animations, anchor, world size, notes for the artist), `palette`, `character` (shared grid of the layered character), `layers` (drawing order), `tints`, `entities` (which sprite each obstacle, enemy, chain, vehicle, pickup... uses; other players of a race: `rival.runner`, `vehicle.car`, `vehicle.system_car`). Data: `content` (every editable section with its fields, types, allowed values in `content.enums`, and the rules). `exports`: where the files go in the game. |
| `default-content.json` | Every game value now, in content pack form: chains, prices, obstacles, enemies, speeds, pursuit gauge, camera views, economy, rewards, revive rules, tutorial, intro, controls, colours, ALL the texts in 5 languages, layer order. Start from it. |
| `example-content.json` | Small hand-written content pack: adds a chain, an obstacle and an outfit (with their pictures and names), changes a value and the title. |
| `default-pack/pack.json` + `default-pack/*.png` | Graphics pack: every picture at its exact frame size (temporary drawings to redraw). |
| `default-pack-2k/pack.json` + `default-pack-2k/*.png` | The same templates at their 2K size (`size2K` in the adapter), big sheets on several rows (`columns` in pack.json). Draw over them for pictures sharp on a 1440 × 2560 screen. |
| `PATCH_NOTES.md` | What changed for GENESIS Engine at each step, and what GENESIS Engine must support. |

## What GENESIS Engine exports
- Graphics: `pack.json` + PNG strips (frame 0 on the left), or big sheets on rows with `columns` (2K) → game folder `public/assets/pack/`.
- Data: `content.json` (only the sections changed are needed) → game folder `public/content/content.json`.
- Try without installing: `index.html?pack=<url of pack.json>&content=<url of content.json>`.
  In the browser console, `CONTENT_REPORT` lists what was applied, added, and refused (with the reason).

## Rules of a content pack
- Same structure as `default-content.json`. Colours are `"#rrggbb"`. A list replaces the whole list.
- Sections whose schema says `newEntries: true` accept new ids: give the id and the fields to change;
  the rest is copied from `"like": "<existing id>"` (or from the first entry).
- A new chain, obstacle, enemy or outfit needs pictures: add them in `sprites` (`{ "like": "<existing key>" }`,
  same frame size) and draw them in the graphics pack. Their names go in `texts` (`chain_<id>`, `item_<slot>_<id>`).
- What needs code (cannot come from GENESIS Engine): a new attack type, a new bonus effect, a new tutorial placement,
  a new end screen. The schema marks those tables `newEntries: false`.
