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
import zlib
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


def png_pixels(path):
    """Decode an 8-bit RGB/RGBA PNG into rows of (r, g, b) tuples."""
    data = path.read_bytes()
    pos = 8
    idat = b''
    width = height = color = 0
    while pos + 8 <= len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b'IHDR':
            width, height, depth, color, _, _, interlace = struct.unpack('>IIBBBBB', chunk)
            if depth != 8 or color not in (2, 6) or interlace != 0:
                raise ValueError('unsupported PNG format')
        elif kind == b'IDAT':
            idat += chunk
        elif kind == b'IEND':
            break
    bpp = 4 if color == 6 else 3
    raw = zlib.decompress(idat)
    stride = width * bpp
    rows = []
    prev = bytearray(stride)
    pos = 0
    for _ in range(height):
        ft = raw[pos]
        pos += 1
        row = bytearray(raw[pos:pos + stride])
        pos += stride
        for x in range(stride):
            a = row[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if ft == 1:
                row[x] = (row[x] + a) & 255
            elif ft == 2:
                row[x] = (row[x] + b) & 255
            elif ft == 3:
                row[x] = (row[x] + ((a + b) // 2)) & 255
            elif ft == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                pr = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                row[x] = (row[x] + pr) & 255
        rows.append(tuple(tuple(row[i * bpp:i * bpp + 3]) for i in range(width)))
        prev = row
    return rows


def icon_design_ok(path, maskable=False):
    rows = png_pixels(path)
    size = len(rows)
    yellow = (240, 226, 76)
    corners = [rows[0][0], rows[0][-1], rows[-1][0], rows[-1][-1]]
    dark = []
    for y, row in enumerate(rows):
        for x, (r, g, b) in enumerate(row):
            if r < 80 and g < 80 and b < 80:
                dark.append((x, y))
    if not dark or any(abs(c[0] - yellow[0]) + abs(c[1] - yellow[1]) + abs(c[2] - yellow[2]) > 6 for c in corners):
        return False, 'corners or dark pixels'
    ratio = len(dark) / (size * size)
    xs = [p[0] for p in dark]
    ys = [p[1] for p in dark]
    w, h = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
    if not (0.05 < ratio < 0.5 and 0.35 < w / size < 0.8 and 0.35 < h / size < 0.8):
        return False, f'ratio={ratio:.3f} w={w} h={h}'
    if maskable:
        cx = cy = (size - 1) / 2
        far = max(((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 for x, y in dark)
        if far > size * 0.4:
            return False, f'outside safe circle {far:.1f} > {size * 0.4:.1f}'
    return True, f'ratio={ratio:.3f} w={w} h={h}'


TOY_MESSAGES = {
    'intro-toy--soccer': 'I love soccer.',
    'intro-toy--goal': 'I love scoring goals.',
    'intro-toy--camera': 'I love taking photographs and dealing with apps that have anything to do with videography and photography.',
    'intro-toy--headphone': 'I love listening to podcasts and music.',
    'intro-toy--books': 'I love The Mortal Instruments series by Cassandra Clare.',
    'intro-toy--laptop': 'I love coding.',
    'intro-toy--game': 'I love this game: Wuthering Waves (WUWA).',
}


def rects_overlap(a, b):
    return not (
        a['x'] + a['w'] <= b['x']
        or b['x'] + b['w'] <= a['x']
        or a['y'] + a['h'] <= b['y']
        or b['y'] + b['h'] <= a['y']
    )


def toy_scatter_stats(state):
    shown = [t for t in state['toys'] if t['shown']]
    centers = [(t['x'] + t['w'] / 2, t['y'] + t['h'] / 2) for t in shown]
    same_x = sum(
        1
        for i, a in enumerate(centers)
        for b in centers[i + 1 :]
        if abs(a[0] - b[0]) < 8
    )
    same_y = sum(
        1
        for i, a in enumerate(centers)
        for b in centers[i + 1 :]
        if abs(a[1] - b[1]) < 8
    )
    pairs_ok = all(
        not rects_overlap(a, b)
        for i, a in enumerate(shown)
        for b in shown[i + 1 :]
    )
    return shown, centers, same_x, same_y, pairs_ok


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

    for rel, maskable in [
        ('assets/img/icon-192.png', False),
        ('assets/img/icon-512.png', False),
        ('assets/img/icon-maskable-192.png', True),
        ('assets/img/icon-maskable-512.png', True),
        ('assets/img/apple-touch-icon.png', False),
    ]:
        ok, detail = icon_design_ok(ROOT / rel, maskable)
        check(f"{rel} is yellow with a centred slanted M", ok, detail)
    favicon = (ROOT / 'assets/img/favicon.svg').read_text()
    check(
        'favicon.svg uses marker yellow and the slanted M',
        '#F0E24C' in favicon and 'data:image/png;base64,' in favicon,
    )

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

    toy_block = re.search(
        r'<div class="intro-toys"[^>]*>(.*?)</div>', html, re.S
    )
    toy_srcs = re.findall(r'src="(assets/toys/[^"]+)"', toy_block.group(1) if toy_block else '')
    toy_tag = toy_block.group(0).split('>', 1)[0] if toy_block else ''
    toy_buttons = re.findall(
        r'<button class="(intro-toy intro-toy--[^"]+)" type="button"[^>]*data-message="([^"]+)"',
        toy_block.group(1) if toy_block else '',
    )
    check(
        'intro has 7 tappable toys with their messages',
        bool(toy_block)
        and 'aria-hidden' not in toy_tag
        and len(toy_srcs) == 7
        and len(set(toy_srcs)) == 7
        and len(toy_buttons) == 7
        and dict((cls.split()[-1], msg) for cls, msg in toy_buttons) == TOY_MESSAGES,
        str(toy_buttons),
    )
    check(
        'intro has one live message bubble',
        html.count('id="intro-toy-bubble"') == 1
        and 'class="intro-toy-bubble"' in html
        and 'role="status"' in html
        and 'aria-live="polite"' in html,
    )
    check(
        'intro toy assets exist and are precached',
        all((ROOT / src).exists() for src in toy_srcs)
        and all(f'./{src}' in assets for src in toy_srcs),
    )
    bubble_css = re.search(r'\.intro-toy-bubble \{(.*?)\n\}', css, re.S)
    caveat_face = re.search(r"@font-face \{\s*font-family: 'Caveat';.*?\}", css, re.S)
    caveat_path = ROOT / 'assets/fonts/Caveat-latin.woff2'
    caveat_license = ROOT / 'assets/fonts/CAVEAT-LICENSE.txt'
    check(
        'bubble text uses the Caveat handwriting font',
        bool(bubble_css)
        and 'font-family: var(--font-hand)' in bubble_css.group(1)
        and '--font-hand: \'Caveat\'' in css
        and bool(caveat_face)
        and "format('woff2')" in caveat_face.group(0)
        and 'font-weight: 400 700' in caveat_face.group(0),
        bubble_css.group(1)[:200] if bubble_css else '',
    )
    check(
        'Caveat font is local, preloaded and precached',
        caveat_path.exists()
        and caveat_path.stat().st_size > 10000
        and caveat_license.exists()
        and 'SIL Open Font License' in caveat_license.read_text()
        and 'Copyright 2014 The Caveat Project Authors' in caveat_license.read_text()
        and './assets/fonts/Caveat-latin.woff2' in assets
        and 'rel="preload" href="assets/fonts/Caveat-latin.woff2" as="font" type="font/woff2"' in html,
    )
    toy_license = ROOT / 'assets/toys/LICENSE.txt'
    check(
        'intro toy license is included (MIT, Microsoft)',
        toy_license.exists()
        and 'MIT License' in toy_license.read_text()
        and 'Microsoft Corporation' in toy_license.read_text(),
    )

    for needle in [
        'rel="manifest"',
        'property="og:image"',
        'name="twitter:image"',
        'id="explore-pill"',
        'id="intro-toy-bubble"',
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
        '.intro-toys',
        '.intro-toy',
        '.intro-toy-bubble',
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
        'stepIntroToys',
        'startIntroToys',
        'stopIntroToys',
        'layoutIntroToys',
        'showToyBubble',
        'mobileScatterCenters',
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


TOYS_STATE = r'''(() => {
  const layer = document.getElementById('intro-toys');
  const center = document.querySelector('.intro-center');
  const hint = document.getElementById('intro-hint').getBoundingClientRect();
  const pill = document.getElementById('explore-pill').getBoundingClientRect();
  const bubbleEl = document.getElementById('intro-toy-bubble');
  const bubbleRect = bubbleEl && !bubbleEl.hidden ? bubbleEl.getBoundingClientRect() : null;
  const toys = [...document.querySelectorAll('.intro-toy')].map((el) => {
    const r = el.getBoundingClientRect();
    const img = el.querySelector('img');
    return {
      cls: el.className,
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      transform: el.style.transform,
      loaded: !!(img && img.complete && img.naturalWidth === 256),
      shown: getComputedStyle(el).display !== 'none' && r.width > 0,
      pe: getComputedStyle(el).pointerEvents,
      msg: el.dataset.message || '',
      speaking: el.classList.contains('is-speaking'),
    };
  });
  return {
    vw: window.innerWidth,
    vh: window.innerHeight,
    pill: {x: pill.left, y: pill.top, w: pill.width, h: pill.height},
    hint: {x: hint.left, y: hint.top, w: hint.width, h: hint.height},
    bubble: bubbleRect
      ? {
          x: bubbleRect.left,
          y: bubbleRect.top,
          w: bubbleRect.width,
          h: bubbleRect.height,
          text: bubbleEl.textContent,
          pe: getComputedStyle(bubbleEl).pointerEvents,
          font: getComputedStyle(bubbleEl).fontFamily,
          fontReady: document.fonts.check('600 20px "Caveat"'),
          anim: getComputedStyle(bubbleEl).animationName,
          cls: bubbleEl.className,
        }
      : null,
    centerZ: getComputedStyle(center).zIndex,
    layer: {
      display: getComputedStyle(layer).display,
      opacity: getComputedStyle(layer).opacity,
      z: getComputedStyle(layer).zIndex,
      pe: getComputedStyle(layer).pointerEvents,
      ready: layer.classList.contains('is-ready'),
    },
    toys,
  };
})()'''


async def check_toy_taps(cdp, label, touch=False, expected_count=7, max_gap=None):
    initial = await cdp.ev(TOYS_STATE)
    shown = [t for t in initial['toys'] if t['shown']]
    failures = []
    gaps = []
    for idx, toy in enumerate(initial['toys']):
        if not toy['shown']:
            continue
        cur_state = await cdp.ev(TOYS_STATE)
        cur = cur_state['toys'][idx]
        cx = cur['x'] + cur['w'] / 2
        cy = cur['y'] + cur['h'] / 2
        if touch:
            await cdp.touch_tap(cx, cy)
        else:
            await cdp.mouse_click(cx, cy)
        await asyncio.sleep(0.3)
        after = await cdp.ev(TOYS_STATE)
        bubble = after['bubble']
        active = after['toys'][idx]
        key = next((k for k in TOY_MESSAGES if k in toy['cls']), '')
        message = TOY_MESSAGES.get(key, '')
        gap = bubble['y'] - (active['y'] + active['h']) if bubble else None
        other_toys = [
            t
            for i, t in enumerate(after['toys'])
            if i != idx and t['shown']
        ]
        active_cx = active['x'] + active['w'] / 2
        ok = (
            bubble is not None
            and bubble['text'] == message
            and active['speaking']
            and bubble['pe'] == 'none'
            and 'Caveat' in (bubble['font'] or '')
            and bubble['fontReady']
            and 'intro-toy-bubble-in' in (bubble['anim'] or '')
            and 'is-above' not in (bubble['cls'] or '')
            and gap >= 3
            and (max_gap is None or gap <= max_gap)
            and active_cx >= bubble['x'] + 15
            and active_cx <= bubble['x'] + bubble['w'] - 15
            and bubble['x'] >= -0.5
            and bubble['y'] >= -0.5
            and bubble['x'] + bubble['w'] <= after['vw'] + 0.5
            and bubble['y'] + bubble['h'] <= after['vh'] + 0.5
            and not rects_overlap(bubble, after['pill'])
            and not rects_overlap(bubble, after['hint'])
            and not any(rects_overlap(bubble, t) for t in other_toys)
        )
        if not ok:
            failures.append(
                f"{toy['cls'].split('--')[-1]} bubble={bubble} gap={gap} speaking={active['speaking']}"
            )
        if gap is not None:
            gaps.append(round(gap, 1))
    check(
        f'{label} tapping all {expected_count} toys shows each message bubble under its icon',
        not failures and len(shown) == expected_count,
        '; '.join(failures) if failures else f'gaps={gaps}',
    )


async def wait_intro_hidden(cdp, timeout=3.0):
    state = await cdp.ev(STATE)
    for _ in range(int(timeout * 10)):
        if state['introHidden']:
            break
        await asyncio.sleep(0.1)
        state = await cdp.ev(STATE)
    return state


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
    chrome_log = Path(profile) / 'chrome.log'
    log_handle = open(chrome_log, 'wb')
    debug_port = free_port()
    proc = subprocess.Popen(
        [
            chrome,
            '--headless=new',
            '--no-sandbox',
            '--disable-gpu',
            '--disable-dev-shm-usage',
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-sync',
            '--metrics-recording-only',
            '--mute-audio',
            '--no-default-browser-check',
            f'--remote-debugging-port={debug_port}',
            f'--user-data-dir={profile}',
            '--noerrdialogs',
            '--no-first-run',
            '--ozone-platform=headless',
            '--ozone-override-screen-size=800,600',
            'about:blank',
        ],
        stdout=log_handle,
        stderr=subprocess.STDOUT,
    )
    try:
        page = None
        deadline = time.time() + 30
        while time.time() < deadline and proc.poll() is None:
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
            log_handle.flush()
            log_tail = chrome_log.read_text(errors='replace')[-2000:]
            raise RuntimeError(
                f'Chrome did not start (exit={proc.poll()}): {log_tail}'
            )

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

            # Intro physics toys: load, float, stay behind the pill, react to pointer.
            toys_a = await cdp.ev(TOYS_STATE)
            await asyncio.sleep(0.65)
            toys_b = await cdp.ev(TOYS_STATE)
            shown = [t for t in toys_a['toys'] if t['shown']]
            moved = [abs(t2['x'] - t1['x']) + abs(t2['y'] - t1['y']) for t1, t2 in zip(toys_a['toys'], toys_b['toys'])]
            transforms_changed = sum(
                t1['transform'] != t2['transform']
                for t1, t2 in zip(toys_a['toys'], toys_b['toys'])
            )
            check(
                'intro loads all 7 3D toys',
                len(shown) == 7 and all(t['loaded'] for t in shown),
                f"shown={len(shown)} loaded={sum(t['loaded'] for t in shown)}",
            )
            check(
                'intro toys sit behind the pill and accept pointer events',
                toys_a['centerZ'] == '1'
                and toys_a['layer']['z'] == '0'
                and toys_a['layer']['pe'] == 'none'
                and toys_a['layer']['ready']
                and toys_b['layer']['opacity'] == '1'
                and all(t['pe'] == 'auto' for t in shown),
                str(toys_b['layer']),
            )
            check(
                'intro toys stay inside the screen and clear of the pill and hint',
                all(
                    0 <= t['x']
                    and t['x'] + t['w'] <= toys_a['vw'] + 0.5
                    and 0 <= t['y']
                    and t['y'] + t['h'] <= toys_a['vh'] + 0.5
                    and not rects_overlap(t, toys_a['pill'])
                    and not rects_overlap(t, toys_a['hint'])
                    for t in shown
                ),
                str([(round(t['x']), round(t['y'])) for t in shown]),
            )
            check(
                'intro toys float with physics over time',
                transforms_changed >= 6 and max(moved) > 1.0,
                f"changed={transforms_changed} max={max(moved):.2f}",
            )
            check(
                'intro toys do not move the pill at rest',
                all(abs(toys_a['pill'][k] - toys_b['pill'][k]) < 0.01 for k in 'xywh'),
                f"{toys_a['pill']} vs {toys_b['pill']}",
            )
            target = min(shown, key=lambda t: t['y'])
            tx = target['x'] + target['w'] / 2
            ty = target['y'] + target['h'] / 2
            await cdp.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': tx, 'y': ty})
            await cdp.send(
                'Input.dispatchMouseEvent',
                {
                    'type': 'mousePressed',
                    'x': tx,
                    'y': ty,
                    'button': 'left',
                    'buttons': 1,
                    'clickCount': 1,
                },
            )
            await asyncio.sleep(0.35)
            pushed = await cdp.ev(TOYS_STATE)
            await cdp.send(
                'Input.dispatchMouseEvent',
                {
                    'type': 'mouseReleased',
                    'x': tx,
                    'y': ty,
                    'button': 'left',
                    'buttons': 0,
                    'clickCount': 1,
                },
            )
            moved_idx = toys_a['toys'].index(target)
            push_dx = pushed['toys'][moved_idx]['x'] - target['x']
            push_dy = pushed['toys'][moved_idx]['y'] - target['y']
            check(
                'pressing near intro toys pushes them',
                push_dx * push_dx + push_dy * push_dy > 4,
                f'dx={push_dx:.1f} dy={push_dy:.1f}',
            )
            await check_toy_taps(cdp, 'desktop')

            # Tap/click the pill to open.
            rect = await cdp.ev(
                "(() => { const r = document.getElementById('explore-pill').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.mouse_click(rect['x'], rect['y'])
            state = await wait_intro_hidden(cdp)
            opened_toys = await cdp.ev(TOYS_STATE)
            check(
                'clicking the pill opens the site and hides the toy bubble',
                'is-open' in state['classes']
                and state['introHidden']
                and state['scrollY'] == 0
                and opened_toys['bubble'] is None,
                f"{state['classes']} hidden={state['introHidden']} y={state['scrollY']} bubble={opened_toys['bubble']}",
            )

            # Back during a smooth scroll returns the peel to the top.
            await cdp.ev('window.scrollTo(0, 700); true')
            before = 0
            for _ in range(40):
                await asyncio.sleep(0.02)
                before = await cdp.ev('window.scrollY')
                if before > 0:
                    break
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
            shortcut = {}
            for _ in range(40):
                await asyncio.sleep(0.1)
                shortcut = await cdp.ev(
                    '''(() => {
                      const work = document.getElementById('work');
                      const r = work.getBoundingClientRect();
                      return { hash: location.hash, y: window.scrollY, top: r.top, open: document.documentElement.classList.contains('is-open') };
                    })()'''
                )
                if (
                    shortcut.get('open')
                    and shortcut.get('y', 0) > 100
                    and 104 <= shortcut.get('top', 9999) <= 132
                ):
                    break
            check(
                'shortcut #work scrolls to selected work below the top bar',
                shortcut['open']
                and shortcut['hash'] == '#work'
                and shortcut['y'] > 100
                and 104 <= shortcut['top'] <= 132,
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
                'precache has app shell, screenshots, toys, photos.json, portraits and fonts',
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
                and sum('/assets/toys/' in p for p in core) == 7
                and sum(p.endswith('.jpg') for p in core) >= 6
                and sum(p.endswith('.ttf') for p in core) == 3
                and any(p.endswith('/assets/fonts/Caveat-latin.woff2') for p in core),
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
                    handFontLoaded: await document.fonts.load('600 20px "Caveat"').then(() => document.fonts.check('600 20px "Caveat"')),
                    photoLoaded: !!img && img.complete && img.naturalWidth > 0,
                    toysLoaded: [...document.querySelectorAll('.intro-toy img')].filter(el => el.complete && el.naturalWidth === 256).length,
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
                off['fontLoaded'] and off['handFontLoaded'] and off['photoLoaded'] and off['photos'] > 0,
                f"font={off['fontLoaded']} hand={off['handFontLoaded']} photo={off['photoLoaded']} photos={off['photos']}",
            )
            check(
                'offline intro toys load from the cache',
                off['toysLoaded'] == 7,
                f"toys={off['toysLoaded']}",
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
            m_toys = await cdp.ev(TOYS_STATE)
            m_shown, m_centers, m_same_x, m_same_y, m_pairs_ok = toy_scatter_stats(m_toys)
            m_xs = [c[0] for c in m_centers]
            m_ys = [c[1] for c in m_centers]
            check(
                'mobile shows all 6 toys in the requested layout clear of the pill',
                len(m_shown) == 6
                and not any('intro-toy--game' in t['cls'] for t in m_shown)
                and all(t['loaded'] for t in m_shown)
                and all(
                    0 <= t['x']
                    and t['x'] + t['w'] <= m_toys['vw'] + 0.5
                    and 0 <= t['y']
                    and t['y'] + t['h'] <= m_toys['vh'] + 0.5
                    and not rects_overlap(t, m_toys['pill'])
                    and not rects_overlap(t, m_toys['hint'])
                    for t in m_shown
                )
                and m_pairs_ok
                and m_same_x <= 2
                and m_same_y <= 2
                and min(m_ys) < m_toys['vh'] * 0.3
                and max(m_ys) > m_toys['vh'] * 0.5
                and max(m_xs) - min(m_xs) > m_toys['vw'] * 0.45,
                f"shown={len(m_shown)} loaded={sum(t['loaded'] for t in m_shown)} same=({m_same_x},{m_same_y}) pairs={m_pairs_ok}",
            )
            # The attached reference image (746x1600) places six icons in
            # three loose rows. Check each visible icon sits near its normalized
            # center, allowing for the float drift.
            layout_ref = {
                'intro-toy--soccer': (0.1307, 0.2347),
                'intro-toy--camera': (0.8318, 0.2249),
                'intro-toy--goal': (0.3130, 0.4159),
                'intro-toy--headphone': (0.7078, 0.3914),
                'intro-toy--books': (0.1092, 0.5872),
                'intro-toy--laptop': (0.8841, 0.5774),
            }
            layout_errors = []
            for t in m_shown:
                key = next((k for k in layout_ref if k in t['cls']), None)
                if not key:
                    layout_errors.append(f"unexpected {t['cls']}")
                    continue
                tx = (t['x'] + t['w'] / 2) / m_toys['vw']
                ty = (t['y'] + t['h'] / 2) / m_toys['vh']
                ex, ey = layout_ref[key]
                if abs(tx - ex) > 0.045 or abs(ty - ey) > 0.035:
                    layout_errors.append(
                        f"{key.split('--')[-1]} at ({tx:.3f},{ty:.3f}) want ({ex:.3f},{ey:.3f})"
                    )
            check(
                'mobile icons match the attached six-icon layout',
                len(m_shown) == 6 and not layout_errors,
                '; '.join(layout_errors) if layout_errors else 'all 6 near reference centers',
            )
            await check_toy_taps(cdp, 'mobile', touch=True, expected_count=6, max_gap=14)
            await cdp.touch_tap(m_toys['vw'] / 2, m_toys['vh'] - 10)
            await asyncio.sleep(0.2)
            empty_toys = await cdp.ev(TOYS_STATE)
            empty_state = await cdp.ev(STATE)
            check(
                'tapping empty intro space hides the toy bubble',
                empty_toys['bubble'] is None
                and 'is-open' not in empty_state['classes']
                and not empty_state['introHidden'],
                f"bubble={empty_toys['bubble']} classes={empty_state['classes']}",
            )
            pill_rect = await cdp.ev(
                "(() => { const r = document.getElementById('explore-pill').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()"
            )
            await cdp.touch_tap(pill_rect['x'], pill_rect['y'])
            state = await wait_intro_hidden(cdp)
            opened_mobile_toys = await cdp.ev(TOYS_STATE)
            check(
                'touch tap opens the site and hides the toy bubble',
                'is-open' in state['classes']
                and state['introHidden']
                and opened_mobile_toys['bubble'] is None,
                f"{state['classes']} hidden={state['introHidden']} bubble={opened_mobile_toys['bubble']}",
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

            # Short portrait phones: all six icons keep the three-row
            # layout, and every message bubble stays close to its icon.
            for width, height, label, max_gap in [
                (360, 600, 'short portrait phone', 15),
                (360, 560, 'compact portrait phone', 15),
                (360, 480, 'very short portrait phone', 15),
                (375, 667, 'portrait phone', 15),
            ]:
                await cdp.send(
                    'Emulation.setDeviceMetricsOverride',
                    {
                        'width': width,
                        'height': height,
                        'deviceScaleFactor': 1,
                        'mobile': True,
                        'screenWidth': width,
                        'screenHeight': height,
                    },
                )
                await cdp.send(
                    'Emulation.setTouchEmulationEnabled',
                    {'enabled': True, 'maxTouchPoints': 1},
                )
                await cdp.send(
                    'Page.navigate',
                    {'url': f'{base}/?test={label.replace(" ", "-")}'},
                )
                check(f'{label} page ready', await cdp.wait_ready())
                await asyncio.sleep(0.6)
                p_toys = await cdp.ev(TOYS_STATE)
                p_shown, p_centers, p_same_x, p_same_y, p_pairs_ok = toy_scatter_stats(p_toys)
                p_xs = [c[0] for c in p_centers]
                p_ys = [c[1] for c in p_centers]
                check(
                    f'{label} shows 6 toys in three rows clear of the pill',
                    len(p_shown) == 6
                    and all(t['loaded'] for t in p_shown)
                    and all(
                        0 <= t['x']
                        and t['x'] + t['w'] <= p_toys['vw'] + 0.5
                        and 0 <= t['y']
                        and t['y'] + t['h'] <= p_toys['vh'] + 0.5
                        and not rects_overlap(t, p_toys['pill'])
                        and not rects_overlap(t, p_toys['hint'])
                        for t in p_shown
                    )
                    and p_pairs_ok
                    and p_same_x <= 2
                    and p_same_y <= 3
                    and min(p_ys) < height * 0.3
                    and max(p_ys) > height * 0.5
                    and max(p_xs) - min(p_xs) > width * 0.4,
                    f'shown={len(p_shown)} same=({p_same_x},{p_same_y}) pairs={p_pairs_ok}',
                )
                await check_toy_taps(
                    cdp,
                    label,
                    touch=True,
                    expected_count=6,
                    max_gap=max_gap,
                )

            # The camera bubble (and the other wide phone bubbles) must stay
            # directly under its icon at the short viewport from the report,
            # with no jump below the middle or bottom rows.
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 360,
                    'height': 600,
                    'deviceScaleFactor': 1,
                    'mobile': True,
                    'screenWidth': 360,
                    'screenHeight': 600,
                },
            )
            await cdp.send(
                'Emulation.setTouchEmulationEnabled',
                {'enabled': True, 'maxTouchPoints': 1},
            )
            await cdp.send('Page.navigate', {'url': f'{base}/?test=steady-portrait-bubbles'})
            check('short portrait steady page ready', await cdp.wait_ready())
            await asyncio.sleep(0.6)
            for toy_key, toy_label in [
                ('intro-toy--camera', 'camera'),
                ('intro-toy--headphone', 'headphone'),
            ]:
                p_toys = await cdp.ev(TOYS_STATE)
                p_idx = next(
                    i for i, t in enumerate(p_toys['toys'])
                    if toy_key in t['cls']
                )
                p_toy = p_toys['toys'][p_idx]
                await cdp.touch_tap(
                    p_toy['x'] + p_toy['w'] / 2,
                    p_toy['y'] + p_toy['h'] / 2,
                )
                await asyncio.sleep(0.35)
                prev_bubble = (await cdp.ev(TOYS_STATE))['bubble']
                p_jump = 0.0
                p_gap = 0.0
                for _ in range(24):
                    await asyncio.sleep(0.05)
                    held = await cdp.ev(TOYS_STATE)
                    bubble = held['bubble']
                    active = held['toys'][p_idx]
                    p_jump = max(
                        p_jump,
                        abs(bubble['x'] - prev_bubble['x'])
                        + abs(bubble['y'] - prev_bubble['y']),
                    )
                    p_gap = max(
                        p_gap,
                        bubble['y'] - (active['y'] + active['h']),
                    )
                    prev_bubble = bubble
                check(
                    f'short portrait {toy_label} bubble stays close and steady',
                    p_jump < 4 and p_gap <= 14,
                    f'jump={p_jump:.1f} gap={p_gap:.1f}',
                )

            # Landscape phones, small phones and a short desktop: scatter,
            # touch/mouse bubbles, and no overlaps.
            for width, height, label, mobile in [
                (844, 390, 'landscape phone', True),
                (667, 375, 'short landscape phone', True),
                (320, 568, 'small phone', True),
                (1024, 600, 'small desktop', False),
            ]:
                await cdp.send(
                    'Emulation.setDeviceMetricsOverride',
                    {
                        'width': width,
                        'height': height,
                        'deviceScaleFactor': 1,
                        'mobile': mobile,
                        'screenWidth': width,
                        'screenHeight': height,
                    },
                )
                await cdp.send(
                    'Emulation.setTouchEmulationEnabled',
                    {'enabled': True, 'maxTouchPoints': 1}
                    if mobile
                    else {'enabled': False},
                )
                await cdp.send(
                    'Page.navigate',
                    {'url': f'{base}/?test={label.replace(" ", "-")}'},
                )
                check(f'{label} page ready', await cdp.wait_ready())
                await asyncio.sleep(0.6)
                s_toys = await cdp.ev(TOYS_STATE)
                s_shown, s_centers, s_same_x, s_same_y, s_pairs_ok = toy_scatter_stats(s_toys)
                s_xs = [c[0] for c in s_centers]
                s_ys = [c[1] for c in s_centers]
                expected_toys = 6 if label == 'small phone' else 7
                six_layout = (
                    s_same_x <= 2
                    and s_same_y <= 3
                    and max(s_xs) - min(s_xs) > width * 0.4
                    and max(s_ys) - min(s_ys) > height * 0.12
                    and min(s_ys) < height * 0.3
                    and max(s_ys) > height * 0.45
                )
                scatter_layout = (
                    len({round(y / 20) for y in s_ys}) >= 4
                    and len({round(x / 20) for x in s_xs}) >= 5
                    and max(s_xs) - min(s_xs) > width * 0.4
                    and max(s_ys) - min(s_ys) > height * 0.12
                )
                check(
                    f'{label} shows {expected_toys} scattered toys clear of the pill',
                    len(s_shown) == expected_toys
                    and all(t['loaded'] for t in s_shown)
                    and all(
                        0 <= t['x']
                        and t['x'] + t['w'] <= s_toys['vw'] + 0.5
                        and 0 <= t['y']
                        and t['y'] + t['h'] <= s_toys['vh'] + 0.5
                        and not rects_overlap(t, s_toys['pill'])
                        and not rects_overlap(t, s_toys['hint'])
                        for t in s_shown
                    )
                    and s_pairs_ok
                    and (
                        six_layout
                        if expected_toys == 6
                        else (
                            s_same_x <= 2
                            and s_same_y <= (2 if mobile else 3)
                            and scatter_layout
                        )
                    ),
                    f"shown={len(s_shown)} same=({s_same_x},{s_same_y}) pairs={s_pairs_ok} bands=({len({round(y / 20) for y in s_ys})},{len({round(x / 20) for x in s_xs})})",
                )
                if label == 'small phone':
                    email = await cdp.ev(
                        '''(() => {
                          const t = document.querySelector('.email-text');
                          if (!t) return null;
                          const tr = getComputedStyle(t).transform;
                          let scale = 1;
                          if (tr && tr.startsWith('matrix(')) scale = parseFloat(tr.slice(7).split(',')[0]);
                          return { scale, transform: tr };
                        })()'''
                    )
                    check(
                        'small phone email text stays readable',
                        email is not None and email['scale'] >= 0.9,
                        str(email),
                    )
                await check_toy_taps(
                    cdp,
                    label,
                    touch=mobile,
                    expected_count=expected_toys,
                    max_gap={
                        'small phone': 24,
                        'landscape phone': 24,
                        'short landscape phone': 24,
                        'small desktop': 25,
                    }.get(label),
                )

            # Very short landscape screens: one top row keeps every bubble
            # close to its icon and clear of the hint, pill and other icons.
            for width, height, label, max_gap in [
                (640, 320, 'edge landscape phone', 16),
                (653, 280, 'very short landscape phone', 16),
                (960, 480, 'short landscape tablet', 16),
                (1000, 480, 'landscape tablet', 16),
            ]:
                await cdp.send(
                    'Emulation.setDeviceMetricsOverride',
                    {
                        'width': width,
                        'height': height,
                        'deviceScaleFactor': 1,
                        'mobile': True,
                        'screenWidth': width,
                        'screenHeight': height,
                    },
                )
                await cdp.send(
                    'Emulation.setTouchEmulationEnabled',
                    {'enabled': True, 'maxTouchPoints': 1},
                )
                await cdp.send(
                    'Page.navigate',
                    {'url': f'{base}/?test={label.replace(" ", "-")}'},
                )
                check(f'{label} page ready', await cdp.wait_ready())
                await asyncio.sleep(0.6)
                s_toys = await cdp.ev(TOYS_STATE)
                s_shown, _, _, _, s_pairs_ok = toy_scatter_stats(s_toys)
                check(
                    f'{label} shows 7 toys clear of the pill and each other',
                    len(s_shown) == 7
                    and all(t['loaded'] for t in s_shown)
                    and all(
                        0 <= t['x']
                        and t['x'] + t['w'] <= s_toys['vw'] + 0.5
                        and 0 <= t['y']
                        and t['y'] + t['h'] <= s_toys['vh'] + 0.5
                        and not rects_overlap(t, s_toys['pill'])
                        and not rects_overlap(t, s_toys['hint'])
                        for t in s_shown
                    )
                    and s_pairs_ok,
                    f'shown={len(s_shown)} pairs={s_pairs_ok}',
                )
                await check_toy_taps(
                    cdp,
                    label,
                    touch=True,
                    expected_count=7,
                    max_gap=max_gap,
                )

            # An open bubble must stay close and move smoothly while nearby
            # icons drift, with no sudden placement jumps.
            await cdp.send(
                'Emulation.setDeviceMetricsOverride',
                {
                    'width': 667,
                    'height': 375,
                    'deviceScaleFactor': 1,
                    'mobile': True,
                    'screenWidth': 667,
                    'screenHeight': 375,
                },
            )
            await cdp.send(
                'Emulation.setTouchEmulationEnabled',
                {'enabled': True, 'maxTouchPoints': 1},
            )
            await cdp.send('Page.navigate', {'url': f'{base}/?test=steady-bubble'})
            check('steady bubble page ready', await cdp.wait_ready())
            await asyncio.sleep(0.6)
            steady_toys = await cdp.ev(TOYS_STATE)
            steady_idx = next(
                i for i, t in enumerate(steady_toys['toys'])
                if 'intro-toy--books' in t['cls']
            )
            steady = steady_toys['toys'][steady_idx]
            await cdp.touch_tap(
                steady['x'] + steady['w'] / 2,
                steady['y'] + steady['h'] / 2,
            )
            await asyncio.sleep(0.35)
            prev_bubble = (await cdp.ev(TOYS_STATE))['bubble']
            steady_jump = 0.0
            steady_gap = 0.0
            for _ in range(24):
                await asyncio.sleep(0.05)
                held = await cdp.ev(TOYS_STATE)
                bubble = held['bubble']
                active = held['toys'][steady_idx]
                steady_jump = max(
                    steady_jump,
                    abs(bubble['x'] - prev_bubble['x'])
                    + abs(bubble['y'] - prev_bubble['y']),
                )
                steady_gap = max(
                    steady_gap,
                    bubble['y'] - (active['y'] + active['h']),
                )
                prev_bubble = bubble
            check(
                'open toy bubble stays close and moves without sudden jumps',
                steady_jump < 4 and steady_gap <= 22,
                f'jump={steady_jump:.1f} gap={steady_gap:.1f}',
            )

            # Tablets: icons and bubbles stay clear and close on both screens.
            for twidth, theight, label, tablet_max_gap in [
                (768, 1024, 'portrait tablet', 22),
                (1024, 1366, 'large portrait tablet', 22),
                (1180, 820, 'landscape tablet', 22),
            ]:
                await cdp.send(
                    'Emulation.setDeviceMetricsOverride',
                    {
                        'width': twidth,
                        'height': theight,
                        'deviceScaleFactor': 1,
                        'mobile': True,
                        'screenWidth': twidth,
                        'screenHeight': theight,
                    },
                )
                await cdp.send(
                    'Emulation.setTouchEmulationEnabled',
                    {'enabled': True, 'maxTouchPoints': 1},
                )
                await cdp.send(
                    'Page.navigate',
                    {'url': f'{base}/?test={label.replace(" ", "-")}'},
                )
                check(f'{label} page ready', await cdp.wait_ready())
                await asyncio.sleep(0.6)
                t_toys = await cdp.ev(TOYS_STATE)
                t_shown, t_centers, t_same_x, t_same_y, t_pairs_ok = toy_scatter_stats(t_toys)
                check(
                    f'{label} shows 7 toys clear of the pill and each other',
                    len(t_shown) == 7
                    and all(t['loaded'] for t in t_shown)
                    and all(
                        0 <= t['x']
                        and t['x'] + t['w'] <= t_toys['vw'] + 0.5
                        and 0 <= t['y']
                        and t['y'] + t['h'] <= t_toys['vh'] + 0.5
                        and not rects_overlap(t, t_toys['pill'])
                        and not rects_overlap(t, t_toys['hint'])
                        for t in t_shown
                    )
                    and t_pairs_ok,
                    f"shown={len(t_shown)} same=({t_same_x},{t_same_y}) pairs={t_pairs_ok}",
                )
                await check_toy_taps(
                    cdp,
                    label,
                    touch=True,
                    expected_count=7,
                    max_gap=tablet_max_gap,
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

            # Reduced motion: hide the floating toys, keep the pill in place.
            await cdp.send(
                'Emulation.setEmulatedMedia',
                {
                    'features': [
                        {'name': 'prefers-reduced-motion', 'value': 'reduce'},
                        {'name': 'prefers-color-scheme', 'value': 'light'},
                    ]
                },
            )
            await cdp.send('Page.navigate', {'url': f'{base}/?test=reduced'})
            check('reduced-motion page ready', await cdp.wait_ready())
            await asyncio.sleep(0.4)
            reduced = await cdp.ev(TOYS_STATE)
            check(
                'reduced motion hides intro toys and keeps the pill',
                reduced['layer']['display'] == 'none'
                and reduced['bubble'] is None
                and reduced['pill']['w'] > 100
                and reduced['pill']['h'] > 30,
                str(reduced['layer']),
            )
            await cdp.send(
                'Emulation.setEmulatedMedia',
                {
                    'features': [
                        {'name': 'prefers-reduced-motion', 'value': 'no-preference'},
                        {'name': 'prefers-color-scheme', 'value': 'light'},
                    ]
                },
            )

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
        log_handle.close()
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
