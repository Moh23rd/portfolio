const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({
    viewport: { width: 500, height: 693 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
  });
  const page = await context.newPage();

  await page.goto('https://moh23rd.github.io/Melo/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // Close the welcome flow if it is open. The second step's Skip button closes it.
  await page.waitForSelector('#wl', { timeout: 5000 }).catch(() => {});
  const closedWelcome = await page.evaluate(() => {
    const b = document.querySelector('#wl [data-wl="skip2"]');
    if (!b) return false;
    b.click();
    return true;
  });
  if (closedWelcome) {
    await page.waitForFunction(() => !document.getElementById('wl'), null, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(800);
  }

  await page.evaluate(() => {
    const sr = 8000;
    const makeWav = (name, sec) => {
      const n = sr * sec;
      const buf = new ArrayBuffer(44 + n);
      const v = new DataView(buf);
      const write = (o, str) => { for (let i = 0; i < str.length; i += 1) v.setUint8(o + i, str.charCodeAt(i)); };
      write(0, 'RIFF'); v.setUint32(4, 36 + n, true); write(8, 'WAVE'); write(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
      write(36, 'data'); v.setUint32(40, n, true); new Uint8Array(buf, 44, n).fill(128);
      return new File([buf], name, { type: 'audio/wav' });
    };
    const files = [
      makeWav('Lumen - Neon Skyline.wav', 204),
      makeWav('Lumen - Afterglow.wav', 187),
      makeWav('Kite Season - Paper Moons.wav', 232),
      makeWav('Kite Season - Slow Morning.wav', 168),
      makeWav('Vela - Tidal Lines.wav', 221),
    ];
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    const input = document.getElementById('file');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(4500);

  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('button[role="tab"]')].find((b) => b.textContent.trim() === 'Library');
    if (tab) tab.click();
  });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => document.querySelectorAll('.row').length >= 5, null, { timeout: 10000 });

  const played = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.row')].find((x) => x.textContent.includes('Neon Skyline'));
    if (!row) return false;
    row.click();
    return true;
  });
  if (!played) throw new Error('Melo track row not found');
  await page.waitForTimeout(1200);

  const opened = await page.evaluate(() => {
    const mini = document.getElementById('mini');
    if (!mini || mini.hidden) return false;
    mini.click();
    return true;
  });
  if (!opened) throw new Error('Melo mini player not found');

  await page.addStyleTag({
    content: '::-webkit-scrollbar{display:none!important}html{scrollbar-width:none!important}',
  });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'public/projects/melo.png' });
  console.log('Captured Melo now playing');

  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
