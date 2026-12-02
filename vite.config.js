import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: { globIgnores: ['ocr/**'], globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
      manifest: {
        name: 'Money Handler',
        short_name: 'Money',
        description: 'Cheltuieli, venituri și obiective — simplu.',
        lang: 'ro',
        start_url: '/',
        display: 'standalone',
        background_color: '#F3F5FB',
        theme_color: '#3B5BDB',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      }
    })
  ]
});
