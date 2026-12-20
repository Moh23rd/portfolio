// Shared helpers for the small project card screenshots.
// The rebuild script makes the small images with renderShot, and the site
// check compares the built small images with a fresh render, so both use
// the same drawing code.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(ROOT, 'public', 'projects');
const PROJECTS = ['melo', 'sixfold', 'exifolio'];
const WIDTH = 400;
const QUALITY = 0.82;
// Limits for the pixel check: a correct small image stays well under these.
// A cropped or stale image is far over them.
const MAX_MEAN_DIFF = 3;
const MAX_CHANGED_PERCENT = 1;
const DATA_URL_PREFIX = 'data:image/webp;base64,';

// This function runs in the browser (through page.evaluate).
async function renderInPage({ source, width, quality }) {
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
}

// Render a full project image into a small card image, in the browser.
async function renderShot(page, sourcePath, options = {}) {
  if (!fs.existsSync(sourcePath)) throw new Error(`Missing full image: ${sourcePath}`);
  const width = options.width || WIDTH;
  const quality = options.quality || QUALITY;
  const source = fs.readFileSync(sourcePath).toString('base64');
  const shot = await page.evaluate(renderInPage, { source, width, quality });
  return {
    data: Buffer.from(shot.dataUrl.slice(DATA_URL_PREFIX.length), 'base64'),
    width: shot.width,
    height: shot.height,
    srcWidth: shot.srcWidth,
    srcHeight: shot.srcHeight,
  };
}

// This function runs in the browser (through page.evaluate).
async function compareInPage({ expected, actual, width, height, maxMeanDiff, maxChangedPercent }) {
  async function load(base64) {
    const img = new Image();
    img.src = `data:image/webp;base64,${base64}`;
    await img.decode();
    return img;
  }
  const [expectedImg, actualImg] = await Promise.all([load(expected), load(actual)]);
  if (actualImg.naturalWidth !== width || actualImg.naturalHeight !== height) {
    return {
      ok: false,
      reason: `small image is ${actualImg.naturalWidth}x${actualImg.naturalHeight}, expected ${width}x${height}`,
    };
  }
  function readPixels(img, fillWhite) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (fillWhite) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  }
  const expectedPixels = readPixels(expectedImg, true);
  // Do not fill white here: a correct small image is already opaque.
  const actualPixels = readPixels(actualImg, false);
  let total = 0;
  let changed = 0;
  for (let i = 0; i < expectedPixels.length; i += 4) {
    let big = false;
    for (let c = 0; c < 4; c++) {
      const diff = Math.abs(expectedPixels[i + c] - actualPixels[i + c]);
      total += diff;
      if (diff > 24) big = true;
    }
    if (big) changed++;
  }
  const pixelCount = width * height;
  const meanDiff = total / (pixelCount * 4);
  const changedPercent = (100 * changed) / pixelCount;
  const ok = meanDiff <= maxMeanDiff && changedPercent <= maxChangedPercent;
  return {
    ok,
    meanDiff,
    changedPercent,
    reason: ok
      ? ''
      : `small image does not match the full image (mean diff ${meanDiff.toFixed(2)}, ${changedPercent.toFixed(2)}% changed)`,
  };
}

// Compare the expected small image with the saved small image, in the browser.
async function compareShot(page, expected, actual) {
  return page.evaluate(compareInPage, {
    expected: expected.data.toString('base64'),
    actual: actual.toString('base64'),
    width: expected.width,
    height: expected.height,
    maxMeanDiff: MAX_MEAN_DIFF,
    maxChangedPercent: MAX_CHANGED_PERCENT,
  });
}

module.exports = {
  SHOTS_DIR,
  PROJECTS,
  WIDTH,
  QUALITY,
  renderShot,
  compareShot,
};
