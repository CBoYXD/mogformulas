import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { APP_NAME } from './src/brand.ts';

const apiUrl = process.env.API_URL ?? 'http://localhost:4100';
const site = process.env.SITE_ADDRESS;

export default defineConfig({
  cacheDir: process.env.MOG_VITE_CACHE,
  define: {
    'import.meta.env.VITE_PUBLIC_ORIGIN': JSON.stringify(site ? `https://${site}` : ''),
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep the formula collections cacheable across UI-only releases and load the
        // WebGL renderer only when the reference book is opened.
        codeSplitting: {
          groups: [
            { name: 'formula-physics', test: /[/\\]formulas[/\\]physics_.*\.json$/ },
            { name: 'formula-math', test: /[/\\]formulas[/\\]math_.*\.json$/ },
            { name: 'katex', test: /[/\\]node_modules[/\\]katex[/\\]/ },
            { name: 'three-core', test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        id: '/',
        name: `${APP_NAME} — математика й фізика`,
        short_name: APP_NAME,
        description:
          'Курси математики й фізики для 7–11 класів. Досліджуйте моделі, повторюйте формули та змагайтеся в дуелях.',
        theme_color: '#0a0b0d',
        background_color: '#0a0b0d',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'uk',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Large props and textures from the old game scenes are not used by the course models.
        globIgnores: ['images/worlds/*.jpg', 'mogformulas.png', 'models/**'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,glb,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//, /^\/ws\//],
      },
    }),
  ],
  server: {
    ...(process.env.MOG_VITE_CACHE ? { watch: null, hmr: false as const } : {}),
    host: '0.0.0.0',
    port: 3000,
    // In Docker the API is reachable as http://api:4100; locally on the host port.
    proxy: {
      '/api': { target: apiUrl },
      '/ws': { target: apiUrl, ws: true },
    },
  },
});
