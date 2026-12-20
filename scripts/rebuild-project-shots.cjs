#!/usr/bin/env node
// Rebuild the small project card screenshots from the full project images.
// Run after you change a full image in public/projects/:
//   npm run shots:rebuild
// Needs playwright-core and a Chrome or Chromium binary. Set CHROME_PATH to
// choose a specific binary; otherwise the installed Chrome channel is used.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'public', 'projects');
const PROJECTS = ['melo', 'sixfold', 'exifolio'];
const WIDTH = 400;
const QUALITY = 0.82;
const PREFIX = 'data:image/webp;base64,';
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

async function render(page, name) {
  const srcPath = path.join(DIR, `${name}.webp`);
  if (!fs.existsSync(srcPath)) throw new Error(`Missing full image: ${srcPath}`);
  const source = fs.readFileSync(srcPath).toString('base64');
  const shot = await page.evaluate(
    async ({ source, width, quality }) => {
      const img = new Image();
      img.src = `data:image/webp;base64,${source}`;
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('Could not decode the full image');
      const height = Math.round((img.naturalHeight * width) / img.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      // Flatten any transparency onto white so the shot matches the full image.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Draw the whole frame and keep the aspect ratio, so nothing is cropped.
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        throw new Error('This browser cannot write WebP images');
      }
      // Decode the new image to confirm it kept the intended size.
      const check = new Image();
      check.src = dataUrl;
      await check.decode();
      if (check.naturalWidth !== width || check.naturalHeight !== height) {
        throw new Error(`New image is ${check.naturalWidth}x${check.naturalHeight}, expected ${width}x${height}`);
      }
      return { dataUrl, width, height, srcWidth: img.naturalWidth, srcHeight: img.naturalHeight };
    },
    { source, width: WIDTH, quality: QUALITY }
  );
  return {
    name: `${name}-sm.webp`,
    source: name,
    path: path.join(DIR, `${name}-sm.webp`),
    data: Buffer.from(shot.dataUrl.slice(PREFIX.length), 'base64'),
    width: shot.width,
    height: shot.height,
    srcWidth: shot.srcWidth,
    srcHeight: shot.srcHeight,
  };
}

(async () => {
  let browser;
  try {
    const launchOptions = {
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    };
    if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
    else launchOptions.channel = process.env.PW_CHANNEL || 'chrome';
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage();

    // Render every image first, so a failure does not leave a mixed set.
    const shots = [];
    for (const name of PROJECTS) shots.push(await render(page, name));
    for (const shot of shots) {
      fs.writeFileSync(shot.path, shot.data);
      console.log(
        `${shot.name}  ${shot.width}x${shot.height}  ${kb(shot.data.length)}  (from ${shot.source}.webp ${shot.srcWidth}x${shot.srcHeight})`
      );
    }
  } catch (error) {
    console.error(`REBUILD FAIL: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
