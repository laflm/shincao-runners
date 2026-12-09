# Shin Cao Runners

2D infinite runner (portrait, mobile first) in the Shincao World / GENESIS ARCADE universe.
Stack: TypeScript (strict), Vite, PixiJS. Current state: **step 6 of 8 + multiplayer race against bots** (core, random courses, cars rushing at you, System agents and shots, pursuit gauge, Shincao chains with attacks and upgrades, customizable layered character, stolen cars, coins and bonuses, shop, intro with the starter chain, guided first run, end of run with revive, rewards and shop; all graphics AND all game data editable with GENESIS Engine: see `genesis/README.md`).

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
| | Left / right | Jump | Slide | Chain attack | Pause |
|---|---|---|---|---|---|
| Touch | swipe ← → | swipe ↑ | swipe ↓ | round button (bottom right) | on-screen button |
| Keyboard (AZERTY) | Q / D or arrows | Z, ↑, space | S, ↓ | J | M, Esc |
| Gamepad | stick / d-pad | A or up | B or down | X or right trigger | Start |

## Deploy to GitHub Pages
Automatic: the workflow `.github/workflows/deploy-pages.yml` builds and publishes the game at every push. One-time setup: put the content of this folder (with `.github`) at the root of the repository, then **Settings > Pages > Source: GitHub Actions**. Full steps and troubleshooting: `docs/DEPLOY_GITHUB_PAGES.md`.

Publishing the repository as is (Source: "Deploy from a branch") shows the unbuilt source: the game cannot start and a message says so.

## Offline check (no npm access)
`node tools/offline/run.mjs` needs only esbuild. It runs the tests with a small Vitest stand-in and builds a Canvas 2D version in `dist-offline/`.

## Graphics
All pictures can be replaced with GENESIS Engine: see `genesis/PATCH_NOTES.md` and the "Graphics" part of the guide.

See `docs/GUIDE_MODIFICATIONS.md` to change features.
