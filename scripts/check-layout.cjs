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
// clear of the side menu at the same widths.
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

function readProjectLayout() {
  const issues = [];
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
  const inView = (el, area) => {
    if (!visible(el)) return;
    const r = rect(el);
    if (r.left < -0.5 || r.right > window.innerWidth + 0.5) {
      issues.push(
        `${area}: "${label(el)}" leaves the viewport (${r.left.toFixed(1)} to ${r.right.toFixed(
          1
        )})`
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

  if (document.documentElement.scrollWidth > window.innerWidth + 0.5) {
    issues.push(
      `page: horizontal overflow of ${(
        document.documentElement.scrollWidth - window.innerWidth
      ).toFixed(1)}px`
    );
  }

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
  if (factRows.length !== 4) {
    issues.push(`details: expected 4 detail rows, found ${factRows.length}`);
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
  if (cards.length !== 2) {
    issues.push(`cards: expected 2 next-project cards, found ${cards.length}`);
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

  return { issues, facts: factRows.length, cards: cards.length, buttons };
}

function readHomeControls(stage) {
  const area = stage === 'hero' ? 'hero' : 'footer';
  const issues = [];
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
  const inView = (el, name) => {
    if (!visible(el)) return;
    const r = rect(el);
    if (r.left < -0.5 || r.right > window.innerWidth + 0.5) {
      issues.push(`${name} leaves the viewport (${r.left.toFixed(1)} to ${r.right.toFixed(1)})`);
    }
  };
  const fits = (el, name) => {
    if (el && el.scrollWidth > el.clientWidth + 1) {
      issues.push(`${name} overflows its box (${el.scrollWidth} > ${el.clientWidth})`);
    }
  };
  const staysIn = (child, parent, name) => {
    if (!visible(child) || !visible(parent)) return;
    if (!inside(rect(child), rect(parent))) {
      issues.push(`${name} sticks out of "${label(parent)}"`);
    }
  };
  const noOverlap = (els, name) => {
    const list = els.filter(visible);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (overlaps(rect(list[i]), rect(list[j]))) {
          issues.push(`${name}: "${label(list[i])}" overlaps "${label(list[j])}"`);
        }
      }
    }
  };

  if (document.documentElement.scrollWidth > window.innerWidth + 0.5) {
    issues.push(
      `page: horizontal overflow of ${(
        document.documentElement.scrollWidth - window.innerWidth
      ).toFixed(1)}px`
    );
  }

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
          // Wait for the entrance animations to settle so boxes are measured
          // in their final positions.
          await page.evaluate(() =>
            Promise.all(
              document.getAnimations().map((animation) => animation.finished.catch(() => {}))
            )
          );
          const info = await page.evaluate(readHighlights);
          const layout = await page.evaluate(readProjectLayout);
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
          const layoutIssues = (layout && layout.issues) || [];
          const shownIssues = layoutIssues.slice(0, 5).join('; ');
          check(
            `Project page content fits without overlap on ${lang}/${id} at ${vp.name}`,
            layoutIssues.length === 0 && layout.facts === 4 && layout.cards === 2 && errors.length === 0,
            `${
              layoutIssues.length
                ? `${layoutIssues.length} issue(s): ${shownIssues}${
                    layoutIssues.length > 5 ? '; ...' : ''
                  }`
                : `${layout.facts} detail rows, ${layout.cards} next-project cards and ${layout.buttons} buttons fit`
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
        const hero = await page.evaluate(readHomeControls, 'hero');
        await page.evaluate(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
        );
        await page.waitForTimeout(350);
        const footer = await page.evaluate(readHomeControls, 'footer');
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
