#!/usr/bin/env node
// Smoke check for the built site. Run after a build, locally or in CI:
//   npm run build && npm run check
// The script serves dist/ under /portfolio/ and drives headless Chrome with
// playwright-core. Set CHROME_PATH to use a specific Chrome or Chromium binary;
// otherwise the installed Google Chrome channel is used.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { PROJECTS, renderShot, compareShot } = require('./project-shots.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PREFIX = '/portfolio/';
const ORIGIN = 'https://moh23rd.github.io/portfolio/';
const YEAR = String(new Date().getUTCFullYear());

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

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

// Static checks on the build output.
const required = [
  'index.html',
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
];
const missing = required.filter((file) => !fs.existsSync(path.join(DIST, file)));
check('built files present', missing.length === 0, missing.join(', '));

const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
check(
  'alternate-language links are in index.html',
  ['en', 'fr', 'ja', 'x-default'].every((code) => indexHtml.includes(`hreflang="${code}"`)) &&
    indexHtml.includes(`href="${ORIGIN}?lang=fr"`) &&
    indexHtml.includes(`href="${ORIGIN}?lang=ja"`)
);

const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) || [];
const lastmods = sitemap.match(/<lastmod>[^<]+<\/lastmod>/g) || [];
const alternates = sitemap.match(/xhtml:link\b/g) || [];
check(
  'sitemap lists all three language pages with alternates',
  locs.length === 3 &&
    sitemap.includes(`<loc>${ORIGIN}</loc>`) &&
    sitemap.includes(`<loc>${ORIGIN}?lang=fr</loc>`) &&
    sitemap.includes(`<loc>${ORIGIN}?lang=ja</loc>`) &&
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
    return {
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content'),
      manifestHref,
      shortcuts: (manifest.shortcuts || []).map((item) => item.name),
      vcardHref,
      vcardNote: (vcard.match(/NOTE[^:]*:(.*)/) || [])[1]?.trim() || '',
    };
  });
}

(async () => {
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
          .map((link) => link.hreflang)
          .sort()
          .join(',')
      );
      check('fresh French-locale browser starts in English', state.title.includes('anything fun'), state.title);
      check('hero year matches the build year', new RegExp(`^PORTFOLIO\\s+${YEAR}$`, 'i').test(label), label);
      check(
        'English canonical and og:url',
        state.canonical === ORIGIN && state.ogUrl === ORIGIN,
        `${state.canonical} | ${state.ogUrl}`
      );
      check('hreflang links present (en, fr, ja, x-default)', hreflangs === 'en,fr,ja,x-default', hreflangs);
      check(
        'English manifest and contact card',
        /\/portfolio\/manifest\.webmanifest$/.test(state.manifestHref) &&
          /\/portfolio\/moh23rd\.vcf$/.test(state.vcardHref),
        `${state.manifestHref} | ${state.vcardHref}`
      );
      check('English page has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 2. French page.
    {
      const { context, page, errors } = await openPage(`${base}?lang=fr`);
      await waitForLang(page, 'fr');
      const state = await readLanguageState(page);
      check(
        'French page: copy, canonical and og:url',
        state.title.includes('Je crée') &&
          state.canonical === `${ORIGIN}?lang=fr` &&
          state.ogUrl === `${ORIGIN}?lang=fr`,
        `${state.title} | ${state.canonical} | ${state.ogUrl}`
      );
      check(
        'French manifest: file and shortcuts',
        /\/portfolio\/manifest\.fr\.webmanifest$/.test(state.manifestHref) &&
          state.shortcuts.join('|') === 'Projets|Contact',
        `${state.manifestHref} | ${state.shortcuts.join(', ')}`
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
      const { context, page, errors } = await openPage(`${base}?lang=ja`);
      await waitForLang(page, 'ja');
      const state = await readLanguageState(page);
      check(
        'Japanese page: copy, canonical and og:url',
        state.title.includes('だいたい作れます') &&
          state.canonical === `${ORIGIN}?lang=ja` &&
          state.ogUrl === `${ORIGIN}?lang=ja`,
        `${state.title} | ${state.canonical} | ${state.ogUrl}`
      );
      check(
        'Japanese manifest: file and shortcuts',
        /\/portfolio\/manifest\.ja\.webmanifest$/.test(state.manifestHref) &&
          state.shortcuts.join('|') === 'プロジェクト|お問い合わせ',
        `${state.manifestHref} | ${state.shortcuts.join(', ')}`
      );
      check(
        'Japanese contact card: file and note',
        /\/portfolio\/moh23rd-ja\.vcf$/.test(state.vcardHref) && state.vcardNote.includes('楽しいものなら'),
        state.vcardNote
      );
      check('Japanese page has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 4. The picker switches language and Share sends the matching link.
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
        search: window.location.search,
        saved: localStorage.getItem('moh23rd-lang'),
        manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      }));
      check(
        'language picker switches to French, saves it and updates tags',
        picked.lang === 'fr' &&
          picked.search.includes('lang=fr') &&
          picked.saved === 'fr' &&
          /\/portfolio\/manifest\.fr\.webmanifest$/.test(picked.manifest || '') &&
          picked.canonical === `${ORIGIN}?lang=fr`,
        JSON.stringify(picked)
      );
      await page.click('.contact-tools button.tool-btn');
      await page.waitForFunction(() => window.__shared.length > 0, null, { timeout: 5000 });
      const shared = await page.evaluate(() => window.__shared[window.__shared.length - 1]);
      check('Share sends the link in the current language', shared.url === `${ORIGIN}?lang=fr`, shared.url);
      check('picker and share flow has no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }

    // 5. No-JavaScript fallback.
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

    // 6. Custom 404 page: English by default, French with ?lang=fr.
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
      }));
      check(
        'French 404 page uses French copy and links',
        response?.status() === 404 && state.word === 'PERDU' && state.home === '/portfolio/?lang=fr',
        JSON.stringify(state)
      );
      await context.close();
    }

    // 7. Each small project card shot matches a fresh render of its full image.
    {
      const page = await browser.newPage();
      for (const name of PROJECTS) {
        const label = `${name} small shot matches the full image`;
        try {
          const fullPath = path.join(DIST, 'projects', `${name}.webp`);
          const smallPath = path.join(DIST, 'projects', `${name}-sm.webp`);
          if (!fs.existsSync(smallPath)) {
            throw new Error(`Missing small image: projects/${name}-sm.webp`);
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
