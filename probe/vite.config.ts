import { defineConfig } from 'vite';
export default defineConfig({ base: './', publicDir: false, worker: { format: 'es' }, build: { target: 'es2022', outDir: 'probe/dist', emptyOutDir: true, rolldownOptions: { input: ['probe/index.html'] } } });
