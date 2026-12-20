import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANGS, STRINGS, LANG_STORAGE_KEY, fill, initialLang } from './i18n.js';

/* ---------- Icons (thin outline, 1.7 stroke) ---------- */

const Svg = ({ children, size = 20, ...rest }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

const IconMail = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4.2 7.4 7.8 5.8 7.8-5.8" />
  </Svg>
);
// More Lucide icons (ISC licence): expand, x, copy, check.
const IconExpand = (p) => (
  <Svg {...p}>
    <path d="m15 15 6 6" />
    <path d="m15 9 6-6" />
    <path d="M21 16v5h-5" />
    <path d="M21 8V3h-5" />
    <path d="M3 16v5h5" />
    <path d="m3 21 6-6" />
    <path d="M3 8V3h5" />
    <path d="M9 9 3 3" />
  </Svg>
);
const IconClose = (p) => (
  <Svg {...p}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </Svg>
);
const IconCopy = (p) => (
  <Svg {...p}>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </Svg>
);
const IconCheck = (p) => (
  <Svg {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);
// Arrow icons from Lucide (ISC licence), centred in the 24 unit box.
const IconArrowRight = (p) => (
  <Svg {...p}>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </Svg>
);
const IconArrowDown = (p) => (
  <Svg {...p}>
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </Svg>
);
const IconArrowUpRight = (p) => (
  <Svg {...p}>
    <path d="M7 17 17 7" />
    <path d="M8.5 7H17v8.5" />
  </Svg>
);
const IconDownload = (p) => (
  <Svg {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
    <path d="M12 15V3" />
  </Svg>
);
// Android-style share icon from Lucide (share-2, ISC licence).
const IconShare = (p) => (
  <Svg {...p}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </Svg>
);
const IconBook = (p) => (
  <Svg {...p}>
    <path d="M12 6.4C10.3 4.9 7.9 4.4 4 4.6v13.2c3.9-.2 6.3.3 8 1.8 1.7-1.5 4.1-2 8-1.8V4.6c-3.9-.2-6.3.3-8 1.8Z" />
    <path d="M12 6.4v13.2" />
  </Svg>
);
const IconGame = (p) => (
  <Svg {...p}>
    {/* The shape sits below the middle of the box, so lift it to centre it. */}
    <g transform="translate(0 -1.26)">
      <path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.4l-.6 3.1a2.5 2.5 0 0 1-4.4 1.1L14.6 16H9.4l-1.3 1.6a2.5 2.5 0 0 1-4.4-1.1l-.6-3.1A4.5 4.5 0 0 1 7.5 8Z" />
      <path d="M8 11v3M6.5 12.5h3" />
      <circle cx="15.6" cy="11.6" r=".5" fill="currentColor" />
      <circle cx="17.4" cy="13.4" r=".5" fill="currentColor" />
    </g>
  </Svg>
);

// Section icons from Lucide (ISC licence): user-round, heart, briefcase.
const IconUser = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="5" />
    <path d="M20 21a8 8 0 0 0-16 0" />
  </Svg>
);
const IconHeart = (p) => (
  <Svg {...p}>
    <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
  </Svg>
);
const IconBriefcase = (p) => (
  <Svg {...p}>
    <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    <rect width="20" height="14" x="2" y="6" rx="2" />
  </Svg>
);

/* ---------- Torn paper edge ---------- */

const TEAR_PATH =
  'M0,92 L0,38 L18,34 L31,45 L52,28 L66,41 L78,36 L97,49 L120,29 L139,43 L158,31 L171,50 ' +
  'L196,35 L210,22 L233,41 L252,30 L271,47 L290,33 L312,39 L327,24 L350,44 L366,36 ' +
  'L384,52 L409,28 L428,41 L447,33 L461,49 L485,30 L507,42 L526,27 L543,45 L561,37 ' +
  'L580,51 L604,32 L621,41 L640,26 L664,47 L681,35 L702,51 L723,30 L741,42 L760,33 ' +
  'L779,49 L800,25 L822,44 L844,34 L862,53 L885,29 L903,40 L922,30 L945,46 L962,36 ' +
  'L983,52 L1004,28 L1023,42 L1046,33 L1062,49 L1085,24 L1104,41 L1124,34 L1140,51 ' +
  'L1163,31 L1182,44 L1201,29 L1220,47 L1242,35 L1261,50 L1284,27 L1302,42 L1323,33 ' +
  'L1341,48 L1364,30 L1383,40 L1404,25 L1421,41 L1440,32 L1440,200 L0,200 Z';
// The path fills well below its 92-unit box. The edge drifts up a few pixels on
// scroll, and the extra fill keeps the bottom closed (no hairline gap).

function TornEdge({ fill, shade }) {
  const ref = useRef(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const host = svg.parentElement;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const progress = Math.min(1, Math.max(0, 1 - (rect.top + rect.height / 2) / (vh + rect.height)));
      const drift = (progress - 0.5) * 46;
      svg.style.transform = `translate3d(${drift.toFixed(2)}px, ${(drift * 0.14).toFixed(2)}px, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="tear" aria-hidden="true">
      <svg ref={ref} viewBox="0 0 1440 92" preserveAspectRatio="none">
        <path d={TEAR_PATH} fill={shade} transform="translate(-9,-11)" />
        <path d={TEAR_PATH} fill={fill} />
      </svg>
    </div>
  );
}

/* ---------- Poster word: display face fitted to the full width ---------- */

// Width of each poster word at 100px in Bagel Fat One, divided by 100.
// Fixed ratios keep the fitted size stable before and after the web font loads,
// so the page never shifts when the display face swaps in.
// Update a value if its word changes; unknown words use runtime measuring.
const WORD_RATIOS = {
  MOH: 2.21,
  ABOUT: 3.33,
  FAVS: 2.39,
  WORK: 2.86,
  'SAY HI': 3.15,
};

// Height of the hero word box per 1px of font size: 0.84em line box plus the
// 0.105em paint room from `.poster-word--hero .poster-word__inner`.
const HERO_WORD_BOX = 0.84 + 0.105;

// Height of the small viewport (100svh). It stays the same when phone and
// tablet browser bars hide on scroll, so the hero never resizes mid-scroll.
function heroViewportHeight() {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  // Browsers without svh report 0 here; fall back to the live viewport height.
  return height > 0 ? Math.min(window.innerHeight, height) : window.innerHeight;
}

function PosterWord({ text, split = false, className = '', as: Tag = 'div', label, tap = false }) {
  const wrapRef = useRef(null);
  const innerRef = useRef(null);
  const [taps, setTaps] = useState(0);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    const ratio = WORD_RATIOS[text];

    const applyFit = () => {
      const avail = wrap.clientWidth;
      if (avail <= 0) return;
      if (ratio) {
        const widthSize = (avail / ratio) * 0.992;
        let size = widthSize;
        // The hero must fit one screen on tablets and computers. Cap the word
        // by the height left after the header, text, buttons and torn edge,
        // so the buttons and torn edge never drop below the fold. Short
        // landscape phones skip the cap; a tiny word there looks cramped,
        // and a short scroll is fine.
        if (
          wrap.classList.contains('poster-word--hero') &&
          window.matchMedia('(min-width: 761px) and (min-height: 500px)').matches
        ) {
          const hero = wrap.closest('.hero');
          const innerWrap = wrap.parentElement;
          const topBar = hero && hero.querySelector('.hero-top');
          if (hero && innerWrap) {
            const csHero = getComputedStyle(hero);
            const csInner = getComputedStyle(innerWrap);
            const csWrap = getComputedStyle(wrap);
            let fixed =
              parseFloat(csHero.paddingTop) +
              parseFloat(csHero.paddingBottom) +
              (topBar ? topBar.offsetHeight : 0) +
              parseFloat(csWrap.marginTop) +
              parseFloat(csWrap.marginBottom);
            // The inner padding lives on the inner wrapper, not the word.
            let innerPad = parseFloat(csInner.paddingTop) + parseFloat(csInner.paddingBottom);
            for (const child of innerWrap.children) {
              if (child === wrap) continue;
              const cs = getComputedStyle(child);
              fixed +=
                child.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
            }
            const budget = heroViewportHeight() - fixed - innerPad - 4;
            if (budget > 0) size = Math.min(size, budget / HERO_WORD_BOX);
          }
        }
        if (wrap.classList.contains('poster-word--hero')) {
          // A word that no longer fills the width sits centred in the hero.
          wrap.classList.toggle('is-capped', size < widthSize - 0.5);
        }
        const fitted = Math.floor(size * 100) / 100;
        inner.style.fontSize = `${fitted}px`;
        return;
      }
      inner.style.fontSize = '100px';
      const natural = inner.scrollWidth || inner.getBoundingClientRect().width;
      if (natural > 0) {
        inner.style.fontSize = `${((avail / natural) * 100 * 0.992).toFixed(2)}px`;
      }
    };

    let raf = 0;
    const fit = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(applyFit);
    };

    // Fit synchronously before the first paint, so the word never flashes at
    // its CSS default size. Later fits only react to width changes.
    applyFit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    let alive = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (alive) fit();
      });
    }
    window.addEventListener('load', fit);
    window.addEventListener('resize', fit);
    return () => {
      alive = false;
      ro.disconnect();
      window.removeEventListener('load', fit);
      window.removeEventListener('resize', fit);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [text]);

  const chars = Array.from(text);

  return (
    <Tag
      ref={wrapRef}
      className={`poster-word ${split ? 'poster-word--split' : ''} ${
        tap ? 'poster-word--tap' : ''
      } ${className}`}
      aria-label={label || text}
    >
      <span className="poster-word__inner" ref={innerRef} aria-hidden="true">
        {split
          ? chars.map((ch, i) => (
              <span
                className="ch"
                key={`${ch}-${i}`}
                style={{ '--i': i }}
              >
                {/* A tap on the hero word remounts the letter and replays the jump. */}
                <span
                  className={`ch__i${taps > 0 ? ' is-tapped' : ''}`}
                  key={`${i}-${taps}`}
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              </span>
            ))
          : text}
      </span>
      {/* The word ignores pointer events, so a flat layer over its box catches
          taps for the Easter egg without blocking links around it. */}
      {tap && (
        <span
          className="poster-word__tap"
          aria-hidden="true"
          onClick={() => setTaps((n) => n + 1)}
        />
      )}
    </Tag>
  );
}

/* ---------- Small shared bits ---------- */

const Kicker = ({ children, className = '' }) => (
  <span className={`kicker ${className}`}>{children}</span>
);

const Dot = () => <span className="dot" aria-hidden="true" />;

const ArrowButton = ({ children, className = '' }) => (
  <span className={`icon-circle ${className}`} aria-hidden="true">
    {children}
  </span>
);

/* ---------- Data ---------- */

// Profile facts used in more than one place. Edit them here once.
const PROFILE = {
  building: 'EXIFolio',
};

// The deploy workflow reads the latest EXIFolio release and sets this value.
// Local builds use the fallback.
const EXIFOLIO_VERSION = (import.meta.env.VITE_EXIFOLIO_VERSION || '1.0.4').replace(/^v/i, '');

// The hero top bar shows the year of the build that made the site.
const BUILD_YEAR = new Date(__BUILD_DATE__).getUTCFullYear();

const HOBBIES = [
  { key: 'photography', tone: 'red' },
  { key: 'soccer', tone: 'green' },
  { key: 'reading', tone: 'yellow' },
  { key: 'coding', tone: 'ink' },
  { key: 'music', tone: 'red' },
  { key: 'podcasts', tone: 'green' },
];

const PROJECTS = [
  {
    id: 'melo',
    n: '01',
    name: 'Melo',
    href: 'https://github.com/Moh23rd/Melo',
    live: 'https://moh23rd.github.io/Melo/',
    shot: `${import.meta.env.BASE_URL}projects/melo.webp`,
    shotSmall: `${import.meta.env.BASE_URL}projects/melo-sm.webp`,
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'red',
  },
  {
    id: 'sixfold',
    n: '02',
    name: 'Sixfold',
    href: 'https://github.com/Moh23rd/Sixfold',
    live: 'https://moh23rd.github.io/Sixfold/',
    shot: `${import.meta.env.BASE_URL}projects/sixfold.webp`,
    shotSmall: `${import.meta.env.BASE_URL}projects/sixfold-sm.webp`,
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'green',
  },
  {
    id: 'exifolio',
    n: '03',
    name: 'EXIFolio',
    href: 'https://github.com/Moh23rd/EXIFolio',
    download: 'https://github.com/Moh23rd/EXIFolio/releases/latest',
    shot: `${import.meta.env.BASE_URL}projects/exifolio.webp`,
    shotSmall: `${import.meta.env.BASE_URL}projects/exifolio-sm.webp`,
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'yellow',
    version: true,
  },
];

const SOCIALS = [
  { name: 'GitHub', handle: '@Moh23rd', href: 'https://github.com/Moh23rd' },
  { name: 'X', handle: '@Moh23rd', href: 'https://x.com/Moh23rd' },
  {
    name: 'Pexels',
    handle: '@Moh23rd',
    href: 'https://www.pexels.com/@moh23rd-2154063191/',
  },
];

/* ---------- Section links ---------- */

const SECTION_LINKS = [
  { id: 'about', Icon: IconUser },
  { id: 'favourites', Icon: IconHeart },
  { id: 'work', Icon: IconBriefcase },
  { id: 'contact', Icon: IconMail },
];

function SectionNav({ copy }) {
  // The lit link follows a line near the middle of the screen. The last
  // section stays lit until the next one reaches the line, so the pill keeps
  // a section through the ticker too. No link is lit while the hero is shown.
  const [nav, setNav] = useState({ id: '', index: 0 });

  useEffect(() => {
    const sections = SECTION_LINKS.map((s, i) => ({
      id: s.id,
      index: i,
      el: document.getElementById(s.id),
    })).filter((s) => s.el);
    if (!sections.length) return undefined;

    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.48;
      let hit = null;
      for (const s of sections) {
        if (s.el.getBoundingClientRect().top <= line) hit = s;
        else break;
      }
      setNav((cur) => {
        const id = hit ? hit.id : '';
        // Keep the disc where it was while it fades out on the hero.
        const index = hit ? hit.index : cur.index;
        return cur.id === id && cur.index === index ? cur : { id, index };
      });
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const ro = new ResizeObserver(onScroll);
    ro.observe(document.body);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // On phones and tablets the pill slides off the right edge while the
  // visitor scrolls down, so it never sits on the page content. Any scroll
  // up brings it back. It then tucks away after a short rest, so it does not
  // stay over text or buttons. At the top of the page it stays put.
  // Shortcut links and deep links show the pill first, then let it tuck
  // away on the same timer. A very short screen starts with it tucked,
  // because the hero has no room for it.
  const SHORT_QUERY = '(max-width: 1359px) and (max-height: 520px)';
  const [tucked, setTucked] = useState(() => window.matchMedia(SHORT_QUERY).matches);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1359px)');
    const short = window.matchMedia(SHORT_QUERY);
    // The pill follows steady travel in one direction. It moves only after
    // about 12px of travel, so small finger wobbles never make it flicker.
    const TURN = 12;
    // Time the pill waits after an upward scroll stops before it tucks away.
    const REST = 1800;
    let armed = false;
    let lastY = window.scrollY;
    let travel = 0;
    let hidden = short.matches;
    let raf = 0;
    let rest = 0;

    const arm = () => {
      armed = true;
    };
    const sync = (next) => {
      if (hidden === next) return;
      hidden = next;
      setTucked(next);
    };
    const stopRest = () => {
      if (rest) window.clearTimeout(rest);
      rest = 0;
    };
    const restSoon = () => {
      stopRest();
      rest = window.setTimeout(() => {
        rest = 0;
        if (!narrow.matches || window.scrollY <= 8) return;
        travel = 0;
        sync(true);
      }, REST);
    };
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (!armed) {
        // A deep link, shortcut or restored scroll lands with the pill on
        // screen, then lets the resting timer tuck it away.
        if (narrow.matches && y > 8) restSoon();
        return;
      }
      if (!narrow.matches) {
        travel = 0;
        stopRest();
        sync(false);
        return;
      }
      if (y <= 0) {
        travel = 0;
        stopRest();
        // A very short screen has no room for the pill at the top either.
        sync(short.matches);
        return;
      }
      if (dy === 0) return;
      if ((travel > 0 && dy < 0) || (travel < 0 && dy > 0)) travel = 0;
      travel += dy;
      if (travel >= TURN) {
        travel = 0;
        stopRest();
        sync(true);
      } else if (travel <= -TURN) {
        travel = 0;
        // Keep the pill up while the visitor scrolls, then tuck it once
        // the page is still so it covers nothing at rest.
        restSoon();
        sync(false);
      } else if (dy < 0) {
        restSoon();
      }
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    const onMode = () => {
      stopRest();
      lastY = window.scrollY;
      travel = 0;
      // Turning a phone sideways can leave it on a short screen where the
      // pill has no room, so keep it tucked there. If the pill comes back
      // mid-page after a resize, let it rest tucked on the usual timer.
      sync(short.matches);
      if (!short.matches && narrow.matches && window.scrollY > 8) restSoon();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchstart', arm, { passive: true });
    window.addEventListener('wheel', arm, { passive: true });
    window.addEventListener('keydown', arm);
    window.addEventListener('pointerdown', arm, { passive: true });
    narrow.addEventListener('change', onMode);
    short.addEventListener('change', onMode);
    // A deep-link jump can land before this effect starts listening for
    // scroll events, so check once on the next frame too.
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      if (!armed && narrow.matches && window.scrollY > 8) restSoon();
    });
    return () => {
      stopRest();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchstart', arm);
      window.removeEventListener('wheel', arm);
      window.removeEventListener('keydown', arm);
      window.removeEventListener('pointerdown', arm);
      narrow.removeEventListener('change', onMode);
      short.removeEventListener('change', onMode);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const active = nav.id;
  const thumbIndex = nav.index;
  const links = SECTION_LINKS.map((s) => ({ ...s, label: copy.nav[s.id] }));

  return (
    <nav
      className={`section-nav${active ? '' : ' is-idle'}${tucked ? ' is-tucked' : ''}`}
      aria-label={copy.nav.sections}
    >
      {/* One ink disc glides between the icons and carries the active icon.
          CSS sizes the icons and gap, and turns --thumb-index into the move. */}
      <span
        className="section-nav__thumb"
        aria-hidden="true"
        style={{ '--thumb-index': thumbIndex }}
      >
        {SECTION_LINKS.map(({ id, Icon }, i) => (
          <Icon key={id} className={i === thumbIndex ? 'is-on' : undefined} />
        ))}
      </span>
      {links.map(({ id, label, Icon }) => (
        <a
          key={id}
          href={`#${id}`}
          className={`section-nav__link${active === id ? ' is-active' : ''}`}
          aria-label={label}
          data-label={label}
          aria-current={active === id ? 'location' : undefined}
        >
          <Icon />
        </a>
      ))}
    </nav>
  );
}

/* ---------- Sections ---------- */

// Pill button plus a dark dropdown, the same picker the demo film shows.
// The menu is a list of buttons, so mouse, touch and keyboard all work.
function LanguagePicker({ lang, label, onChange }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const optRefs = useRef([]);
  const current = Math.max(0, LANGS.findIndex((l) => l.code === lang));
  const active = LANGS[current];

  const close = (refocus) => {
    setOpen(false);
    if (refocus && btnRef.current) btnRef.current.focus();
  };
  const openAt = (index) => {
    setCursor(index);
    setOpen(true);
  };
  const choose = (code) => {
    setOpen(false);
    if (code !== lang) onChange(code);
  };

  // Put focus on the highlighted option when the menu opens.
  useEffect(() => {
    if (!open) return;
    const el = optRefs.current[cursor];
    if (el) el.focus();
  }, [open]);

  // A press outside the picker closes the menu.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const focusAt = (index) => {
    setCursor(index);
    const el = optRefs.current[index];
    if (el) el.focus();
  };
  const onButtonKey = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openAt(current);
    }
  };
  const onMenuKey = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusAt((cursor + 1) % LANGS.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusAt((cursor - 1 + LANGS.length) % LANGS.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusAt(LANGS.length - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="lang-picker" ref={wrapRef}>
      <button
        type="button"
        ref={btnRef}
        className="lang-pill"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? 'lang-menu' : undefined}
        onClick={() => (open ? close(false) : openAt(current))}
        onKeyDown={onButtonKey}
      >
        <span className="lang-pill__code" lang={active.code}>
          {active.label}
        </span>
        <svg className="lang-pill__chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            d="M5 9l7 7 7-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <div className="lang-menu" id="lang-menu" role="listbox" aria-label={label} onKeyDown={onMenuKey}>
          {LANGS.map((l, i) => (
            <button
              key={l.code}
              type="button"
              role="option"
              aria-selected={l.code === lang}
              tabIndex={-1}
              lang={l.code}
              className={`lang-option${l.code === lang ? ' is-active' : ''}`}
              ref={(el) => {
                optRefs.current[i] = el;
              }}
              onClick={() => choose(l.code)}
              onMouseEnter={() => setCursor(i)}
            >
              <span className="lang-option__code">{l.label}</span>
              <span className="lang-option__name">{l.name}</span>
              <span className="lang-option__check" aria-hidden="true">
                <IconCheck size={16} />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Hero({ copy, lang, onLangChange }) {
  return (
    <section className="hero" id="top">
      <header className="hero-top">
        <a
          className="brand"
          href="https://github.com/Moh23rd"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={copy.hero.brandAria}
        >
          <span className="brand__dot" aria-hidden="true" />
          MOH23RD
        </a>
        <span className="hero-top__label">
          {copy.hero.portfolio} <Dot /> {BUILD_YEAR}
        </span>
        <div className="hero-top__actions">
          <LanguagePicker lang={lang} label={copy.langLabel} onChange={onLangChange} />
          <a className="round-btn" href="#about" aria-label={copy.hero.scrollAria}>
            <IconArrowDown size={20} />
          </a>
        </div>
      </header>

      <div className="hero-inner">
        <Kicker className="reveal">
          {copy.hero.kicker} <Dot /> {copy.hero.kickerName}
        </Kicker>

        <PosterWord text="MOH" split as="h1" className="poster-word--hero reveal" label="MOH23RD" tap />

        <p className="hero-tagline reveal" style={{ '--i': 1 }}>
          {copy.hero.taglineBefore}
          <span className="hl">{copy.hero.taglineHighlight}</span>
          {copy.hero.taglineAfter}
        </p>

        <p className="hero-meta reveal" style={{ '--i': 2 }}>
          <span>
            {copy.hero.building} {PROFILE.building}
          </span>
        </p>

        <div className="btn-row reveal" style={{ '--i': 3 }}>
          <a className="btn btn--solid" href="#work">
            {copy.hero.seeProjects}
            <ArrowButton>
              <IconArrowRight size={18} />
            </ArrowButton>
          </a>
          <a className="btn btn--ghost" href="#contact">
            {copy.hero.sayHi}
            <ArrowButton>
              <IconArrowUpRight size={18} />
            </ArrowButton>
          </a>
        </div>
      </div>

      <TornEdge fill="var(--cream)" shade="var(--cream-deep)" />
    </section>
  );
}

function About({ copy }) {
  return (
    <section className="section about" id="about">
      <div className="poster-top">
        <Kicker>
          01 <Dot /> {copy.about.kicker}
        </Kicker>
        <Kicker className="kicker--muted">MOH23RD</Kicker>
      </div>

      <PosterWord text={copy.about.poster} as="h2" className="reveal" label={copy.about.posterLabel} />

      <div className="about-lead reveal" style={{ '--i': 1 }}>
        <p>{fill(copy.about.lead, { stack: copy.about.stack, building: PROFILE.building })}</p>
      </div>

      <div className="rows">
        <article className="row reveal">
          <span className="row__num" aria-hidden="true">
            01
          </span>
          <div className="row__body">
            <Kicker className="row__label">{copy.about.buildingLabel}</Kicker>
            <p className="row__value">
              <span className="live-dot" aria-hidden="true" />
              {PROFILE.building}
            </p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 1 }}>
          <span className="row__num" aria-hidden="true">
            02
          </span>
          <div className="row__body">
            <Kicker className="row__label">{copy.about.buildWithLabel}</Kicker>
            <p className="row__value">{copy.about.stack}</p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 2 }}>
          <span className="row__num" aria-hidden="true">
            03
          </span>
          <div className="row__body">
            <Kicker className="row__label">{copy.about.hobbiesLabel}</Kicker>
            <ul className="chips" aria-label={copy.about.hobbiesLabel}>
              {HOBBIES.map((h) => (
                <li key={h.key} className={`chip chip--${h.tone}`}>
                  {copy.about.hobbies[h.key]}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}

function Ticker({ copy }) {
  const ref = useRef(null);
  const items = [
    fill(copy.ticker.building, { building: PROFILE.building }),
    'UI/UX',
    ...HOBBIES.map((h) => copy.about.hobbies[h.key]),
  ];

  // Stop the moving text while the bar is off screen. CSS also pauses it
  // under the pointer on devices that hover.
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      el.classList.toggle('is-paused', !entry.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const group = (hidden) => (
    <span className="ticker__group" aria-hidden={hidden ? 'true' : undefined}>
      {items.map((item) => (
        <span className="ticker__item" key={item}>
          {item}
          <span className="ticker__sep" aria-hidden="true" />
        </span>
      ))}
    </span>
  );

  return (
    <div className="ticker" aria-hidden="true" ref={ref}>
      <div className="ticker__track">
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}

function Favourites({ copy }) {
  return (
    <section className="section favourites" id="favourites">
      <div className="poster-top">
        <Kicker>
          02 <Dot /> {copy.favourites.kicker}
        </Kicker>
        <Kicker className="kicker--muted">{copy.favourites.muted}</Kicker>
      </div>

      <PosterWord
        text={copy.favourites.poster}
        as="h2"
        className="poster-word--redshadow reveal"
        label={copy.favourites.posterLabel}
      />

      <p className="meta-line reveal" style={{ '--i': 1 }}>
        <span>The Mortal Instruments</span>
        <Dot />
        <span>Wuthering Waves</span>
      </p>

      <div className="fav-grid">
        <div className="fav-cell reveal">
          <a
            className="fav-card fav-card--red"
            href="https://shadowhunters.com/shadowhunters-novels/the-mortal-instruments/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="fav-card__top">
              <Kicker>
                01 <Dot /> {copy.favourites.bookKicker}
              </Kicker>
              <ArrowButton className="fav-card__icon">
                <IconBook size={22} />
              </ArrowButton>
            </div>
            <h3 className="fav-card__title">The Mortal Instruments</h3>
            <p className="fav-card__foot">
              <span className="fav-card__tag">{copy.favourites.bookTag}</span>
              <span className="fav-card__by">{copy.favourites.bookBy}</span>
            </p>
            <span className="sr-only">{copy.favourites.external}</span>
          </a>
        </div>

        <div className="fav-cell reveal" style={{ '--i': 1 }}>
          <a
            className="fav-card fav-card--ink"
            href="https://wutheringwaves.kurogames.com/main?lang=en"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="fav-card__top">
              <Kicker>
                02 <Dot /> {copy.favourites.gameKicker}
              </Kicker>
              <ArrowButton className="fav-card__icon">
                <IconGame size={22} />
              </ArrowButton>
            </div>
            <h3 className="fav-card__title">Wuthering Waves</h3>
            <p className="fav-card__foot">
              <span className="fav-card__tag">{copy.favourites.gameTag}</span>
            </p>
            <span className="sr-only">{copy.favourites.external}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

function Work({ copy }) {
  const [zoom, setZoom] = useState(null);
  const zoomTrigger = useRef(null);
  const zoomClose = useRef(null);

  const closeZoom = () => {
    setZoom(null);
    window.requestAnimationFrame(() => {
      if (zoomTrigger.current) zoomTrigger.current.focus();
    });
  };

  // While a screenshot is open: stop the page scroll, keep the page width
  // steady, close on Esc, and keep Tab on the close button.
  useEffect(() => {
    if (!zoom) return undefined;
    // Move focus to the close button as the dialog opens.
    if (zoomClose.current) zoomClose.current.focus();
    const html = document.documentElement;
    const sbw = Math.max(0, window.innerWidth - html.clientWidth);
    html.style.setProperty('--sbw', `${sbw}px`);
    html.classList.add('modal-open');
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeZoom();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        if (zoomClose.current) zoomClose.current.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      html.classList.remove('modal-open');
      html.style.removeProperty('--sbw');
      window.removeEventListener('keydown', onKey);
    };
  }, [zoom]);

  return (
    <section className="section work" id="work">
      <div className="poster-top">
        <Kicker className="kicker--yellow">
          03 <Dot /> {copy.work.kicker}
        </Kicker>
        <Kicker className="kicker--dim">{copy.work.muted}</Kicker>
      </div>

      <PosterWord
        text={copy.work.poster}
        as="h2"
        className="poster-word--redshadow reveal"
        label={copy.work.posterLabel}
      />

      <p className="meta-line meta-line--dim reveal" style={{ '--i': 1 }}>
        <span>Melo</span>
        <Dot />
        <span>Sixfold</span>
        <Dot />
        <span>EXIFolio</span>
      </p>

      <div className="project-list">
        {PROJECTS.map((p, i) => {
          const loc = copy.work.projects[p.id];
          const shot = (
            <img
              src={p.shot}
              srcSet={`${p.shotSmall} 400w, ${p.shot} 607w`}
              sizes="(min-width: 940px) 340px, (min-width: 761px) 245px, 215px"
              alt={loc.alt}
              width={p.shotWidth}
              height={p.shotHeight}
              loading="lazy"
              decoding="async"
            />
          );
          return (
            <article
              key={p.name}
              className={`project-card project-card--${p.theme} reveal`}
              style={{ '--i': i }}
            >
              <div className="project-card__top">
                <Kicker>
                  {copy.work.projectLabel} {p.n}
                </Kicker>
                <span className="status-pill status-pill--plain">
                  {p.version ? fill(copy.work.version, { version: EXIFOLIO_VERSION }) : copy.work.openSource}
                </span>
              </div>

              <h3 className="project-card__name">{p.name}</h3>

              <figure className="project-card__shot">
                {p.live ? (
                  <a
                    className="project-card__shot-link"
                    href={p.live}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={fill(copy.work.liveAria, { name: p.name })}
                  >
                    {shot}
                  </a>
                ) : (
                  shot
                )}
                <button
                  type="button"
                  className="shot-expand"
                  aria-label={fill(copy.work.expandAria, { name: p.name })}
                  onClick={(event) => {
                    zoomTrigger.current = event.currentTarget;
                    setZoom(p);
                  }}
                >
                  <IconExpand size={18} />
                </button>
              </figure>

              <div className="project-card__bottom">
                <p className="project-card__built">
                  {copy.work.builtWith} <strong>{loc.tech}</strong>
                </p>
                <p className="project-card__desc">{loc.desc}</p>
                <div className="project-card__actions">
                  {p.live && (
                    <a
                      className="project-card__cta project-card__cta--primary"
                      href={p.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={fill(copy.work.liveAria, { name: p.name })}
                    >
                      {copy.work.live}
                      <ArrowButton>
                        <IconArrowUpRight size={18} />
                      </ArrowButton>
                    </a>
                  )}
                  {p.download && (
                    <a
                      className="project-card__cta project-card__cta--primary"
                      href={p.download}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={fill(copy.work.getAppAria, { name: p.name })}
                    >
                      {copy.work.getApp}
                      <ArrowButton>
                        <IconArrowDown size={18} />
                      </ArrowButton>
                    </a>
                  )}
                  <a
                    className="project-card__cta project-card__cta--ghost"
                    href={p.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={fill(copy.work.sourceAria, { name: p.name })}
                  >
                    {copy.work.source}
                    <IconArrowUpRight size={16} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {zoom && (
        <div
          className="shot-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shot-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeZoom();
          }}
        >
          <div className="shot-modal__inner">
            <div className="shot-modal__bar">
              <p className="shot-modal__name" id="shot-modal-title">
                {zoom.n} <Dot /> {zoom.name}{' '}
                <span className="shot-modal__tag">{copy.work.screenshot}</span>
              </p>
              <span className="shot-modal__hint" aria-hidden="true">
                {copy.work.escHint}
              </span>
              <button
                type="button"
                className="shot-modal__close"
                ref={zoomClose}
                onClick={closeZoom}
                aria-label={copy.work.closeAria}
              >
                <IconClose size={22} />
              </button>
            </div>
            <figure className="shot-modal__box" style={{ '--shot-accent': `var(--${zoom.theme})` }}>
              <img
                src={zoom.shot}
                alt={copy.work.projects[zoom.id].alt}
                width={zoom.shotWidth}
                height={zoom.shotHeight}
                decoding="async"
              />
            </figure>
          </div>
        </div>
      )}
    </section>
  );
}

const EMAIL = 'mohrd9685@gmail.com';
const SITE_URL = 'https://moh23rd.github.io/portfolio/';
const SOURCE_URL = 'https://github.com/Moh23rd/portfolio';

// The shared link names the current language, so the next visitor sees the
// same language and not the English default.
const shareUrl = (lang) => `${SITE_URL}?lang=${encodeURIComponent(lang)}`;

// The manifest link follows the language, so the app shortcuts and install
// text use the same language as the page.
const MANIFEST_FILES = {
  en: 'manifest.webmanifest',
  fr: 'manifest.fr.webmanifest',
  ja: 'manifest.ja.webmanifest',
};

// The "Save contact" button downloads the card that matches the page language.
const CONTACT_CARDS = {
  en: 'moh23rd.vcf',
  fr: 'moh23rd-fr.vcf',
  ja: 'moh23rd-ja.vcf',
};

// Copy text with the async clipboard API, and fall back to a hidden field for
// older browsers and plain http.
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Try the fallback below.
  }
  try {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(field);
    try {
      field.select();
      field.setSelectionRange(0, text.length);
      return document.execCommand('copy');
    } finally {
      field.remove();
    }
  } catch {
    return false;
  }
}

function CopyEmailButton({ labels }) {
  const [state, setState] = useState('idle');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const ok = await copyText(EMAIL);
    setState(ok ? 'copied' : 'error');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2200);
  };

  const copied = state === 'copied';
  const failed = state === 'error';
  return (
    <button
      type="button"
      className={`copy-email${copied ? ' is-copied' : ''}${failed ? ' is-error' : ''}`}
      onClick={copy}
      aria-label={copied ? labels.copiedAria : failed ? labels.failedAria : labels.idleAria}
    >
      <span className="copy-email__label" aria-hidden="true">
        {copied ? labels.copied : failed ? labels.failed : labels.idle}
      </span>
      <span className="copy-email__icon" aria-hidden="true">
        {copied ? <IconCheck size={18} /> : failed ? <IconClose size={18} /> : <IconCopy size={18} />}
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {copied
          ? fill(labels.copiedStatus, { email: EMAIL })
          : failed
            ? labels.failedStatus
            : ''}
      </span>
    </button>
  );
}

function ShareButton({ labels, url }) {
  const [state, setState] = useState('idle');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = (next) => {
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2200);
  };

  const share = async () => {
    // Phones and some computers open the system share sheet.
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: labels.sheetTitle, url });
        flash('shared');
        return;
      } catch (error) {
        // A closed share sheet is not an error.
        if (error && error.name === 'AbortError') return;
      }
    }
    const ok = await copyText(url);
    flash(ok ? 'copied' : 'error');
  };

  const shared = state === 'shared';
  const copied = state === 'copied';
  const failed = state === 'error';
  return (
    <button
      type="button"
      className={`tool-btn${shared || copied ? ' is-copied' : ''}${failed ? ' is-error' : ''}`}
      onClick={share}
      aria-label={
        shared
          ? labels.sharedAria
          : copied
            ? labels.copiedAria
            : failed
              ? labels.failedAria
              : labels.idleAria
      }
    >
      <span className="tool-btn__label" aria-hidden="true">
        {shared ? labels.shared : copied ? labels.copied : failed ? labels.failed : labels.idle}
      </span>
      <span className="tool-btn__icon" aria-hidden="true">
        {shared || copied ? (
          <IconCheck size={18} />
        ) : failed ? (
          <IconClose size={18} />
        ) : (
          <IconShare size={18} />
        )}
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {shared
          ? labels.sharedStatus
          : copied
            ? labels.copiedStatus
            : failed
              ? labels.failedStatus
              : ''}
      </span>
    </button>
  );
}

function Contact({ copy, lang }) {
  const updated = new Intl.DateTimeFormat(lang, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(__BUILD_DATE__));

  return (
    <section className="section contact" id="contact">
      <TornEdge fill="var(--red)" shade="var(--red-deep)" />

      <div className="poster-top">
        <Kicker>
          04 <Dot /> {copy.contact.kicker}
        </Kicker>
        <Kicker>{copy.contact.sayHello}</Kicker>
      </div>

      <PosterWord
        text={copy.contact.poster}
        split
        as="h2"
        className="poster-word--paper-shadow reveal"
        label={copy.contact.posterLabel}
      />

      <p className="meta-line reveal" style={{ '--i': 1 }}>
        <span>{copy.contact.email}</span>
        <Dot />
        <span>GitHub</span>
        <Dot />
        <span>X</span>
        <Dot />
        <span>Pexels</span>
      </p>

      <div className="contact-body">
        <div className="contact-direct reveal">
          <div className="email-row">
            <a className="email-pill" href={`mailto:${EMAIL}`}>
              <span className="email-pill__text">{EMAIL}</span>
              <ArrowButton>
                <IconMail size={20} />
              </ArrowButton>
            </a>
            <CopyEmailButton labels={copy.contact.copy} />
          </div>
          <div className="contact-tools">
            <a
              className="tool-btn"
              href={`${import.meta.env.BASE_URL}${CONTACT_CARDS[lang] || CONTACT_CARDS.en}`}
              type="text/vcard"
              download="Moh23rd.vcf"
            >
              <span className="tool-btn__label">{copy.contact.saveContact}</span>
              <span className="tool-btn__icon" aria-hidden="true">
                <IconDownload size={18} />
              </span>
            </a>
            <ShareButton labels={copy.contact.share} url={shareUrl(lang)} />
          </div>
        </div>

        <div className="socials reveal" style={{ '--i': 1 }}>
          {SOCIALS.map((s) => (
            <a
              key={s.name}
              className="social"
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={fill(copy.contact.socialAria, { name: s.name, handle: s.handle })}
            >
              <span className="social__name">
                {s.name}
                <span className="social__handle">{s.handle}</span>
              </span>
              <ArrowButton>
                <IconArrowUpRight size={18} />
              </ArrowButton>
            </a>
          ))}
        </div>
      </div>

      <footer className="site-footer">
        <span>
          <span className="site-footer__chunk">
            MOH23RD <Dot />
          </span>{' '}
          <span className="site-footer__chunk">
            {copy.contact.footer.portfolio} <Dot />
          </span>{' '}
          <span className="site-footer__chunk">
            {copy.contact.footer.builtForFun} <Dot />
          </span>{' '}
          <span className="site-footer__chunk">
            <a
              className="site-footer__link"
              href={SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.contact.footer.source}
            </a>{' '}
            <Dot />
          </span>{' '}
          <span className="site-footer__chunk">
            {fill(copy.contact.footer.updated, { date: updated })}
          </span>
        </span>
        <a href="#top" className="to-top">
          {copy.contact.footer.backToTop}{' '}
          <IconArrowDown size={16} style={{ transform: 'rotate(180deg)' }} />
        </a>
      </footer>
    </section>
  );
}

/* ---------- App ---------- */

export default function App() {
  const [lang, setLang] = useState(initialLang);
  const copy = STRINGS[lang];

  const changeLang = (next) => {
    if (!STRINGS[next]) return;
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Storage can be blocked.
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState(null, '', url);
    } catch {
      // Keep working when history cannot change.
    }
  };

  // Keep the document language, tab title and preview text in step with the
  // chosen language.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = copy.meta.title;
    const meta = (selector, content) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    meta('meta[name="description"]', copy.meta.description);
    meta('meta[property="og:title"]', copy.meta.title);
    meta('meta[property="og:description"]', copy.meta.description);
    meta('meta[property="og:locale"]', copy.meta.ogLocale);
    meta('meta[name="twitter:title"]', copy.meta.title);
    meta('meta[name="twitter:description"]', copy.meta.description);
    // Each language is its own page for search engines. Keep the canonical
    // link and og:url in step with the sitemap and alternate-language links.
    const pageUrl = lang === 'en' ? SITE_URL : shareUrl(lang);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', pageUrl);
    meta('meta[property="og:url"]', pageUrl);
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      manifest.setAttribute(
        'href',
        `${import.meta.env.BASE_URL}${MANIFEST_FILES[lang] || MANIFEST_FILES.en}`
      );
    }
  }, [lang, copy]);

  // Home screen shortcuts and the 404 page can open the site with a hash
  // such as #work or #contact. React draws the sections after the browser's
  // own hash jump, so jump once more when the sections exist, and again when
  // fonts finish. Stop as soon as the visitor starts moving the page.
  useEffect(() => {
    // A malformed or unknown hash is ignored, never an error.
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return undefined;
    }
    if (!id) return undefined;
    const target = document.getElementById(id);
    if (!target) return undefined;

    let stopped = false;
    let raf = 0;
    const jump = () => {
      if (stopped) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top, behavior: 'instant' });
    };
    const stop = () => {
      stopped = true;
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('load', jump);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', stop);
      window.removeEventListener('pointerdown', stop);
    };
    jump();
    raf = window.requestAnimationFrame(jump);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(jump);
    window.addEventListener('load', jump);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchmove', stop, { passive: true });
    window.addEventListener('keydown', stop);
    window.addEventListener('pointerdown', stop);
    return stop;
  }, []);

  // Pause the looping word wobble and live dots while they are off screen.
  // An open page then does no drawing work for parts nobody can see.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.poster-word--split, .live-dot'));
    if (!els.length || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
        });
      },
      { rootMargin: '32px 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Scroll reveal: all content stays visible until the visitor scrolls.
  // This keeps full-page captures and no-JS views complete.
  useEffect(() => {
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!items.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let armed = false;
    let waiting = 0;
    let settle = 0;

    const teardown = () => {
      io.disconnect();
      window.removeEventListener('wheel', arm);
      window.removeEventListener('touchmove', arm);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      if (settle) window.clearTimeout(settle);
      settle = 0;
    };
    const show = (el) => {
      if (el.classList.contains('is-in')) return;
      el.classList.add('is-in');
      io.unobserve(el);
      waiting -= 1;
      // Every item has shown: drop the watcher and its listeners.
      if (waiting <= 0) teardown();
    };
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) show(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    const arm = () => {
      if (armed) return;
      armed = true;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      waiting = 0;
      items.forEach((el) => {
        if (el.getBoundingClientRect().top >= vh) {
          el.classList.add('reveal--armed');
          io.observe(el);
          waiting += 1;
        }
      });
      if (waiting === 0) teardown();
    };
    const onKey = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'End' || e.key === ' ') {
        arm();
      }
    };

    // The observer ignores the bottom 8% of the screen. When scrolling stops
    // with a waiting item in that band, reveal it so visible text is not left
    // hidden until the next scroll.
    const revealVisible = () => {
      settle = 0;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      items.forEach((el) => {
        if (waiting <= 0) return;
        if (!el.classList.contains('is-in') && el.classList.contains('reveal--armed')) {
          const r = el.getBoundingClientRect();
          if (r.top < vh && r.bottom > 0) show(el);
        }
      });
    };
    const onScroll = () => {
      if (!armed) return;
      if (settle) window.clearTimeout(settle);
      settle = window.setTimeout(revealVisible, 140);
    };

    window.addEventListener('wheel', arm, { passive: true, once: true });
    window.addEventListener('touchmove', arm, { passive: true, once: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return teardown;
  }, []);

  return (
    <>
      <a className="skip-link" href="#about">
        {copy.skip}
      </a>

      {/* CSS fixes the pill to the right edge. In page order it comes before
          the main content, so keyboard and screen reader users reach the
          section links near the top. */}
      <SectionNav copy={copy} />

      <main>
        <Hero copy={copy} lang={lang} onLangChange={changeLang} />
        <About copy={copy} />
        <Ticker copy={copy} />
        <Favourites copy={copy} />
        <Work copy={copy} />
        <Contact copy={copy} lang={lang} />
      </main>
    </>
  );
}
