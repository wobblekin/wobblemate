import { defineConfig } from 'vite';
import { crowd } from './src/crowd.ts';

// The website. It is built from the same creatures as the app: `npm run site`.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  clearScreen: false,
  server: { fs: { allow: ['..'] } },
  worker: { format: 'es' },
  plugins: [{
    name: 'crowd',
    // the podium is part of the page, so it stands there before any script runs
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!-- crowd -->', crowd()) },
  }],
  build: { target: 'es2022', assetsDir: 'app', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
});
