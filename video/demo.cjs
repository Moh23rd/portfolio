// Shared config and browser-side controller for the real-site demo film.
//
// The film is a 30 s walkthrough of the built site (dist/), captured frame by
// frame at 60 fps. All motion is driven by the video clock, not wall time:
// scroll position, cursor, language menu, ticker, section nav and end card.
// Audio: Mixkit "Pop Track 03" by Lily J, 108.75 BPM (see video/audio/README.md).

const FPS = 60;
const DURATION = 30;
const FRAMES = FPS * DURATION;
const BPM = 108.75;
const BEAT = 60 / BPM;
const BAR = 4 * BEAT;
// The cut starts 14 ms before the first downbeat of the main groove.
const PHASE = 0.014;
const beat = (n) => PHASE + n * BEAT;

const FORMATS = {
  wide: {
    name: 'wide',
    viewport: { width: 1600, height: 900 },
    dpr: 1.2,
    out: { width: 1920, height: 1080 },
    cursor: 'arrow',
    startCursor: { x: 1120, y: 720 },
    contactStartOffset: { dx: 250, dy: -20 },
    urlFont: 17,
  },
  portrait: {
    name: 'portrait',
    // 405 x 720 CSS px at 2.6667x = 1080 x 1920. The short-phone rule keeps
    // the hero buttons clear of the section pill in all three languages.
    viewport: { width: 405, height: 720 },
    dpr: 1080 / 405,
    out: { width: 1080, height: 1920 },
    cursor: 'touch',
    startCursor: { x: 235, y: 615 },
    contactStartOffset: { dx: 5, dy: 95 },
    urlFont: 16,
  },
};

// Real clicks on the real site. Times sit on the 108.75 BPM beat grid.
const ACTIONS = [
  { t: beat(4), type: 'click', sel: '.lang-pill', menu: 'open' }, // 2.221 s, bar 2 beat 1
  { t: beat(6), type: 'click', sel: '.lang-option:nth-child(2)', menu: 'close', expectLang: 'fr' }, // 3.324 s
  { t: beat(8), type: 'click', sel: '.lang-pill', menu: 'open' }, // 4.428 s, bar 3 beat 1
  { t: beat(10), type: 'click', sel: '.lang-option:nth-child(3)', menu: 'close', expectLang: 'ja' }, // 5.531 s
  { t: beat(16), type: 'click', sel: '.lang-pill', menu: 'open' }, // 8.841 s, bar 5 beat 1
  { t: beat(17), type: 'click', sel: '.lang-option:nth-child(1)', menu: 'close', expectLang: 'en' }, // 9.393 s
  { t: beat(44), type: 'click', sel: '.copy-email', expectClass: 'is-copied' }, // 24.290 s, bar 12 beat 1
];

// Scroll camera. Each entry is [time, stop name]; holds repeat the stop name.
const SCROLL_KEYS = [
  [0.0, 'hero'],
  [10.25, 'hero'],
  [beat(21), 'aboutA'], // 11.600 s, bar 6 beat 2
  [beat(22), 'aboutA'],
  [beat(23), 'aboutB'], // 12.703 s, bar 6 beat 4
  [13.4, 'aboutB'],
  [beat(26), 'favC1'], // 14.358 s, bar 7 beat 3
  [14.78, 'favC1'],
  [beat(28), 'favC2'], // 15.462 s, bar 8 beat 1
  [15.9, 'favC2'],
  [16.7, 'workD'],
  [17.3, 'workD'],
  [17.95, 'meloE1'],
  [18.1, 'meloE1'],
  [18.65, 'meloE2'], // portrait: pan down the Melo card to its buttons
  [18.95, 'meloE2'],
  [19.65, 'sixfoldF1'],
  [19.8, 'sixfoldF1'],
  [20.2, 'sixfoldF2'], // portrait: pan down the Sixfold card to its buttons
  [20.45, 'sixfoldF2'],
  [21.15, 'exifolioG1'],
  [21.3, 'exifolioG1'],
  [21.85, 'exifolioG2'], // portrait: pan down the EXIFolio card to its buttons
  [22.15, 'exifolioG2'],
  [23.25, 'contactH'],
  [25.25, 'contactH'], // Copy email click at 24.290 s
  [26.0, 'contactI'],
  [DURATION, 'contactI'],
];

// Cursor path. Targets are resolved from the real DOM in the browser.
const CURSOR_KEYS = [
  [0.0, 'start'],
  [0.85, 'start'],
  [2.15, 'pill'],
  [beat(4), 'pill'], // click: open menu
  [2.34, 'pill'],
  [3.25, 'fr'],
  [beat(6), 'fr'], // click: Français
  [3.72, 'fr'],
  [4.35, 'pill'],
  [beat(8), 'pill'], // click: open menu
  [4.54, 'pill'],
  [5.45, 'ja'],
  [beat(10), 'ja'], // click: 日本語
  [7.92, 'ja'],
  [8.76, 'pill'],
  [beat(16), 'pill'], // click: open menu
  [8.95, 'pill'],
  [9.32, 'en'],
  [beat(17), 'en'], // click: English
  [9.78, 'en'],
  [10.18, 'en'],
  [23.28, 'contactStart'],
  [23.63, 'contactStart'],
  [24.2, 'copy'],
  [beat(44), 'copy'], // click: Copy email
  [24.75, 'copy'],
  [25.2, 'copy'],
  [DURATION, 'copy'],
];

const CURSOR_OPACITY = [
  [0.0, 0],
  [0.3, 1],
  [10.18, 1],
  [10.48, 0],
  [23.18, 0],
  [23.48, 1],
  [24.28, 1],
  [24.62, 0],
  [DURATION, 0],
];

const URL_SHOW = beat(50); // 27.600 s, bar 13 beat 3
const FADE_START = 29.7; // 0.3 s fade to ink at the end
const URL_TEXT = 'moh23rd.github.io/portfolio';

// This function runs inside the page. It must stay self-contained.
function browserInstall(cfg) {
  const { format, actions, scrollKeys, cursorKeys, cursorOpacity, urlShow, fadeStart, duration, urlText, startCursor, contactStartOffset, urlFont } = cfg;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = (fn, timeout) =>
    new Promise((resolve, reject) => {
      const t0 = performance.now();
      const tick = () => {
        let v = false;
        try {
          v = fn();
        } catch (e) {
          v = false;
        }
        if (v) return resolve(v);
        if (performance.now() - t0 > timeout) return reject(new Error('waitFor timeout'));
        setTimeout(tick, 10);
      };
      tick();
    });

  // ---------- Styles ----------
  const style = document.createElement('style');
  style.id = 'demo-style';
  style.textContent = `
    html { scroll-behavior: auto !important; }
    *, *::before, *::after { transition: none !important; }
    .reveal { opacity: 1 !important; transform: none !important; }
    .lang-menu { animation: none !important; }
    .poster-word--split .ch { animation: none !important; }
    .live-dot::after { animation: none !important; }
    .copy-email.is-copied .copy-email__icon svg { animation: none !important; }
    .lang-pill.demo-hover { background: var(--paper); }
    .lang-option.demo-hover:not(.is-active) { background: rgba(245, 240, 223, 0.12); }
    .copy-email.demo-hover:not(.is-copied) { background: var(--ink); color: var(--paper); }
    .copy-email.demo-hover:not(.is-copied) .copy-email__icon { background: var(--yellow); color: var(--ink); }
    .lang-pill.demo-pressed, .copy-email.demo-pressed { transform: scale(0.94); }
    #demo-cursor { position: fixed; left: 0; top: 0; z-index: 2147483645; pointer-events: none; opacity: 0; will-change: transform, opacity; }
    #demo-cursor svg { display: block; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35)); }
    #demo-cursor .touch-dot { width: 28px; height: 28px; margin: -14px 0 0 -14px; border-radius: 50%; background: rgba(15, 15, 13, 0.92); border: 2px solid #f5f0df; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35); box-sizing: border-box; }
    #demo-ripple { position: fixed; left: 0; top: 0; z-index: 2147483644; pointer-events: none; opacity: 0; border-radius: 50%; border: 2.5px solid #ffe01a; box-sizing: border-box; will-change: transform, width, height, opacity; }
    #demo-url { position: fixed; left: 50%; bottom: 26px; z-index: 2147483646; display: flex; align-items: center; gap: 10px; padding: 12px 22px; border-radius: 999px; background: #0f0f0d; color: #f5f0df; font-family: 'DM Sans', sans-serif; font-weight: 600; font-size: ${urlFont}px; letter-spacing: 0.01em; line-height: 1; white-space: nowrap; box-shadow: 0 10px 30px rgba(15, 15, 13, 0.28); opacity: 0; pointer-events: none; will-change: transform, opacity; }
    #demo-url .dot { width: 10px; height: 10px; border-radius: 50%; background: #ffe01a; flex: none; }
    #demo-fade { position: fixed; inset: 0; z-index: 2147483647; background: #0f0f0d; opacity: 0; pointer-events: none; will-change: opacity; }
  `;
  document.head.appendChild(style);

  // Show all scroll-reveal content from the first frame.
  document.querySelectorAll('.reveal').forEach((el) => {
    el.classList.remove('reveal--armed');
    el.classList.add('is-in');
  });

  // ---------- Overlay elements ----------
  const cursor = document.createElement('div');
  cursor.id = 'demo-cursor';
  if (format === 'wide') {
    cursor.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24" style="margin:-2px 0 0 -4px"><path d="M4 2 L4 20 L9.2 15.4 L12.6 22 L15.4 20.6 L12 14.2 L19 14 Z" fill="#0f0f0d" stroke="#f5f0df" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  } else {
    cursor.innerHTML = '<div class="touch-dot"></div>';
  }
  document.body.appendChild(cursor);

  const ripple = document.createElement('div');
  ripple.id = 'demo-ripple';
  document.body.appendChild(ripple);

  const url = document.createElement('div');
  url.id = 'demo-url';
  url.innerHTML = `<span class="dot"></span><span>${urlText}</span>`;
  document.body.appendChild(url);

  const fade = document.createElement('div');
  fade.id = 'demo-fade';
  document.body.appendChild(fade);

  // ---------- Geometry ----------
  const docRect = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top + window.scrollY, width: r.width, height: r.height, cx: r.left + r.width / 2, cy: r.top + window.scrollY + r.height / 2 };
  };
  const about = document.getElementById('about');
  const fav = document.getElementById('favourites');
  const work = document.getElementById('work');
  const contact = document.getElementById('contact');
  const cards = Array.from(document.querySelectorAll('.project-card'));
  const aboutTop = docRect(about).top;
  const favTop = docRect(fav).top;
  const workTop = docRect(work).top;
  const contactTop = docRect(contact).top;
  const cardTops = cards.map((c) => docRect(c).top);
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const rawStops =
    format === 'wide'
      ? {
          hero: 0,
          aboutA: aboutTop - 20,
          aboutB: aboutTop + 540,
          favC1: favTop + 69,
          favC2: favTop + 739,
          workD: workTop + 49,
          meloE1: cardTops[0] - 28,
          meloE2: cardTops[0] - 28,
          sixfoldF1: cardTops[1] - 28,
          sixfoldF2: cardTops[1] - 28,
          exifolioG1: cardTops[2] - 28,
          exifolioG2: cardTops[2] - 28,
          contactH: contactTop - 40,
          contactI: maxScroll,
        }
      : {
          hero: 0,
          aboutA: aboutTop - 20,
          aboutB: aboutTop + 185,
          favC1: favTop + 4,
          favC2: favTop + 635,
          workD: workTop - 20,
          meloE1: cardTops[0] - 20,
          meloE2: cardTops[0] + 120,
          sixfoldF1: cardTops[1] - 20,
          sixfoldF2: cardTops[1] + 120,
          exifolioG1: cardTops[2] - 20,
          exifolioG2: cardTops[2] + 120,
          contactH: contactTop - 20,
          contactI: maxScroll,
        };
  const stops = {};
  Object.keys(rawStops).forEach((k) => {
    stops[k] = Math.round(clamp(rawStops[k], 0, maxScroll) * 100) / 100;
  });

  const pillEl = document.querySelector('.lang-pill');
  const copyEl = document.querySelector('.copy-email');
  const pillRect = docRect(pillEl);
  const copyRect = docRect(copyEl);
  // On the phone the touch dot sits on the right side of the pill and menu
  // rows, so the language names stay readable while it taps them.
  const pillOffsetX = format === 'portrait' ? 16 : 0;
  const optionOffsetX = format === 'portrait' ? 16 : -70;
  const targets = {
    start: { x: startCursor.x, y: startCursor.y },
    pill: { x: pillRect.cx + pillOffsetX, y: pillRect.cy },
    en: { x: pillRect.cx + optionOffsetX, y: pillRect.cy + 62 + 46 * 0 },
    fr: { x: pillRect.cx + optionOffsetX, y: pillRect.cy + 62 + 46 * 1 },
    ja: { x: pillRect.cx + optionOffsetX, y: pillRect.cy + 62 + 46 * 2 },
    copy: { x: copyRect.cx, y: copyRect.cy },
    contactStart: { x: copyRect.cx + contactStartOffset.dx, y: copyRect.cy + contactStartOffset.dy },
  };
  const sectionTops = [aboutTop, favTop, workTop, contactTop];
  const navEl = document.querySelector('.section-nav');
  const thumbEl = document.querySelector('.section-nav__thumb');
  const tickerTrack = document.querySelector('.ticker__track');
  const tears = Array.from(document.querySelectorAll('.tear > svg'));

  // ---------- Timeline helpers ----------
  function scrollYAt(t) {
    if (t <= scrollKeys[0][0]) return stops[scrollKeys[0][1]];
    for (let i = 0; i < scrollKeys.length - 1; i++) {
      const [t0, s0] = scrollKeys[i];
      const [t1, s1] = scrollKeys[i + 1];
      if (t <= t1) {
        const y0 = stops[s0];
        const y1 = stops[s1];
        if (y0 === y1 || t1 <= t0) return y1;
        const p = clamp((t - t0) / (t1 - t0), 0, 1);
        return y0 + (y1 - y0) * easeInOutCubic(p);
      }
    }
    return stops[scrollKeys[scrollKeys.length - 1][1]];
  }
  function cursorAt(t) {
    if (t <= cursorKeys[0][0]) return { ...targets[cursorKeys[0][1]] };
    for (let i = 0; i < cursorKeys.length - 1; i++) {
      const [t0, n0] = cursorKeys[i];
      const [t1, n1] = cursorKeys[i + 1];
      if (t <= t1) {
        const a = targets[n0];
        const b = targets[n1];
        if (a.x === b.x && a.y === b.y) return { x: b.x, y: b.y };
        const p = clamp((t - t0) / (t1 - t0), 0, 1);
        const e = easeInOutCubic(p);
        return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
      }
    }
    const last = targets[cursorKeys[cursorKeys.length - 1][1]];
    return { x: last.x, y: last.y };
  }
  function opacityAt(t) {
    if (t <= cursorOpacity[0][0]) return cursorOpacity[0][1];
    for (let i = 0; i < cursorOpacity.length - 1; i++) {
      const [t0, v0] = cursorOpacity[i];
      const [t1, v1] = cursorOpacity[i + 1];
      if (t <= t1) {
        const p = clamp((t - t0) / (t1 - t0), 0, 1);
        return v0 + (v1 - v0) * p;
      }
    }
    return cursorOpacity[cursorOpacity.length - 1][1];
  }
  function latestClick(t) {
    let hit = null;
    for (const a of actions) {
      if (a.type === 'click' && a.t <= t + 1e-9) hit = a;
    }
    return hit;
  }

  const state = { menuOpenTime: null, navFrom: 0, navTo: 0, navStart: -10, navCur: 0 };

  // ---------- Public API ----------
  window.__demo = {
    meta: { format, stops, targets, maxScroll, scrollH: document.documentElement.scrollHeight, inner: [window.innerWidth, window.innerHeight], pillRect, copyRect },
    async action(a) {
      const el = document.querySelector(a.sel);
      if (!el) throw new Error('missing element ' + a.sel);
      el.click();
      // Generous wall-clock limits: parallel render workers can starve a page briefly.
      if (a.menu === 'open') {
        state.menuOpenTime = a.t;
        await waitFor(() => document.querySelector('#lang-menu'), 15000);
      } else if (a.menu === 'close') {
        state.menuOpenTime = null;
        await waitFor(() => !document.querySelector('#lang-menu') && document.documentElement.lang === a.expectLang, 15000);
      } else if (a.expectClass) {
        await waitFor(() => el.classList.contains(a.expectClass), 15000);
      }
      await sleep(45);
      return true;
    },
    render(t) {
      const y = scrollYAt(t);
      window.scrollTo(0, y);

      // Torn paper edges: same formula as the site, applied synchronously.
      const vh = window.innerHeight;
      for (const svg of tears) {
        const host = svg.parentElement;
        if (!host) continue;
        const rect = host.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, 1 - (rect.top + rect.height / 2) / (vh + rect.height)));
        const drift = (progress - 0.5) * 46;
        svg.style.transform = `translate3d(${drift.toFixed(2)}px, ${(drift * 0.14).toFixed(2)}px, 0)`;
      }

      // Ticker marquee driven by the video clock.
      if (tickerTrack) {
        tickerTrack.style.animationPlayState = 'paused';
        tickerTrack.style.animationDelay = (-(t % 34)).toFixed(3) + 's';
      }

      // Narrow screens: the section pill slides off as the tour starts.
      if (format === 'portrait' && navEl) {
        const p = clamp((t - 10.25) / 0.5, 0, 1);
        const e = easeInOutCubic(p);
        navEl.style.transform = `translateX(calc(${(e * 100).toFixed(2)}% + ${(e * 44).toFixed(2)}px))`;
        navEl.style.pointerEvents = e > 0.5 ? 'none' : '';
      }

      // Section pill thumb glides to the active section.
      let target = -1;
      const line = y + vh * 0.48;
      for (let i = 0; i < sectionTops.length; i++) {
        if (sectionTops[i] <= line) target = i;
      }
      if (target >= 0 && target !== state.navTo) {
        state.navFrom = state.navCur;
        state.navTo = target;
        state.navStart = t;
      }
      const np = clamp((t - state.navStart) / 0.46, 0, 1);
      state.navCur = state.navFrom + (state.navTo - state.navFrom) * easeOutCubic(np);
      if (thumbEl) thumbEl.style.setProperty('--thumb-index', state.navCur.toFixed(3));

      // Language menu opens with a short video-time pop.
      const menu = document.querySelector('#lang-menu');
      if (menu) {
        const dt = state.menuOpenTime != null ? t - state.menuOpenTime : 1;
        const p = clamp(dt / 0.2, 0, 1);
        const e = easeOutCubic(p);
        menu.style.opacity = e.toFixed(3);
        menu.style.transform = p >= 1 ? 'none' : `translateY(${(-6 * (1 - e)).toFixed(2)}px) scale(${(0.94 + 0.06 * e).toFixed(4)})`;
      }

      // Cursor, click ripple and hover states.
      const pos = cursorAt(t);
      const vx = pos.x;
      const vy = pos.y - y;
      const op = opacityAt(t);
      const click = latestClick(t);
      const sinceClick = click ? t - click.t : 99;
      const pressDepth = format === 'wide' ? 0.12 : 0.2;
      const press = sinceClick < 0.16 ? 1 - easeOutCubic(sinceClick / 0.16) : 0;
      const scale = 1 - pressDepth * press;
      if (format === 'wide') {
        cursor.style.transform = `translate3d(${vx.toFixed(2)}px, ${vy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        cursor.style.transformOrigin = '-4px -2px';
      } else {
        cursor.style.transform = `translate3d(${vx.toFixed(2)}px, ${vy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
      }
      cursor.style.opacity = op.toFixed(3);

      if (click && sinceClick < 0.5) {
        const cp = cursorAt(click.t);
        const cvy = cp.y - scrollYAt(click.t);
        const rp = sinceClick / 0.5;
        const size = 22 + 66 * easeOutQuart(rp);
        ripple.style.width = size.toFixed(2) + 'px';
        ripple.style.height = size.toFixed(2) + 'px';
        ripple.style.transform = `translate3d(${(cp.x - size / 2).toFixed(2)}px, ${(cvy - size / 2).toFixed(2)}px, 0)`;
        ripple.style.opacity = (0.8 * Math.pow(1 - rp, 1.4)).toFixed(3);
      } else {
        ripple.style.opacity = '0';
      }

      // Hover / pressed classes.
      const hoverEls = [pillEl, copyEl, ...Array.from(document.querySelectorAll('.lang-option'))];
      hoverEls.forEach((el) => el && el.classList.remove('demo-hover'));
      pillEl.classList.remove('demo-pressed');
      copyEl.classList.remove('demo-pressed');
      const menuOpen = !!menu;
      if (op > 0.4) {
        const inPill = vx >= pillRect.left - 4 && vx <= pillRect.left + pillRect.width + 4 && vy >= pillRect.top - y - 4 && vy <= pillRect.top - y + pillRect.height + 4;
        if (inPill && !menuOpen) pillEl.classList.add('demo-hover');
        if (menuOpen) {
          const opts = Array.from(document.querySelectorAll('.lang-option'));
          for (let i = 0; i < opts.length; i++) {
            const cx = pillRect.cx + optionOffsetX;
            const cy = pillRect.cy + 62 + 46 * i - y;
            if (Math.abs(vx - cx) <= 107 && Math.abs(vy - cy) <= 23) opts[i].classList.add('demo-hover');
          }
        }
        const inCopy = vx >= copyRect.left - 4 && vx <= copyRect.left + copyRect.width + 4 && vy >= copyRect.top - y - 4 && vy <= copyRect.top - y + copyRect.height + 4;
        if (inCopy) copyEl.classList.add('demo-hover');
      }
      if (click && sinceClick < 0.12) {
        if (click.sel === '.lang-pill') pillEl.classList.add('demo-pressed');
        if (click.sel === '.copy-email') copyEl.classList.add('demo-pressed');
      }

      // End URL pill.
      const up = clamp((t - urlShow) / 0.35, 0, 1);
      const ue = easeOutCubic(up);
      url.style.opacity = ue.toFixed(3);
      url.style.transform = `translateX(-50%) translateY(${((1 - ue) * 18).toFixed(2)}px)`;

      // Final fade to ink.
      const fp = clamp((t - fadeStart) / (duration - fadeStart), 0, 1);
      fade.style.opacity = easeInOutCubic(fp).toFixed(3);

      return { y, vx, vy, op };
    },
  };
}

module.exports = {
  FPS,
  DURATION,
  FRAMES,
  BPM,
  BEAT,
  BAR,
  beat,
  FORMATS,
  ACTIONS,
  SCROLL_KEYS,
  CURSOR_KEYS,
  CURSOR_OPACITY,
  URL_SHOW,
  FADE_START,
  URL_TEXT,
  browserInstall,
};
