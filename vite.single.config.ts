import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Builds Paalala as ONE html file (dist-single/paalala.html) that can be
 * downloaded and opened by double-click, no server needed.
 * (No service worker in this version: install the web version for that.)
 */
export default defineConfig({
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    viteSingleFile(),
    {
      name: 'paalala-single-entry',
      resolveId: (id) => (id === 'virtual:pwa-register' ? '\0pwa-stub' : null),
      load: (id) => (id === '\0pwa-stub' ? 'export function registerSW(){ return () => {}; }' : null)
    }
  ],
  build: { outDir: 'dist-single', emptyOutDir: true }
});
