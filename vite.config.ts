import { defineConfig } from 'vite';

// Relative base so the build works in any GitHub Pages sub-folder.
// Override at build time: BASE_PATH=/shin-cao-runners/ npm run build
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  base: process.env.BASE_PATH ?? './',
});
