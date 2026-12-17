#!/usr/bin/env python3
"""Small regression check for the Moh23rd portfolio.

Run from the repo root:
    python3 tests/smoke_test.py

It checks the manifest, service worker, offline mode, update notice, tap-to-open,
back scroll reset, mobile touch behavior, slow-phone blur fallback and shortcuts.
It needs Python 3.9+, the `websockets` package and Chrome or Chromium.
"""

import asyncio
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import websockets

ROOT = Path(__file__).resolve().parent.parent
RESULTS = []


def check(name, cond, detail=''):
    RESULTS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + (f' [{detail}]' if detail else ''))


def png_size(path):
    data = path.read_bytes()[:24]
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('not a PNG')
    return struct.unpack('>II', data[16:24])


def run_static_checks():
    before = len(RESULTS)
    manifest = json.loads((ROOT / 'manifest.webmanifest').read_text())
    html = (ROOT / 'index.html').read_text()
    css = (ROOT / 'assets/css/style.css').read_text()
    js = (ROOT / 'assets/js/main.js').read_text()
    sw = (ROOT / 'sw.js').read_text()

    check('manifest parses', isinstance(manifest, dict))
    check(
        'manifest name, display and relative start/scope',
        manifest.get('name') == 'Moh23rd — Portfolio'
        and manifest.get('short_name') == 'Moh23rd'
        and manifest.get('display') == 'standalone'
        and manifest.get('start_url') == './'
        and manifest.get('scope') == './',
        f"{manifest.get('name')} / {manifest.get('display')}",
    )

    icons = manifest.get('icons', [])
    check(
        'manifest has 4 icons (any + maskable)',
        len(icons) == 4
        and any(i.get('purpose') == 'any' for i in icons)
        and any(i.get('purpose') == 'maskable' for i in icons),
        str([(i.get('sizes'), i.get('purpose')) for i in icons]),
    )
    for icon in icons:
        path = ROOT / icon['src']
        ok = path.exists()
        if ok:
            w, h = png_size(path)
            want = icon['sizes'].split('x')
            ok = w == int(want[0]) and h == int(want[1])
        check(f"icon {icon['src']} {icon['sizes']}", ok)

    screenshots = manifest.get('screenshots', [])
    check(
        'manifest has narrow + wide screenshots',
        len(screenshots) == 2
        and {s.get('form_factor') for s in screenshots} == {'narrow', 'wide'},
        str([(s.get('form_factor'), s.get('sizes')) for s in screenshots]),
    )
    for shot in screenshots:
        path = ROOT / shot['src']
        ok = path.exists()
        if ok:
            w, h = png_size(path)
            want = shot['sizes'].split('x')
            ok = w == int(want[0]) and h == int(want[1])
        check(f"screenshot {shot['src']} {shot['sizes']}", ok)

    shortcuts = manifest.get('shortcuts', [])
    check('manifest has 2 shortcuts', len(shortcuts) == 2)
    for shortcut in shortcuts:
        url = shortcut.get('url', '')
        target = url.split('#', 1)[1] if '#' in url else ''
        check(
            f"shortcut {shortcut.get('short_name')} points to #{target}",
            url.startswith('./#') and bool(target) and f'id="{target}"' in html,
            url,
        )
        for icon in shortcut.get('icons', []):
            check(f"shortcut icon {icon['src']}", (ROOT / icon['src']).exists())

    version_match = re.search(r"const CACHE_VERSION = '([^']+)';", sw)
    version = version_match.group(1) if version_match else ''
    check('sw.js has CACHE_VERSION', bool(version), version)
    core_match = re.search(r'const CORE_ASSETS = \[(.*?)\];', sw, re.S)
    assets = re.findall(r"'([^']+)'", core_match.group(1)) if core_match else []
    check('sw.js precache list found', len(assets) >= 20, str(len(assets)))
    for asset in assets:
        rel = asset[2:] if asset.startswith('./') else asset
        if rel in ('', '.'):
            continue
        check(f'precache file exists {asset}', (ROOT / rel).exists())
    check('sw.js precaches photos.json', './data/photos.json' in assets)
    check(
        'sw.js precaches screenshots',
        './assets/img/screenshot-mobile.png' in assets
        and './assets/img/screenshot-desktop.png' in assets,
    )
    check(
        'sw.js waits for SKIP_WAITING message and migrates v1',
        'SKIP_WAITING' in sw
        and 'self.skipWaiting()' in sw
        and 'moh23rd-portfolio-v1' in sw,
    )
    check(
        'sw.js precache bypasses HTTP cache',
        "cache: 'reload'" in sw and 'PRECACHE_REQUESTS' in sw,
    )

    for needle in [
        'rel="manifest"',
        'property="og:image"',
        'name="twitter:image"',
        'id="explore-pill"',
        'id="update-toast"',
        'id="update-refresh"',
        'id="update-dismiss"',
        'id="work"',
        'id="contact"',
        'PULL UP OR TAP',
        'viewport-fit=cover',
    ]:
        check(f'index.html has {needle}', needle in html)

    for needle in [
        '-webkit-tap-highlight-color: transparent',
        '::selection',
        ':focus-visible',
        'html.low-fx .wash-veil',
        'scroll-margin-top',
        '.update-toast',
    ]:
        check(f'style.css has {needle}', needle in css)

    for needle in [
        'low-fx',
        'lowPowerDevice',
        'SKIP_WAITING',
        'updateViaCache',
        'PULL UP OR TAP',
        'scrollToHashTarget',
        'preloadImage',
    ]:
        check(f'main.js has {needle}', needle in js)

    node = shutil.which('node')
    if node:
        for rel in ['assets/js/main.js', 'sw.js']:
            proc = subprocess.run(
                [node, '--check', str(ROOT / rel)],
                capture_output=True,
                text=True,
            )
            check(f'node syntax {rel}', proc.returncode == 0, proc.stderr.strip()[:200])
    else:
        print('SKIP node syntax check (node not found)')

    return all(ok for _, ok, _ in RESULTS[before:])


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        # Match GitHub Pages cache headers so the precache freshness check is real.
        self.send_header('Cache-Control', 'max-age=600')
        super().end_headers()


def free_port():
    sock = socket.socket()
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
    sock.close()
    return port


def find_chrome():
    candidates = []
    if os.environ.get('CHROME_BIN'):
        candidates.append(os.environ['CHROME_BIN'])
    candidates += [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/opt/google/chrome/chrome',
    ]
    for name in ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']:
        found = shutil.which(name)
        if found:
            candidates.append(found)
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    raise RuntimeError('Chrome not found. Set CHROME_BIN to the Chrome binary.')


class CDP:
    def __init__(self, ws_url):
        self.ws_url = ws_url
        self.id = 0
        self.console = []
        self.exceptions = []

    async def __aenter__(self):
        self.ws = await websockets.connect(self.ws_url, max_size=30_000_000)
        await self.send('Runtime.enable')
        await self.send('Page.enable')
        await self.send('Log.enable')
        await self.send('Network.enable')
        return self

    async def __aexit__(self, *args):
        await self.ws.close()

    async def send(self, method, params=None, timeout=15):
        self.id += 1
        my_id = self.id
        await self.ws.send(
            json.dumps({'id': my_id, 'method': method, 'params': params or {}})
        )
        while True:
            message = json.loads(await asyncio.wait_for(self.ws.recv(), timeout))
            if message.get('id') == my_id:
                if 'error' in message:
                    raise RuntimeError(f'{method}: {message["error"]}')
                return message.get('result', {})
            event = message.get('method')
            if event == 'Runtime.exceptionThrown':
                self.exceptions.append(
                    message['params']['exceptionDetails'].get('text', '')
                )
            elif event == 'Runtime.consoleAPICalled' and message['params'].get(
                'type'
            ) in ('error', 'warning'):
                args = ' '.join(
                    str(a.get('value', a.get('description', '')))
                    for a in message['params'].get('args', [])
                )
                if 'willReadFrequently' not in args:
                    self.console.append(args)
            elif event == 'Log.entryAdded' and message['params']['entry'].get(
                'level'
            ) in ('error', 'warning'):
                text = message['params']['entry'].get('text', '')
                if 'willReadFrequently' not in text:
                    self.console.append(text)

    async def ev(self, expression, await_promise=False):
        result = await self.send(
            'Runtime.evaluate',
            {
                'expression': expression,
                'returnByValue': True,
                'awaitPromise': await_promise,
            },
        )
        if 'exceptionDetails' in result:
            raise RuntimeError('JS eval: ' + str(result['exceptionDetails'])[:500])
        return result.get('result', {}).get('value')

    async def wait_ready(self, timeout=25):
        for _ in range(int(timeout * 10)):
            await asyncio.sleep(0.1)
            try:
                if await self.ev(
                    "document.readyState === 'complete' && !!document.getElementById('explore-pill')"
                ):
                    return True
            except Exception:
                pass
        return False

    async def mouse_click(self, x, y):
        await self.send(
            'Input.dispatchMouseEvent',
            {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'none', 'buttons': 0},
        )
        await self.send(
            'Input.dispatchMouseEvent',
            {
                'type': 'mousePressed',
                'x': x,
                'y': y,
                'button': 'left',
                'buttons': 1,
                'clickCount': 1,
            },
        )
        await self.send(
            'Input.dispatchMouseEvent',
            {
                'type': 'mouseReleased',
                'x': x,
                'y': y,
                'button': 'left',
                'buttons': 0,
                'clickCount': 1,
            },
        )

    async def touch_tap(self, x, y):
        await self.send(
            'Input.dispatchTouchEvent',
            {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]},
        )
        await asyncio.sleep(0.05)
        await self.send(
            'Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}
        )

    async def touch_pull(self, x, y0, y1, steps=8):
        await self.send(
            'Input.dispatchTouchEvent',
            {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0}]},
        )
        for step in range(1, steps + 1):
            await self.send(
                'Input.dispatchTouchEvent',
                {
                    'type': 'touchMove',
                    'touchPoints': [
                        {'x': x, 'y': y0 + (y1 - y0) * step / steps}
                    ],
                },
            )
            await asyncio.sleep(0.02)
        await self.send(
            'Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}
        )


STATE = r'''(() => {
  const root = document.documentElement;
  const intro = document.getElementById('intro');
  const pill = document.getElementById('explore-pill');
  const hint = document.getElementById('intro-hint');
  const main = document.getElementById('main');
  return {
    classes: root.className,
    introDisplay: getComputedStyle(intro).display,
    introHidden: intro.hidden,
    pillText: document.getElementById('explore-label').textContent.replace(/\s+/g, ' ').trim(),
    hint: hint.textContent,
    mainInert: main.hasAttribute('inert'),
    scrollY: window.scrollY,
    hash: location.hash,
    toastHidden: document.getElementById('update-toast').hidden,
  };
})()'''


async def wait_for_sw(cdp):
    return await cdp.ev(
        '''(async () => {
          if (!('serviceWorker' in navigator)) return {supported: false};
          const reg = await navigator.serviceWorker.ready;
          for (let i = 0; i < 150 && !navigator.serviceWorker.controller; i++) {
            await new Promise(r => setTimeout(r, 100));
          }
          return {
            supported: true,
            scope: reg.scope,
            active: reg.active && reg.active.state,
            controller: !!navigator.serviceWorker.controller,
          };
        })()''',
        True,
    )


async def run_browser_checks(port, site_dir, version):
    base = f'http://127.0.0.1:{port}'
    chrome = find_chrome()
    profile = tempfile.mkdtemp(prefix='portfolio-chrome-')
    debug_port = free_port()
    proc = subprocess.Popen(
        [
            chrome,
            '--headless=new',
            '--no-sandbox',
            '--disable-gpu',
            f'--remote-debugging-port={debug_port}',
            f'--user-data-dir={profile}',
            '--noerrdialogs',
            '--no-first-run',
            '--ozone-platform=headless',
            '--ozone-override-screen-size=800,600',
            'about:blank',
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        page = None
        for _ in range(100):
            try:
                targets = json.load(
                    urllib.request.urlopen(f'http://127.0.0.1:{debug_port}/json/list')
                )
                pages = [t for t in targets if t.get('type') == 'page']
                if pages:
                    page = pages[0]
                    break
            except Exception:
                pass
            await asyncio.sleep(0.1)
        if not page:
            raise RuntimeError('Chrome did not start')

        async with CDP(page['webSocketDebuggerUrl']) as cdp:
            await cdp.send('Network.setCacheDisabled', {'cacheDisabled': False})
            await cdp.send(
                'Emulation.setEmulatedMedia',
                {
                    'features': [
                        {'name': 'prefers-reduced-motion', 'value': 'no-preference'},
                        {'name': 'prefers-color-scheme', 'value': 'light'},
                    ]
                },
            )
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 1280,
                    'height': 900,
                    'deviceScaleFactor': 1,
                    'mobile': False,
                },
            )
            await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': False})

            # Desktop: intro, manifest, screenshots, tap CSS, low-fx CSS.
            await cdp.send('Page.navigate', {'url': f'{base}/?test=desktop'})
            check('desktop page ready', await cdp.wait_ready())
            await asyncio.sleep(0.5)
            state = await cdp.ev(STATE)
            check(
                'starts on peel with visible tap hint',
                state['introDisplay'] == 'flex'
                and not state['introHidden']
                and 'intro-open' in state['classes']
                and state['pillText'] == 'Explore MOH23RD'
                and state['hint'] == 'PULL UP OR TAP',
                f"{state['pillText']} / {state['hint']}",
            )
            check(
                'page starts inert at top',
                state['mainInert'] and state['scrollY'] == 0,
                f"inert={state['mainInert']} y={state['scrollY']}",
            )

            manifest = await cdp.send('Page.getAppManifest')
            check(
                'manifest parses with no errors',
                manifest.get('url', '').endswith('/manifest.webmanifest')
                and not manifest.get('errors'),
                str(manifest.get('errors')),
            )
            install = await cdp.send('Page.getInstallabilityErrors')
            check(
                'Chrome reports no installability errors',
                not install.get('installabilityErrors'),
                str(install.get('installabilityErrors')),
            )
            shots = await cdp.ev(
                '''(async () => {
                  const m = await (await fetch('manifest.webmanifest')).json();
                  const out = {};
                  for (const s of m.screenshots || []) {
                    const r = await fetch(s.src);
                    const bmp = await createImageBitmap(await r.blob());
                    out[s.src] = { status: r.status, w: bmp.width, h: bmp.height, sizes: s.sizes, form: s.form_factor };
                  }
                  return out;
                })()''',
                True,
            )
            shots_ok = len(shots) == 2
            for info in shots.values():
                want = info['sizes'].split('x')
                if (
                    info['status'] != 200
                    or info['w'] != int(want[0])
                    or info['h'] != int(want[1])
                ):
                    shots_ok = False
            check('manifest screenshots load at stated sizes', shots_ok, json.dumps(shots))

            css = await cdp.ev(
                '''(() => {
                  const html = getComputedStyle(document.documentElement);
                  const btn = getComputedStyle(document.getElementById('explore-pill'));
                  const link = getComputedStyle(document.querySelector('.project'));
                  const sel = getComputedStyle(document.documentElement, '::selection');
                  return {
                    htmlTap: html.webkitTapHighlightColor,
                    btnTap: btn.webkitTapHighlightColor,
                    linkTap: link.webkitTapHighlightColor,
                    btnAppearance: btn.appearance || btn.webkitAppearance,
                    selBg: sel.backgroundColor,
                    selColor: sel.color,
                  };
                })()'''
            )
            check(
                'tap highlight is transparent and selection is marker yellow',
                css['htmlTap'] == 'rgba(0, 0, 0, 0)'
                and css['btnTap'] == 'rgba(0, 0, 0, 0)'
                and css['linkTap'] == 'rgba(0, 0, 0, 0)'
                and css['btnAppearance'] == 'none'
                and css['selBg'] == 'rgb(240, 226, 76)'
                and css['selColor'] == 'rgb(0, 0, 0)',
                str(css),
            )
            lowfx = await cdp.ev(
                '''(() => {
                  const root = document.documentElement;
                  const veil = document.getElementById('wash-veil');
                  root.classList.add('low-fx');
                  const off = getComputedStyle(veil).backdropFilter || getComputedStyle(veil).webkitBackdropFilter;
                  root.classList.remove('low-fx');
                  const on = getComputedStyle(veil).backdropFilter || getComputedStyle(veil).webkitBackdropFilter;
                  return { off, on };
                })()'''
            )
            check(
                'low-fx class removes blur, normal keeps 8px blur',
                lowfx['off'] == 'none' and 'blur(8px)' in (lowfx['on'] or ''),
                str(lowfx),
            )

            # Tap/click the pill to open.
            rect = await cdp.ev(
                "(() => { const r = document.getElementById('explore-pill').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.mouse_click(rect['x'], rect['y'])
            await asyncio.sleep(1.2)
            state = await cdp.ev(STATE)
            check(
                'clicking the pill opens the site',
                'is-open' in state['classes']
                and state['introHidden']
                and state['scrollY'] == 0,
                f"{state['classes']} hidden={state['introHidden']} y={state['scrollY']}",
            )

            # Back during a smooth scroll returns the peel to the top.
            await cdp.ev('window.scrollTo(0, 700); true')
            await asyncio.sleep(0.12)
            before = await cdp.ev('window.scrollY')
            back_rect = await cdp.ev(
                "(() => { const r = document.getElementById('back-button').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.mouse_click(back_rect['x'], back_rect['y'])
            await asyncio.sleep(0.02)
            y20 = await cdp.ev('window.scrollY')
            await asyncio.sleep(0.08)
            y100 = await cdp.ev('window.scrollY')
            await asyncio.sleep(0.2)
            y300 = await cdp.ev('window.scrollY')
            state = await cdp.ev(STATE)
            check(
                'back during smooth scroll returns peel to top',
                before > 0
                and y20 == 0
                and y100 == 0
                and y300 == 0
                and 'intro-open' in state['classes']
                and state['hint'] == 'PULL UP OR TAP',
                f'before={before} y20={y20} y100={y100} y300={y300}',
            )

            # Shortcut hash opens the matching section after the peel.
            await cdp.send('Page.navigate', {'url': f'{base}/?test=shortcut#work'})
            check('shortcut page ready', await cdp.wait_ready())
            await asyncio.sleep(0.4)
            await cdp.ev("document.getElementById('explore-pill').click(); true")
            await asyncio.sleep(1.1)
            shortcut = await cdp.ev(
                '''(() => {
                  const work = document.getElementById('work');
                  const r = work.getBoundingClientRect();
                  return { hash: location.hash, y: window.scrollY, top: r.top, open: document.documentElement.classList.contains('is-open') };
                })()'''
            )
            check(
                'shortcut #work scrolls to selected work after opening',
                shortcut['open']
                and shortcut['hash'] == '#work'
                and shortcut['y'] > 100
                and -20 <= shortcut['top'] <= 220,
                str(shortcut),
            )
            await cdp.ev("document.getElementById('back-button').click(); true")
            await asyncio.sleep(0.3)
            state = await cdp.ev(STATE)
            check(
                'back clears shortcut hash and returns to top',
                state['scrollY'] == 0
                and state['hash'] == ''
                and 'intro-open' in state['classes'],
                f"y={state['scrollY']} hash={state['hash']}",
            )

            # Service worker, cache and offline reload.
            await cdp.send('Page.navigate', {'url': f'{base}/?test=offline'})
            check('offline test page ready', await cdp.wait_ready())
            sw = await wait_for_sw(cdp)
            check(
                'service worker active and controls page',
                sw.get('supported')
                and sw.get('active') == 'activated'
                and sw.get('controller'),
                str(sw),
            )
            check(
                'service worker scope is site root',
                str(sw.get('scope', '')).endswith('/'),
                str(sw.get('scope')),
            )
            cache_name = f'moh23rd-portfolio-{version}'
            cache = await cdp.ev(
                '''(async () => {
                  const names = await caches.keys();
                  const out = {};
                  for (const n of names) {
                    const c = await caches.open(n);
                    out[n] = (await c.keys()).map(r => new URL(r.url).pathname);
                  }
                  return out;
                })()''',
                True,
            )
            core = cache.get(cache_name, [])
            check(
                'precache has app shell, screenshots, photos.json, portraits and fonts',
                all(
                    any(p.endswith(x) for p in core)
                    for x in [
                        '/index.html',
                        '/assets/css/style.css',
                        '/assets/js/main.js',
                        '/manifest.webmanifest',
                        '/data/photos.json',
                        '/assets/img/screenshot-mobile.png',
                        '/assets/img/screenshot-desktop.png',
                        '/assets/portraits/shot-1.jpg',
                    ]
                )
                and sum(p.endswith('.jpg') for p in core) >= 6
                and sum(p.endswith('.ttf') for p in core) == 3,
                f'{len(core)} entries',
            )

            await cdp.send('Page.reload', {'ignoreCache': False})
            await cdp.wait_ready()
            await asyncio.sleep(0.4)
            check(
                'page controlled after reload',
                await cdp.ev('!!navigator.serviceWorker.controller'),
            )
            await cdp.send(
                'Network.emulateNetworkConditions',
                {
                    'offline': True,
                    'latency': 0,
                    'downloadThroughput': 0,
                    'uploadThroughput': 0,
                },
            )
            await cdp.send('Page.reload', {'ignoreCache': False})
            ready_offline = await cdp.wait_ready()
            await asyncio.sleep(0.5)
            off = await cdp.ev(
                r'''(async () => {
                  const pill = document.getElementById('explore-pill');
                  const img = document.querySelector('.portrait-photo');
                  let photos = 'ERR';
                  try {
                    const r = await fetch('data/photos.json');
                    const j = await r.json();
                    photos = Array.isArray(j) ? j.length : (j.photos || []).length;
                  } catch (e) {}
                  return {
                    ready: document.readyState,
                    title: document.title,
                    pillDisplay: getComputedStyle(document.getElementById('intro')).display,
                    pillText: document.getElementById('explore-label').textContent.replace(/\s+/g, ' ').trim(),
                    cssLoaded: getComputedStyle(pill).borderRadius === '999px',
                    jsRan: document.documentElement.classList.contains('js') && document.getElementById('main').hasAttribute('inert'),
                    fontLoaded: document.fonts.check('16px "Plus Jakarta Sans"'),
                    photoLoaded: !!img && img.complete && img.naturalWidth > 0,
                    photos,
                    controller: !!navigator.serviceWorker.controller,
                  };
                })()''',
                True,
            )
            check(
                'offline reload loads cached page, styles, JS and intro',
                ready_offline
                and off['ready'] == 'complete'
                and off['title'] == 'Moh23rd — Portfolio'
                and off['cssLoaded']
                and off['jsRan']
                and off['pillDisplay'] == 'flex'
                and off['pillText'] == 'Explore MOH23RD',
                str(off),
            )
            check(
                'offline fonts, local photo and cached photo list load',
                off['fontLoaded'] and off['photoLoaded'] and off['photos'] > 0,
                f"font={off['fontLoaded']} photo={off['photoLoaded']} photos={off['photos']}",
            )
            await cdp.ev("document.getElementById('explore-pill').click(); true")
            await asyncio.sleep(0.3)
            check(
                'offline peel opens',
                await cdp.ev("document.documentElement.classList.contains('is-open')"),
            )
            await cdp.send(
                'Network.emulateNetworkConditions',
                {
                    'offline': False,
                    'latency': 0,
                    'downloadThroughput': -1,
                    'uploadThroughput': -1,
                },
            )

            # Mobile emulation: iPhone user agent, no vibration, touch tap + pull.
            script_id = await cdp.send(
                'Page.addScriptToEvaluateOnNewDocument',
                {
                    'source': '''(() => {
                      try {
                        Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
                      } catch (e) {
                        try { delete Navigator.prototype.vibrate; } catch (e2) {}
                      }
                    })();'''
                },
            )
            await cdp.send(
                'Emulation.setUserAgentOverride',
                {
                    'userAgent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
                },
            )
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 390,
                    'height': 844,
                    'deviceScaleFactor': 1,
                    'mobile': True,
                    'screenWidth': 390,
                    'screenHeight': 844,
                },
            )
            await cdp.send(
                'Emulation.setTouchEmulationEnabled',
                {'enabled': True, 'maxTouchPoints': 1},
            )
            try:
                await cdp.send(
                    'Emulation.setEmulatedMedia',
                    {
                        'features': [
                            {'name': 'prefers-reduced-motion', 'value': 'no-preference'},
                            {'name': 'prefers-color-scheme', 'value': 'light'},
                            {'name': 'display-mode', 'value': 'standalone'},
                        ]
                    },
                )
            except Exception:
                await cdp.send(
                    'Emulation.setEmulatedMedia',
                    {
                        'features': [
                            {'name': 'prefers-reduced-motion', 'value': 'no-preference'},
                            {'name': 'prefers-color-scheme', 'value': 'light'},
                        ]
                    },
                )
            await cdp.send('Page.navigate', {'url': f'{base}/?test=mobile'})
            check('mobile page ready', await cdp.wait_ready())
            await asyncio.sleep(0.5)
            mobile = await cdp.ev(
                '''(() => ({
                  hint: document.getElementById('intro-hint').textContent,
                  vibrate: typeof navigator.vibrate,
                  viewport: document.querySelector('meta[name="viewport"]').content,
                  standalone: matchMedia('(display-mode: standalone)').matches,
                  safeTop: getComputedStyle(document.getElementById('intro')).paddingTop,
                }))()'''
            )
            check(
                'mobile hint + viewport-fit + no vibration API',
                mobile['hint'] == 'PULL UP OR TAP'
                and 'viewport-fit=cover' in mobile['viewport']
                and mobile['vibrate'] == 'undefined',
                str(mobile),
            )
            await cdp.send(
                'Emulation.setSafeAreaInsetsOverride',
                {'insets': {'top': 47, 'bottom': 34, 'left': 0, 'right': 0}},
            )
            await asyncio.sleep(0.1)
            safe = await cdp.ev(
                '''(() => ({
                  introTop: getComputedStyle(document.getElementById('intro')).paddingTop,
                  pageTop: getComputedStyle(document.getElementById('main')).paddingTop,
                  topBarH: getComputedStyle(document.getElementById('top-bar')).height,
                  toastBottom: getComputedStyle(document.getElementById('update-toast')).bottom,
                }))()'''
            )
            check(
                'notch and home-bar safe areas add padding',
                safe['introTop'] == '71px'
                and safe['pageTop'] == '121px'
                and safe['topBarH'] == '151px'
                and safe['toastBottom'] == '50px',
                str(safe),
            )
            await cdp.send(
                'Emulation.setSafeAreaInsetsOverride',
                {'insets': {'top': 0, 'bottom': 0, 'left': 0, 'right': 0}},
            )
            pill_rect = await cdp.ev(
                "(() => { const r = document.getElementById('explore-pill').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.touch_tap(pill_rect['x'], pill_rect['y'])
            await asyncio.sleep(1.2)
            state = await cdp.ev(STATE)
            check(
                'touch tap opens the site',
                'is-open' in state['classes'] and state['introHidden'],
                f"{state['classes']} hidden={state['introHidden']}",
            )
            back_rect = await cdp.ev(
                "(() => { const r = document.getElementById('back-button').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.touch_tap(back_rect['x'], back_rect['y'])
            await asyncio.sleep(0.3)
            state = await cdp.ev(STATE)
            check(
                'touch tap back returns to peel',
                'intro-open' in state['classes'] and state['scrollY'] == 0,
                f"{state['classes']} y={state['scrollY']}",
            )
            await cdp.touch_pull(195, 760, 620)
            await asyncio.sleep(0.4)
            state = await cdp.ev(STATE)
            check(
                'touch pull opens the site without vibration errors',
                'is-open' in state['classes'],
                state['classes'],
            )
            await cdp.send(
                'Page.removeScriptToEvaluateOnNewDocument', {'identifier': script_id['identifier']}
            )

            # Slow phone: CPU throttle should turn off blur during the wash.
            await cdp.send('Emulation.setUserAgentOverride', {'userAgent': ''})
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 390,
                    'height': 844,
                    'deviceScaleFactor': 1,
                    'mobile': True,
                    'screenWidth': 390,
                    'screenHeight': 844,
                },
            )
            await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': False})
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 20})
            await cdp.send('Page.navigate', {'url': f'{base}/?test=slow'})
            check('slow-phone page ready', await cdp.wait_ready(30))
            await asyncio.sleep(0.5)
            await cdp.ev("document.getElementById('explore-pill').click(); true")
            await asyncio.sleep(1.6)
            slow = await cdp.ev(
                '''(() => {
                  const root = document.documentElement;
                  const veil = document.getElementById('wash-veil');
                  return {
                    lowFx: root.classList.contains('low-fx'),
                    blur: getComputedStyle(veil).backdropFilter || getComputedStyle(veil).webkitBackdropFilter,
                  };
                })()'''
            )
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
            check(
                'slow frames add low-fx and remove blur',
                slow['lowFx'] and slow['blur'] == 'none',
                str(slow),
            )

            # Update notice: change sw.js in the temp copy, update, refresh.
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 1280,
                    'height': 900,
                    'deviceScaleFactor': 1,
                    'mobile': False,
                },
            )
            await cdp.send('Page.navigate', {'url': f'{base}/?test=update'})
            check('update test page ready', await cdp.wait_ready())
            sw = await wait_for_sw(cdp)
            check('update test page controlled', sw.get('controller'), str(sw))
            await asyncio.sleep(0.4)
            new_version = f'{version}-test'
            sw_path = Path(site_dir) / 'sw.js'
            sw_text = sw_path.read_text()
            sw_path.write_text(
                re.sub(
                    r"const CACHE_VERSION = '[^']+';",
                    f"const CACHE_VERSION = '{new_version}';",
                    sw_text,
                    count=1,
                )
            )
            js_path = Path(site_dir) / 'assets/js/main.js'
            js_path.write_text(js_path.read_text() + '\n/* update-test-marker */\n')
            await cdp.ev(
                'navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true)',
                True,
            )
            toast = {'hidden': True}
            for _ in range(120):
                await asyncio.sleep(0.1)
                try:
                    toast = await cdp.ev(
                        "(() => { const t = document.getElementById('update-toast'); return { hidden: t.hidden, text: t.textContent.replace(/\\s+/g, ' ').trim() }; })()"
                    )
                    if not toast['hidden']:
                        break
                except Exception:
                    pass
            check(
                'new service worker shows update notice',
                not toast['hidden']
                and 'New version ready.' in toast.get('text', '')
                and 'Refresh' in toast.get('text', ''),
                str(toast),
            )
            await cdp.ev("document.getElementById('update-refresh').click(); true")
            updated = False
            for _ in range(120):
                await asyncio.sleep(0.1)
                try:
                    keys = await cdp.ev('caches.keys()', True)
                    ready = await cdp.ev(
                        "document.readyState === 'complete' && document.documentElement.classList.contains('js')"
                    )
                    if (
                        f'moh23rd-portfolio-{new_version}' in keys
                        and f'moh23rd-portfolio-{version}' not in keys
                        and ready
                    ):
                        updated = True
                        break
                except Exception:
                    pass
            check(
                'refresh activates new worker and removes old cache',
                updated,
                str(keys if 'keys' in locals() else ''),
            )
            fresh_js = False
            try:
                fresh_js = await cdp.ev(
                    f"caches.open('moh23rd-portfolio-{new_version}').then(c => c.match('assets/js/main.js')).then(r => r.text()).then(t => t.includes('update-test-marker'))",
                    True,
                )
            except Exception:
                pass
            check('new worker precaches fresh files past HTTP cache', fresh_js)
            toast_hidden = await cdp.ev("document.getElementById('update-toast').hidden")
            check('update notice hides after refresh', toast_hidden)

            errors = [
                e
                for e in cdp.console + cdp.exceptions
                if 'ERR_INTERNET_DISCONNECTED' not in e
                and 'willReadFrequently' not in e
            ]
            check('no unexpected console errors', not errors, str(errors))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(profile, ignore_errors=True)


async def main():
    if not run_static_checks():
        print(
            f"RESULT pass={sum(1 for _, ok, _ in RESULTS if ok)} "
            f"fail={sum(1 for _, ok, _ in RESULTS if not ok)}"
        )
        return 1

    version_match = re.search(
        r"const CACHE_VERSION = '([^']+)';", (ROOT / 'sw.js').read_text()
    )
    version = version_match.group(1)

    site_dir = tempfile.mkdtemp(prefix='portfolio-site-')
    shutil.copytree(
        ROOT,
        site_dir,
        dirs_exist_ok=True,
        ignore=shutil.ignore_patterns('.git', 'tests', '.github'),
    )
    handler = partial(QuietHandler, directory=site_dir)
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        await run_browser_checks(port, site_dir, version)
    finally:
        server.shutdown()
        server.server_close()
        shutil.rmtree(site_dir, ignore_errors=True)

    passed = sum(1 for _, ok, _ in RESULTS if ok)
    failed = sum(1 for _, ok, _ in RESULTS if not ok)
    print(f'RESULT pass={passed} fail={failed}')
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
