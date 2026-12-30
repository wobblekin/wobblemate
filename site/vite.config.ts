import { defineConfig } from 'vite';

// The website. It is built from the same creatures as the app: `npm run site`.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  clearScreen: false,
  server: { fs: { allow: ['..'] } },
  worker: { format: 'es' },
  build: { target: 'es2022', assetsDir: 'app', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
});
