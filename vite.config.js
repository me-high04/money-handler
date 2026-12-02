import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globIgnores: ['ocr/**'], globPatterns: ['**/*.{js,css,html,svg,woff2,png}'], cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true },
      manifest: {
        name: 'Money Handler',
        short_name: 'Money',
        description: 'Cheltuieli, venituri și obiective — simplu.',
        lang: 'ro',
        start_url: '/',
        display: 'standalone',
        background_color: '#F3F5FB',
        theme_color: '#3B5BDB',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      }
    })
  ]
});
