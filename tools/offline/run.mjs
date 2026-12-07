// Offline check: unit tests with a Vitest stand-in, plus a Canvas 2D build.
// Needs only esbuild. Normal workflow is `npm test` and `npm run build`.
// Usage: ESBUILD_PATH=/path/to/node_modules/esbuild node tools/offline/run.mjs
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_PATH ?? 'esbuild');
const out = 'dist-offline';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/tests`, { recursive: true });

const tests = readdirSync('tests/unit').filter((f) => f.endsWith('.test.ts'));
for (const file of tests) {
  await esbuild.build({
    entryPoints: [`tests/unit/${file}`], bundle: true, platform: 'node', format: 'esm',
    outfile: `${out}/tests/${file.replace('.ts', '.mjs')}`,
    alias: { vitest: resolve('tools/offline/vitest-shim.mjs') }, logLevel: 'warning',
  });
}
const result = spawnSync(process.execPath, ['--test', ...tests.map((f) => `${out}/tests/${f.replace('.ts', '.mjs')}`)], { stdio: 'inherit' });
if (result.status !== 0) process.exit(1);

// PixiJS is replaced by a stand-in that refuses to start, so the game takes
// its Canvas 2D fallback. A real external import would block the whole bundle.
const noPixi = {
  name: 'no-pixi',
  setup(build) {
    build.onResolve({ filter: /^pixi\.js$/ }, () => ({ path: 'pixi.js', namespace: 'no-pixi' }));
    build.onLoad({ filter: /.*/, namespace: 'no-pixi' }, () => ({
      contents: "export class Application { init() { return Promise.reject(new Error('PixiJS not bundled')); } } export class Graphics {} export class Container {} export class Rectangle {} export class Sprite {} export class Texture {}",
    }));
  },
};
const bundle = await esbuild.build({
  entryPoints: ['src/main.ts'], bundle: true, format: 'esm', target: 'es2022',
  plugins: [noPixi], write: false, minify: true, logLevel: 'warning',
});
const js = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = readFileSync('src/ui/styles.css', 'utf8');
const html = readFileSync('index.html', 'utf8')
  .replace('<link rel="stylesheet" href="./src/ui/styles.css" />', () => `<style>${css}</style>`)
  .replace('<script type="module" src="./src/main.ts"></script>', () => `<script type="module">${js}</script>`);
writeFileSync(`${out}/index.html`, html);
// Same as Vite: the content of public/ is served next to index.html (graphics pack).
if (existsSync('public')) cpSync('public', out, { recursive: true });
console.log(`Built ${out}/index.html (Canvas 2D fallback, ${Math.round(html.length / 1024)} kB)`);
