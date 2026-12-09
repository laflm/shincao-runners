// Writes the GENESIS Engine files from the built game:
//   genesis/adapter.json              what GENESIS Engine can edit (keys, frames, anchors, animations, palette)
//   genesis/default-pack/pack.json    complete pack listing every sprite
//   genesis/default-pack/*.png        placeholders at the exact frame sizes (templates to redraw)
//   genesis/default-pack-2k/          the same templates at their 2K size (size2K), big sheets on rows ("columns")
//   genesis/default-content.json      every game value (content pack form): GENESIS Engine starts from it
// Usage: npm run genesis   (or: node tools/export-genesis.mjs <build folder>)
import { createRequire } from 'node:module';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { startServer } from './static-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const { server, url } = await startServer(process.argv[2] ?? 'dist');
const browser = await chromium.launch();
const page = await browser.newPage();
// pack=none and content=none: the export describes the game's own values, never an installed pack.
await page.goto(`${url}/?bot=1&pack=none&content=none&obstacles=0`);
await page.waitForFunction(() => window.__shincao);
const { adapter, manifest, content, files } = await page.evaluate(() => window.__shincao.genesisExport());
const pack2K = await page.evaluate(() => window.__shincao.genesisExport2K());
await browser.close();
server.close();

await rm('genesis/default-pack', { recursive: true, force: true });
await mkdir('genesis/default-pack', { recursive: true });
await writeFile('genesis/adapter.json', `${JSON.stringify(adapter, null, 2)}\n`);
await writeFile('genesis/default-pack/pack.json', `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile('genesis/default-content.json', `${JSON.stringify(content, null, 2)}\n`);
for (const [name, dataUrl] of Object.entries(files)) {
  await writeFile(`genesis/default-pack/${name}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
}
await rm('genesis/default-pack-2k', { recursive: true, force: true });
await mkdir('genesis/default-pack-2k', { recursive: true });
await writeFile('genesis/default-pack-2k/pack.json', `${JSON.stringify(pack2K.manifest, null, 2)}\n`);
for (const [name, dataUrl] of Object.entries(pack2K.files)) {
  await writeFile(`genesis/default-pack-2k/${name}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
}
console.log(`genesis/: adapter.json (v${adapter.version}) + default-content.json + ${Object.keys(files).length} PNG templates (+ 2K templates in default-pack-2k/)`);
