#!/usr/bin/env node
// Check every link that leaves the site. Run it here:
//   npm run links:check
// A weekly workflow also runs it. The check retries a temporary rate limit or
// server error, then fails for a broken link (for example 404 or no
// connection). Some sites show a challenge page to computer checks or
// rate-limit them; those links show BLOCKED and do not fail the run.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const TIMEOUT_MS = 20000;
const MAX_SNIPPET = 32768;
const HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
};

async function collectLinks() {
  const data = await import(pathToFileURL(path.join(ROOT, 'src', 'data.js')).href);
  const links = [];
  for (const project of data.PROJECTS) {
    links.push({ label: `${project.name} source`, url: project.href });
    if (project.live) links.push({ label: `${project.name} live demo`, url: project.live });
    if (project.download) links.push({ label: `${project.name} download`, url: project.download });
    if (project.updates) links.push({ label: `${project.name} updates`, url: project.updates });
  }
  for (const favourite of data.FAVOURITES) {
    links.push({ label: `Favourite: ${favourite.name}`, url: favourite.href });
  }
  for (const social of data.SOCIALS) {
    links.push({ label: `Social: ${social.name}`, url: social.href });
  }
  links.push({ label: 'Portfolio source', url: data.SOURCE_URL });
  const seen = new Set();
  return links.filter((link) => (seen.has(link.url) ? false : (seen.add(link.url), true)));
}

async function readSnippet(res) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < MAX_SNIPPET) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
  } catch {
    // A broken body does not change the answer from the headers.
  } finally {
    try {
      await reader.cancel();
    } catch {
      // The body may be closed already.
    }
  }
  return Buffer.concat(chunks).toString('utf8');
}

const RETRY_DELAYS_MS = [600, 1600];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRateLimited = (res) =>
  res.status === 429 ||
  (res.status === 403 &&
    (res.headers.get('x-ratelimit-remaining') === '0' ||
      Boolean(res.headers.get('retry-after'))));

async function requestOne(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: HEADERS,
    });
    if (res.status >= 200 && res.status < 400) {
      if (res.body) await res.body.cancel().catch(() => {});
      return { state: 'ok', status: res.status, finalUrl: res.url };
    }
    if (isRateLimited(res) || [502, 503, 504].includes(res.status)) {
      if (res.body) await res.body.cancel().catch(() => {});
      return { state: 'retry', status: res.status, rateLimited: isRateLimited(res) };
    }
    let body = '';
    const type = res.headers.get('content-type') || '';
    if (/text\/html/i.test(type) || !type) {
      body = await readSnippet(res);
    } else if (res.body) {
      await res.body.cancel().catch(() => {});
    }
    const challenged =
      (res.headers.get('cf-mitigated') || '').toLowerCase().includes('challenge') ||
      (/cloudflare/i.test(res.headers.get('server') || '') &&
        /just a moment|cf-chl|attention required|captcha/i.test(body));
    if (challenged) {
      return { state: 'blocked', status: res.status, note: 'site blocks computer checks' };
    }
    return { state: 'fail', status: res.status, note: `HTTP ${res.status}` };
  } catch (error) {
    const code = error.cause?.code || error.code || error.name;
    let note = 'request failed';
    if (error.name === 'TimeoutError') note = 'timed out';
    else if (code === 'ENOTFOUND') note = 'address not found';
    else if (code) note = String(code);
    return { state: 'fail', note };
  }
}

async function checkOne(url) {
  for (let attempt = 0; ; attempt += 1) {
    const result = await requestOne(url);
    if (result.state !== 'retry') return result;
    if (attempt < RETRY_DELAYS_MS.length) {
      await sleep(RETRY_DELAYS_MS[attempt]);
      continue;
    }
    if (result.rateLimited) {
      return { state: 'blocked', status: result.status, note: 'site rate-limits computer checks' };
    }
    return { state: 'fail', status: result.status, note: `HTTP ${result.status}` };
  }
}

async function main() {
  const links = await collectLinks();
  console.log(`Checking ${links.length} links that leave the site.\n`);
  const results = await Promise.all(
    links.map(async (link) => ({ ...link, ...(await checkOne(link.url)) }))
  );
  const counts = { ok: 0, blocked: 0, fail: 0 };
  for (const result of results) {
    counts[result.state]++;
    const tag = result.state === 'ok' ? 'OK     ' : result.state === 'blocked' ? 'BLOCKED' : 'FAIL   ';
    const bits = [];
    if (result.status) bits.push(`HTTP ${result.status}`);
    if (result.note) bits.push(result.note);
    console.log(
      `${tag}  ${result.label} — ${result.url}${bits.length ? ` (${bits.join(', ')})` : ''}`
    );
  }
  console.log(`\n${counts.ok} ok, ${counts.blocked} blocked, ${counts.fail} failed`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    const clean = (value) => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const rows = results.map((result) => {
      const name = result.state === 'ok' ? 'OK' : result.state === 'blocked' ? 'Blocked' : '**FAIL**';
      const detail = [result.status ? `HTTP ${result.status}` : '', result.note]
        .filter(Boolean)
        .join(', ');
      return `| ${name} | ${clean(result.label)} | ${clean(result.url)} | ${clean(detail)} |`;
    });
    const lines = [
      '## Links that leave the site',
      '',
      `Result: **${counts.ok} ok**, **${counts.blocked} blocked**, **${counts.fail} failed**.`,
      '',
      '| Result | Link | Address | Detail |',
      '| --- | --- | --- | --- |',
      ...rows,
      '',
      counts.blocked
        ? 'Blocked links open in a browser, but the site shows a challenge page or rate limit to computer checks.'
        : '',
    ];
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
  }

  process.exit(counts.fail ? 1 : 0);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`LINK CHECK FAIL: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { collectLinks, checkOne };
