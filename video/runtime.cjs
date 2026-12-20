// Shared path and environment helpers for the demo video tools.
// Override with PLAYWRIGHT_CORE, CHROME_PATH, FFMPEG or FFPROBE when needed.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const HOME = os.homedir();

function firstExisting(paths) {
  return paths.find((p) => p && fs.existsSync(p)) || null;
}

function works(cmd) {
  return spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0;
}

function pickBinary(envValue, fallbacks, command) {
  if (envValue && (fs.existsSync(envValue) || works(envValue))) return envValue;
  return firstExisting(fallbacks) || (works(command) ? command : null);
}

function resolvePlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE,
    path.join(ROOT, 'node_modules', 'playwright-core'),
    '/tmp/video-tools/node_modules/playwright-core',
  ];
  const npxRoot = path.join(HOME, '.npm', '_npx');
  if (fs.existsSync(npxRoot)) {
    for (const entry of fs.readdirSync(npxRoot)) {
      candidates.push(path.join(npxRoot, entry, 'node_modules', 'playwright-core'));
    }
  }
  const found = firstExisting(candidates);
  if (!found) throw new Error('playwright-core not found. Set PLAYWRIGHT_CORE=/path/to/playwright-core.');
  return found;
}

function resolveChromium(pw) {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(HOME, '.cache', 'ms-playwright')].filter(Boolean);
  // An installed headless shell is faster and uses less memory than full Chromium.
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const dir of fs.readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()) {
      const exe = firstExisting([
        path.join(root, dir, 'chrome-linux', 'headless_shell'),
        path.join(root, dir, 'chrome-linux64', 'headless_shell'),
      ]);
      if (exe) return exe;
    }
  }
  try {
    const exe = pw.chromium.executablePath();
    if (fs.existsSync(exe)) return exe;
  } catch (e) {}
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const dir of fs.readdirSync(root).filter((d) => d.startsWith('chromium-')).sort().reverse()) {
      const exe = firstExisting([
        path.join(root, dir, 'chrome-linux64', 'chrome'),
        path.join(root, dir, 'chrome-linux', 'chrome'),
      ]);
      if (exe) return exe;
    }
  }
  throw new Error('Chromium not found. Set CHROME_PATH=/path/to/chrome or install Playwright browsers.');
}

function loadPlaywright() {
  const pw = require(resolvePlaywright());
  return { chromium: pw.chromium, executablePath: resolveChromium(pw) };
}

function requireFfmpeg() {
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const bin = pickBinary(process.env.FFMPEG, [
    path.join(ROOT, 'node_modules', 'ffmpeg-static', exe),
    '/tmp/video-tools/node_modules/ffmpeg-static/ffmpeg',
  ], 'ffmpeg');
  if (!bin) throw new Error('ffmpeg not found. Set FFMPEG=/path/to/ffmpeg.');
  return bin;
}

function requireFfprobe() {
  const exe = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
  const bin = pickBinary(process.env.FFPROBE, [
    path.join(ROOT, 'node_modules', 'ffprobe-static', 'bin', process.platform, 'x64', exe),
    '/tmp/video-tools/node_modules/ffprobe-static/bin/linux/x64/ffprobe',
  ], 'ffprobe');
  if (!bin) throw new Error('ffprobe not found. Set FFPROBE=/path/to/ffprobe.');
  return bin;
}

function browserEnv() {
  const env = { ...process.env };
  const lib = '/tmp/chromedeps.libpath';
  if (!env.LD_LIBRARY_PATH && fs.existsSync(lib)) env.LD_LIBRARY_PATH = fs.readFileSync(lib, 'utf8').trim();
  if (!env.FONTCONFIG_FILE && fs.existsSync('/tmp/fonts.conf')) env.FONTCONFIG_FILE = '/tmp/fonts.conf';
  return env;
}

// Apply the Chromium library paths to this process (for render and preview).
function ensureBrowserEnv() {
  Object.assign(process.env, browserEnv());
}

module.exports = { ROOT, loadPlaywright, requireFfmpeg, requireFfprobe, ensureBrowserEnv };
