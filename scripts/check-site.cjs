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
const YEAR = String(new Date().getFullYear());
const OG_YEAR = String(new Date().getUTCFullYear());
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

function readPngYear(file) {
  const bytes = fs.readFileSync(file);
  if (bytes.length < 8 || bytes.toString('ascii', 1, 4) !== 'PNG') return null;
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    if (type === 'tEXt') {
      const body = bytes.subarray(offset + 8, offset + 8 + length);
      const zero = body.indexOf(0);
      if (zero !== -1 && body.toString('latin1', 0, zero) === 'Year') {
        return body.toString('latin1', zero + 1);
      }
    }
    if (type === 'IEND') break;
    offset += 12 + length;
  }
  return null;
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

(async () => {
  const data = await import(pathToFileURL(path.join(ROOT, 'src', 'data.js')).href);
  const { STRINGS } = await import(pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href);
  const { PROJECTS, SOCIALS, SITE_URL } = data;
  const { resolveReleases } = await import(
    pathToFileURL(path.join(ROOT, 'scripts', 'site-pages.mjs')).href
  );
  const LANGS = ['en', 'fr', 'ja'];
  const expectedReleases = resolveReleases(process.env);

  const homePages = {
    en: { lang: 'en', file: 'index.html', url: ORIGIN, image: `${ORIGIN}og-image.png` },
    fr: { lang: 'fr', file: 'fr/index.html', url: `${ORIGIN}fr/`, image: `${ORIGIN}og-image-fr.png` },
    ja: { lang: 'ja', file: 'ja/index.html', url: `${ORIGIN}ja/`, image: `${ORIGIN}og-image-ja.png` },
  };
  const projectPages = PROJECTS.flatMap((project) =>
    LANGS.map((lang) => ({
      lang,
      project,
      file: `${data.projectPathForLang(lang, project.id)}index.html`,
      url: data.projectUrlForLang(lang, project.id),
      image: data.projectOgImageUrlForLang(lang, project.id),
      copy: STRINGS[lang].projectPage.projects[project.id],
    }))
  );

  // Japanese text must stay inside the font subsets. The glyph list is written
  // by scripts/jp-font-manifest.py from the two .woff2 files.
  const fontGlyphs = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'scripts', 'jp-font-glyphs.json'), 'utf8')
  );
  const isJp = (ch) => {
    const cp = ch.codePointAt(0);
    return (
      (cp >= 0x3000 && cp <= 0x30ff) ||
      (cp >= 0x4e00 && cp <= 0x9fff) ||
      (cp >= 0xff00 && cp <= 0xffef)
    );
  };
  const jpSource =
    fs.readFileSync(path.join(ROOT, 'src', 'i18n.js'), 'utf8') +
    fs.readFileSync(path.join(ROOT, 'public', '404.html'), 'utf8');
  // 年 and 月 come from the Japanese footer date, which is not in the copy.
  const jpNeeded = new Set([...jpSource].filter(isJp));
  jpNeeded.add('年').add('月');
  const jpMissing = [...jpNeeded].filter((ch) => !fontGlyphs.sans.includes(ch));
  check(
    'Japanese text has glyphs in the body font subset',
    jpMissing.length === 0,
    jpMissing.length ? `missing: ${jpMissing.join('')}` : `${jpNeeded.size} glyphs`
  );
  const jpPosters = [
    STRINGS.ja.about.poster,
    STRINGS.ja.favourites.poster,
    STRINGS.ja.work.poster,
    STRINGS.ja.contact.poster,
  ].join('');
  const jpDisplayMissing = [...new Set([...jpPosters])].filter(
    (ch) => !fontGlyphs.display.includes(ch)
  );
  check(
    'Japanese poster words have glyphs in the display font subset',
    jpDisplayMissing.length === 0,
    jpDisplayMissing.length ? `missing: ${jpDisplayMissing.join('')}` : 'ok'
  );

  // Static checks on the build output.
  const required = [
    'index.html',
    'fr/index.html',
    'ja/index.html',
    ...projectPages.map((spec) => spec.file),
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
    ...PROJECTS.flatMap((project) => LANGS.map((lang) => data.projectOgImage(lang, project.id))),
  ];
  const missing = required.filter((file) => !fs.existsSync(path.join(DIST, file)));
  check('built files present', missing.length === 0, missing.join(', '));

  const previewImages = {
    'og-image.png': '1200x630',
    'og-image-fr.png': '1200x630',
    'og-image-ja.png': '1200x630',
    ...Object.fromEntries(
      PROJECTS.flatMap((project) =>
        LANGS.map((lang) => [data.projectOgImage(lang, project.id), '1200x630'])
      )
    ),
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
    badImages.map(([file]) => file).join(', ') || `${Object.keys(previewImages).length} files`
  );

  const badYears = Object.entries(previewImages).filter(([file]) => {
    const filePath = path.join(DIST, file);
    return !fs.existsSync(filePath) || readPngYear(filePath) !== OG_YEAR;
  });
  check(
    `link preview images hold the current year record (${OG_YEAR})`,
    badYears.length === 0,
    badYears.map(([file]) => file).join(', ') || `${Object.keys(previewImages).length} files`
  );

  // Fixed HTML for the three home pages and twelve project pages. Link preview
  // bots do not run JavaScript, so these tags must already be right in the
  // files.
  const pageFiles = {};
  function checkFixedPage(label, html, expected) {
    const titleMatch = html.match(/<title>([^<]*)<\/title>/);
    const title = titleMatch ? decodeHtml(titleMatch[1]) : null;
    const tags = [
      ['html lang', html.includes(`<html lang="${expected.lang}">`)],
      [
        'manifest link',
        html.includes(
          `<link rel="manifest" href="/portfolio/${data.MANIFEST_FILES[expected.lang]}">`
        ),
      ],
      ['title', title === expected.title],
      ['description', readMeta(html, 'name', 'description') === expected.description],
      ['canonical', readCanonical(html) === expected.url],
      ...Object.entries(expected.alternates).map(([code, href]) => [
        `hreflang ${code}`,
        readHreflang(html, code) === href,
      ]),
      ['hreflang x-default', readHreflang(html, 'x-default') === expected.defaultUrl],
      ['og:url', readMeta(html, 'property', 'og:url') === expected.url],
      ['og:title', readMeta(html, 'property', 'og:title') === expected.title],
      ['og:description', readMeta(html, 'property', 'og:description') === expected.description],
      ['og:locale', readMeta(html, 'property', 'og:locale') === expected.ogLocale],
      ['og:image', readMeta(html, 'property', 'og:image') === expected.image],
      ['og:image:secure_url', readMeta(html, 'property', 'og:image:secure_url') === expected.image],
      ['og:image:alt', readMeta(html, 'property', 'og:image:alt') === expected.imageAlt],
      ['twitter:title', readMeta(html, 'name', 'twitter:title') === expected.title],
      [
        'twitter:description',
        readMeta(html, 'name', 'twitter:description') === expected.description,
      ],
      ['twitter:image', readMeta(html, 'name', 'twitter:image') === expected.image],
      [
        'twitter:image:alt',
        readMeta(html, 'name', 'twitter:image:alt') === expected.imageAlt,
      ],
      ['melo-commit', readMeta(html, 'name', 'melo-commit') === expectedReleases.melo.commit],
      [
        'sixfold-version',
        readMeta(html, 'name', 'sixfold-version') === expectedReleases.sixfold.version,
      ],
      [
        'exifolio-version',
        readMeta(html, 'name', 'exifolio-version') === expectedReleases.exifolio.version,
      ],
      [
        'phonokeep-version',
        readMeta(html, 'name', 'phonokeep-version') === expectedReleases.phonokeep.version,
      ],
    ];
    const wrong = tags.filter(([, ok]) => !ok).map(([name]) => name);
    check(`fixed preview tags match the ${label}`, wrong.length === 0, wrong.join(', '));
  }

  for (const { lang, file, url, image } of Object.values(homePages)) {
    const html = fs.readFileSync(path.join(DIST, file), 'utf8');
    pageFiles[`${lang} home`] = html;
    const copy = STRINGS[lang];
    checkFixedPage(`${lang} home page`, html, {
      lang,
      title: copy.meta.title,
      description: copy.meta.description,
      imageAlt: copy.meta.imageAlt,
      ogLocale: copy.meta.ogLocale,
      url,
      image,
      alternates: { en: ORIGIN, fr: `${ORIGIN}fr/`, ja: `${ORIGIN}ja/` },
      defaultUrl: ORIGIN,
    });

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
        const projectCopy = STRINGS[lang].work.projects[project.id];
        return (
          entry.position === index + 1 &&
          item.name === project.name &&
          item.url === data.projectUrlForLang(lang, project.id) &&
          item.sameAs === project.href &&
          (!project.download || item.downloadUrl === project.download) &&
          (!project.version || item.softwareVersion === expectedReleases[project.id].version) &&
          item.description === projectCopy.desc &&
          item.applicationCategory === project.category &&
          item.operatingSystem === project.platform
        );
      });
    check(
      `search data matches src/data.js and ${lang} home copy`,
      Boolean(sameSocials && sameProjects && list?.name === STRINGS[lang].work.listName),
      `${items.length} projects, socials ${sameSocials ? 'ok' : 'wrong'}, projects ${
        sameProjects ? 'ok' : 'wrong'
      }`
    );
  }

  for (const spec of projectPages) {
    const html = fs.readFileSync(path.join(DIST, spec.file), 'utf8');
    pageFiles[`${spec.lang} ${spec.project.name}`] = html;
    const langCopy = STRINGS[spec.lang];
    const loc = spec.copy;
    checkFixedPage(`${spec.lang} ${spec.project.name} project page`, html, {
      lang: spec.lang,
      title: loc.title,
      description: loc.description,
      imageAlt: loc.imageAlt,
      ogLocale: langCopy.meta.ogLocale,
      url: spec.url,
      image: spec.image,
      alternates: Object.fromEntries(
        LANGS.map((code) => [code, data.projectUrlForLang(code, spec.project.id)])
      ),
      defaultUrl: data.projectUrlForLang('en', spec.project.id),
    });

    const graph = readJsonLd(html)?.['@graph'] || [];
    const person = graph.find((node) => node['@type'] === 'Person');
    const webPage = graph.find((node) => node['@type'] === 'WebPage');
    const app = graph.find((node) => node['@type'] === 'SoftwareApplication');
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList');
    const project = spec.project;
    const workCopy = langCopy.work.projects[project.id];
    const homeUrl = data.siteUrlForLang(spec.lang);
    const appId = `${SITE_URL}#project-${project.id}`;
    const crumbsOk =
      Array.isArray(crumbs?.itemListElement) &&
      crumbs.itemListElement.length === 3 &&
      crumbs.itemListElement[0].position === 1 &&
      crumbs.itemListElement[0].name === langCopy.contact.footer.portfolio &&
      crumbs.itemListElement[0].item === homeUrl &&
      crumbs.itemListElement[1].position === 2 &&
      crumbs.itemListElement[1].name === langCopy.nav.work &&
      crumbs.itemListElement[1].item === `${homeUrl}#work` &&
      crumbs.itemListElement[2].position === 3 &&
      crumbs.itemListElement[2].name === project.name &&
      crumbs.itemListElement[2].item === spec.url;
    const schemaOk =
      person &&
      JSON.stringify(person.sameAs) === JSON.stringify(SOCIALS.map((social) => social.href)) &&
      webPage?.url === spec.url &&
      webPage?.name === loc.title &&
      webPage?.description === loc.description &&
      webPage?.inLanguage === spec.lang &&
      webPage?.primaryImageOfPage === spec.image &&
      webPage?.about?.['@id'] === appId &&
      app?.name === project.name &&
      app?.url === spec.url &&
      app?.sameAs === project.href &&
      app?.description === workCopy.desc &&
      app?.screenshot === `${SITE_URL}projects/${project.shot}` &&
      app?.applicationCategory === project.category &&
      app?.operatingSystem === project.platform &&
      app?.isAccessibleForFree === true &&
      app?.author?.['@id'] === `${SITE_URL}#person` &&
      (project.download ? app?.downloadUrl === project.download : app?.downloadUrl === undefined) &&
      (project.version
        ? app?.softwareVersion === expectedReleases[project.id].version
        : app?.softwareVersion === undefined) &&
      crumbsOk;
    check(
      `search data matches src/data.js and ${spec.lang} ${project.name} copy`,
      Boolean(schemaOk),
      `page ${webPage ? 'ok' : 'missing'}, app ${app ? 'ok' : 'missing'}, crumbs ${
        crumbsOk ? 'ok' : 'wrong'
      }`
    );
  }

  const versionMetas = [
    ['melo-commit', expectedReleases.melo.commit],
    ['sixfold-version', expectedReleases.sixfold.version],
    ['exifolio-version', expectedReleases.exifolio.version],
    ['phonokeep-version', expectedReleases.phonokeep.version],
  ];
  const badMetaVersions = [];
  for (const [label, html] of Object.entries(pageFiles)) {
    for (const [key, want] of versionMetas) {
      const got = readMeta(html, 'name', key);
      if (got !== want) badMetaVersions.push(`${label} ${key}: ${got} != ${want}`);
    }
  }
  check(
    'project versions in the pages match the build',
    badMetaVersions.length === 0,
    badMetaVersions.length
      ? badMetaVersions.slice(0, 3).join('; ')
      : versionMetas.map(([key, want]) => `${key} ${want}`).join(', ')
  );

  const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) || [];
  const lastmods = sitemap.match(/<lastmod>[^<]+<\/lastmod>/g) || [];
  const alternates = sitemap.match(/xhtml:link\b/g) || [];
  const sitemapUrls = [
    ORIGIN,
    `${ORIGIN}fr/`,
    `${ORIGIN}ja/`,
    ...PROJECTS.flatMap((project) =>
      LANGS.map((lang) => data.projectUrlForLang(lang, project.id))
    ),
  ];
  const projectAlternatesInSitemap = PROJECTS.every((project) =>
    LANGS.every((lang) =>
      sitemap.includes(
        `hreflang="${lang}" href="${data.projectUrlForLang(lang, project.id)}"`
      )
    )
  );
  check(
    'sitemap lists the 3 home pages and 12 project pages with alternates',
    locs.length === sitemapUrls.length &&
      sitemapUrls.every((url) => sitemap.includes(`<loc>${url}</loc>`)) &&
      projectAlternatesInSitemap &&
      lastmods.length === sitemapUrls.length &&
      alternates.length === sitemapUrls.length * 4,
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
      reducedMotion: options.reducedMotion || 'no-preference',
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

  // Clicks an in-page anchor and samples scrollY on each frame. A smooth scroll
  // passes through values between the start and the target; an instant jump
  // goes straight to the target.
  async function sampleAnchorScroll(page, selector, durationMs = 1150) {
    return page.evaluate(
      async ({ selector: anchorSelector, waitMs }) => {
        const link = document.querySelector(anchorSelector);
        if (!link) return { error: `missing ${anchorSelector}` };
        const href = link.getAttribute('href') || '';
        const targetNode = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
        if (href !== '#top' && !targetNode) return { error: `missing target ${href}` };
        const before = Math.round(window.scrollY);
        const target =
          href === '#top'
            ? 0
            : Math.round(targetNode.getBoundingClientRect().top + window.scrollY);
        const samples = [];
        const started = performance.now();
        link.click();
        await new Promise((resolve) => {
          const tick = () => {
            samples.push(Math.round(window.scrollY));
            if (performance.now() - started < waitMs) requestAnimationFrame(tick);
            else resolve();
          };
          requestAnimationFrame(tick);
        });
        await new Promise((resolve) => setTimeout(resolve, 120));
        const final = Math.round(window.scrollY);
        const low = Math.min(before, target);
        const high = Math.max(before, target);
        const passedThrough = samples.some((y) => y > low + 4 && y < high - 4);
        const trace = samples.filter((y, index) => index === 0 || y !== samples[index - 1]);
        return {
          before,
          target,
          final,
          smooth: Math.abs(final - target) <= 3 && passedThrough,
          trace: trace.slice(0, 6),
        };
      },
      { selector, waitMs: durationMs }
    );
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
        description: meta('meta[name="description"]'),
        ogTitle: meta('meta[property="og:title"]'),
        ogDescription: meta('meta[property="og:description"]'),
        twitterTitle: meta('meta[name="twitter:title"]'),
        twitterDescription: meta('meta[name="twitter:description"]'),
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
      check('hero year matches the current year', new RegExp(`^PORTFOLIO\\s+${YEAR}$`, 'i').test(label), label);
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
      const projectLinks = await page.evaluate(() =>
        [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))
      );
      check(
        'English home links to every project page',
        PROJECTS.every((project) =>
          projectLinks.includes(`${PREFIX}${data.projectPathForLang('en', project.id)}`)
        ),
        PROJECTS.map((project) => data.projectPathForLang('en', project.id)).join(', ')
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
      const projectLinks = await page.evaluate(() =>
        [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))
      );
      check(
        'French home links to every project page in French',
        PROJECTS.every((project) =>
          projectLinks.includes(`${PREFIX}${data.projectPathForLang('fr', project.id)}`)
        ),
        PROJECTS.map((project) => data.projectPathForLang('fr', project.id)).join(', ')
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
      const projectLinks = await page.evaluate(() =>
        [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))
      );
      check(
        'Japanese home links to every project page in Japanese',
        PROJECTS.every((project) =>
          projectLinks.includes(`${PREFIX}${data.projectPathForLang('ja', project.id)}`)
        ),
        PROJECTS.map((project) => data.projectPathForLang('ja', project.id)).join(', ')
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

    // 5b. Every project page loads in each language with its own content and
    // fixed-to-runtime matching tags.
    for (const spec of projectPages) {
      const { context, page, errors, response } = await openPage(
        `${base}${data.projectPathForLang(spec.lang, spec.project.id)}`
      );
      await waitForLang(page, spec.lang);
      const state = await readLanguageState(page);
      const view = await page.evaluate(() => ({
        text: (document.querySelector('#root')?.innerText || '').replace(/\s+/g, ' '),
        h1: document.querySelector('h1')?.textContent?.trim() || '',
        h1Label: document.querySelector('h1')?.getAttribute('aria-label') || '',
        homeLink: document.querySelector('.brand')?.getAttribute('href') || '',
        projectsLink:
          document.querySelector('.project-crumbs a[href*="#work"]')?.getAttribute('href') || '',
        actions: [...document.querySelectorAll('.project-hero__actions a[href]')].map((a) => ({
          href: a.getAttribute('href'),
          text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
        })),
        downloads: [...document.querySelectorAll('.project-download__link')].map((a) => ({
          href: a.getAttribute('href'),
          text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
        })),
        downloadNote: (document.querySelector('.project-download__note')?.innerText || '')
          .replace(/\s+/g, ' ')
          .trim(),
        downloadTitle: (document.querySelector('.project-download .project-details__label')?.innerText || '')
          .replace(/\s+/g, ' ')
          .trim(),
      }));
      const langCopy = STRINGS[spec.lang];
      const loc = spec.copy;
      const homePath = `${PREFIX}${data.sitePathForLang(spec.lang)}`;
      const primaryAction = spec.project.download
        ? { href: spec.project.download, label: langCopy.work.getApp }
        : spec.project.live
          ? { href: spec.project.live, label: langCopy.work.live }
          : null;
      const primaryActionOk =
        !primaryAction ||
        view.actions.some(
          (action) =>
            action.href === primaryAction.href &&
            action.text.toLowerCase().includes(primaryAction.label.toLowerCase())
        );
      const projectVersion = spec.project.version
        ? expectedReleases[spec.project.id].version
        : null;
      const liveLabel =
        spec.project.liveKind === 'play' ? langCopy.work.play : langCopy.work.live;
      const liveActionOk =
        !spec.project.live ||
        view.actions.some(
          (action) =>
            action.href === spec.project.live &&
            action.text.toLowerCase().includes(liveLabel.toLowerCase())
        );
      const expectedDownloads = data.downloadsFromEnv(spec.project.id, process.env);
      const downloadLoc = loc.download || null;
      const downloadsOk =
        view.downloads.length === expectedDownloads.length &&
        expectedDownloads.every((file, index) => {
          const row = view.downloads[index];
          return (
            row &&
            row.href === file.url &&
            row.text.includes(file.name) &&
            Boolean(downloadLoc) &&
            row.text.includes(downloadLoc.labels[file.id])
          );
        }) &&
        (expectedDownloads.length === 0
          ? !view.downloadNote && !view.downloadTitle
          : Boolean(downloadLoc) &&
            view.downloadNote === downloadLoc.note &&
            view.downloadTitle.toLowerCase() ===
              langCopy.projectPage.downloadTitle.toLowerCase());
      const ok =
        response?.status() === 200 &&
        state.lang === spec.lang &&
        state.title === loc.title &&
        state.description === loc.description &&
        state.ogTitle === loc.title &&
        state.ogDescription === loc.description &&
        state.twitterTitle === loc.title &&
        state.twitterDescription === loc.description &&
        state.canonical === spec.url &&
        state.ogUrl === spec.url &&
        state.ogImage === spec.image &&
        state.twitterImage === spec.image &&
        state.ogImageAlt === loc.imageAlt &&
        state.ogLocale === langCopy.meta.ogLocale &&
        state.manifestHref.endsWith(`/portfolio/${data.MANIFEST_FILES[spec.lang]}`) &&
        view.h1 === spec.project.name &&
        view.h1Label === spec.project.name &&
        view.text.includes(loc.summary) &&
        view.text.includes(loc.highlights[0]) &&
        view.text.includes(loc.highlights[1]) &&
        view.text.includes(
          langCopy.projectPage.platforms[spec.project.platform] || spec.project.platform
        ) &&
        view.text.includes(
          langCopy.projectPage.categories[spec.project.category] || spec.project.category
        ) &&
        (!projectVersion || view.text.includes(projectVersion)) &&
        primaryActionOk &&
        liveActionOk &&
        downloadsOk &&
        view.homeLink === homePath &&
        view.projectsLink === `${homePath}#work` &&
        errors.length === 0;
      check(
        `${spec.lang} ${spec.project.name} project page loads with the right content and tags`,
        ok,
        `${response?.status()} | ${state.title} | ${state.canonical} | ${state.ogImage} | h1 ${view.h1} | errors ${errors.length}`
      );
      await context.close();
    }

    // 5b2. The home page links the building name to its project page and
    // marks its card.
    for (const lang of LANGS) {
      const { context, page, errors } = await openPage(`${base}${data.sitePathForLang(lang)}`);
      await waitForLang(page, lang);
      const expectedHref = `${PREFIX}${data.projectPathForLang(lang, data.PROFILE.buildingId)}`;
      const info = await page.evaluate(() => {
        const buildingCard = [...document.querySelectorAll('.project-card')].find(
          (card) => card.querySelector('.project-card__name')?.textContent?.trim() === 'Phonokeep'
        );
        const mark = buildingCard ? buildingCard.querySelector('.status-pill--live') : null;
        return {
          hero: [...document.querySelectorAll('.hero-meta a')].map((a) => ({
            href: a.getAttribute('href'),
            text: (a.textContent || '').trim(),
          })),
          about: [...document.querySelectorAll('.about .row__value a')].map((a) => ({
            href: a.getAttribute('href'),
            text: (a.textContent || '').trim(),
          })),
          ticker: [...document.querySelectorAll('.ticker a')].map((a) => ({
            href: a.getAttribute('href'),
            text: (a.textContent || '').trim(),
            tabIndex: a.tabIndex,
            hidden: a.closest('[aria-hidden="true"]') !== null,
          })),
          mark: mark
            ? {
                text: (mark.innerText || '').replace(/\s+/g, ' ').trim(),
                dot: Boolean(mark.querySelector('.live-dot')),
              }
            : null,
          liveMarks: document.querySelectorAll('.project-card .status-pill--live').length,
        };
      });
      const copy = STRINGS[lang];
      const buildingLinks = info.hero.concat(info.about);
      const tickerOk =
        info.ticker.length > 0 &&
        info.ticker.every(
          (link) =>
            link.href === expectedHref &&
            link.text === 'Phonokeep' &&
            (link.hidden ? link.tabIndex === -1 : link.tabIndex >= 0)
        ) &&
        info.ticker.some((link) => !link.hidden && link.tabIndex >= 0);
      const ok =
        info.hero.length === 1 &&
        info.about.length === 1 &&
        buildingLinks.every((link) => link.href === expectedHref && link.text === 'Phonokeep') &&
        Boolean(info.mark) &&
        info.mark.text.toLowerCase() === copy.work.buildingMark.toLowerCase() &&
        info.mark.dot &&
        info.liveMarks === 1 &&
        tickerOk &&
        errors.length === 0;
      check(
        `home links the building name to Phonokeep and marks its card (${lang})`,
        ok,
        JSON.stringify({
          hero: info.hero.length,
          about: info.about.length,
          ticker: info.ticker.length,
          mark: info.mark,
          liveMarks: info.liveMarks,
        })
      );
      await context.close();
    }

    // 5c. A home project screenshot opens the project page.
    {
      const { context, page, errors } = await openPage(base);
      await waitForLang(page, 'en');
      const sixfold = PROJECTS.find((project) => project.id === 'sixfold');
      const sixfoldCard = await page.evaluate(() => {
        const card = [...document.querySelectorAll('.project-card')].find(
          (item) => item.querySelector('.project-card__name')?.textContent?.trim() === 'Sixfold'
        );
        return card
          ? [...card.querySelectorAll('.project-card__actions a[href]')].map((a) => ({
              href: a.getAttribute('href'),
              text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
            }))
          : null;
      });
      check(
        'Sixfold home card has Get the app and no Play in browser link',
        Boolean(
          sixfold?.download &&
            sixfold?.live &&
            sixfoldCard?.some(
              (action) =>
                action.href === sixfold.download &&
                action.text.toLowerCase().includes(STRINGS.en.work.getApp.toLowerCase())
            ) &&
            !sixfoldCard?.some(
              (action) =>
                action.href === sixfold.live &&
                action.text.toLowerCase().includes(STRINGS.en.work.play.toLowerCase())
            ) &&
            sixfoldCard?.some((action) => action.href === sixfold.href)
        ),
        JSON.stringify(sixfoldCard)
      );
      const updates = await page.evaluate(() =>
        [...document.querySelectorAll('.work-updates__row')].map((a) => ({
          href: a.getAttribute('href'),
          text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
        }))
      );
      const updatesOk = PROJECTS.every((project) => {
        const row = updates.find((item) => item.href === project.updates);
        return (
          row &&
          row.text.includes(project.name) &&
          (project.version
            ? row.text.includes(expectedReleases[project.id].version)
            : row.text
                .toLowerCase()
                .includes(STRINGS.en.work.updates.updated.split(' {')[0].toLowerCase()))
        );
      });
      check(
        'home page shows the latest updates block with versions and dates',
        updates.length === PROJECTS.length && updatesOk,
        JSON.stringify(updates)
      );
      await page.click('.project-card__shot-link');
      await page.waitForURL(`${base}projects/melo/`);
      await waitForLang(page, 'en');
      const h1 = await page.evaluate(() => document.querySelector('h1')?.textContent?.trim());
      check(
        'home project screenshot link opens the project page',
        h1 === 'Melo' && errors.length === 0,
        `${page.url()} | ${h1} | errors ${errors.length}`
      );
      await context.close();
    }

    // 5d. The picker and Share work on a project page too, and keep the
    // project path for the chosen language.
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
      const project = PROJECTS.find((item) => item.id === 'exifolio');
      const { context, page, errors } = await openPage(
        `${base}${data.projectPathForLang('en', project.id)}`,
        { init }
      );
      await waitForLang(page, 'en');
      await page.click('.lang-pill');
      await page.click('.lang-option[lang="ja"]');
      await waitForLang(page, 'ja');
      const state = await readLanguageState(page);
      const jaLoc = STRINGS.ja.projectPage.projects.exifolio;
      const jaUrl = data.projectUrlForLang('ja', project.id);
      const jaImage = data.projectOgImageUrlForLang('ja', project.id);
      const view = await page.evaluate(() => ({
        pathname: window.location.pathname,
        search: window.location.search,
        saved: localStorage.getItem('moh23rd-lang'),
        h1: document.querySelector('h1')?.textContent?.trim(),
        text: (document.querySelector('#root')?.innerText || '').replace(/\s+/g, ' '),
        projectsLink:
          document.querySelector('.project-crumbs a[href*="#work"]')?.getAttribute('href') || '',
      }));
      check(
        'project page language picker switches to Japanese and keeps the project path',
        state.lang === 'ja' &&
          state.title === jaLoc.title &&
          state.description === jaLoc.description &&
          state.ogTitle === jaLoc.title &&
          state.ogImageAlt === jaLoc.imageAlt &&
          state.ogLocale === 'ja_JP' &&
          state.canonical === jaUrl &&
          state.ogUrl === jaUrl &&
          state.ogImage === jaImage &&
          state.twitterImage === jaImage &&
          state.manifestHref.endsWith('/portfolio/manifest.ja.webmanifest') &&
          view.pathname === '/portfolio/ja/projects/exifolio/' &&
          view.search === '' &&
          view.saved === 'ja' &&
          view.h1 === project.name &&
          view.text.includes(jaLoc.summary) &&
          view.text.includes(expectedReleases.exifolio.version) &&
          view.projectsLink === '/portfolio/ja/#work',
        JSON.stringify(view)
      );
      await page.click('.project-share');
      await page.waitForFunction(() => window.__shared.length > 0, null, { timeout: 5000 });
      const shared = await page.evaluate(() => window.__shared[window.__shared.length - 1]);
      check(
        'project page Share sends the project link for the current language',
        shared.url === jaUrl && shared.title === jaLoc.title,
        JSON.stringify(shared)
      );
      check(
        'project language picker and Share have no browser errors',
        errors.length === 0,
        errors.join('; ')
      );
      await context.close();
    }

    // 5e. An old ?lang=fr link on a project path opens French project copy and
    // points to the French project page.
    {
      const { context, page, errors } = await openPage(`${base}projects/melo/?lang=fr`);
      await waitForLang(page, 'fr');
      const state = await readLanguageState(page);
      const pathname = await page.evaluate(() => window.location.pathname);
      const frMelo = STRINGS.fr.projectPage.projects.melo;
      check(
        'old ?lang=fr link on a project page opens French project copy',
        state.title === frMelo.title &&
          state.canonical === data.projectUrlForLang('fr', 'melo') &&
          state.ogImage === data.projectOgImageUrlForLang('fr', 'melo') &&
          pathname === '/portfolio/projects/melo/' &&
          errors.length === 0,
        `${state.title} | ${state.canonical} | ${pathname}`
      );
      await context.close();
    }

    // 5f. Project page screenshot zoom view.
    {
      const { context, page, errors } = await openPage(`${base}fr/projects/sixfold/`);
      await waitForLang(page, 'fr');
      const trigger = page.locator('.project-hero__shot .shot-expand');
      await trigger.click();
      await page.waitForSelector('.shot-modal');
      const opened = await page.evaluate(() => ({
        role: document.querySelector('.shot-modal')?.getAttribute('role'),
        src: document.querySelector('.shot-modal img')?.getAttribute('src'),
        name: (document.querySelector('#shot-modal-title')?.innerText || '')
          .replace(/\s+/g, ' ')
          .trim(),
        focusClose: document.activeElement === document.querySelector('.shot-modal__close'),
      }));
      await page.keyboard.press('Escape');
      await page.waitForSelector('.shot-modal', { state: 'detached' });
      await page.waitForFunction(() => document.activeElement?.classList.contains('shot-expand'));
      const returned = await trigger.evaluate((el) => document.activeElement === el);
      check(
        'project page screenshot opens the full image and closes on Esc',
        opened.role === 'dialog' &&
          opened.src === '/portfolio/projects/sixfold.webp' &&
          opened.name.toLowerCase().includes('sixfold') &&
          opened.name.toLowerCase().includes(STRINGS.fr.work.screenshot.toLowerCase()) &&
          opened.focusClose &&
          returned &&
          errors.length === 0,
        JSON.stringify({ ...opened, returned, errors: errors.join('; ') })
      );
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
      await page.goto(`${base}fr/projects/melo/`, { waitUntil: 'load', timeout: 30000 });
      await waitForLang(page, 'fr');
      const projectOffline = await page.evaluate(() => ({
        text: (document.querySelector('#root')?.innerText || '').replace(/\s+/g, ' '),
        lang: document.documentElement.lang,
        h1: document.querySelector('h1')?.textContent?.trim(),
      }));
      check(
        'offline mode opens a project page from the cache',
        projectOffline.lang === 'fr' &&
          projectOffline.h1 === 'Melo' &&
          projectOffline.text.includes(STRINGS.fr.projectPage.projects.melo.summary),
        `${projectOffline.lang} | ${projectOffline.h1} | ${projectOffline.text
          .slice(0, 60)
          .replace(/\s+/g, ' ')}`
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

    // 13. Accessibility scan on the three home pages and twelve project pages.
    const axePages = [
      ...LANGS.map((lang) => ({
        label: `${lang} home`,
        lang,
        url: `${base}${data.sitePathForLang(lang)}`,
      })),
      ...projectPages.map((spec) => ({
        label: `${spec.lang} ${spec.project.name} project`,
        lang: spec.lang,
        url: `${base}${data.projectPathForLang(spec.lang, spec.project.id)}`,
      })),
    ];
    for (const { label, lang, url } of axePages) {
      const { context, page } = await openPage(url);
      await waitForLang(page, lang);
      const violations = await axeViolations(page);
      check(
        `accessibility check (${label})`,
        violations.length === 0,
        violations
          .map((violation) => `${violation.id} x${violation.nodes} [${violation.impact}]: ${violation.sample.join(', ')}`)
          .join('; ')
      );
      await context.close();
    }

    // 14. Smooth scrolling and the motion switch.
    {
      const { context, page, errors } = await openPage(base, {
        locale: 'en-US',
        reducedMotion: 'no-preference',
      });
      await waitForLang(page, 'en');
      await page.waitForSelector('.motion-toggle');
      const initial = await page.evaluate(() => ({
        pressed: document.querySelector('.motion-toggle')?.getAttribute('aria-pressed'),
        motionOff: document.documentElement.classList.contains('motion-off'),
        reduceOn: document.documentElement.classList.contains('reduce-motion'),
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      }));
      check(
        'motion starts off and smooth scrolling is enabled with normal system motion',
        initial.pressed === 'false' &&
          initial.motionOff &&
          !initial.reduceOn &&
          initial.scrollBehavior === 'smooth',
        JSON.stringify(initial)
      );
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      const arrow = await sampleAnchorScroll(page, 'a.round-btn[href="#about"]');
      check(
        'About arrow scrolls smoothly when motion is off',
        !arrow.error && arrow.before === 0 && arrow.target > 400 && arrow.smooth,
        JSON.stringify(arrow)
      );
      await page.evaluate(() =>
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
      );
      await page.waitForTimeout(100);
      const toTop = await sampleAnchorScroll(page, '.to-top', 1800);
      check(
        'Back to top scrolls smoothly when motion is off',
        !toTop.error &&
          toTop.before > 400 &&
          toTop.target === 0 &&
          toTop.final <= 3 &&
          toTop.smooth,
        JSON.stringify(toTop)
      );
      check('smooth scrolling checks have no browser errors', errors.length === 0, errors.join('; '));
      await context.close();
    }
    {
      const { context, page, errors } = await openPage(base, {
        locale: 'en-US',
        reducedMotion: 'reduce',
      });
      await waitForLang(page, 'en');
      await page.waitForSelector('.motion-toggle');
      const start = await page.evaluate(() => ({
        pressed: document.querySelector('.motion-toggle')?.getAttribute('aria-pressed'),
        motionOff: document.documentElement.classList.contains('motion-off'),
        reduceOn: document.documentElement.classList.contains('reduce-motion'),
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      }));
      check(
        'system reduced motion starts with the motion switch on',
        start.pressed === 'true' &&
          start.reduceOn &&
          !start.motionOff &&
          start.scrollBehavior === 'auto',
        JSON.stringify(start)
      );
      await page.locator('.motion-toggle').scrollIntoViewIfNeeded();
      await page.locator('.motion-toggle').click();
      await page.waitForFunction(
        () =>
          document.documentElement.classList.contains('motion-off') &&
          document.querySelector('.motion-toggle')?.getAttribute('aria-pressed') === 'false'
      );
      await page.waitForTimeout(180);
      const off = await page.evaluate(() => {
        const root = document.documentElement;
        const style = (el, pseudo) => (el ? getComputedStyle(el, pseudo || undefined) : null);
        const ticker = style(document.querySelector('.ticker__track'));
        const poster = style(document.querySelector('.poster-word--split .ch'));
        const dot = style(document.querySelector('.live-dot'), '::after');
        const reveal = style(document.querySelector('.reveal'));
        return {
          pressed: document.querySelector('.motion-toggle')?.getAttribute('aria-pressed'),
          motionOff: root.classList.contains('motion-off'),
          reduceOn: root.classList.contains('reduce-motion'),
          stored: localStorage.getItem('moh23rd-reduce-motion'),
          scrollBehavior: getComputedStyle(root).scrollBehavior,
          ticker: ticker ? [ticker.animationName, ticker.animationDuration] : null,
          wobble: poster ? [poster.animationName, poster.animationDuration] : null,
          dot: dot ? [dot.display, dot.animationName] : null,
          revealTransition: reveal ? reveal.transitionDuration : null,
        };
      });
      check(
        'turning the motion switch off restores smooth scrolling under system reduced motion',
        off.pressed === 'false' &&
          off.motionOff &&
          !off.reduceOn &&
          off.stored === '0' &&
          off.scrollBehavior === 'smooth',
        JSON.stringify(off)
      );
      check(
        'turning the motion switch off restores ticker, wobble, live dot and reveal motion',
        off.ticker?.[0] === 'marquee' &&
          parseFloat(off.ticker?.[1]) > 1 &&
          off.wobble?.[0] === 'blob' &&
          parseFloat(off.wobble?.[1]) > 1 &&
          off.dot?.[0] !== 'none' &&
          off.dot?.[1] === 'ping' &&
          Boolean(off.revealTransition) &&
          parseFloat(off.revealTransition) > 0.1,
        JSON.stringify(off)
      );
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(160);
      const readTear = () =>
        page.evaluate(() => {
          const svg = document.querySelector('.hero .tear > svg');
          if (!svg) return null;
          return svg.style.transform || getComputedStyle(svg).transform;
        });
      const tearTop = await readTear();
      await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }));
      await page.waitForTimeout(160);
      const tearScrolled = await readTear();
      check(
        'turning the motion switch off restores torn edge scroll drift',
        Boolean(tearTop && tearScrolled && tearTop !== 'none' && tearTop !== tearScrolled),
        `${tearTop} -> ${tearScrolled}`
      );
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      const reducedArrow = await sampleAnchorScroll(page, 'a.round-btn[href="#about"]');
      check(
        'About arrow scrolls smoothly after turning motion off under system reduced motion',
        !reducedArrow.error &&
          reducedArrow.before === 0 &&
          reducedArrow.target > 400 &&
          reducedArrow.smooth,
        JSON.stringify(reducedArrow)
      );
      await page.evaluate(() =>
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
      );
      await page.waitForTimeout(100);
      const reducedToTop = await sampleAnchorScroll(page, '.to-top', 1800);
      check(
        'Back to top scrolls smoothly after turning motion off under system reduced motion',
        !reducedToTop.error &&
          reducedToTop.before > 400 &&
          reducedToTop.target === 0 &&
          reducedToTop.final <= 3 &&
          reducedToTop.smooth,
        JSON.stringify(reducedToTop)
      );
      const wipe = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const link = document.querySelector('a.project-card, .project-card a');
            if (!link) {
              resolve({ error: 'missing project link' });
              return;
            }
            link.click();
            requestAnimationFrame(() => {
              const layer = document.querySelector('.page-wipe.is-active');
              if (!layer) {
                resolve({ error: 'missing page wipe' });
                return;
              }
              const cs = getComputedStyle(layer);
              resolve({ name: cs.animationName, duration: cs.animationDuration });
            });
          })
      );
      await page.waitForURL('**/projects/melo/', { timeout: 10000 });
      await page.waitForSelector('.project-hero__outcome');
      await page.waitForFunction(() => !document.querySelector('.page-wipe'), null, {
        timeout: 6000,
      });
      const entrance = await page.evaluate(() => {
        const crumbs = document.querySelector('.project-hero .project-crumbs');
        const shot = document.querySelector('.project-hero__shot');
        const c = crumbs ? getComputedStyle(crumbs) : null;
        const s = shot ? getComputedStyle(shot) : null;
        return {
          crumbs: c ? [c.animationName, c.animationDuration] : null,
          shot: s ? [s.animationName, s.animationDuration] : null,
          wipeGone: !document.querySelector('.page-wipe'),
        };
      });
      check(
        'turning the motion switch off restores page wipe and project entrance animations',
        wipe.name === 'page-wipe-in' &&
          parseFloat(wipe.duration) > 0.1 &&
          entrance.crumbs?.[0] === 'project-rise' &&
          parseFloat(entrance.crumbs?.[1]) > 0.2 &&
          entrance.shot?.[0] === 'project-shot-in' &&
          parseFloat(entrance.shot?.[1]) > 0.2 &&
          entrance.wipeGone,
        JSON.stringify({ wipe, entrance })
      );
      check('motion switch checks have no browser errors', errors.length === 0, errors.join('; '));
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
