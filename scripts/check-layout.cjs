#!/usr/bin/env node
// Layout guard for the built site. Run after a build, locally or in CI:
//   npm run build && npm run layout:check
// Checks the Latest Updates cards at phone, landscape, tablet and desktop
// widths, checks that the fixed section pill never covers Contact controls,
// and checks that each project page shows its outcome line without overflow.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PREFIX = '/portfolio/';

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

const VIEWPORTS = [
  { name: '320x700 phone', width: 320, height: 700, mobile: true },
  { name: '390x844 phone', width: 390, height: 844, mobile: true },
  { name: '768x1024 tablet', width: 768, height: 1024, mobile: false },
  { name: '800x357 landscape', width: 800, height: 357, mobile: true },
  { name: '1440x900 desktop', width: 1440, height: 900, mobile: false },
];
const LANGS = ['en', 'fr', 'ja'];
const PROJECT_IDS = ['melo', 'sixfold', 'exifolio'];

let pass = 0;
let fail = 0;
const summary = [];

function check(name, ok, detail = '') {
  if (ok) pass++;
  else fail++;
  const line = `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`;
  console.log(line);
  summary.push(line);
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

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
          res.writeHead(404, { 'content-type': 'text/plain' });
          res.end('Not found');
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

function readCards() {
  return (async () => {
    const rows = Array.from(document.querySelectorAll('.work-updates__row')).map((row) => {
      const r = row.getBoundingClientRect();
      const meta = row.querySelector('.work-updates__meta');
      const name = row.querySelector('.work-updates__name');
      const arrow = row.querySelector('svg');
      const mr = meta.getBoundingClientRect();
      const nr = name.getBoundingClientRect();
      const ar = arrow.getBoundingClientRect();
      const overlaps = (a, b) =>
        !(
          a.left >= b.right - 0.5 ||
          a.right <= b.left + 0.5 ||
          a.bottom <= b.top + 0.5 ||
          a.top >= b.bottom + 0.5
        );
      const inside = (a, b) =>
        a.left >= b.left - 1 &&
        a.right <= b.right + 1 &&
        a.top >= b.top - 1 &&
        a.bottom <= b.bottom + 1;
      return {
        width: r.width,
        height: r.height,
        left: r.left,
        right: r.right,
        metaHeight: mr.height,
        metaClipped: meta.scrollWidth > meta.clientWidth + 1,
        fitsRow: inside(mr, r) && inside(nr, r) && inside(ar, r),
        overlap:
          overlaps(ar, mr) || overlaps(ar, nr) || overlaps(mr, nr),
        text: meta.innerText.trim(),
      };
    });
    return { rows, scrollWidth: document.documentElement.scrollWidth, innerWidth };
  })();
}

function readContactOverlap() {
  return (async () => {
    const nav = document.querySelector('.section-nav');
    if (!nav) return { hasNav: false, overlaps: [] };
    const nr = nav.getBoundingClientRect();
    const targets = Array.from(document.querySelectorAll('#contact a, #contact button')).map(
      (el) => {
        const r = el.getBoundingClientRect();
        return {
          name: (el.innerText || el.getAttribute('aria-label') || el.tagName)
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 28),
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      }
    );
    const overlaps = targets
      .filter(
        (t) =>
          t.width > 0 &&
          t.height > 0 &&
          t.right > nr.left &&
          t.left < nr.right &&
          t.bottom > nr.top &&
          t.top < nr.bottom
      )
      .map((t) => t.name);
    return { hasNav: true, overlaps };
  })();
}

function readHighlights() {
  const list = document.querySelector('.project-highlights__list');
  const block = document.querySelector('.project-highlights');
  if (!list || !block) return { error: 'missing highlights block' };
  const items = Array.from(list.querySelectorAll(':scope > li')).map((li) => {
    const badge = li.querySelector('.project-highlights__num');
    const text = li.querySelector('span:last-child');
    if (!badge || !text) return { error: 'missing badge or text' };
    const row = li.getBoundingClientRect();
    const num = badge.getBoundingClientRect();
    const txt = text.getBoundingClientRect();
    return {
      label: (text.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 28),
      centerOffset: +Math.abs(
        (txt.top + txt.bottom) / 2 - (num.top + num.bottom) / 2
      ).toFixed(2),
      gap: +(txt.left - num.right).toFixed(2),
      insideRow:
        txt.left >= row.left - 0.5 &&
        txt.right <= row.right + 0.5 &&
        txt.top >= row.top - 0.5 &&
        txt.bottom <= row.bottom + 0.5 &&
        num.left >= row.left - 0.5 &&
        num.right <= row.right + 0.5 &&
        num.top >= row.top - 0.5 &&
        num.bottom <= row.bottom + 0.5,
      textOverflow: text.scrollWidth > text.clientWidth + 1,
      rowOverflow: li.scrollWidth > li.clientWidth + 1,
    };
  });
  const blockRect = block.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  return {
    items,
    count: items.length,
    pageOverflow: +(document.documentElement.scrollWidth - window.innerWidth).toFixed(2),
    listOverflow: +(list.scrollWidth - list.clientWidth).toFixed(2),
    blockInView:
      blockRect.left >= -0.5 &&
      blockRect.right <= window.innerWidth + 0.5 &&
      listRect.left >= -0.5 &&
      listRect.right <= window.innerWidth + 0.5,
  };
}

(async () => {
  const { STRINGS } = await import(pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href);
  let browser;
  let server;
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

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
        deviceScaleFactor: 1,
        locale: 'en-US',
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(base, { waitUntil: 'load', timeout: 30000 });
      await page.waitForSelector('.work-updates__row', { timeout: 15000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(300);

      const cards = await page.evaluate(readCards);
      const heights = cards.rows.map((row) => row.height);
      const uniform =
        cards.rows.length === 3 &&
        Math.max(...heights) - Math.min(...heights) <= 1.5;
      const fit = cards.rows.every(
        (row) => !row.metaClipped && row.fitsRow && !row.overlap && row.metaHeight <= 24
      );
      const noOverflow =
        cards.scrollWidth <= cards.innerWidth + 0.5 &&
        cards.rows.every((row) => row.left >= -0.5 && row.right <= vp.width + 0.5);
      const cardDetail = `heights ${heights.map((h) => h.toFixed(1)).join('/')} | widths ${cards.rows
        .map((r) => Math.round(r.width))
        .join('/')} | meta ${cards.rows.map((r) => r.text).join(' ; ')}`;
      check(
        `Latest Updates cards fit at ${vp.name}`,
        uniform && fit && noOverflow && errors.length === 0,
        `${uniform ? 'equal height' : 'uneven height'} | ${fit ? 'text fits' : 'text problem'} | ${
          noOverflow ? 'no overflow' : `page width ${cards.scrollWidth}/${cards.innerWidth}`
        }${errors.length ? ` | errors: ${errors.join('; ')}` : ''} | ${cardDetail}`
      );

      // A deep link or a short scroll up can show the pill over the Contact
      // section. It must hide or stay clear of every Contact control.
      await page.evaluate(() => {
        const updates = document.querySelector('.work-updates');
        window.scrollTo({
          top: updates.getBoundingClientRect().top + window.scrollY - 70,
          behavior: 'instant',
        });
      });
      await page.waitForTimeout(650);
      const jumpOverlap = await page.evaluate(readContactOverlap);
      await page.waitForTimeout(1900);
      const restOverlap = await page.evaluate(readContactOverlap);
      await page.evaluate(() => {
        const contact = document.querySelector('#contact');
        window.scrollTo({
          top: contact.getBoundingClientRect().bottom + window.scrollY,
          behavior: 'instant',
        });
      });
      await page.waitForTimeout(650);
      const contactOverlap = await page.evaluate(readContactOverlap);
      const overlapsAtContact = restOverlap.overlaps.length
        ? restOverlap.overlaps
        : contactOverlap.overlaps;
      check(
        `Section pill stays off Contact controls at ${vp.name}`,
        jumpOverlap.overlaps.length === 0 && overlapsAtContact.length === 0,
        overlapsAtContact.length || jumpOverlap.overlaps.length
          ? `covered: ${[
              ...jumpOverlap.overlaps,
              ...restOverlap.overlaps,
              ...contactOverlap.overlaps,
            ].join(', ')}`
          : 'clear of every Contact link and button'
      );
      await context.close();
    }

    const pageContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'en-US',
      serviceWorkers: 'block',
    });
    const page = await pageContext.newPage();
    for (const lang of LANGS) {
      const prefix = lang === 'en' ? '' : `${lang}/`;
      for (const id of PROJECT_IDS) {
        const errors = [];
        const onError = (error) => errors.push(error.message);
        page.on('pageerror', onError);
        await page.goto(`${base}${prefix}projects/${id}/`, {
          waitUntil: 'load',
          timeout: 30000,
        });
        await page.waitForSelector('.project-hero__outcome', { timeout: 15000 });
        const info = await page.evaluate(() => {
          const el = document.querySelector('.project-hero__outcome');
          const r = el.getBoundingClientRect();
          return {
            text: el.innerText.trim(),
            inView: r.left >= 0 && r.right <= window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            toggle: Boolean(document.querySelector('.motion-toggle')),
          };
        });
        page.off('pageerror', onError);
        const want = STRINGS[lang].projectPage.projects[id].outcome;
        check(
          `Outcome line and controls on ${lang}/${id} project page`,
          info.text === want &&
            info.inView &&
            info.scrollWidth <= info.innerWidth + 0.5 &&
            info.toggle &&
            errors.length === 0,
          `${info.text.slice(0, 56)}${errors.length ? ` | errors: ${errors.join('; ')}` : ''}`
        );
      }
    }
    await pageContext.close();

    // Project highlights: every row keeps its text centered with the number
    // badge and stays inside the page at phone, tablet, landscape and desktop
    // widths.
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
        deviceScaleFactor: 1,
        locale: 'en-US',
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      for (const lang of LANGS) {
        const prefix = lang === 'en' ? '' : `${lang}/`;
        for (const id of PROJECT_IDS) {
          const errors = [];
          const onError = (error) => errors.push(error.message);
          page.on('pageerror', onError);
          await page.goto(`${base}${prefix}projects/${id}/`, {
            waitUntil: 'load',
            timeout: 30000,
          });
          await page.waitForSelector('.project-highlights__list li', { timeout: 15000 });
          await page.evaluate(() => document.fonts && document.fonts.ready);
          const info = await page.evaluate(readHighlights);
          page.off('pageerror', onError);
          const items = info.items || [];
          const centered =
            items.length > 0 &&
            items.every((item) => !item.error && item.centerOffset <= 1.5);
          const rowsFit =
            items.length > 0 &&
            items.every(
              (item) =>
                !item.error &&
                item.insideRow &&
                item.gap >= 4 &&
                !item.textOverflow &&
                !item.rowOverflow
            );
          const noOverflow =
            !info.error &&
            info.pageOverflow <= 0.5 &&
            info.listOverflow <= 0.5 &&
            info.blockInView;
          const maxOffset = Math.max(0, ...items.map((item) => item.centerOffset || 0));
          const rowIssues = items
            .filter(
              (item) =>
                item.error ||
                !item.insideRow ||
                item.gap < 4 ||
                item.textOverflow ||
                item.rowOverflow
            )
            .map(
              (item) =>
                item.error ||
                `${item.label}: gap ${item.gap}, inside ${item.insideRow}, text overflow ${item.textOverflow}, row overflow ${item.rowOverflow}`
            );
          check(
            `Highlight text stays centered without overflow on ${lang}/${id} at ${vp.name}`,
            info.count === 3 && centered && rowsFit && noOverflow && errors.length === 0,
            `${
              centered ? 'centered' : `center offset ${maxOffset.toFixed(1)}px`
            } | ${
              rowsFit && noOverflow
                ? 'no overflow'
                : `overflow: page ${info.pageOverflow}, list ${info.listOverflow}, block in view ${info.blockInView}${
                    rowIssues.length ? `, rows ${rowIssues.join('; ')}` : ''
                  }`
            }${errors.length ? ` | errors: ${errors.join('; ')}` : ''}`
          );
        }
      }
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    if (server) server.close();
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const body = [
      '## Layout check',
      '',
      '```',
      ...summary,
      '```',
      '',
      `${pass} passed, ${fail} failed`,
      '',
    ].join('\n');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  }
  if (fail) process.exit(1);
})();
