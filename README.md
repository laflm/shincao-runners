# Shin Cao Runners

2D infinite runner (portrait, mobile first) in the Shincao World / GENESIS ARCADE universe.
Stack: TypeScript (strict), Vite, PixiJS. Current state: **step 3 of 8** (core, seeded obstacles, System agents and shots, pursuit gauge, capture and restart; all graphics editable with GENESIS Engine).

## Install and run
Needs Node.js 20 or later.
```bash
npm install
npm run dev      # open the "Network" address on your phone (same Wi-Fi)
npm test         # unit tests (Vitest)
npm run build    # type check + production build in dist/
npx playwright install chromium   # once
npm run bots     # build + game bots
npm run genesis  # build + GENESIS Engine files (genesis/adapter.json, genesis/default-pack/)
```

## Controls
| | Left / right | Jump | Slide | Pause |
|---|---|---|---|---|
| Touch | swipe ← → | swipe ↑ | swipe ↓ | on-screen button |
| Keyboard (AZERTY) | Q / D or arrows | Z, ↑, space | S, ↓ | M, Esc |
| Gamepad | stick / d-pad | A or up | B or down | Start |

## Deploy to GitHub Pages
1. Create a repository, push this folder.
2. `npm run build`
3. Publish the content of `dist/` (for example on a `gh-pages` branch), then in Settings > Pages select it.

The build uses relative paths. A fixed base can be set with `BASE_PATH=/my-repo/ npm run build`.

## Offline check (no npm access)
`node tools/offline/run.mjs` needs only esbuild. It runs the tests with a small Vitest stand-in and builds a Canvas 2D version in `dist-offline/`.

## Graphics
All pictures can be replaced with GENESIS Engine: see `genesis/PATCH_NOTES.md` and the "Graphics" part of the guide.

See `docs/GUIDE_MODIFICATIONS.md` to change features.
