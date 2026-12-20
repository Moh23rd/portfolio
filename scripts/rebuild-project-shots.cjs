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

async function rebuild(page, name) {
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
      return {
        dataUrl: canvas.toDataURL('image/webp', quality),
        width,
        height,
        srcWidth: img.naturalWidth,
        srcHeight: img.naturalHeight,
      };
    },
    { source, width: WIDTH, quality: QUALITY }
  );
  if (!shot.dataUrl.startsWith(PREFIX)) {
    throw new Error('This browser cannot write WebP images');
  }

  const data = Buffer.from(shot.dataUrl.slice(PREFIX.length), 'base64');
  const outPath = path.join(DIR, `${name}-sm.webp`);
  fs.writeFileSync(outPath, data);

  // Read the saved file back and confirm the size and frame are as expected.
  const check = await page.evaluate(
    async ({ base64, width, height }) => {
      const img = new Image();
      img.src = `data:image/webp;base64,${base64}`;
      await img.decode();
      return { width: img.naturalWidth, height: img.naturalHeight, wantedWidth: width, wantedHeight: height };
    },
    { base64: data.toString('base64'), width: shot.width, height: shot.height }
  );
  if (check.width !== check.wantedWidth || check.height !== check.wantedHeight) {
    throw new Error(
      `${path.basename(outPath)} is ${check.width}x${check.height}, expected ${check.wantedWidth}x${check.wantedHeight}`
    );
  }

  return {
    name: `${name}-sm.webp`,
    bytes: data.length,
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

    for (const name of PROJECTS) {
      const result = await rebuild(page, name);
      console.log(
        `${result.name}  ${result.width}x${result.height}  ${kb(result.bytes)}  (from ${name}.webp ${result.srcWidth}x${result.srcHeight})`
      );
    }
  } catch (error) {
    console.error(`REBUILD FAIL: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
