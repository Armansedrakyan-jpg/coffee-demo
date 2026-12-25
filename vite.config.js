import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./web', import.meta.url));
const outDir = fileURLToPath(new URL('./src/main/resources/static', import.meta.url));

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  server: {
    port: 5180,
    strictPort: false,
  },
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 1400,
  },
});
