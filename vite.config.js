import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { localizeHtml, normalizeVersion } from './scripts/site-pages.mjs';
import { PROJECTS, projectPathForLang } from './src/data.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Fill the preview tags and search data from src/data.js and src/i18n.js for
// the English page, and write the French, Japanese and project pages after the
// build.
function sitePages() {
  const version = normalizeVersion(process.env.VITE_EXIFOLIO_VERSION);
  let isBuild = false;
  return {
    name: 'site-pages',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    transformIndexHtml(html) {
      return localizeHtml(html, 'en', { version });
    },
    closeBundle() {
      if (!isBuild) return;
      const dist = path.join(ROOT, 'dist');
      const english = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
      for (const lang of ['fr', 'ja']) {
        const dir = path.join(dist, lang);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), localizeHtml(english, lang, { version }));
      }
      for (const project of PROJECTS) {
        for (const lang of ['en', 'fr', 'ja']) {
          const dir = path.join(dist, projectPathForLang(lang, project.id));
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(
            path.join(dir, 'index.html'),
            localizeHtml(english, lang, { version, project: project.id })
          );
        }
      }
    },
  };
}

// Project repo: served from https://moh23rd.github.io/portfolio/
export default defineConfig({
  base: '/portfolio/',
  // The app uses Preact in place of React. The code keeps the familiar
  // react imports, and Vite maps them to Preact's small compatibility layer.
  // This cuts the JavaScript file to about a quarter of its size.
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  resolve: {
    alias: [
      { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
      { find: /^react-dom$/, replacement: 'preact/compat' },
      { find: /^react$/, replacement: 'preact/compat' },
    ],
  },
  define: {
    // The footer shows the month and year of the build that made the site.
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Register the worker after the page paints, so it never blocks render.
      injectRegister: 'script-defer',
      // Manifest icons are fetched from the network and never duplicate the
      // precache list.
      includeManifestIcons: false,
      manifest: {
        name: 'MOH23RD — Portfolio',
        short_name: 'MOH23RD',
        description:
          'The personal site of Moh23rd: projects, favourites, hobbies and ways to say hi.',
        lang: 'en',
        dir: 'ltr',
        display: 'standalone',
        start_url: '/portfolio/',
        scope: '/portfolio/',
        theme_color: '#f43a1c',
        background_color: '#f43a1c',
        categories: ['personal', 'portfolio'],
        shortcuts: [
          {
            name: 'Projects',
            short_name: 'Projects',
            description: 'Melo, Sixfold and EXIFolio',
            url: '/portfolio/#work',
            icons: [
              { src: 'icons/shortcut-projects-96.png', sizes: '96x96', type: 'image/png' },
              { src: 'icons/shortcut-projects-192.png', sizes: '192x192', type: 'image/png' },
            ],
          },
          {
            name: 'Contact',
            short_name: 'Contact',
            description: 'Email and social links',
            url: '/portfolio/#contact',
            icons: [
              { src: 'icons/shortcut-contact-96.png', sizes: '96x96', type: 'image/png' },
              { src: 'icons/shortcut-contact-192.png', sizes: '192x192', type: 'image/png' },
            ],
          },
        ],
        screenshots: [
          {
            src: 'screenshots/home-narrow.webp',
            sizes: '1170x2532',
            type: 'image/webp',
            form_factor: 'narrow',
            label: 'MOH23RD home: the big cream MOH word on red',
          },
          {
            src: 'screenshots/projects-narrow.webp',
            sizes: '1170x2532',
            type: 'image/webp',
            form_factor: 'narrow',
            label: 'Projects: the WORK word and the Melo card on ink',
          },
          {
            src: 'screenshots/home-wide.webp',
            sizes: '1440x900',
            type: 'image/webp',
            form_factor: 'wide',
            label: 'MOH23RD home on a wide screen',
          },
        ],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache only what the page needs to open without a network: the
        // app shell, the fonts and the small project shots. Icons, the
        // link preview image, the 404 page, launch screens and install
        // screenshots stay on the network. The manifest file and register
        // script are added by the plugin and this list.
        globPatterns: [
          'index.html',
          'registerSW.js',
          'favicon.svg',
          'assets/**/*.{js,css}',
          'fonts/**/*.woff2',
          'projects/*-sm.webp',
        ],
        navigateFallback: '/portfolio/index.html',
        // Only the app's own address uses the offline app shell; other
        // missing paths go to the server so the custom 404 page can show.
        navigateFallbackAllowlist: [
          /^\/portfolio\/(\?.*)?$/,
          /^\/portfolio\/index\.html(\?.*)?$/,
          /^\/portfolio\/(fr|ja)\/(\?.*)?$/,
          /^\/portfolio\/(fr|ja)\/index\.html(\?.*)?$/,
          new RegExp(
            `^\\/portfolio\\/(?:(?:fr|ja)\\/)?projects\\/(?:${PROJECTS.map((p) => p.id).join(
              '|'
            )})\\/(?:index\\.html)?(?:\\?.*)?$`
          ),
        ],
        cleanupOutdatedCaches: true,
        // Full-size project shots load only when the layout asks for them
        // (large screens, the zoom view) and are kept back for offline use.
        // At most three on file, refreshed in the background, so the cache
        // stays small and never grows.
        runtimeCaching: [
          {
            urlPattern: /\/projects\/(?!.*-sm\.)[^/]+\.webp$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'project-shots',
              expiration: { maxEntries: 3, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
    sitePages(),
  ],
});
