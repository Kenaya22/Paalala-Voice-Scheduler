import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base works on GitHub Pages (any repo name) and from the downloaded zip.
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Paalala: Voice Scheduler',
        short_name: 'Paalala',
        description: 'Sabihin mo, ipapaalala ko. Schedule by voice in English, Tagalog or Taglish.',
        theme_color: '#7C3AED',
        background_color: '#F5F3FF',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }
        ]
      },
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] }
    })
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] }
});
