#!/usr/bin/env node
// Rebuild the small project card screenshots from the full project images.
// Run after you change a full image in public/projects/:
//   npm run shots:rebuild
// Needs playwright-core and a Chrome or Chromium binary. Set CHROME_PATH to
// choose a specific binary; otherwise the installed Chrome channel is used.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { SHOTS_DIR, renderShot } = require('./project-shots.cjs');

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

(async () => {
  let browser;
  try {
    const { PROJECTS } = await import('../src/data.js');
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
    for (const project of PROJECTS) {
      const shot = await renderShot(page, path.join(SHOTS_DIR, project.shot));
      shots.push({
        ...shot,
        name: project.shotSmall,
        source: project.id,
        path: path.join(SHOTS_DIR, project.shotSmall),
      });
    }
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
