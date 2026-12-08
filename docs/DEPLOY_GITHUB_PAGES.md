# Deploy on GitHub Pages

## Why the page was black
`index.html` at the root of the repository is the **source** page: it loads `src/main.ts`, a TypeScript file that browsers cannot run. GitHub Pages serving the repository as is therefore shows only the dark background. The game must be **built** first (`npm run build` makes `dist/`), and `dist/` is what must be published.

The workflow `.github/workflows/deploy-pages.yml` does that automatically at every push. Since this version, an unbuilt page also shows a message explaining this instead of a black screen.

## One-time setup (5 minutes)
1. Put the **content** of the `shin-cao-runners` folder at the **root** of the repository (you must see `package.json`, `index.html` and the `.github` folder at the top of the repository page). The `.github` folder is hidden on Mac/Windows: copy it too (Mac Finder: Cmd+Shift+. shows hidden files).
   - If the game is in a sub-folder, it still works, **but** `.github/workflows/deploy-pages.yml` must be at the root of the repository.
2. On GitHub: **Settings > Pages > Build and deployment > Source: GitHub Actions** (not "Deploy from a branch").
3. Push (or **Actions > Deploy to GitHub Pages > Run workflow**).
4. Wait for the green tick in the **Actions** tab (about 1 to 2 minutes). The address of the game is shown in the `deploy` step, usually `https://<user>.github.io/<repository>/`.
5. On the phone, reload the page (the old version may stay in the cache for a minute).

## If it still does not work
| What you see | Cause | Fix |
|---|---|---|
| Message "The game did not start / unbuilt source" | Pages still publishes the branch | Step 2: Source must be **GitHub Actions** |
| No "Deploy to GitHub Pages" in Actions | `.github` not at the root, or not uploaded | Step 1 |
| Red cross in Actions, step "Unit tests" or "Build" | A change broke the tests or the types | Open the step to read the error, fix, push again |
| Red cross, step "deploy", message about environment protection | The `github-pages` environment only allows another branch | Settings > Environments > github-pages: allow your branch |
| Message "Startup error: …" | The game crashed at startup | Send the message shown (and the browser console) |
| 404 | Pages not enabled yet, or wrong address | Use the address shown in the `deploy` step |

## Without GitHub Actions (manual)
`npm run build`, then publish the **content** of `dist/` (for example on a `gh-pages` branch) and choose that branch in Settings > Pages. Every change needs a new build.

## Change the deployment
- Branches that deploy: `on.push.branches` in `.github/workflows/deploy-pages.yml`.
- Node version: `node-version` in the same file.
- Skip the tests before deploying (not advised): remove the "Unit tests" step.
- Fixed site path instead of relative paths: add `env: { BASE_PATH: /my-repo/ }` to the "Build" step.
- Boot message texts and delay: the `<script>` in `index.html` (`TEXT` and the `10000` ms delay).
