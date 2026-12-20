// Preview key frames of the real-site demo film.
// Usage: node video/preview.cjs [wide|portrait] [t1,t2,...] [outDir]
const fs = require('fs');
const path = require('path');
const runtime = require('./runtime.cjs');
runtime.ensureBrowserEnv();
const demo = require('./demo.cjs');
const { chromium, executablePath } = runtime.loadPlaywright();

const FORMAT = process.argv[2] || 'wide';
const TIMES = (process.argv[3] || '0.5,1.8,2.5,3.5,4.7,5.8,7.2,9.0,9.6,11.8,12.9,14.6,15.7,16.9,18.2,19.9,21.5,23.5,24.5,25.7,27.8,29.4')
  .split(',').map(Number).sort((a, b) => a - b);
const OUT = path.resolve(process.argv[4] || path.join(__dirname, 'preview'));
const BASE = process.env.SITE_URL || 'http://127.0.0.1:4180/portfolio/?lang=en';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const fmt = demo.FORMATS[FORMAT];
  if (!fmt) throw new Error('unknown format ' + FORMAT);
  const browser = await chromium.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--hide-scrollbars'],
  });
  const ctx = await browser.newContext({ viewport: fmt.viewport, deviceScaleFactor: fmt.dpr, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = function (fn, delay, ...args) {
      if (Number(delay) >= 1000) return 0;
      return real(fn, delay, ...args);
    };
  });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()}`));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    try {
      await document.fonts.load('400 32px "MOH Display JP"', 'やあ 現在制作中 プロジェクトを見る あいさつする ポートフォリオ');
      await document.fonts.load('700 16px "MOH Sans JP"', 'やあ 現在制作中 プロジェクトを見る あいさつする ポートフォリオ');
    } catch (e) {}
    await Promise.all(Array.from(document.images).map((img) => { img.loading = 'eager'; return img.decode ? img.decode().catch(() => {}) : Promise.resolve(); }));
  });
  await page.waitForTimeout(500);
  await page.evaluate(demo.browserInstall, {
    format: FORMAT,
    actions: demo.ACTIONS,
    scrollKeys: demo.SCROLL_KEYS,
    cursorKeys: demo.CURSOR_KEYS,
    cursorOpacity: demo.CURSOR_OPACITY,
    urlShow: demo.URL_SHOW,
    fadeStart: demo.FADE_START,
    duration: demo.DURATION,
    urlText: demo.URL_TEXT,
    startCursor: fmt.startCursor,
    contactStartOffset: fmt.contactStartOffset,
    urlFont: fmt.urlFont,
  });
  const meta = await page.evaluate(() => window.__demo.meta);
  console.log('meta', JSON.stringify({ stops: meta.stops, maxScroll: meta.maxScroll, scrollH: meta.scrollH, inner: meta.inner }));
  if (FORMAT === 'portrait') await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 })));
  let nextAction = 0;
  for (const t of TIMES) {
    while (nextAction < demo.ACTIONS.length && demo.ACTIONS[nextAction].t <= t + 1e-9) {
      await page.evaluate((a) => window.__demo.action(a), demo.ACTIONS[nextAction]);
      nextAction++;
    }
    const info = await page.evaluate((tt) => window.__demo.render(tt), t);
    await page.waitForTimeout(35);
    const name = `${FORMAT}-${t.toFixed(2).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 90 });
    console.log('saved', name, JSON.stringify(info));
  }
  if (logs.length) console.log('PAGE LOGS:\n' + logs.join('\n'));
  else console.log('no page errors/warnings');
  await browser.close();
})().catch((e) => {
  console.error('PREVIEW FAIL', e);
  process.exit(1);
});
