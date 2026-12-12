import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { pageMetadata } from './scripts/page-metadata.js';

// Builds the drag-and-drop playground (GitHub Pages) from playground/,
// bundling the library straight from src/ so the demo always matches the
// code in the repo.
export default defineConfig({
  root: 'playground',
  base: './',
  plugins: [pageMetadata()],
  resolve: { alias: [{ find: /^svgo$/, replacement: 'svgo/browser' }] },
  build: {
    rolldownOptions: {
      input: {
        editor: fileURLToPath(new URL('./playground/index.html', import.meta.url)),
        guide: fileURLToPath(new URL('./playground/guide/index.html', import.meta.url)),
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 43120,
    strictPort: true,
  },
  preview: {
    port: 43121,
    strictPort: true,
  },
});
