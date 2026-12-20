#!/usr/bin/env node
// Rebuild both 30 s demo films in one command.
// Usage: npm run demo:rebuild   (or node video/rebuild.cjs)
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const demo = require('./demo.cjs');
const runtime = require('./runtime.cjs');

const ROOT = runtime.ROOT;
const NODE = process.execPath;
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const OUT_DIR = path.join(__dirname, 'out');
const AUDIO = path.join(__dirname, 'build', 'pop-track-03-30s.wav');
const CHUNKS_PER_FORMAT = 2;
const FORMATS = [
  { name: 'wide', slug: '16x9', title: 'MOH23RD - Portfolio Demo (16:9)' },
  { name: 'portrait', slug: '9x16', title: 'MOH23RD - Portfolio Demo (9:16)' },
];

let FFMPEG;
let FFPROBE;
try {
  FFMPEG = runtime.requireFfmpeg();
  FFPROBE = runtime.requireFfprobe();
} catch (e) {
  process.stderr.write(`REBUILD FAIL: ${e.message}\n`);
  process.exit(1);
}

const outFile = (fmt) => path.join(OUT_DIR, `moh23rd-demo-${fmt.slug}.mp4`);
const log = (msg) => process.stdout.write(`${msg}\n`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const children = new Set();
let tmpDir = null;

function killChildren() {
  const procs = [...children];
  for (const p of procs) {
    if (p.exitCode === null) {
      try { p.kill('SIGTERM'); } catch (e) {}
    }
  }
  return Promise.all(procs.map((p) => new Promise((resolve) => {
    if (p.exitCode !== null || p.signalCode) return resolve();
    const timer = setTimeout(() => {
      try { p.kill('SIGKILL'); } catch (e) {}
      resolve();
    }, 2000);
    p.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
  }))).then(() => children.clear());
}

for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  process.on(signal, async () => {
    await killChildren();
    process.exit(code);
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHttp(url, srv) {
  for (let i = 0; i < 60; i++) {
    if (srv.exitCode !== null) throw new Error(`server exited with code ${srv.exitCode}`);
    const ok = await new Promise((resolve) => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.setTimeout(1000, () => req.destroy());
    });
    if (ok) return;
    await sleep(150);
  }
  throw new Error(`server did not answer ${url}`);
}

function pipeLines(stream, label) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop();
    for (const line of lines) {
      const text = line.replace(/\r$/, '');
      if (text.trim()) log(`[${label}] ${text}`);
    }
  });
  stream.on('end', () => {
    if (buf.trim()) log(`[${label}] ${buf.trim()}`);
  });
}

async function runJobs(jobs) {
  try {
    await Promise.all(jobs.map((job) => new Promise((resolve, reject) => {
      const child = spawn(job.cmd, job.args, {
        cwd: ROOT,
        env: job.env || process.env,
        stdio: job.inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
        shell: !!job.shell,
      });
      children.add(child);
      if (!job.inherit) {
        pipeLines(child.stdout, job.label);
        pipeLines(child.stderr, job.label);
      }
      child.on('error', (err) => {
        children.delete(child);
        reject(err);
      });
      child.on('close', (code, signal) => {
        children.delete(child);
        if (code === 0) resolve();
        else reject(new Error(`${job.label || job.cmd} failed (${signal || `exit ${code}`})`));
      });
    })));
  } catch (err) {
    await killChildren();
    throw err;
  }
}

function encodeArgs(fmt, framesDir, output) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-framerate', String(demo.FPS),
    '-i', path.join(framesDir, '%05d.jpg'),
    '-i', AUDIO,
    '-filter_complex', '[0:v]format=rgb24,scale=out_range=tv:out_color_matrix=bt709:flags=lanczos,format=yuv420p[v]',
    '-map', '[v]', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'animation',
    '-profile:v', 'high', '-level', '4.2',
    '-x264-params', 'keyint=120:min-keyint=60:scenecut=0',
    '-r', String(demo.FPS),
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart',
    '-t', String(demo.DURATION),
    '-metadata', `title=${fmt.title}`,
    '-metadata', 'comment=Music: Pop Track 03 by Lily J (Mixkit ID 729), Mixkit Stock Music Free License',
    output,
  ];
}

function isFaststart(file) {
  const buf = Buffer.alloc(1 << 20);
  const fd = fs.openSync(file, 'r');
  const n = fs.readSync(fd, buf, 0, buf.length, 0);
  fs.closeSync(fd);
  let pos = 0;
  let moov = -1;
  let mdat = -1;
  while (pos + 8 <= n) {
    const size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    if (type === 'moov' && moov < 0) moov = pos;
    if (type === 'mdat' && mdat < 0) mdat = pos;
    if (size < 8) break;
    pos += size;
  }
  return moov >= 0 && mdat > moov;
}

function checkOutput(fmt, file) {
  const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
  if (size < 100000) throw new Error(`output missing or too small: ${file}`);
  const spec = JSON.parse(execFileSync(FFPROBE, [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels',
    '-of', 'json',
    file,
  ], { encoding: 'utf8' }));
  const v = spec.streams.find((s) => s.codec_type === 'video');
  const a = spec.streams.find((s) => s.codec_type === 'audio');
  const want = demo.FORMATS[fmt.name].out;
  const bad = [];
  if (!v) bad.push('no video stream');
  if (!a) bad.push('no audio stream');
  if (v) {
    if (v.codec_name !== 'h264') bad.push(`video codec ${v.codec_name}`);
    if (v.width !== want.width || v.height !== want.height) bad.push(`size ${v.width}x${v.height}, want ${want.width}x${want.height}`);
    if (v.r_frame_rate !== `${demo.FPS}/1`) bad.push(`frame rate ${v.r_frame_rate}`);
    if (Number(v.nb_frames) !== demo.FRAMES) bad.push(`frames ${v.nb_frames}, want ${demo.FRAMES}`);
  }
  if (a) {
    if (a.codec_name !== 'aac') bad.push(`audio codec ${a.codec_name}`);
    if (Number(a.sample_rate) !== 48000 || a.channels !== 2) bad.push(`audio ${a.sample_rate} Hz ${a.channels} ch`);
  }
  if (Math.abs(Number(spec.format.duration) - demo.DURATION) > 0.01) bad.push(`duration ${spec.format.duration} s`);
  if (!isFaststart(file)) bad.push('moov atom is not before mdat');
  if (bad.length) throw new Error(`${fmt.slug}: spec check failed: ${bad.join('; ')}`);
  log(`[${fmt.slug}] ${v.width}x${v.height}, ${demo.FPS} fps, ${Number(spec.format.duration).toFixed(3)} s, ${v.nb_frames} frames, H.264 + AAC 48 kHz stereo, faststart, ${(Number(spec.format.size) / 1048576).toFixed(2)} MB`);
}

async function main() {
  const started = Date.now();

  log('==> Building site');
  await runJobs([{ cmd: NPM, args: ['run', 'build'], inherit: true, shell: process.platform === 'win32' }]);
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('dist/index.html missing after build');

  log('==> Building 30 s soundtrack');
  await runJobs([{ label: 'audio', cmd: NODE, args: [path.join(__dirname, 'audio.cjs')], env: { ...process.env, FFMPEG } }]);
  if (!fs.existsSync(AUDIO)) throw new Error('soundtrack missing: ' + AUDIO);

  const port = await getFreePort();
  const siteUrl = `http://127.0.0.1:${port}/portfolio/?lang=en`;
  log(`==> Starting local server on port ${port}`);
  const server = spawn(NODE, [path.join(__dirname, 'server.cjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(server);
  server.on('close', () => children.delete(server));
  pipeLines(server.stdout, 'server');
  pipeLines(server.stderr, 'server');
  await waitForHttp(siteUrl, server);

  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moh23rd-demo-'));
  const renderJobs = [];
  for (const fmt of FORMATS) {
    const dir = path.join(tmpDir, fmt.name);
    fs.mkdirSync(dir, { recursive: true });
    const chunk = Math.ceil(demo.FRAMES / CHUNKS_PER_FORMAT);
    for (let start = 0; start < demo.FRAMES; start += chunk) {
      const end = Math.min(demo.FRAMES, start + chunk);
      renderJobs.push({
        label: `${fmt.name} ${start}-${end - 1}`,
        cmd: NODE,
        args: [path.join(__dirname, 'render.cjs'), fmt.name, String(start), String(end), dir],
        env: { ...process.env, SITE_URL: siteUrl },
      });
    }
  }
  log(`==> Rendering ${demo.FRAMES} frames per format (${renderJobs.length} workers, temp ${tmpDir})`);
  await runJobs(renderJobs);

  for (const fmt of FORMATS) {
    const missing = [];
    for (let i = 0; i < demo.FRAMES; i++) {
      const file = path.join(tmpDir, fmt.name, String(i).padStart(5, '0') + '.jpg');
      if (!fs.existsSync(file) || fs.statSync(file).size < 1000) missing.push(i);
    }
    if (missing.length) throw new Error(`${fmt.name}: missing or empty frames: ${missing.slice(0, 10).join(', ')}`);
  }
  log('==> All frames rendered');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  log('==> Encoding MP4s');
  await runJobs(FORMATS.map((fmt) => ({
    label: `encode ${fmt.slug}`,
    cmd: FFMPEG,
    args: encodeArgs(fmt, path.join(tmpDir, fmt.name), outFile(fmt)),
    env: process.env,
  })));
  await killChildren(); // stop the local server

  log('==> Checking outputs');
  for (const fmt of FORMATS) checkOutput(fmt, outFile(fmt));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  tmpDir = null;

  log(`==> Done in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  for (const fmt of FORMATS) log(`    ${path.relative(ROOT, outFile(fmt))}`);
}

main().catch(async (err) => {
  process.stderr.write(`REBUILD FAIL: ${err && err.message ? err.message : String(err)}\n`);
  await killChildren();
  if (tmpDir) process.stderr.write(`Frames kept for debugging: ${tmpDir}\n`);
  process.exit(1);
});
