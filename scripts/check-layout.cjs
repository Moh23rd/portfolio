#!/usr/bin/env node
// Layout guard for the built site. Run after a build, locally or in CI:
//   npm run build && npm run layout:check
// Checks the Latest Updates cards at phone, landscape, tablet and desktop
// widths, checks that the fixed section pill never covers Contact controls,
// checks that each project page shows its outcome line without overflow, and
// checks that project hero, lead text, details rows, buttons, highlights,
// next-project cards and footer controls stay inside the page without overlap
// at phone, tablet, landscape and desktop widths, and checks that the home
// hero buttons and footer controls stay inside the page without overlap and
// clear of the side menu at the same widths. It also checks the home top
// language and scroll buttons, favourite cards, project cards, about rows,
// hobby chips, poster text, contact heading, contact links and buttons, and
// the screenshot view at the same widths.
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

// One shared geometry helper set for every page check. It is installed in the
// page before each load, so every reader measures boxes the same way.
function installLayoutGeometry() {
  const rect = (el) => el.getBoundingClientRect();
  const visible = (el) => {
    if (!el) return false;
    const r = rect(el);
    return r.width > 0 && r.height > 0;
  };
  const overlaps = (a, b, tol = 0.5) =>
    a.left < b.right - tol &&
    a.right > b.left + tol &&
    a.top < b.bottom - tol &&
    a.bottom > b.top + tol;
  const inside = (a, b, tol = 0.5) =>
    a.left >= b.left - tol &&
    a.right <= b.right + tol &&
    a.top >= b.top - tol &&
    a.bottom <= b.bottom + tol;
  const label = (el) => {
    const text = el.getAttribute('aria-label') || el.innerText || el.className || el.tagName;
    return (
      String(text).replace(/\s+/g, ' ').trim().slice(0, 28) || el.tagName.toLowerCase()
    );
  };
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const inViewport = (r, tol = 0.5) =>
    r.left >= -tol && r.right <= window.innerWidth + tol;
  const onScreen = (r, tol = 0.5) =>
    inViewport(r, tol) && r.top >= -tol && r.bottom <= window.innerHeight + tol;
  const pageOverflow = () =>
    +(document.documentElement.scrollWidth - window.innerWidth).toFixed(2);
  const checker = (issues) => {
    const inView = (el, area) => {
      if (!visible(el)) return;
      const r = rect(el);
      if (!inViewport(r)) {
        issues.push(
          `${area}: "${label(el)}" leaves the viewport (${r.left.toFixed(1)} to ${r.right.toFixed(
            1
          )})`
        );
      }
    };
    const inFrame = (el, area) => {
      if (!visible(el)) return;
      const r = rect(el);
      if (!onScreen(r)) {
        issues.push(
          `${area}: "${label(el)}" leaves the screen (${r.left.toFixed(1)}, ${r.top.toFixed(
            1
          )} to ${r.right.toFixed(1)}, ${r.bottom.toFixed(1)})`
        );
      }
    };
    const fits = (el, area) => {
      if (el && el.scrollWidth > el.clientWidth + 1) {
        issues.push(
          `${area}: "${label(el)}" overflows its box (${el.scrollWidth} > ${el.clientWidth})`
        );
      }
    };
    const staysIn = (child, parent, area) => {
      if (!visible(child) || !visible(parent)) return;
      if (!inside(rect(child), rect(parent))) {
        issues.push(`${area}: "${label(child)}" sticks out of "${label(parent)}"`);
      }
    };
    const noOverlap = (els, area) => {
      const list = els.filter(visible);
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (overlaps(rect(list[i]), rect(list[j]))) {
            issues.push(`${area}: "${label(list[i])}" overlaps "${label(list[j])}"`);
          }
        }
      }
    };
    const page = (area = 'page') => {
      const overflow = pageOverflow();
      if (overflow > 0.5) {
        issues.push(`${area}: horizontal overflow of ${overflow.toFixed(1)}px`);
      }
    };
    return { issues, inView, inFrame, fits, staysIn, noOverlap, page };
  };
  window.__layoutGeometry = {
    rect,
    visible,
    overlaps,
    inside,
    label,
    one,
    all,
    inViewport,
    onScreen,
    pageOverflow,
    checker,
  };
}

function readCards() {
  return (async () => {
    const g = window.__layoutGeometry;
    const rows = g.all('.work-updates__row').map((row) => {
      const r = g.rect(row);
      const meta = g.one('.work-updates__meta', row);
      const name = g.one('.work-updates__name', row);
      const arrow = g.one('svg', row);
      const mr = g.rect(meta);
      const nr = g.rect(name);
      const ar = g.rect(arrow);
      return {
        width: r.width,
        height: r.height,
        left: r.left,
        right: r.right,
        metaHeight: mr.height,
        metaClipped: meta.scrollWidth > meta.clientWidth + 1,
        fitsRow: g.inside(mr, r, 1) && g.inside(nr, r, 1) && g.inside(ar, r, 1),
        overlap:
          g.overlaps(ar, mr) || g.overlaps(ar, nr) || g.overlaps(mr, nr),
        text: meta.innerText.trim(),
      };
    });
    return { rows, scrollWidth: document.documentElement.scrollWidth, innerWidth };
  })();
}

function readContactOverlap() {
  return (async () => {
    const g = window.__layoutGeometry;
    const nav = g.one('.section-nav');
    if (!nav) return { hasNav: false, overlaps: [] };
    const nr = g.rect(nav);
    const overlaps = g
      .all('#contact a, #contact button')
      .filter((el) => g.visible(el) && g.overlaps(g.rect(el), nr))
      .map((el) => g.label(el));
    return { hasNav: true, overlaps };
  })();
}

function readHighlights() {
  const g = window.__layoutGeometry;
  const list = g.one('.project-highlights__list');
  const block = g.one('.project-highlights');
  if (!list || !block) return { error: 'missing highlights block' };
  const items = g.all(':scope > li', list).map((li) => {
    const badge = g.one('.project-highlights__num', li);
    const text = g.one('span:last-child', li);
    if (!badge || !text) return { error: 'missing badge or text' };
    const row = g.rect(li);
    const num = g.rect(badge);
    const txt = g.rect(text);
    return {
      label: (text.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 28),
      centerOffset: +Math.abs(
        (txt.top + txt.bottom) / 2 - (num.top + num.bottom) / 2
      ).toFixed(2),
      gap: +(txt.left - num.right).toFixed(2),
      insideRow: g.inside(txt, row) && g.inside(num, row),
      textOverflow: text.scrollWidth > text.clientWidth + 1,
      rowOverflow: li.scrollWidth > li.clientWidth + 1,
    };
  });
  const blockRect = g.rect(block);
  const listRect = g.rect(list);
  return {
    items,
    count: items.length,
    pageOverflow: g.pageOverflow(),
    listOverflow: +(list.scrollWidth - list.clientWidth).toFixed(2),
    blockInView: g.inViewport(blockRect) && g.inViewport(listRect),
  };
}

function readProjectLayout(expected = {}) {
  const issues = [];
  const g = window.__layoutGeometry;
  const { rect, visible, overlaps, inside, label, one, all } = g;
  const { inView, fits, staysIn, noOverlap, page: checkPage } = g.checker(issues);
  checkPage('page');

  const blocks = [
    ['.hero-top', 'header'],
    ['.project-crumbs', 'breadcrumbs'],
    ['.project-crumbs ol', 'breadcrumbs'],
    ['.project-hero__grid', 'hero'],
    ['.project-hero__text', 'hero'],
    ['.project-hero__shot', 'hero'],
    ['.project-hero__actions', 'buttons'],
    ['.project-details', 'lead'],
    ['.project-details .poster-top', 'lead'],
    ['.project-details__title', 'lead'],
    ['.project-details__lead', 'lead'],
    ['.project-details__grid', 'details'],
    ['.project-highlights', 'details'],
    ['.project-facts', 'details'],
    ['.project-facts__list', 'details'],
    ['.project-more', 'cards'],
    ['.project-more .poster-top', 'cards'],
    ['.project-more__title', 'cards'],
    ['.project-more__grid', 'cards'],
    ['.project-more__actions', 'buttons'],
    ['.site-footer', 'footer'],
    ['.site-footer__actions', 'footer'],
  ];
  for (const [selector, area] of blocks) {
    const el = one(selector);
    if (!el) issues.push(`${area}: missing ${selector}`);
    else inView(el, `${area} ${selector}`);
  }

  // Header: brand, label and language picker stay apart and in the page.
  const heroTop = one('.hero-top');
  if (heroTop) {
    const kids = all(':scope > *', heroTop);
    noOverlap(kids, 'header');
    for (const kid of kids) inView(kid, 'header');
  }
  for (const selector of ['.brand', '.hero-top__label']) {
    const el = one(selector);
    if (!el) issues.push(`header: missing ${selector}`);
    else {
      inView(el, 'header');
      fits(el, 'header');
    }
  }
  const heroTopActions = one('.hero-top__actions');
  if (heroTopActions) {
    const kids = all(':scope > *', heroTopActions);
    if (!kids.length) issues.push('header: missing language picker');
    noOverlap(kids, 'header');
    for (const kid of kids) {
      staysIn(kid, heroTopActions, 'header');
      inView(kid, 'header');
    }
    for (const pill of all('.lang-pill', heroTopActions)) {
      staysIn(pill, heroTopActions, 'header');
      inView(pill, 'header');
      fits(pill, 'header');
    }
  }

  const crumbs = one('.project-crumbs');
  if (crumbs) {
    const items = all('li', crumbs);
    if (!items.length) issues.push('breadcrumbs: missing links');
    noOverlap(items, 'breadcrumbs');
    for (const item of items) {
      staysIn(item, crumbs, 'breadcrumbs');
      inView(item, 'breadcrumbs');
      fits(item, 'breadcrumbs');
    }
  }

  // Hero: text column and screenshot panel stay apart; every text block and
  // action inside the column fits without touching a neighbour.
  const heroText = one('.project-hero__text');
  const heroShot = one('.project-hero__shot');
  if (heroText && heroShot && overlaps(rect(heroText), rect(heroShot))) {
    issues.push('hero: text column overlaps the screenshot panel');
  }
  if (heroText) {
    const kids = all(':scope > *', heroText);
    noOverlap(kids, 'hero');
    for (const kid of kids) {
      staysIn(kid, heroText, 'hero');
      inView(kid, 'hero');
    }
    for (const selector of ['.project-hero__tagline', '.project-hero__outcome', '.project-hero__meta']) {
      const el = one(selector, heroText);
      if (!el) {
        issues.push(`hero: missing ${selector}`);
        continue;
      }
      fits(el, 'hero');
      staysIn(el, heroText, 'hero');
    }
    for (const kicker of all('.kicker', heroText)) {
      fits(kicker, 'hero');
      inView(kicker, 'hero');
    }
  }
  if (heroShot) {
    for (const selector of ['img', '.shot-expand']) {
      const el = one(selector, heroShot);
      if (!el) {
        issues.push(`hero: missing screenshot ${selector}`);
        continue;
      }
      staysIn(el, heroShot, 'hero');
      inView(el, 'hero');
    }
  }

  let buttons = 0;
  const heroActions = one('.project-hero__actions');
  if (heroActions) {
    const items = all(':scope > *', heroActions);
    buttons += items.length;
    if (items.length < 3) {
      issues.push(`buttons: hero has ${items.length} actions, expected at least 3`);
    }
    noOverlap(items, 'buttons');
    for (const btn of items) {
      staysIn(btn, heroActions, 'buttons');
      inView(btn, 'buttons');
      fits(btn, 'buttons');
      for (const inner of all(':scope > *', btn)) staysIn(inner, btn, 'buttons');
    }
  }

  // Lead text and detail rows: title, lead and grid do not overlap; fact
  // labels and values stay inside their row and each row follows the last.
  const detailsSection = one('.project-details');
  const detailsTitle = one('.project-details__title');
  const lead = one('.project-details__lead');
  const detailsGrid = one('.project-details__grid');
  if (detailsTitle && lead && overlaps(rect(detailsTitle), rect(lead))) {
    issues.push('lead: title overlaps the lead text');
  }
  if (lead && detailsGrid && overlaps(rect(lead), rect(detailsGrid))) {
    issues.push('lead: lead text overlaps the details grid');
  }
  for (const [selector, el] of [
    ['.project-details__title', detailsTitle],
    ['.project-details__lead', lead],
  ]) {
    if (!el) {
      issues.push(`lead: missing ${selector}`);
      continue;
    }
    fits(el, 'lead');
    inView(el, 'lead');
    staysIn(el, detailsSection, 'lead');
  }
  const detailsTop = one('.project-details .poster-top');
  if (detailsTop) {
    const kids = all(':scope > *', detailsTop);
    noOverlap(kids, 'lead');
    for (const kid of kids) {
      fits(kid, 'lead');
      inView(kid, 'lead');
      staysIn(kid, detailsTop, 'lead');
    }
  }
  const highlights = one('.project-highlights');
  const facts = one('.project-facts');
  if (highlights && facts && overlaps(rect(highlights), rect(facts))) {
    issues.push('details: highlights overlap the facts table');
  }
  for (const column of [highlights, facts]) {
    if (!column) continue;
    const columnLabel = one('.project-details__label', column);
    if (!columnLabel) {
      issues.push(`details: missing column label in ${label(column)}`);
      continue;
    }
    fits(columnLabel, 'details');
    inView(columnLabel, 'details');
    staysIn(columnLabel, column, 'details');
  }
  const factsList = one('.project-facts__list');
  if (factsList) fits(factsList, 'details');
  const factRows = all('.project-facts__list > div');
  if (factRows.length < 4) {
    issues.push(`details: expected at least 4 detail rows, found ${factRows.length}`);
  }
  for (let i = 0; i < factRows.length; i++) {
    const row = factRows[i];
    const dt = one('dt', row);
    const dd = one('dd', row);
    if (!dt || !dd) {
      issues.push(`details: row ${i + 1} is missing its label or value`);
      continue;
    }
    if (overlaps(rect(dt), rect(dd))) {
      issues.push(`details: row ${i + 1} "${label(dt)}" overlaps "${label(dd)}"`);
    }
    for (const cell of [dt, dd]) {
      staysIn(cell, row, 'details');
      inView(cell, 'details');
      fits(cell, 'details');
    }
    staysIn(row, factsList, 'details');
    if (i > 0 && overlaps(rect(factRows[i - 1]), rect(row))) {
      issues.push(`details: rows ${i} and ${i + 1} overlap`);
    }
  }

  // Download block (Android project pages only): the block stays clear of the
  // details grid, and every APK link stays inside its card.
  const download = one('.project-download');
  const downloadLinks = download ? all('.project-download__link', download) : [];
  if (download) {
    fits(download, 'download');
    inView(download, 'download');
    staysIn(download, detailsSection, 'download');
    if (detailsGrid && overlaps(rect(detailsGrid), rect(download))) {
      issues.push('download: block overlaps the details grid');
    }
    const downloadHead = one('.project-download__head', download);
    const downloadList = one('.project-download__list', download);
    if (!downloadHead) issues.push('download: missing note block');
    if (!downloadList) issues.push('download: missing file list');
    for (const el of [downloadHead, downloadList]) {
      if (!el) continue;
      staysIn(el, download, 'download');
      fits(el, 'download');
      inView(el, 'download');
    }
    if (downloadHead && downloadList && overlaps(rect(downloadHead), rect(downloadList))) {
      issues.push('download: note block overlaps the file list');
    }
    if (downloadHead) {
      const parts = all(':scope > *', downloadHead);
      noOverlap(parts, 'download note block');
      for (const part of parts) {
        staysIn(part, downloadHead, 'download');
        fits(part, 'download');
      }
    }
    noOverlap(downloadLinks, 'download links');
    for (let i = 0; i < downloadLinks.length; i++) {
      const link = downloadLinks[i];
      staysIn(link, downloadList, 'download');
      fits(link, 'download');
      inView(link, 'download');
      const parts = all(':scope > *', link).filter(
        (part) => !part.classList.contains('sr-only')
      );
      noOverlap(parts, 'download link');
      for (const part of parts) {
        staysIn(part, link, 'download');
        fits(part, 'download');
      }
      if (i > 0 && overlaps(rect(downloadLinks[i - 1]), rect(link))) {
        issues.push(`download: links ${i} and ${i + 1} overlap`);
      }
    }
  }

  // Next-project cards: title, cards and action buttons do not collide; each
  // card keeps its number, arrow, name and description inside its border.
  const moreTitle = one('.project-more__title');
  const moreGrid = one('.project-more__grid');
  const moreActions = one('.project-more__actions');
  const moreFooter = one('.project-more .site-footer');
  if (moreTitle && moreGrid && overlaps(rect(moreTitle), rect(moreGrid))) {
    issues.push('cards: title overlaps the card grid');
  }
  if (moreGrid && moreActions && overlaps(rect(moreGrid), rect(moreActions))) {
    issues.push('cards: card grid overlaps the action buttons');
  }
  if (moreActions && moreFooter && overlaps(rect(moreActions), rect(moreFooter))) {
    issues.push('cards: action buttons overlap the footer');
  }
  if (moreTitle) fits(moreTitle, 'cards');
  const moreTop = one('.project-more .poster-top');
  if (moreTop) {
    const kids = all(':scope > *', moreTop);
    noOverlap(kids, 'cards');
    for (const kid of kids) {
      fits(kid, 'cards');
      inView(kid, 'cards');
      staysIn(kid, moreTop, 'cards');
    }
  }
  if (moreGrid) fits(moreGrid, 'cards');
  const cards = all('.project-more__card');
  const wantCards = Number.isFinite(expected.cards) ? expected.cards : 0;
  if (cards.length !== wantCards) {
    issues.push(`cards: expected ${wantCards} next-project cards, found ${cards.length}`);
  }
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    staysIn(card, moreGrid, 'cards');
    inView(card, 'cards');
    fits(card, 'cards');
    const parts = [
      ['.project-more__num', one('.project-more__num', card)],
      ['.project-more__arrow', one('.project-more__arrow', card)],
      ['.project-more__name', one('.project-more__name', card)],
      ['.project-more__desc', one('.project-more__desc', card)],
    ];
    for (const [selector, part] of parts) {
      if (!part) {
        issues.push(`cards: card ${i + 1} is missing ${selector}`);
        continue;
      }
      staysIn(part, card, 'cards');
      inView(part, 'cards');
      fits(part, 'cards');
    }
    noOverlap(
      parts.map(([, part]) => part).filter(Boolean),
      `cards: card ${i + 1}`
    );
    if (i > 0 && overlaps(rect(cards[i - 1]), rect(card))) {
      issues.push(`cards: next-project cards ${i} and ${i + 1} overlap`);
    }
  }
  if (moreActions) {
    const items = all(':scope > *', moreActions);
    buttons += items.length;
    if (items.length !== 2) {
      issues.push(`buttons: expected 2 next-project actions, found ${items.length}`);
    }
    noOverlap(items, 'buttons');
    for (const btn of items) {
      staysIn(btn, moreActions, 'buttons');
      inView(btn, 'buttons');
      fits(btn, 'buttons');
      for (const inner of all(':scope > *', btn)) staysIn(inner, btn, 'buttons');
    }
  }

  // Footer: text chunks, motion toggle and back-to-top control stay in the
  // footer without touching each other or leaving the page.
  const footer = one('.site-footer');
  if (footer) {
    const kids = all(':scope > *', footer);
    noOverlap(kids, 'footer');
    for (const kid of kids) {
      staysIn(kid, footer, 'footer');
      inView(kid, 'footer');
    }
    for (const chunk of all('.site-footer__chunk', footer)) {
      staysIn(chunk, footer, 'footer');
      inView(chunk, 'footer');
    }
    const footerActions = one('.site-footer__actions', footer);
    if (footerActions) {
      const items = all(':scope > *', footerActions);
      buttons += items.length;
      if (items.length !== 2) {
        issues.push(`footer: expected 2 footer controls, found ${items.length}`);
      }
      noOverlap(items, 'footer');
      for (const control of items) {
        staysIn(control, footerActions, 'footer');
        inView(control, 'footer');
        fits(control, 'footer');
        for (const inner of all(':scope > *', control)) {
          staysIn(inner, control, 'footer');
        }
      }
    }
  }

  return { issues, facts: factRows.length, cards: cards.length, downloads: downloadLinks.length, buttons };
}

function readHomeControls(stage) {
  const area = stage === 'hero' ? 'hero' : 'footer';
  const issues = [];
  const g = window.__layoutGeometry;
  const { rect, visible, overlaps, label } = g;
  const { inView, fits, staysIn, noOverlap, page: checkPage } = g.checker(issues);
  checkPage('page');

  // The side menu is fixed to the bottom right corner. Its resting box uses
  // CSS right and bottom, so it is checked even when the menu is tucked away.
  const nav = document.querySelector('.section-nav');
  let navResting = null;
  let navVisible = false;
  if (!nav) {
    issues.push(`${area}: missing side menu`);
  } else {
    const cs = getComputedStyle(nav);
    const nr = rect(nav);
    const right = parseFloat(cs.right) || 0;
    const bottom = parseFloat(cs.bottom) || 0;
    navResting = {
      left: window.innerWidth - right - nav.offsetWidth,
      right: window.innerWidth - right,
      top: window.innerHeight - bottom - nav.offsetHeight,
      bottom: window.innerHeight - bottom,
    };
    navVisible =
      nav.offsetWidth > 0 &&
      nr.left < window.innerWidth &&
      nr.right > 0 &&
      nr.top < window.innerHeight &&
      nr.bottom > 0 &&
      cs.visibility !== 'hidden' &&
      parseFloat(cs.opacity) > 0;
    if (navResting.left < -0.5 || navResting.right > window.innerWidth + 0.5) {
      issues.push(`${area}: side menu leaves the viewport`);
    }
  }
  const clearOfNav = (el, name) => {
    if (!visible(el) || !navResting) return;
    const r = rect(el);
    if (overlaps(r, navResting)) {
      issues.push(`${name} overlaps the side menu area`);
    } else if (navVisible && overlaps(r, rect(nav))) {
      issues.push(`${name} overlaps the visible side menu`);
    }
  };

  let count = 0;
  if (stage === 'hero') {
    const hero = document.querySelector('.hero');
    const heroInner = document.querySelector('.hero-inner');
    const row = document.querySelector('.hero .btn-row');
    if (!hero) issues.push('hero: missing hero section');
    if (!row) {
      issues.push('hero: missing hero button row');
    } else {
      const btns = Array.from(row.children);
      count = btns.length;
      if (btns.length !== 2) {
        issues.push(`hero: expected 2 buttons, found ${btns.length}`);
      }
      inView(row, 'hero button row');
      fits(row, 'hero button row');
      if (hero) staysIn(row, hero, 'hero button row');
      if (heroInner) staysIn(row, heroInner, 'hero button row');
      noOverlap(btns, 'hero buttons');
      for (const btn of btns) {
        const name = `hero button "${label(btn)}"`;
        if (!visible(btn)) issues.push(`${name} is hidden`);
        staysIn(btn, row, name);
        if (hero) staysIn(btn, hero, name);
        inView(btn, name);
        fits(btn, name);
        for (const inner of Array.from(btn.children)) staysIn(inner, btn, name);
        clearOfNav(btn, name);
      }
    }
  } else {
    const footer = document.querySelector('.site-footer');
    if (!footer) {
      issues.push('footer: missing footer');
    } else {
      inView(footer, 'footer');
      fits(footer, 'footer');
      const kids = Array.from(footer.children);
      noOverlap(kids, 'footer');
      for (const kid of kids) staysIn(kid, footer, 'footer content');
      for (const span of Array.from(footer.querySelectorAll(':scope > span'))) {
        staysIn(span, footer, 'footer text');
        inView(span, 'footer text');
        clearOfNav(span, 'footer text');
      }
      for (const chunk of Array.from(footer.querySelectorAll('.site-footer__chunk'))) {
        staysIn(chunk, footer, 'footer text');
        inView(chunk, 'footer text');
      }
      const actions = footer.querySelector('.site-footer__actions');
      if (!actions) {
        issues.push('footer: missing footer actions');
      } else {
        staysIn(actions, footer, 'footer actions');
        inView(actions, 'footer actions');
        clearOfNav(actions, 'footer actions');
        const controls = Array.from(actions.children);
        count = controls.length;
        if (controls.length !== 2) {
          issues.push(`footer: expected 2 controls, found ${controls.length}`);
        }
        noOverlap(controls, 'footer controls');
        for (const control of controls) {
          const name = `footer control "${label(control)}"`;
          if (!visible(control)) issues.push(`${name} is hidden`);
          staysIn(control, actions, name);
          staysIn(control, footer, name);
          inView(control, name);
          fits(control, name);
          for (const inner of Array.from(control.children)) staysIn(inner, control, name);
          clearOfNav(control, name);
        }
      }
    }
  }

  return { issues, count };
}

function readHomeSections(expectedProjects) {
  const top = [];
  const fav = [];
  const work = [];
  const contact = [];
  const about = [];
  const poster = [];
  const heading = [];
  const counts = { top: 0, fav: 0, work: 0, contact: 0, about: 0, chips: 0, poster: 0 };
  const g = window.__layoutGeometry;
  const { visible, overlaps, one, all, label } = g;
  const checkers = new Map([
    [top, g.checker(top)],
    [fav, g.checker(fav)],
    [work, g.checker(work)],
    [contact, g.checker(contact)],
    [about, g.checker(about)],
    [poster, g.checker(poster)],
    [heading, g.checker(heading)],
  ]);
  const inView = (el, area, list) => checkers.get(list).inView(el, area);
  const fits = (el, area, list) => checkers.get(list).fits(el, area);
  const staysIn = (child, parent, area, list) =>
    checkers.get(list).staysIn(child, parent, area);
  const noOverlap = (els, area, list) => checkers.get(list).noOverlap(els, area);

  const overflow = g.pageOverflow();
  if (overflow > 0.5) {
    const message = `page: horizontal overflow of ${overflow.toFixed(1)}px`;
    for (const list of [top, fav, work, contact, about, poster, heading]) list.push(message);
  }

  // Top bar: brand, language button and scroll button stay apart and in view.
  const heroTop = one('.hero-top');
  if (!heroTop) {
    top.push('top: missing hero header');
  } else {
    inView(heroTop, 'header', top);
    const kids = all(':scope > *', heroTop).filter(visible);
    noOverlap(kids, 'header', top);
    for (const kid of kids) inView(kid, 'header', top);
    for (const selector of ['.brand', '.lang-pill', '.round-btn']) {
      const el = one(selector);
      if (!el) {
        top.push(`top: missing ${selector}`);
        continue;
      }
      inView(el, 'top', top);
      fits(el, 'top', top);
    }
    const actions = one('.hero-top__actions');
    if (!actions) {
      top.push('top: missing top actions');
    } else {
      inView(actions, 'top actions', top);
      const items = all(':scope > *', actions);
      counts.top = items.length;
      if (items.length !== 2) {
        top.push(`top: expected 2 top controls, found ${items.length}`);
      }
      noOverlap(items, 'top controls', top);
      for (const item of items) {
        staysIn(item, actions, 'top control', top);
        inView(item, 'top control', top);
        fits(item, 'top control', top);
        for (const inner of all(':scope > *', item)) staysIn(inner, item, 'top control', top);
      }
      for (const pill of all('.lang-pill', actions)) {
        staysIn(pill, actions, 'top language button', top);
        fits(pill, 'top language button', top);
        for (const inner of all(':scope > *', pill)) {
          staysIn(inner, pill, 'top language button', top);
        }
      }
      for (const btn of all('.round-btn', actions)) {
        staysIn(btn, actions, 'top scroll button', top);
        fits(btn, 'top scroll button', top);
        for (const inner of all(':scope > *', btn)) {
          staysIn(inner, btn, 'top scroll button', top);
        }
      }
    }
  }

  // Favourite cards: each card and its top row, title and footer row stay
  // inside the card and do not touch a neighbour.
  const favGrid = one('.fav-grid');
  if (!favGrid) {
    fav.push('favourites: missing card grid');
  } else {
    inView(favGrid, 'favourites', fav);
    fits(favGrid, 'favourites', fav);
    const cells = all('.fav-cell', favGrid);
    counts.fav = cells.length;
    if (cells.length !== 3) {
      fav.push(`favourites: expected 3 cards, found ${cells.length}`);
    }
    noOverlap(cells, 'favourite cards', fav);
    for (const cell of cells) {
      staysIn(cell, favGrid, 'favourite card', fav);
      inView(cell, 'favourite card', fav);
      const card = one('.fav-card', cell);
      if (!card) {
        fav.push('favourites: card is missing its link');
        continue;
      }
      staysIn(card, cell, 'favourite card', fav);
      inView(card, 'favourite card', fav);
      fits(card, 'favourite card', fav);
      const cardTop = one('.fav-card__top', card);
      const title = one('.fav-card__title', card);
      const foot = one('.fav-card__foot', card);
      for (const [name, el] of [
        ['top row', cardTop],
        ['title', title],
        ['footer row', foot],
      ]) {
        if (!el) {
          fav.push(`favourites: card is missing its ${name}`);
          continue;
        }
        staysIn(el, card, `favourite card ${name}`, fav);
        inView(el, `favourite card ${name}`, fav);
        fits(el, `favourite card ${name}`, fav);
      }
      noOverlap([cardTop, title, foot].filter(Boolean), 'favourite card', fav);
      if (cardTop) {
        const kicker = one('.kicker', cardTop);
        const icon = one('.fav-card__icon', cardTop);
        noOverlap([kicker, icon].filter(Boolean), 'favourite card top', fav);
        for (const el of [kicker, icon]) {
          if (!el) {
            fav.push('favourites: card top row is missing an item');
            continue;
          }
          staysIn(el, cardTop, 'favourite card top', fav);
          fits(el, 'favourite card top', fav);
        }
      }
      if (foot) {
        const parts = all(':scope > *', foot);
        noOverlap(parts, 'favourite card footer', fav);
        for (const part of parts) {
          staysIn(part, foot, 'favourite card footer', fav);
          inView(part, 'favourite card footer', fav);
          fits(part, 'favourite card footer', fav);
        }
      }
    }
  }

  // Project cards: cards stay apart, and each card keeps its top row, name,
  // screenshot panel, text and action buttons inside its own border.
  const projectList = one('.project-list');
  if (!projectList) {
    work.push('work: missing project list');
  } else {
    inView(projectList, 'work', work);
    fits(projectList, 'work', work);
    const cards = all('.project-card', projectList);
    counts.work = cards.length;
    if (cards.length !== expectedProjects) {
      work.push(`work: expected ${expectedProjects} project cards, found ${cards.length}`);
    }
    noOverlap(cards, 'project cards', work);
    let cardIndex = 0;
    for (const card of cards) {
      cardIndex += 1;
      const area = `work card ${cardIndex}`;
      staysIn(card, projectList, area, work);
      inView(card, area, work);
      fits(card, area, work);
      const topRow = one('.project-card__top', card);
      const name = one('.project-card__name', card);
      const shot = one('.project-card__shot', card);
      const bottom = one('.project-card__bottom', card);
      for (const [partName, el] of [
        ['top row', topRow],
        ['name', name],
        ['screenshot panel', shot],
        ['bottom row', bottom],
      ]) {
        if (!el) {
          work.push(`${area}: missing ${partName}`);
          continue;
        }
        staysIn(el, card, `${area} ${partName}`, work);
        inView(el, `${area} ${partName}`, work);
      }
      noOverlap([topRow, name, shot, bottom].filter(Boolean), `${area} blocks`, work);
      if (name) fits(name, `${area} name`, work);
      if (topRow) {
        const parts = all(':scope > *', topRow);
        noOverlap(parts, `${area} top row`, work);
        for (const part of parts) {
          staysIn(part, topRow, `${area} top row`, work);
          inView(part, `${area} top row`, work);
          fits(part, `${area} top row`, work);
        }
        for (const tags of all('.project-card__tags', topRow)) {
          const pills = all(':scope > *', tags);
          noOverlap(pills, `${area} top row tags`, work);
          for (const pill of pills) {
            staysIn(pill, tags, `${area} top row tags`, work);
            fits(pill, `${area} top row tags`, work);
          }
        }
      }
      if (shot) {
        const expand = one('.shot-expand', shot);
        if (!expand) {
          work.push(`${area}: missing screenshot button`);
        } else {
          staysIn(expand, shot, `${area} screenshot button`, work);
          inView(expand, `${area} screenshot button`, work);
          fits(expand, `${area} screenshot button`, work);
        }
      }
      if (bottom) {
        fits(bottom, `${area} bottom row`, work);
        const built = one('.project-card__built', bottom);
        const desc = one('.project-card__desc', bottom);
        const actions = one('.project-card__actions', bottom);
        for (const [partName, el] of [
          ['built line', built],
          ['description', desc],
          ['actions', actions],
        ]) {
          if (!el) {
            work.push(`${area}: missing ${partName}`);
            continue;
          }
          staysIn(el, bottom, `${area} ${partName}`, work);
          inView(el, `${area} ${partName}`, work);
          fits(el, `${area} ${partName}`, work);
        }
        noOverlap([built, desc, actions].filter(Boolean), `${area} bottom`, work);
        if (actions) {
          const ctas = all(':scope > *', actions);
          if (!ctas.length) work.push(`${area}: missing action buttons`);
          noOverlap(ctas, `${area} actions`, work);
          for (const cta of ctas) {
            staysIn(cta, actions, `${area} action`, work);
            inView(cta, `${area} action`, work);
            fits(cta, `${area} action`, work);
            for (const inner of all(':scope > *', cta)) {
              staysIn(inner, cta, `${area} action`, work);
            }
          }
        }
      }
    }
  }

  // Contact links and buttons: email pill, copy button, save/share tools and
  // social links stay inside their rows without overlap or text overflow.
  const contactBody = one('.contact-body');
  if (!contactBody) {
    contact.push('contact: missing contact body');
  } else {
    inView(contactBody, 'contact', contact);
    fits(contactBody, 'contact', contact);
    const direct = one('.contact-direct', contactBody);
    const socials = one('.socials', contactBody);
    for (const [name, el] of [
      ['direct links', direct],
      ['social links', socials],
    ]) {
      if (!el) {
        contact.push(`contact: missing ${name}`);
        continue;
      }
      staysIn(el, contactBody, `contact ${name}`, contact);
      inView(el, `contact ${name}`, contact);
      fits(el, `contact ${name}`, contact);
    }
    noOverlap([direct, socials].filter(Boolean), 'contact body', contact);
    if (direct) {
      const directParts = all(':scope > *', direct);
      noOverlap(directParts, 'contact direct', contact);
      for (const part of directParts) {
        staysIn(part, direct, 'contact direct', contact);
        inView(part, 'contact direct', contact);
        fits(part, 'contact direct', contact);
      }
      const emailRow = one('.email-row', direct);
      if (!emailRow) {
        contact.push('contact: missing email row');
      } else {
        fits(emailRow, 'email row', contact);
        const emailControls = all(':scope > *', emailRow);
        counts.contact += emailControls.length;
        if (emailControls.length !== 2) {
          contact.push(`contact: expected 2 email controls, found ${emailControls.length}`);
        }
        noOverlap(emailControls, 'email row', contact);
        for (const control of emailControls) {
          staysIn(control, emailRow, 'email control', contact);
          inView(control, 'email control', contact);
          fits(control, 'email control', contact);
          for (const inner of all(':scope > *', control)) {
            staysIn(inner, control, 'email control', contact);
          }
        }
        const emailPill = one('.email-pill', emailRow);
        if (!emailPill) {
          contact.push('contact: missing email pill');
        } else {
          for (const selector of ['.email-pill__text', '.icon-circle']) {
            const el = one(selector, emailPill);
            if (!el) {
              contact.push(`contact: email pill missing ${selector}`);
              continue;
            }
            staysIn(el, emailPill, 'email pill', contact);
            fits(el, 'email pill', contact);
          }
        }
      }
      const tools = one('.contact-tools', direct);
      if (!tools) {
        contact.push('contact: missing contact tools');
      } else {
        fits(tools, 'contact tools', contact);
        const toolButtons = all(':scope > *', tools);
        counts.contact += toolButtons.length;
        if (toolButtons.length !== 2) {
          contact.push(`contact: expected 2 contact tools, found ${toolButtons.length}`);
        }
        noOverlap(toolButtons, 'contact tools', contact);
        for (const button of toolButtons) {
          staysIn(button, tools, 'contact tool', contact);
          inView(button, 'contact tool', contact);
          fits(button, 'contact tool', contact);
          for (const inner of all(':scope > *', button)) {
            staysIn(inner, button, 'contact tool', contact);
          }
        }
      }
    }
    if (socials) {
      const rows = all('.social', socials);
      counts.contact += rows.length;
      if (rows.length !== 3) {
        contact.push(`contact: expected 3 social links, found ${rows.length}`);
      }
      noOverlap(rows, 'social links', contact);
      for (const row of rows) {
        staysIn(row, socials, 'social link', contact);
        inView(row, 'social link', contact);
        fits(row, 'social link', contact);
        const nameBlock = one('.social__name', row);
        const icon = one('.icon-circle', row);
        if (!nameBlock || !icon) {
          contact.push('contact: social link is missing its name or icon');
          continue;
        }
        noOverlap([nameBlock, icon], 'social link', contact);
        for (const el of [nameBlock, icon]) {
          staysIn(el, row, 'social link', contact);
          fits(el, 'social link', contact);
        }
        const nameParts = all(':scope > *', nameBlock);
        noOverlap(nameParts, 'social name', contact);
        for (const part of nameParts) {
          staysIn(part, nameBlock, 'social name', contact);
          fits(part, 'social name', contact);
        }
      }
    }
  }

  // About rows and chips: the lead, three rows, numbers, labels, values and
  // hobby chips stay inside the section and apart from each other.
  const aboutSection = one('.about');
  if (!aboutSection) {
    about.push('about: missing section');
  } else {
    inView(aboutSection, 'about', about);
    const lead = one('.about-lead', aboutSection);
    const rowsWrap = one('.rows', aboutSection);
    for (const [name, el] of [
      ['lead', lead],
      ['rows', rowsWrap],
    ]) {
      if (!el) {
        about.push(`about: missing ${name}`);
        continue;
      }
      staysIn(el, aboutSection, `about ${name}`, about);
      inView(el, `about ${name}`, about);
      fits(el, `about ${name}`, about);
    }
    noOverlap([lead, rowsWrap].filter(Boolean), 'about lead and rows', about);
    if (rowsWrap) {
      fits(rowsWrap, 'about rows', about);
      const rows = all(':scope > .row', rowsWrap);
      counts.about = rows.length;
      if (rows.length !== 3) {
        about.push(`about: expected 3 rows, found ${rows.length}`);
      }
      noOverlap(rows, 'about rows', about);
      let rowIndex = 0;
      for (const row of rows) {
        rowIndex += 1;
        const area = `about row ${rowIndex}`;
        staysIn(row, rowsWrap, area, about);
        inView(row, area, about);
        fits(row, area, about);
        const num = one('.row__num', row);
        const body = one('.row__body', row);
        if (!num || !body) {
          about.push(`${area}: missing number or body`);
          continue;
        }
        noOverlap([num, body], area, about);
        for (const [name, el] of [
          ['number', num],
          ['body', body],
        ]) {
          staysIn(el, row, `${area} ${name}`, about);
          inView(el, `${area} ${name}`, about);
          fits(el, `${area} ${name}`, about);
        }
        fits(body, `${area} body`, about);
        const bodyParts = all(':scope > *', body);
        noOverlap(bodyParts, `${area} body`, about);
        for (const part of bodyParts) {
          staysIn(part, body, `${area} body`, about);
          inView(part, `${area} body`, about);
          fits(part, `${area} body`, about);
        }
        const value = one('.row__value', body);
        if (value) {
          const valueParts = all(':scope > *', value);
          noOverlap(valueParts, `${area} value`, about);
          for (const part of valueParts) {
            staysIn(part, value, `${area} value`, about);
            inView(part, `${area} value`, about);
            fits(part, `${area} value`, about);
          }
        }
        const chips = one('.chips', body);
        if (chips) {
          fits(chips, `${area} chips`, about);
          const chipList = all(':scope > .chip', chips);
          counts.chips += chipList.length;
          if (chipList.length !== 6) {
            about.push(`${area}: expected 6 chips, found ${chipList.length}`);
          }
          noOverlap(chipList, `${area} chips`, about);
          for (const chip of chipList) {
            staysIn(chip, chips, `${area} chip`, about);
            inView(chip, `${area} chip`, about);
            fits(chip, `${area} chip`, about);
          }
        }
      }
    }
  }

  // Poster text: every large poster word stays inside its section and the
  // viewport, its fitted word and letters stay inside it, and it does not
  // touch other content in the same section.
  const posters = all('.poster-word');
  counts.poster = posters.length;
  if (posters.length !== 5) {
    poster.push(`poster: expected 5 poster words, found ${posters.length}`);
  }
  for (const word of posters) {
    const section = word.closest('section');
    if (!section) {
      poster.push('poster: word is outside a section');
      continue;
    }
    staysIn(word, section, 'poster word', poster);
    inView(word, 'poster word', poster);
    fits(word, 'poster word', poster);
    const inner = one('.poster-word__inner', word);
    if (!inner) {
      poster.push('poster: word is missing its inner text');
      continue;
    }
    staysIn(inner, word, 'poster word inner', poster);
    fits(inner, 'poster word inner', poster);
    const letters = all('.ch', inner);
    noOverlap(letters, 'poster word letters', poster);
    for (const letter of letters) {
      staysIn(letter, inner, 'poster word letter', poster);
      inView(letter, 'poster word letter', poster);
    }
    for (const el of all(
      '.poster-top, .kicker, .hero-top, .hero-tagline, .hero-meta, .about-lead, .meta-line, .rows, .fav-grid, .project-list, .work-updates, .contact-body, .btn-row',
      section
    )) {
      if (!visible(el)) continue;
      if (overlaps(g.rect(word), g.rect(el))) {
        poster.push(
          `poster: "${label(word)}" overlaps "${label(el)}" in ${label(section)}`
        );
      }
    }
  }

  // Contact heading: kickers, big poster word, meta line and contact body
  // stay apart and inside the Contact section.
  const contactSection = one('.contact');
  if (!contactSection) {
    heading.push('heading: missing contact section');
  } else {
    const topBlock = one('.poster-top', contactSection);
    const posterWord = one('.poster-word', contactSection);
    const metaLine = one('.meta-line', contactSection);
    for (const [name, el] of [
      ['kickers', topBlock],
      ['poster word', posterWord],
      ['meta line', metaLine],
      ['contact body', contactBody],
    ]) {
      if (!el) {
        heading.push(`heading: missing ${name}`);
        continue;
      }
      staysIn(el, contactSection, `contact heading ${name}`, heading);
      inView(el, `contact heading ${name}`, heading);
      fits(el, `contact heading ${name}`, heading);
    }
    noOverlap(
      [topBlock, posterWord, metaLine, contactBody].filter(Boolean),
      'contact heading',
      heading
    );
    if (topBlock) {
      const kickers = all(':scope > *', topBlock);
      noOverlap(kickers, 'contact heading kickers', heading);
      for (const kicker of kickers) {
        staysIn(kicker, topBlock, 'contact heading kicker', heading);
        inView(kicker, 'contact heading kicker', heading);
        fits(kicker, 'contact heading kicker', heading);
      }
    }
    if (metaLine) {
      const metaParts = all(':scope > *', metaLine);
      noOverlap(metaParts, 'contact heading meta line', heading);
      for (const part of metaParts) {
        staysIn(part, metaLine, 'contact heading meta line', heading);
        fits(part, 'contact heading meta line', heading);
      }
    }
  }

  return { top, fav, work, contact, about, poster, heading, counts };
}

function readHomeModal() {
  const g = window.__layoutGeometry;
  const { visible, one, all } = g;
  const issues = [];
  const { inFrame, fits, staysIn, noOverlap } = g.checker(issues);
  const modal = one('.shot-modal');
  if (!modal) return { issues: ['modal: screenshot view did not open'] };
  inFrame(modal, 'modal');
  const inner = one('.shot-modal__inner', modal);
  const bar = one('.shot-modal__bar', modal);
  const name = one('.shot-modal__name', modal);
  const hint = one('.shot-modal__hint', modal);
  const close = one('.shot-modal__close', modal);
  const box = one('.shot-modal__box', modal);
  const img = box ? one('img', box) : null;
  for (const [partName, el] of [
    ['inner', inner],
    ['bar', bar],
    ['name', name],
    ['hint', hint],
    ['close', close],
    ['box', box],
    ['image', img],
  ]) {
    if (!el) {
      if (partName !== 'hint') issues.push(`modal: missing ${partName}`);
      continue;
    }
    if (partName === 'hint' && !visible(el)) continue;
    inFrame(el, `modal ${partName}`);
  }
  if (inner) {
    staysIn(inner, modal, 'modal inner');
    fits(inner, 'modal inner');
  }
  if (bar && inner) {
    staysIn(bar, inner, 'modal bar');
    fits(bar, 'modal bar');
  }
  if (name && bar) {
    staysIn(name, bar, 'modal name');
    fits(name, 'modal name');
  }
  if (close && bar) {
    staysIn(close, bar, 'modal close');
    fits(close, 'modal close');
    for (const innerIcon of all(':scope > *', close)) {
      staysIn(innerIcon, close, 'modal close');
    }
  }
  const hintVisible = hint && visible(hint);
  if (hint && bar && hintVisible) {
    staysIn(hint, bar, 'modal hint');
    fits(hint, 'modal hint');
  }
  noOverlap([name, hintVisible ? hint : null, close].filter(Boolean), 'modal bar');
  if (name) {
    const nameParts = all(':scope > *', name);
    noOverlap(nameParts, 'modal name');
    for (const part of nameParts) {
      staysIn(part, name, 'modal name');
      fits(part, 'modal name');
    }
  }
  if (box && inner) {
    staysIn(box, inner, 'modal box');
    fits(box, 'modal box');
  }
  if (img && box) {
    staysIn(img, box, 'modal image');
  }
  return { issues };
}

(async () => {
  const { STRINGS } = await import(pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href);
  const data = await import(pathToFileURL(path.join(ROOT, 'src', 'data.js')).href);
  const { PROJECTS, downloadsFromEnv } = data;
  const projectIds = PROJECTS.map((project) => project.id);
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
      await context.addInitScript(installLayoutGeometry);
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
        cards.rows.length === PROJECTS.length &&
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
      for (const id of projectIds) {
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

    // Project pages: every highlight row keeps its text centered with the
    // number badge, and the rest of the page (hero, lead text, detail rows,
    // buttons, next-project cards and footer controls) stays inside the page
    // without overlap at phone, tablet, landscape and desktop widths.
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
        deviceScaleFactor: 1,
        locale: 'en-US',
        serviceWorkers: 'block',
        reducedMotion: 'reduce',
      });
      await context.addInitScript(installLayoutGeometry);
      const page = await context.newPage();
      for (const lang of LANGS) {
        const prefix = lang === 'en' ? '' : `${lang}/`;
        for (const id of projectIds) {
          const project = PROJECTS.find((item) => item.id === id);
          const expectedHighlights = STRINGS[lang].projectPage.projects[id].highlights.length;
          const expectedFacts = 4 + (project.requires ? 1 : 0) + (project.license ? 1 : 0);
          const expectedDownloads = downloadsFromEnv(id, process.env).length;
          const errors = [];
          const onError = (error) => errors.push(error.message);
          page.on('pageerror', onError);
          await page.goto(`${base}${prefix}projects/${id}/`, {
            waitUntil: 'load',
            timeout: 30000,
          });
          await page.waitForSelector('.project-highlights__list li', { timeout: 15000 });
          await page.evaluate(() => document.fonts && document.fonts.ready);
          // Wait for the entrance animations to settle so boxes are measured
          // in their final positions.
          await page.evaluate(() =>
            Promise.all(
              document.getAnimations().map((animation) => animation.finished.catch(() => {}))
            )
          );
          const info = await page.evaluate(readHighlights);
          const layout = await page.evaluate(readProjectLayout, { cards: PROJECTS.length - 1 });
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
            info.count === expectedHighlights && centered && rowsFit && noOverflow && errors.length === 0,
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
          const layoutIssues = (layout && layout.issues) || [];
          const shownIssues = layoutIssues.slice(0, 5).join('; ');
          const factsSummary =
            layout.facts === expectedFacts
              ? `${layout.facts} detail rows`
              : `${layout.facts} detail rows, expected ${expectedFacts}`;
          check(
            `Project page content fits without overlap on ${lang}/${id} at ${vp.name}`,
            layoutIssues.length === 0 &&
              layout.facts === expectedFacts &&
              layout.cards === PROJECTS.length - 1 &&
              layout.downloads === expectedDownloads &&
              errors.length === 0,
            `${
              layoutIssues.length
                ? `${layoutIssues.length} issue(s): ${shownIssues}${
                    layoutIssues.length > 5 ? '; ...' : ''
                  }`
                : `${factsSummary}, ${layout.downloads} download links, ${layout.cards} next-project cards and ${layout.buttons} buttons fit`
            }${errors.length ? ` | errors: ${errors.join('; ')}` : ''}`
          );
        }
      }
      await context.close();
    }

    // Home hero buttons and footer controls: both stay inside the page, do
    // not overlap each other, and stay clear of the side menu at phone,
    // tablet, landscape and desktop widths in every language.
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
        deviceScaleFactor: 1,
        locale: 'en-US',
        serviceWorkers: 'block',
        reducedMotion: 'reduce',
      });
      await context.addInitScript(installLayoutGeometry);
      const page = await context.newPage();
      for (const lang of LANGS) {
        const prefix = lang === 'en' ? '' : `${lang}/`;
        const errors = [];
        const onError = (error) => errors.push(error.message);
        page.on('pageerror', onError);
        await page.goto(`${base}${prefix}`, { waitUntil: 'load', timeout: 30000 });
        await page.waitForSelector('.hero .btn-row .btn', { timeout: 15000 });
        await page.waitForSelector('.site-footer__actions > *', { timeout: 15000 });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.evaluate(() =>
          Promise.all(
            document.getAnimations().map((animation) => animation.finished.catch(() => {}))
          )
        );
        const sections = await page.evaluate(readHomeSections, PROJECTS.length);
        const hero = await page.evaluate(readHomeControls, 'hero');
        await page.evaluate(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
        );
        await page.waitForTimeout(350);
        const footer = await page.evaluate(readHomeControls, 'footer');
        // Screenshot modal: open each project card screenshot and check that
        // its title bar, close button and image stay on screen.
        const modalIssues = [];
        let modalCount = 0;
        const modalButtons = page.locator('.project-card .shot-expand');
        const modalButtonCount = await modalButtons.count();
        for (let i = 0; i < modalButtonCount; i++) {
          await modalButtons.nth(i).click();
          await page.waitForSelector('.shot-modal', { timeout: 15000 });
          await page.waitForFunction(
            () => {
              const img = document.querySelector('.shot-modal img');
              return img && img.complete && img.naturalWidth > 0;
            },
            { timeout: 15000 }
          );
          await page.evaluate(() =>
            Promise.all(
              document.getAnimations().map((animation) => animation.finished.catch(() => {}))
            )
          );
          const modal = await page.evaluate(readHomeModal);
          modalCount += 1;
          for (const issue of (modal && modal.issues) || []) {
            modalIssues.push(`shot ${i + 1}: ${issue}`);
          }
          await page.locator('.shot-modal__close').click();
          await page.waitForSelector('.shot-modal', { state: 'detached', timeout: 15000 });
        }
        page.off('pageerror', onError);
        const heroIssues = (hero && hero.issues) || [];
        const footerIssues = (footer && footer.issues) || [];
        const issueText = (list) =>
          `${list.length} issue(s): ${list.slice(0, 5).join('; ')}${
            list.length > 5 ? '; ...' : ''
          }`;
        check(
          `Home hero buttons stay clear of the side menu on ${lang} home at ${vp.name}`,
          heroIssues.length === 0 && hero.count === 2 && errors.length === 0,
          `${heroIssues.length ? issueText(heroIssues) : `${hero.count} buttons fit without overlap`}${
            errors.length ? ` | errors: ${errors.join('; ')}` : ''
          }`
        );
        check(
          `Home footer controls stay clear of the side menu on ${lang} home at ${vp.name}`,
          footerIssues.length === 0 && footer.count === 2 && errors.length === 0,
          `${
            footerIssues.length ? issueText(footerIssues) : `${footer.count} controls fit without overlap`
          }${errors.length ? ` | errors: ${errors.join('; ')}` : ''}`
        );
        const sectionCounts = (sections && sections.counts) || {};
        const sectionChecks = [
          [
            'Home top language and scroll buttons fit without overlap',
            (sections && sections.top) || [],
            `${sectionCounts.top} top controls fit without overlap`,
          ],
          [
            'Home favourite cards fit without overlap',
            (sections && sections.fav) || [],
            `${sectionCounts.fav} favourite cards fit without overlap`,
          ],
          [
            'Home project cards fit without overlap',
            (sections && sections.work) || [],
            `${sectionCounts.work} project cards fit without overlap`,
          ],
          [
            'Home contact links and buttons fit without overlap',
            (sections && sections.contact) || [],
            `${sectionCounts.contact} contact links and buttons fit without overlap`,
          ],
          [
            'Home about rows and chips fit without overlap',
            (sections && sections.about) || [],
            `${sectionCounts.about} about rows and ${sectionCounts.chips} chips fit without overlap`,
          ],
          [
            'Home poster text fits without overlap',
            (sections && sections.poster) || [],
            `${sectionCounts.poster} poster words fit without overlap`,
          ],
          [
            'Home contact heading fits without overlap',
            (sections && sections.heading) || [],
            'contact heading fits without overlap',
          ],
        ];
        for (const [title, list, passDetail] of sectionChecks) {
          check(
            `${title} on ${lang} home at ${vp.name}`,
            list.length === 0 && errors.length === 0,
            `${list.length ? issueText(list) : passDetail}${
              errors.length ? ` | errors: ${errors.join('; ')}` : ''
            }`
          );
        }
        check(
          `Home screenshot modal fits without overlap on ${lang} home at ${vp.name}`,
          modalIssues.length === 0 && modalCount === PROJECTS.length && errors.length === 0,
          `${
            modalIssues.length
              ? issueText(modalIssues)
              : `${modalCount} screenshot modals fit without overlap`
          }${errors.length ? ` | errors: ${errors.join('; ')}` : ''}`
        );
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
