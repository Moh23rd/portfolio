#!/usr/bin/env node
// Build the link preview images (1200 x 630) for English, French and Japanese.
// Usage: npm run og:rebuild
// Needs playwright-core and a Chrome or Chromium binary. Set CHROME_PATH to
// choose a specific binary; otherwise the installed Chrome channel is used.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const FONTS = path.join(ROOT, 'public', 'fonts');
const OUT_DIR = process.env.OG_OUT ? path.resolve(process.env.OG_OUT) : path.join(ROOT, 'public');
const WIDTH = 1200;
const HEIGHT = 630;

// A torn paper edge, in the same style as the edge at the bottom of the page.
const TEAR_PATH =
  'M0,42 L20,28 L38,40 L60,24 L78,38 L98,30 L120,42 L142,26 L160,39 L182,31 L200,44 L224,28 ' +
  'L242,40 L262,32 L282,45 L304,26 L324,39 L342,31 L362,43 L384,27 L404,41 L424,33 L444,46 ' +
  'L466,29 L486,40 L506,31 L526,44 L548,27 L568,40 L588,32 L608,45 L630,28 L650,41 L670,33 ' +
  'L690,46 L712,27 L732,39 L752,31 L772,44 L794,28 L814,41 L834,32 L854,45 L876,27 L896,40 ' +
  'L916,31 L936,44 L958,28 L978,41 L998,33 L1018,46 L1040,27 L1060,40 L1080,32 L1100,45 ' +
  'L1122,28 L1142,41 L1162,33 L1182,46 L1204,27 L1224,40 L1244,31 L1264,44 L1286,28 L1306,41 ' +
  'L1326,32 L1346,45 L1368,27 L1388,40 L1408,32 L1424,44 L1440,30 L1440,60 L0,60 Z';

const fontData = (file) =>
  `data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, file)).toString('base64')}`;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function imageHtml(lang, copy, year) {
  const hero = copy.hero;
  const tagline = `${escapeHtml(hero.taglineBefore)}<span class="tagline__hl">${escapeHtml(
    hero.taglineHighlight
  )}</span>${escapeHtml(hero.taglineAfter || '')}`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: 'Bagel Fat One';
    font-style: normal;
    font-weight: 400;
    src: url('${fontData('bagel-fat-one-latin.woff2')}') format('woff2');
  }
  @font-face {
    font-family: 'DM Sans';
    font-style: normal;
    font-weight: 300 700;
    src: url('${fontData('dm-sans-latin.woff2')}') format('woff2');
  }
  @font-face {
    font-family: 'MOH Sans JP';
    font-style: normal;
    font-weight: 400 700;
    src: url('${fontData('moh-sans-jp-subset.woff2')}') format('woff2');
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    background: #f43a1c;
    color: #0f0f0d;
    font-family: 'DM Sans', 'MOH Sans JP', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .card { position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  .pill {
    position: absolute; left: 43px; top: 22px;
    display: flex; align-items: center; gap: 9px;
    height: 37px; padding: 0 16px 0 15px;
    border-radius: 999px; background: #0f0f0d; color: #f5f0df;
    font-weight: 700; font-size: 14px; line-height: 1; letter-spacing: 0.12em;
    text-transform: uppercase; white-space: nowrap;
  }
  .pill__dot { width: 8px; height: 8px; border-radius: 50%; background: #ffe01a; flex: none; }
  .kicker {
    position: absolute; left: 46px; top: 65px;
    display: flex; align-items: center; gap: 8px;
    font-weight: 700; font-size: 12px; line-height: 1; letter-spacing: 0.14em;
    text-transform: uppercase; white-space: nowrap;
  }
  .dot { width: 4px; height: 4px; border-radius: 50%; background: #0f0f0d; flex: none; }
  .label {
    position: absolute; right: 46px; top: 29px;
    display: flex; align-items: center; gap: 7px;
    font-weight: 700; font-size: 11px; line-height: 1; letter-spacing: 0.14em;
    text-transform: uppercase; white-space: nowrap;
  }
  .label .dot { width: 3.5px; height: 3.5px; }
  .moh {
    position: absolute; left: 43px; top: 78px; width: 1114px;
    font-family: 'Bagel Fat One', 'Arial Black', sans-serif; font-weight: 400;
    font-size: 500px; line-height: 0.84; letter-spacing: -0.005em;
    color: #f5f0df; text-shadow: 0.045em 0.05em 0 #0f0f0d;
    white-space: nowrap; padding-bottom: 0.105em;
  }
  .tagline {
    position: absolute; left: 46px; bottom: 44px;
    display: flex; align-items: center;
    font-weight: 700; font-size: 28px; line-height: 1; letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .tagline__hl {
    display: inline-block; margin-left: 7px; padding: 2px 8px 3px;
    border-radius: 8px; background: #ffe01a;
  }
  .url {
    position: absolute; right: 46px; bottom: 52px;
    font-weight: 700; font-size: 13px; line-height: 1; letter-spacing: 0.06em;
    white-space: nowrap;
  }
  .torn { position: absolute; left: 0; bottom: -1px; width: ${WIDTH}px; height: 40px; display: block; }
</style>
</head>
<body>
  <div class="card">
    <div class="pill"><span class="pill__dot"></span>MOH23RD</div>
    <div class="kicker">${escapeHtml(hero.kicker)} <span class="dot"></span> ${escapeHtml(hero.kickerName)}</div>
    <div class="label">${escapeHtml(hero.portfolio)} <span class="dot"></span> ${year}</div>
    <div class="moh">MOH</div>
    <div class="tagline">${tagline}</div>
    <div class="url">moh23rd.github.io/portfolio</div>
    <svg class="torn" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
      <path d="${TEAR_PATH}" fill="#dde5cf" />
    </svg>
  </div>
</body>
</html>`;
}

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

(async () => {
  let browser;
  try {
    const { STRINGS } = await import('../src/i18n.js');
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const launchOptions = {
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    };
    if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
    else launchOptions.channel = process.env.PW_CHANNEL || 'chrome';
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
    const year = new Date().getUTCFullYear();

    for (const lang of ['en', 'fr', 'ja']) {
      await page.setContent(imageHtml(lang, STRINGS[lang], year), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const buffer = await page.screenshot({
        type: 'png',
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
      });
      const size = pngSize(buffer);
      if (size.width !== WIDTH || size.height !== HEIGHT) {
        throw new Error(`Image is ${size.width}x${size.height}, expected ${WIDTH}x${HEIGHT}`);
      }
      const file = lang === 'en' ? 'og-image.png' : `og-image-${lang}.png`;
      fs.writeFileSync(path.join(OUT_DIR, file), buffer);
      console.log(`${file}  ${size.width}x${size.height}  ${Math.round(buffer.length / 1024)} KB`);
    }
  } catch (error) {
    console.error(`REBUILD FAIL: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
