#!/usr/bin/env node
// Smoke check for the built site. Run after a build, locally or in CI:
//   npm run build && npm run check
// The script serves dist/ under /portfolio/ and drives headless Chrome with
// playwright-core. Set CHROME_PATH to use a specific Chrome or Chromium binary;
// otherwise the installed Google Chrome channel is used.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const { renderShot, compareShot } = require('./project-shots.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PREFIX = '/portfolio/';
const ORIGIN = 'https://moh23rd.github.io/portfolio/';
const YEAR = String(new Date().getUTCFullYear());
const AXE_PATH = require.resolve('axe-core/axe.min.js');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.vcf': 'text/vcard; charset=utf-8',
};

let pass = 0;
let fail = 0;

function check(name, ok, detail = '') {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const decodeHtml = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readMeta(html, attr, key) {
  const match = html.match(new RegExp(`<meta ${attr}="${escapeRegExp(key)}" content="([^"]*)"`));
  return match ? decodeHtml(match[1]) : null;
}

function readCanonical(html) {
  const match = html.match(/<link rel="canonical" href="([^"]*)"/);
  return match ? decodeHtml(match[1]) : null;
}

function readHreflang(html, code) {
  const match = html.match(new RegExp(`<link rel="alternate" hreflang="${code}" href="([^"]*)"\\s*/?>`));
  return match ? decodeHtml(match[1]) : null;
}

function readJsonLd(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function readPngSize(file) {
  const bytes = fs.readFileSync(file);
  if (bytes.length < 24 || bytes.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

(async () => {
  const data = await import(pathToFileURL(path.join(ROOT, 'src', 'data.js')).href);
  const { STRINGS } = await import(pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href);
  const { PROJECTS, SOCIALS, SITE_URL, DEFAULT_EXIFOLIO_VERSION } = data;
  const expectedVersion =
    String(process.env.VITE_EXIFOLIO_VERSION || '').replace(/^v/i, '') || DEFAULT_EXIFOLIO_VERSION;

  // Static checks on the build output.
  const required = [
    'index.html',
    'fr/index.html',
    'ja/index.html',
    '404.html',
    'sw.js',
    'manifest.webmanifest',
    'manifest.fr.webmanifest',
    'manifest.ja.webmanifest',
    'moh23rd.vcf',
    'moh23rd-fr.vcf',
    'moh23rd-ja.vcf',
    'sitemap.xml',
    'robots.txt',
    'google1806c06f5ed10d73.html',
    'screenshots/home-narrow.webp',
    'screenshots/home-wide.webp',
    'screenshots/projects-narrow.webp',
    'og-image.png',
    'og-image-fr.png',
    'og-image-ja.png',
  ];
  const missing = required.filter((file) => !fs.existsSync(path.join(DIST, file)));
  check('built files present', missing.length === 0, missing.join(', '));

  const previewImages = {
    'og-image.png': '1200x630',
    'og-image-fr.png': '1200x630',
    'og-image-ja.png': '1200x630',
  };
  const badImages = Object.entries(previewImages).filter(([file, size]) => {
    const filePath = path.join(DIST, file);
    if (!fs.existsSync(filePath)) return true;
    const dims = readPngSize(filePath);
    return !dims || `${dims.width}x${dims.height}` !== size;
  });
  check(
    'link preview images are 1200x630 PNG files',
    badImages.length === 0,
    badImages.map(([file]) => file).join(', ')
  );

  // Fixed HTML for the three language pages. Link preview bots do not run
  // JavaScript, so these tags must already be right in the files.
  const languagePages = {
    en: { file: 'index.html', url: ORIGIN, image: `${ORIGIN}og-image.png` },
    fr: { file: 'fr/index.html', url: `${ORIGIN}fr/`, image: `${ORIGIN}og-image-fr.png` },
    ja: { file: 'ja/index.html', url: `${ORIGIN}ja/`, image: `${ORIGIN}og-image-ja.png` },
  };
  const languageFiles = {};
  for (const [lang, expected] of Object.entries(languagePages)) {
    const html = fs.readFileSync(path.join(DIST, expected.file), 'utf8');
    languageFiles[lang] = html;
    const copy = STRINGS[lang];
    const titleMatch = html.match(/<title>([^<]*)<\/title>/);
    const title = titleMatch ? decodeHtml(titleMatch[1]) : null;
    const tags = [
      ['html lang', html.includes(`<html lang="${lang}">`)],
      [
        'manifest link',
        html.includes(`<link rel="manifest" href="/portfolio/${data.MANIFEST_FILES[lang]}">`),
      ],
      ['title', title === copy.meta.title],
      ['description', readMeta(html, 'name', 'description') === copy.meta.description],
      ['canonical', readCanonical(html) === expected.url],
      ['hreflang en', readHreflang(html, 'en') === ORIGIN],
      ['hreflang fr', readHreflang(html, 'fr') === `${ORIGIN}fr/`],
      ['hreflang ja', readHreflang(html, 'ja') === `${ORIGIN}ja/`],
      ['hreflang x-default', readHreflang(html, 'x-default') === ORIGIN],
      ['og:url', readMeta(html, 'property', 'og:url') === expected.url],
      ['og:title', readMeta(html, 'property', 'og:title') === copy.meta.title],
      ['og:description', readMeta(html, 'property', 'og:description') === copy.meta.description],
      ['og:locale', readMeta(html, 'property', 'og:locale') === copy.meta.ogLocale],
      ['og:image', readMeta(html, 'property', 'og:image') === expected.image],
      ['og:image:secure_url', readMeta(html, 'property', 'og:image:secure_url') === expected.image],
      ['og:image:alt', readMeta(html, 'property', 'og:image:alt') === copy.meta.imageAlt],
      ['twitter:title', readMeta(html, 'name', 'twitter:title') === copy.meta.title],
      [
        'twitter:description',
        readMeta(html, 'name', 'twitter:description') === copy.meta.description,
      ],
      ['twitter:image', readMeta(html, 'name', 'twitter:image') === expected.image],
      [
        'twitter:image:alt',
        readMeta(html, 'name', 'twitter:image:alt') === copy.meta.imageAlt,
      ],
    ];
    const wrong = tags.filter(([, ok]) => !ok).map(([name]) => name);
    check(`fixed preview tags match the ${lang} page`, wrong.length === 0, wrong.join(', '));

    // Search data must come from src/data.js and the page copy.
    const graph = readJsonLd(html)?.['@graph'] || [];
    const person = graph.find((node) => node['@type'] === 'Person');
    const list = graph.find((node) => node['@type'] === 'ItemList');
    const items = list?.itemListElement || [];
    const sameSocials =
      person && JSON.stringify(person.sameAs) === JSON.stringify(SOCIALS.map((social) => social.href));
    const sameProjects =
      items.length === PROJECTS.length &&
      PROJECTS.every((project, index) => {
        const entry = items[index] || {};
        const item = entry.item || {};
        const copy = STRINGS[lang].work.projects[project.id];
        return (
          entry.position === index + 1 &&
          item.name === project.name &&
          item.url === (project.live || project.download || project.href) &&
          item.sameAs === project.href &&
          item.description === copy.desc &&
          item.applicationCategory === project.category &&
          item.operatingSystem === project.platform
        );
      });
    check(
      `search data matches src/data.js and ${lang} copy`,
      Boolean(sameSocials && sameProjects && list?.name === STRINGS[lang].work.listName),
      `${items.length} projects, socials ${sameSocials ? 'ok' : 'wrong'}, projects ${
        sameProjects ? 'ok' : 'wrong'
      }`
    );
  }

  const metaVersions = Object.fromEntries(
    Object.entries(languageFiles).map(([lang, html]) => [
      lang,
      readMeta(html, 'name', 'exifolio-version'),
    ])
  );
  check(
    'EXIFolio version in the pages matches the build',
    Object.values(metaVersions).every((value) => value === expectedVersion),
    `want ${expectedVersion}, got ${JSON.stringify(metaVersions)}`
  );

  const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) || [];
  const lastmods = sitemap.match(/<lastmod>[^<]+<\/lastmod>/g) || [];
  const alternates = sitemap.match(/xhtml:link\b/g) || [];
  check(
    'sitemap lists all three language pages with alternates',
    locs.length === 3 &&
      [`<loc>${ORIGIN}</loc>`, `<loc>${ORIGIN}fr/</loc>`, `<loc>${ORIGIN}ja/</loc>`].every((loc) =>
        sitemap.includes(loc)
      ) &&
      lastmods.length === 3 &&
      alternates.length === 12,
    `${locs.length} URLs, ${lastmods.length} dates, ${alternates.length} alternate links`
  );
  check(
    'robots.txt points to the sitemap',
    fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8').includes(`${ORIGIN}sitemap.xml`)
  );
  check(
    'Google verification file is exact',
    fs.readFileSync(path.join(DIST, 'google1806c06f5ed10d73.html'), 'utf8') ===
      'google-site-verification: google1806c06f5ed10d73.html'
  );

  // Small static server that acts like GitHub Pages for this project site.
  function startServer() {
    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        try {
          const url = new URL(req.url, 'http://127.0.0.1');
          const pathname = decodeURIComponent(url.pathname);
          if (!pathname.startsWith(PREFIX)) {
            res.writeHead(404, { 'content-type': 'text/plain' });
            res.end('Not found');
            return;
          }
          let rel = pathname.slice(PREFIX.length);
          if (rel === '' || rel.endsWith('/')) rel += 'index.html';
          const file = path.normalize(path.join(DIST, rel));
          if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            res.writeHead(404, {
              'content-type': 'text/html; charset=utf-8',
              'cache-control': 'no-store',
            });
            res.end(fs.readFileSync(path.join(DIST, '404.html')));
            return;
          }
          const ext = path.extname(file).toLowerCase();
          res.writeHead(200, {
            'content-type': MIME[ext] || 'application/octet-stream',
            'cache-control': 'no-store',
          });
          fs.createReadStream(file).pipe(res);
        } catch {
          res.writeHead(500, { 'content-type': 'text/plain' });
          res.end('Server error');
        }
      });
      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => resolve(server));
    });
  }

  let browser;
  let server;

  async function openPage(url, options = {}) {
    const context = await browser.newContext({
      locale: options.locale || 'fr-FR',
      serviceWorkers: 'block',
      javaScriptEnabled: options.js !== false,
      viewport: { width: 1280, height: 800 },
    });
    if (options.init) await context.addInitScript(options.init);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    return { context, page, errors, response };
  }

  async function waitForLang(page, code) {
    await page.waitForFunction(
      (want) =>
        document.documentElement.lang === want &&
        (document.querySelector('#root')?.innerText || '').trim().length > 0,
      code,
      { timeout: 15000 }
    );
  }

  async function readLanguageState(page) {
    return page.evaluate(async () => {
      const manifestHref = document.querySelector('link[rel="manifest"]')?.href || '';
      const manifest = manifestHref ? await (await fetch(manifestHref)).json() : {};
      const vcardHref =
        [...document.querySelectorAll('a[download]')].find((a) =>
          /\.vcf$/i.test(a.getAttribute('href') || '')
        )?.href || '';
      const vcard = vcardHref ? await (await fetch(vcardHref)).text() : '';
      const meta = (selector) =>
        document.querySelector(selector)?.getAttribute('content') || null;
      return {
        lang: document.documentElement.lang,
        title: document.title,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        ogUrl: meta('meta[property="og:url"]'),
        ogImage: meta('meta[property="og:image"]'),
        ogImageAlt: meta('meta[property="og:image:alt"]'),
        ogLocale: meta('meta[property="og:locale"]'),
        twitterImage: meta('meta[name="twitter:image"]'),
        manifestHref,
        startUrl: manifest.start_url || '',
        shortcuts: (manifest.shortcuts || []).map((item) => item.name),
        vcardHref,
        vcardNote: (vcard.match(/NOTE[^:]*:(.*)/) || [])[1]?.trim() || '',
      };
    });
  }

  async function axeViolations(page) {
    await page.addScriptTag({ path: AXE_PATH });
    return page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        },
      });
      return results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.length,
        sample: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
      }));
    });
  }

  try {
    server = await startServer();
    const base = `http://127.0.0.1:${server.address().port}${PREFIX}`;
    const launchOptions = {
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    };
    if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
    else launchOptions.channel = process.env.PW_CHANNEL || 'chrome';
    browser = await chromium.launch(launchOptions);

    // 1. A new visitor with a French browser gets English.
    {
      const { context, page, errors } = await openPage(base);
      await waitForLang(page, 'en');
      const state = await readLanguageState(page);
      const label = await page.evaluate(() =>
        (document.querySelector('.hero-top__label')?.innerText || '').replace(/\s+/g, ' ').trim()
      );
      const hreflangs = await page.evaluate(() =>
        [...document.querySelectorAll('link[rel="alternate"][hreflang]')]
          .map((link) => `${link.hreflang}=${link.getAttribute('href')}`)
          .sort()
          .join(',')
      );
      check('fresh French-locale browser starts in English', state.title.includes('anything fun'), state.title);
      check('hero year matches the build year', new RegExp(`^PORTFOLIO\\s+${YEAR}$`, 'i').test(label), label);
      check(
        'English canonical, og:url and preview image',
        state.canonical === ORIGIN &&
          state.ogUrl === ORIGIN &&
          state.ogImage === `${ORIGIN}og-image.png` &&
          state.ogImageAlt === STRINGS.en.meta.imageAlt,
        `${state.canonical} | ${state.ogUrl} | ${state.ogImage}`
      );
      check(
        'hreflang links point to the three language pages',
        hreflangs ===
          `en=${ORIGIN},fr=${ORIGIN}fr/,ja=${ORIGIN}ja/,x-default=${ORIGIN}`,
        hreflangs
      );
      check(
        'English manifest and contact card',
        /\/portfolio\/manifest\.webmanifest$/.test(state.manifestHref) &&
          state.startUrl === '/portfolio/' &&
          /\/portfolio\/moh23rd\.vcf$/.test(state.vcardHref),
        `${state.manifestHref} | ${state.startUrl} | ${state.vcardHref}`
      );
      check('English page has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 2. French page.
    {
      const { context, page, errors, response } = await openPage(`${base}fr/`);
      await waitForLang(page, 'fr');
      const state = await readLanguageState(page);
      check('French page loads from /fr/ with status 200', response?.status() === 200);
      check(
        'French page: copy, canonical, og:url and preview image',
        state.title.includes('Je crée') &&
          state.lang === 'fr' &&
          state.canonical === `${ORIGIN}fr/` &&
          state.ogUrl === `${ORIGIN}fr/` &&
          state.ogImage === `${ORIGIN}og-image-fr.png` &&
          state.twitterImage === `${ORIGIN}og-image-fr.png` &&
          state.ogImageAlt === STRINGS.fr.meta.imageAlt &&
          state.ogLocale === 'fr_FR',
        `${state.title} | ${state.canonical} | ${state.ogImage}`
      );
      check(
        'French manifest: file, start page and shortcuts',
        /\/portfolio\/manifest\.fr\.webmanifest$/.test(state.manifestHref) &&
          state.startUrl === '/portfolio/fr/' &&
          state.shortcuts.join('|') === 'Projets|Contact',
        `${state.manifestHref} | ${state.startUrl} | ${state.shortcuts.join(', ')}`
      );
      check(
        'French contact card: file and note',
        /\/portfolio\/moh23rd-fr\.vcf$/.test(state.vcardHref) && state.vcardNote.includes('Je crée'),
        state.vcardNote
      );
      check('French page has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 3. Japanese page.
    {
      const { context, page, errors, response } = await openPage(`${base}ja/`);
      await waitForLang(page, 'ja');
      const state = await readLanguageState(page);
      check('Japanese page loads from /ja/ with status 200', response?.status() === 200);
      check(
        'Japanese page: copy, canonical, og:url and preview image',
        state.title.includes('だいたい作れます') &&
          state.lang === 'ja' &&
          state.canonical === `${ORIGIN}ja/` &&
          state.ogUrl === `${ORIGIN}ja/` &&
          state.ogImage === `${ORIGIN}og-image-ja.png` &&
          state.twitterImage === `${ORIGIN}og-image-ja.png` &&
          state.ogImageAlt === STRINGS.ja.meta.imageAlt &&
          state.ogLocale === 'ja_JP',
        `${state.title} | ${state.canonical} | ${state.ogImage}`
      );
      check(
        'Japanese manifest: file, start page and shortcuts',
        /\/portfolio\/manifest\.ja\.webmanifest$/.test(state.manifestHref) &&
          state.startUrl === '/portfolio/ja/' &&
          state.shortcuts.join('|') === 'プロジェクト|お問い合わせ',
        `${state.manifestHref} | ${state.startUrl} | ${state.shortcuts.join(', ')}`
      );
      check(
        'Japanese contact card: file and note',
        /\/portfolio\/moh23rd-ja\.vcf$/.test(state.vcardHref) && state.vcardNote.includes('楽しいものなら'),
        state.vcardNote
      );
      check('Japanese page has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 4. An old link with ?lang=fr still opens French and points to /fr/.
    {
      const { context, page, errors } = await openPage(`${base}?lang=fr`);
      await waitForLang(page, 'fr');
      const state = await readLanguageState(page);
      check(
        'old ?lang=fr link still works and points to /fr/',
        state.title.includes('Je crée') &&
          state.canonical === `${ORIGIN}fr/` &&
          state.ogUrl === `${ORIGIN}fr/` &&
          /\/portfolio\/manifest\.fr\.webmanifest$/.test(state.manifestHref),
        `${state.canonical} | ${state.manifestHref}`
      );
      check('old ?lang=fr link has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 5. The picker switches language, changes the page path and Share sends
    // the matching page link.
    {
      const init = () => {
        window.__shared = [];
        Object.defineProperty(navigator, 'share', {
          configurable: true,
          value: async (data) => {
            window.__shared.push({ title: data.title, url: data.url });
          },
        });
      };
      const { context, page, errors } = await openPage(base, { init });
      await waitForLang(page, 'en');
      await page.click('.lang-pill');
      await page.click('.lang-option[lang="fr"]');
      await waitForLang(page, 'fr');
      const picked = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        pathname: window.location.pathname,
        search: window.location.search,
        saved: localStorage.getItem('moh23rd-lang'),
        manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content'),
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content'),
      }));
      check(
        'language picker switches to French, saves it and updates the page path and tags',
        picked.lang === 'fr' &&
          picked.pathname === '/portfolio/fr/' &&
          picked.search === '' &&
          picked.saved === 'fr' &&
          /\/portfolio\/manifest\.fr\.webmanifest$/.test(picked.manifest || '') &&
          picked.canonical === `${ORIGIN}fr/` &&
          picked.ogUrl === `${ORIGIN}fr/` &&
          picked.ogImage === `${ORIGIN}og-image-fr.png`,
        JSON.stringify(picked)
      );
      await page.click('.contact-tools button.tool-btn');
      await page.waitForFunction(() => window.__shared.length > 0, null, { timeout: 5000 });
      const shared = await page.evaluate(() => window.__shared[window.__shared.length - 1]);
      check(
        'Share sends the link to the current language page',
        shared.url === `${ORIGIN}fr/`,
        shared.url
      );
      check('picker and share flow has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 6. Keyboard use of the language menu.
    {
      const { context, page, errors } = await openPage(base);
      await waitForLang(page, 'en');
      await page.focus('.lang-pill');
      await page.keyboard.press('ArrowDown');
      await page.waitForSelector('#lang-menu [role="option"]:focus');
      const first = await page.evaluate(() => document.activeElement?.getAttribute('lang'));
      await page.keyboard.press('ArrowDown');
      const second = await page.evaluate(() => document.activeElement?.getAttribute('lang'));
      await page.keyboard.press('Enter');
      await waitForLang(page, 'fr');
      const chosen = await page.evaluate(() => ({
        pathname: window.location.pathname,
        saved: localStorage.getItem('moh23rd-lang'),
        menuOpen: Boolean(document.getElementById('lang-menu')),
        focusButton: document.activeElement === document.querySelector('.lang-pill'),
      }));
      check(
        'keyboard language menu opens, moves and chooses French',
        first === 'en' &&
          second === 'fr' &&
          chosen.pathname === '/portfolio/fr/' &&
          chosen.saved === 'fr' &&
          !chosen.menuOpen &&
          chosen.focusButton,
        JSON.stringify({ first, second, ...chosen })
      );
      await page.keyboard.press('ArrowDown');
      await page.waitForSelector('#lang-menu [role="option"]:focus');
      const focusedLang = await page.evaluate(() => document.activeElement?.getAttribute('lang'));
      await page.keyboard.press('Escape');
      const closed = await page.evaluate(() => ({
        menuOpen: Boolean(document.getElementById('lang-menu')),
        focusButton: document.activeElement === document.querySelector('.lang-pill'),
      }));
      check(
        'Escape closes the language menu and returns focus',
        focusedLang === 'fr' && !closed.menuOpen && closed.focusButton,
        JSON.stringify({ focusedLang, ...closed })
      );
      check('keyboard language menu has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 7. Copy email.
    {
      const init = () => {
        window.__copied = [];
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.__copied.push(text);
            },
          },
        });
      };
      const { context, page, errors } = await openPage(base, { init });
      await waitForLang(page, 'en');
      await page.click('.copy-email');
      await page.waitForSelector('.copy-email.is-copied');
      const copied = await page.evaluate(() => ({
        copied: window.__copied,
        label: document.querySelector('.copy-email__label')?.textContent?.trim(),
        aria: document.querySelector('.copy-email')?.getAttribute('aria-label'),
        status: document.querySelector('.copy-email [role="status"]')?.textContent?.trim(),
      }));
      check(
        'Copy email copies the address and shows the copied state',
        copied.copied.length === 1 &&
          copied.copied[0] === data.EMAIL &&
          copied.label === STRINGS.en.contact.copy.copied &&
          copied.aria === STRINGS.en.contact.copy.copiedAria &&
          copied.status === `${data.EMAIL} copied to the clipboard`,
        JSON.stringify(copied)
      );
      check('Copy email has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 8. Screenshot zoom view.
    {
      const { context, page, errors } = await openPage(base);
      await waitForLang(page, 'en');
      const trigger = page.locator('.shot-expand').first();
      await trigger.click();
      await page.waitForSelector('.shot-modal');
      const opened = await page.evaluate(() => ({
        role: document.querySelector('.shot-modal')?.getAttribute('role'),
        ariaModal: document.querySelector('.shot-modal')?.getAttribute('aria-modal'),
        src: document.querySelector('.shot-modal img')?.getAttribute('src'),
        name: (document.querySelector('#shot-modal-title')?.innerText || '')
          .replace(/\s+/g, ' ')
          .trim(),
        locked: document.documentElement.classList.contains('modal-open'),
        focusClose: document.activeElement === document.querySelector('.shot-modal__close'),
      }));
      check(
        'screenshot view opens with the full image and focus on Close',
        opened.role === 'dialog' &&
          opened.ariaModal === 'true' &&
          opened.src === '/portfolio/projects/melo.webp' &&
          opened.name.toLowerCase().includes('melo') &&
          opened.name.toLowerCase().includes('screenshot') &&
          opened.locked &&
          opened.focusClose,
        JSON.stringify(opened)
      );
      await page.keyboard.press('Tab');
      const trapped = await page.evaluate(
        () => document.activeElement === document.querySelector('.shot-modal__close')
      );
      await page.keyboard.press('Escape');
      await page.waitForSelector('.shot-modal', { state: 'detached' });
      await page.waitForFunction(
        () => !document.documentElement.classList.contains('modal-open')
      );
      await page.waitForFunction(() => document.activeElement?.classList.contains('shot-expand'));
      const returned = await trigger.evaluate((el) => document.activeElement === el);
      const unlocked = await page.evaluate(
        () => !document.documentElement.classList.contains('modal-open')
      );
      check(
        'screenshot view keeps Tab on Close, closes on Esc and returns focus',
        trapped && returned && unlocked,
        JSON.stringify({ trapped, returned, unlocked })
      );
      await trigger.click();
      await page.waitForSelector('.shot-modal');
      await page.locator('.shot-modal').click({ position: { x: 5, y: 5 } });
      await page.waitForSelector('.shot-modal', { state: 'detached' });
      check('screenshot view closes on a click outside the image', true);
      check('screenshot view has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 9. No-JavaScript fallback.
    {
      const { context, page } = await openPage(base, { js: false });
      const fallback = await page.evaluate(() => ({
        text: document.body.innerText.replace(/\s+/g, ' '),
        mail: !!document.querySelector('a[href^="mailto:mohrd9685@gmail.com"]'),
        github: !!document.querySelector('a[href="https://github.com/Moh23rd"]'),
      }));
      check(
        'no-JavaScript fallback shows the email and GitHub links',
        /needs JavaScript/i.test(fallback.text) && fallback.mail && fallback.github
      );
      await context.close();
    }

    // 10. Custom 404 page in English, French and Japanese.
    {
      const { context, page, errors, response } = await openPage(`${base}this-page-is-missing`);
      const state = await page.evaluate(() => ({
        word: document.querySelector('#lost-word')?.textContent?.trim(),
        lang: document.documentElement.lang,
        noindex: !!document.querySelector('meta[name="robots"][content*="noindex"]'),
        home: document.querySelector('a[data-home]')?.getAttribute('href'),
      }));
      check(
        'missing page returns status 404 with the English LOST page',
        response?.status() === 404 &&
          state.word === 'LOST' &&
          state.lang === 'en' &&
          state.noindex &&
          state.home === '/portfolio/',
        JSON.stringify(state)
      );
      // Chrome logs the 404 response of the document itself as a console error;
      // only JavaScript errors count on this page.
      const jsErrors = errors.filter((entry) => entry.startsWith('pageerror:'));
      check('404 page has no JavaScript errors', jsErrors.length === 0, jsErrors.join('; '));
      await context.close();
    }
    {
      const { context, page, response } = await openPage(`${base}this-page-is-missing?lang=fr`);
      const state = await page.evaluate(() => ({
        word: document.querySelector('#lost-word')?.textContent?.trim(),
        home: document.querySelector('a[data-home]')?.getAttribute('href'),
        work: document.querySelector('a[data-work]')?.getAttribute('href'),
      }));
      check(
        'French 404 page uses French copy and links to /fr/',
        response?.status() === 404 &&
          state.word === 'PERDU' &&
          state.home === '/portfolio/fr/' &&
          state.work === '/portfolio/fr/#work',
        JSON.stringify(state)
      );
      await context.close();
    }
    {
      const { context, page, response } = await openPage(`${base}ja/this-page-is-missing`);
      const state = await page.evaluate(() => ({
        word: document.querySelector('#lost-word')?.textContent?.trim(),
        lang: document.documentElement.lang,
        home: document.querySelector('a[data-home]')?.getAttribute('href'),
        work: document.querySelector('a[data-work]')?.getAttribute('href'),
      }));
      check(
        'Japanese 404 page uses the /ja/ path for language and links',
        response?.status() === 404 &&
          state.word === '404' &&
          state.lang === 'ja' &&
          state.home === '/portfolio/ja/' &&
          state.work === '/portfolio/ja/#work',
        JSON.stringify(state)
      );
      await context.close();
    }

    // 11. Offline mode. The service worker is allowed here, unlike other checks.
    {
      const context = await browser.newContext({
        locale: 'fr-FR',
        serviceWorkers: 'allow',
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(`${base}fr/`, { waitUntil: 'load', timeout: 30000 });
      await waitForLang(page, 'fr');
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      // Reload online once, so the active service worker controls the page.
      await page.reload({ waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
        timeout: 15000,
      });
      await context.setOffline(true);
      await page.reload({ waitUntil: 'load', timeout: 30000 });
      await waitForLang(page, 'fr');
      const french = await page.evaluate(() => ({
        text: document.querySelector('#root')?.innerText || '',
        lang: document.documentElement.lang,
      }));
      check(
        'offline mode opens the French page from the cache',
        french.lang === 'fr' &&
          french.text.includes(STRINGS.fr.hero.taglineBefore) &&
          french.text.includes(STRINGS.fr.hero.taglineHighlight),
        `${french.lang} | ${french.text.slice(0, 60).replace(/\s+/g, ' ')}`
      );
      await page.goto(base, { waitUntil: 'load', timeout: 30000 });
      await waitForLang(page, 'en');
      const english = await page.evaluate(() => ({
        text: document.querySelector('#root')?.innerText || '',
        lang: document.documentElement.lang,
      }));
      check(
        'offline mode opens the home page from the cache',
        english.lang === 'en' &&
          english.text.includes('I build pretty much') &&
          english.text.includes('anything fun'),
        `${english.lang} | ${english.text.slice(0, 60).replace(/\s+/g, ' ')}`
      );
      check('offline mode has no page errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 12. Each small project card shot matches a fresh render of its full image.
    {
      const page = await browser.newPage();
      for (const project of PROJECTS) {
        const label = `${project.name} small shot matches the full image`;
        try {
          const fullPath = path.join(DIST, 'projects', project.shot);
          const smallPath = path.join(DIST, 'projects', project.shotSmall);
          if (!fs.existsSync(smallPath)) {
            throw new Error(`Missing small image: projects/${project.shotSmall}`);
          }
          const expected = await renderShot(page, fullPath);
          const result = await compareShot(page, expected, fs.readFileSync(smallPath));
          check(
            label,
            result.ok,
            result.ok
              ? `${expected.width}x${expected.height}, mean diff ${result.meanDiff.toFixed(2)}`
              : result.reason
          );
        } catch (error) {
          check(label, false, error.message);
        }
      }
      await page.close();
    }

    // 13. Accessibility scan on the three language pages.
    for (const [lang, url] of [
      ['en', base],
      ['fr', `${base}fr/`],
      ['ja', `${base}ja/`],
    ]) {
      const { context, page } = await openPage(url);
      await waitForLang(page, lang);
      const violations = await axeViolations(page);
      check(
        `accessibility check (${lang})`,
        violations.length === 0,
        violations
          .map((violation) => `${violation.id} x${violation.nodes} [${violation.impact}]: ${violation.sample.join(', ')}`)
          .join('; ')
      );
      await context.close();
    }
  } catch (error) {
    fail++;
    console.log(`FAIL  check run stopped: ${error.message}`);
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise((resolve) => server.close(resolve));
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
