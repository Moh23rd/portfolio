// Deterministic frame renderer for the real-site demo film.
// Usage: node video/render.cjs <wide|portrait> <startFrame> <endFrame> <outDir>
const fs = require('fs');
const path = require('path');
const runtime = require('./runtime.cjs');
runtime.ensureBrowserEnv();
const demo = require('./demo.cjs');
const { chromium, executablePath } = runtime.loadPlaywright();

const FORMAT = process.argv[2] || 'wide';
const START = parseInt(process.argv[3] || '0', 10);
const END = parseInt(process.argv[4] || String(demo.FRAMES), 10);
const OUT = process.argv[5] || `/tmp/vframes/${FORMAT}`;
const QUALITY = parseInt(process.env.QUALITY || '95', 10);
const BASE = process.env.SITE_URL || 'http://127.0.0.1:4180/portfolio/?lang=en';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const fmt = demo.FORMATS[FORMAT];
  if (!fmt) throw new Error('unknown format ' + FORMAT);
  const browser = await chromium.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-background-timer-throttling'],
  });
  const ctx = await browser.newContext({
    viewport: fmt.viewport,
    deviceScaleFactor: fmt.dpr,
    serviceWorkers: 'block',
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Freeze long UI timers (e.g. the 2.2 s "Copied" reset) so state follows the video clock.
  await ctx.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = function (fn, delay, ...args) {
      if (Number(delay) >= 1000) return 0;
      return real(fn, delay, ...args);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Load the Japanese subsets now so the language switch never flashes a fallback face.
    try {
      await document.fonts.load('400 32px "MOH Display JP"', 'やあ 現在制作中 プロジェクトを見る あいさつする ポートフォリオ');
      await document.fonts.load('700 16px "MOH Sans JP"', 'やあ 現在制作中 プロジェクトを見る あいさつする ポートフォリオ');
    } catch (e) {}
    await Promise.all(
      Array.from(document.images).map((img) => {
        img.loading = 'eager';
        return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
      })
    );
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
  console.log(`[${FORMAT}] meta`, JSON.stringify({ stops: meta.stops, maxScroll: meta.maxScroll, scrollH: meta.scrollH, inner: meta.inner }));

  // Arm the narrow-screen section pill so it tucks away on the first downward scroll.
  if (FORMAT === 'portrait') {
    await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 })));
  }

  // Replay any actions that happened before the first rendered frame (chunked renders).
  const startT = START / demo.FPS;
  let nextAction = 0;
  while (nextAction < demo.ACTIONS.length && demo.ACTIONS[nextAction].t < startT - 1e-9) {
    await page.evaluate((a) => window.__demo.action(a), demo.ACTIONS[nextAction]);
    nextAction++;
  }

  const t0 = Date.now();
  for (let i = START; i < END; i++) {
    const t = i / demo.FPS;
    while (nextAction < demo.ACTIONS.length && demo.ACTIONS[nextAction].t <= t + 1e-9) {
      await page.evaluate((a) => window.__demo.action(a), demo.ACTIONS[nextAction]);
      nextAction++;
    }
    let shot = null;
    let lastErr = null;
    for (let attempt = 0; attempt < 3 && !shot; attempt++) {
      try {
        await page.evaluate((tt) => window.__demo.render(tt), t);
        // Playwright captures the visible viewport at deviceScaleFactor, which is
        // exactly the final video size (1920x1080 or 1080x1920).
        shot = await page.screenshot({ type: 'jpeg', quality: QUALITY, animations: 'allow', caret: 'initial' });
      } catch (e) {
        lastErr = e;
        if (/browser has been closed|Target closed|has been closed/i.test(String(e))) break;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    if (!shot) throw lastErr || new Error('frame capture failed');
    fs.writeFileSync(path.join(OUT, String(i).padStart(5, '0') + '.jpg'), shot);
    if ((i - START) % 100 === 0 || i === END - 1) {
      const el = (Date.now() - t0) / 1000;
      const done = i - START + 1;
      console.log(`[${FORMAT}] frame ${i}/${END - 1} done=${done} elapsed=${el.toFixed(1)}s ms/frame=${((el * 1000) / done).toFixed(1)}`);
    }
  }
  await browser.close();
  if (errors.length) {
    console.error('PAGE ERRORS:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log(`[${FORMAT}] DONE frames ${START}..${END - 1} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})().catch((e) => {
  console.error('RENDER FAIL', e);
  process.exit(1);
});
