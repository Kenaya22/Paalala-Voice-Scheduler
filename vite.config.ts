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
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png'],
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
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,woff2,png,webp}'], globIgnores: ['paalala.html'] }
    })
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] }
});
