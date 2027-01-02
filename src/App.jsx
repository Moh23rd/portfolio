import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  DEFAULT_RELEASES,
  EMAIL,
  FAVOURITES,
  GITHUB_URL,
  MANIFEST_FILES,
  PROFILE,
  PROJECTS,
  SOCIALS,
  SOURCE_URL,
  downloadsFor,
  findProject,
  ogImageUrlForLang,
  projectFromPath,
  projectOgImageUrlForLang,
  projectPathForLang,
  projectUrlForLang,
  sitePathForLang,
  siteUrlForLang,
} from './data.js';
import { LANGS, STRINGS, LANG_STORAGE_KEY, fill, initialLang } from './i18n.js';
import {
  MOTION_STORAGE_KEY,
  applyReducedMotion,
  initialReducedMotion,
  motionIsReduced,
  saveReducedMotion,
} from './motion.js';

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
// Lucide tv-minimal-play (ISC licence).
const IconAnime = (p) => (
  <Svg {...p}>
    <rect width="20" height="14" x="2" y="3" rx="2" />
    <path d="M10 7.75a.75.75 0 0 1 1.142-.638l3.664 2.249a.75.75 0 0 1 0 1.278l-3.664 2.25a.75.75 0 0 1-1.142-.64z" />
    <path d="M7 21h10" />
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

function TornEdge({ fill, shade, reduceMotion = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    if (reduceMotion) {
      svg.style.transform = '';
      return undefined;
    }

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
    return undefined;
  }, [reduceMotion]);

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
        if (
          wrap.classList.contains('poster-word--project') &&
          window.matchMedia('(min-width: 761px)').matches
        ) {
          size = Math.min(size, 230);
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
        let size = (avail / natural) * 100 * 0.992;
        if (
          wrap.classList.contains('poster-word--project') &&
          window.matchMedia('(min-width: 761px)').matches
        ) {
          size = Math.min(size, 230);
        }
        inner.style.fontSize = `${size.toFixed(2)}px`;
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

// The deploy workflow reads the latest project versions and sets the VITE_*
// values. Local builds use the fallbacks in src/data.js.
const cleanVersion = (value, fallback) => {
  const clean = String(value || '').trim().replace(/^v/i, '');
  return /^[0-9A-Za-z][0-9A-Za-z._-]*$/.test(clean) ? clean : fallback;
};
const cleanCommit = (value, fallback) => {
  const clean = String(value || '').trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(clean) ? clean.slice(0, 7) : fallback;
};
const cleanDate = (value, fallback) => {
  const clean = String(value || '').trim();
  const time = Date.parse(`${clean}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) && !Number.isNaN(time) ? clean : fallback;
};
const RELEASES = {
  melo: {
    commit: cleanCommit(import.meta.env.VITE_MELO_COMMIT, DEFAULT_RELEASES.melo.commit),
    date: cleanDate(import.meta.env.VITE_MELO_DATE, DEFAULT_RELEASES.melo.date),
  },
  sixfold: {
    version: cleanVersion(import.meta.env.VITE_SIXFOLD_VERSION, DEFAULT_RELEASES.sixfold.version),
    date: cleanDate(import.meta.env.VITE_SIXFOLD_DATE, DEFAULT_RELEASES.sixfold.date),
  },
  exifolio: {
    version: cleanVersion(import.meta.env.VITE_EXIFOLIO_VERSION, DEFAULT_RELEASES.exifolio.version),
    date: cleanDate(import.meta.env.VITE_EXIFOLIO_DATE, DEFAULT_RELEASES.exifolio.date),
  },
  phonokeep: {
    version: cleanVersion(import.meta.env.VITE_PHONOKEEP_VERSION, DEFAULT_RELEASES.phonokeep.version),
    date: cleanDate(import.meta.env.VITE_PHONOKEEP_DATE, DEFAULT_RELEASES.phonokeep.date),
  },
};
const VERSIONS = {
  sixfold: RELEASES.sixfold.version,
  exifolio: RELEASES.exifolio.version,
  phonokeep: RELEASES.phonokeep.version,
};

// Release asset lists for the Android Download block. The deploy workflow sets
// these; local builds fall back to the files in src/data.js.
const RELEASE_ASSET_ENV = {
  exifolio: import.meta.env.VITE_EXIFOLIO_ASSETS,
  phonokeep: import.meta.env.VITE_PHONOKEEP_ASSETS,
};

// The home page links the name in "Currently building" to its project page.
const buildingHrefForLang = (lang) =>
  `${import.meta.env.BASE_URL}${projectPathForLang(lang, PROFILE.buildingId)}`;

function formatReleaseDate(lang, iso) {
  return new Intl.DateTimeFormat(lang, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

// The top bar year and the footer "Updated" date follow the visitor's clock,
// so they stay correct after New Year with no new build.
const currentYear = () => new Date().getFullYear();

function formatUpdated(lang) {
  return new Intl.DateTimeFormat(lang, {
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

const HOBBIES = [
  { key: 'photography', tone: 'red' },
  { key: 'soccer', tone: 'green' },
  { key: 'reading', tone: 'yellow' },
  { key: 'coding', tone: 'ink' },
  { key: 'music', tone: 'red' },
  { key: 'podcasts', tone: 'green' },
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
  const [coveringContact, setCoveringContact] = useState(false);
  const navRef = useRef(null);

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

      // The pill must never sit on Contact buttons or links. Measure its
      // resting box and hide it whenever Contact controls would fall under it.
      const navEl = navRef.current;
      let overlapsContact = false;
      if (navEl && navEl.offsetWidth) {
        const cs = getComputedStyle(navEl);
        const right = parseFloat(cs.right) || 0;
        const bottom = parseFloat(cs.bottom) || 0;
        const pad = 8;
        const box = {
          left: window.innerWidth - right - navEl.offsetWidth - pad,
          right: window.innerWidth - right + pad,
          top: window.innerHeight - bottom - navEl.offsetHeight - pad,
          bottom: window.innerHeight - bottom + pad,
        };
        overlapsContact = Array.from(
          document.querySelectorAll('#contact a, #contact button')
        ).some((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.right > box.left &&
            r.left < box.right &&
            r.bottom > box.top &&
            r.top < box.bottom
          );
        });
      }
      setCoveringContact((cur) => (cur === overlapsContact ? cur : overlapsContact));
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
      ref={navRef}
      className={`section-nav${active ? '' : ' is-idle'}${tucked ? ' is-tucked' : ''}${
        coveringContact ? ' is-covering-contact' : ''
      }`}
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
    if (btnRef.current) btnRef.current.focus();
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
        aria-label={`${label}: ${active.label} — ${active.name}`}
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

function Brand({ href, label, external = false }) {
  return (
    <a
      className="brand"
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      aria-label={label}
    >
      <span className="brand__dot" aria-hidden="true" />
      MOH23RD
    </a>
  );
}

function Hero({ copy, lang, onLangChange, reduceMotion }) {
  return (
    <section className="hero" id="top">
      <header className="hero-top">
        <Brand href={GITHUB_URL} label={copy.hero.brandAria} external />
        <span className="hero-top__label">
          {copy.hero.portfolio} <Dot /> {currentYear()}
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
            {copy.hero.building}{' '}
            <a className="inline-link" href={buildingHrefForLang(lang)}>
              {PROFILE.building}
            </a>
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

      <TornEdge fill="var(--cream)" shade="var(--cream-deep)" reduceMotion={reduceMotion} />
    </section>
  );
}

function About({ copy, lang }) {
  return (
    <section className="section about" id="about" tabIndex={-1}>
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
              <a className="inline-link" href={buildingHrefForLang(lang)}>
                {PROFILE.building}
              </a>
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

function Ticker({ copy, lang }) {
  const ref = useRef(null);
  const href = buildingHrefForLang(lang);
  const buildingTemplate = copy.ticker.building.split('{building}');
  const buildingItem = (hidden) => (
    <>
      {buildingTemplate[0]}
      <a className="ticker__link" href={href} tabIndex={hidden ? -1 : undefined}>
        {PROFILE.building}
      </a>
      {buildingTemplate[1] || ''}
    </>
  );
  const items = [
    { key: 'building', render: (hidden) => buildingItem(hidden) },
    { key: 'uiux', render: () => 'UI/UX' },
    ...HOBBIES.map((h) => ({
      key: h.key,
      render: () => copy.about.hobbies[h.key],
    })),
  ];

  // Stop the moving text while the bar is off screen. CSS also pauses it
  // under the pointer on devices that hover and while a link has focus.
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
        <span className="ticker__item" key={item.key}>
          {item.render(hidden)}
          <span className="ticker__sep" aria-hidden="true" />
        </span>
      ))}
    </span>
  );

  return (
    <div className="ticker" ref={ref}>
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
        {FAVOURITES.map((fav, i) => (
          <Fragment key={fav.id}>
            {i > 0 && <Dot />}
            <span>{fav.name}</span>
          </Fragment>
        ))}
      </p>

      <div className="fav-grid">
        {FAVOURITES.map((fav, i) => {
          const meta =
            {
              book: {
                card: 'fav-card--green',
                Icon: IconBook,
                kicker: copy.favourites.bookKicker,
                tag: copy.favourites.bookTag,
                by: copy.favourites.bookBy,
              },
              game: {
                card: 'fav-card--ink',
                Icon: IconGame,
                kicker: copy.favourites.gameKicker,
                tag: copy.favourites.gameTag,
              },
              anime: {
                card: 'fav-card--red',
                Icon: IconAnime,
                kicker: copy.favourites.animeKicker,
                tag: copy.favourites.animeTag,
              },
            }[fav.id] || {
              card: 'fav-card--ink',
              Icon: IconGame,
              kicker: copy.favourites.gameKicker,
              tag: copy.favourites.gameTag,
            };
          const FavIcon = meta.Icon;
          return (
            <div className="fav-cell reveal" style={{ '--i': i }} key={fav.id}>
              <a
                className={`fav-card ${meta.card}`}
                href={fav.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="fav-card__top">
                  <Kicker>
                    0{i + 1} <Dot /> {meta.kicker}
                  </Kicker>
                  <ArrowButton className="fav-card__icon">
                    <FavIcon size={22} />
                  </ArrowButton>
                </div>
                <h3 className="fav-card__title">{fav.name}</h3>
                <p className="fav-card__foot">
                  <span className="fav-card__tag">{meta.tag}</span>
                  {meta.by && <span className="fav-card__by">{meta.by}</span>}
                </p>
                <span className="sr-only">{copy.favourites.external}</span>
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// One screenshot dialog shared by the home project cards and project pages.
function useScreenshotZoom() {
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
  // steady, close on Esc, and keep Tab on the close button. A layout effect
  // makes these ready before the first paint of the dialog.
  useLayoutEffect(() => {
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

  const openZoom = (project, event) => {
    zoomTrigger.current = event.currentTarget;
    setZoom(project);
  };

  return { zoom, openZoom, closeZoom, zoomClose };
}

function ShotModal({ zoom, copy, zoomClose, closeZoom }) {
  if (!zoom) return null;
  return (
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
            src={`${import.meta.env.BASE_URL}projects/${zoom.shot}`}
            alt={copy.work.projects[zoom.id].alt}
            width={zoom.shotWidth}
            height={zoom.shotHeight}
            decoding="async"
          />
        </figure>
      </div>
    </div>
  );
}

function Work({ copy, lang }) {
  const { zoom, openZoom, closeZoom, zoomClose } = useScreenshotZoom();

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
        {PROJECTS.map((p, i) => (
          <Fragment key={p.id}>
            {i > 0 && <Dot />}
            <span>{p.name}</span>
          </Fragment>
        ))}
      </p>

      <div className="project-list">
        {PROJECTS.map((p, i) => {
          const loc = copy.work.projects[p.id];
          const projectHref = `${import.meta.env.BASE_URL}${projectPathForLang(lang, p.id)}`;
          const shotSrc = `${import.meta.env.BASE_URL}projects/${p.shot}`;
          const shotSmallSrc = `${import.meta.env.BASE_URL}projects/${p.shotSmall}`;
          const shot = (
            <img
              src={shotSrc}
              srcSet={`${shotSmallSrc} 400w, ${shotSrc} 607w`}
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
                <div className="project-card__tags">
                  {p.id === PROFILE.buildingId && (
                    <span className="status-pill status-pill--live">
                      <span className="live-dot" aria-hidden="true" />
                      {copy.work.buildingMark}
                    </span>
                  )}
                  <span className="status-pill status-pill--plain">
                    {p.version
                      ? fill(copy.work.version, { version: VERSIONS[p.id] })
                      : copy.work.openSource}
                  </span>
                </div>
              </div>

              <h3 className="project-card__name">{p.name}</h3>

              <figure className="project-card__shot">
                <a
                  className="project-card__shot-link"
                  href={projectHref}
                  aria-label={fill(copy.work.viewProjectAria, { name: p.name })}
                >
                  {shot}
                </a>
                <button
                  type="button"
                  className="shot-expand"
                  aria-label={fill(copy.work.expandAria, { name: p.name })}
                  onClick={(event) => openZoom(p, event)}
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
                  {/* The home card stays short: Play in browser lives on the
                      project page only. */}
                  {p.live && p.liveKind !== 'play' && (
                    <a
                      className={`project-card__cta ${
                        p.download ? 'project-card__cta--ghost' : 'project-card__cta--primary'
                      }`}
                      href={p.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={fill(
                        p.liveKind === 'play' ? copy.work.playAria : copy.work.liveAria,
                        { name: p.name }
                      )}
                    >
                      {p.liveKind === 'play' ? copy.work.play : copy.work.live}
                      {p.download ? (
                        <IconArrowUpRight size={16} />
                      ) : (
                        <ArrowButton>
                          <IconArrowUpRight size={18} />
                        </ArrowButton>
                      )}
                    </a>
                  )}
                  <a
                    className="project-card__cta project-card__cta--ghost"
                    href={projectHref}
                    aria-label={fill(copy.work.viewProjectAria, { name: p.name })}
                  >
                    {copy.work.viewProject}
                    <IconArrowRight size={16} />
                  </a>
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

      <div className="work-updates reveal">
        <Kicker className="kicker--yellow">{copy.work.updates.kicker}</Kicker>
        <ul className="work-updates__list" aria-label={copy.work.updates.label}>
          {PROJECTS.map((p) => {
            const version = p.version ? VERSIONS[p.id] : null;
            const date = formatReleaseDate(lang, RELEASES[p.id].date);
            return (
              <li key={p.id}>
                <a
                  className="work-updates__row"
                  href={p.updates}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="work-updates__name">{p.name}</span>
                  <span className="work-updates__meta">
                    {version
                      ? `${fill(copy.work.version, { version })} · ${date}`
                      : fill(copy.work.updates.updated, { date })}
                  </span>
                  <span className="sr-only"> {copy.work.updates.newTab}</span>
                  <IconArrowUpRight size={18} />
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <ShotModal zoom={zoom} copy={copy} zoomClose={zoomClose} closeZoom={closeZoom} />
    </section>
  );
}

// The shared link goes to the page for the current language, so the next
// visitor sees the same language and the link preview matches it.
const shareUrl = (lang) => siteUrlForLang(lang);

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

function ShareButton({ labels, url, className = '' }) {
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
      className={`tool-btn${className ? ` ${className}` : ''}${
        shared || copied ? ' is-copied' : ''
      }${failed ? ' is-error' : ''}`}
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

function SiteFooter({ copy, lang, className = '', reduceMotion = false, onToggleMotion }) {
  const updated = formatUpdated(lang);
  return (
    <footer className={`site-footer${className ? ` ${className}` : ''}`}>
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
      <div className="site-footer__actions">
        <button
          type="button"
          className="motion-toggle"
          aria-pressed={reduceMotion}
          onClick={onToggleMotion}
        >
          <span className="motion-toggle__mark" aria-hidden="true" />
          <span>{copy.contact.motion.label}</span>
          <span className="motion-toggle__state" aria-hidden="true">
            {reduceMotion ? copy.contact.motion.on : copy.contact.motion.off}
          </span>
        </button>
        <a href="#top" className="to-top">
          {copy.contact.footer.backToTop}{' '}
          <IconArrowDown size={16} style={{ transform: 'rotate(180deg)' }} />
        </a>
      </div>
    </footer>
  );
}

function Contact({ copy, lang, reduceMotion, onToggleMotion }) {
  return (
    <section className="section contact" id="contact">
      <TornEdge fill="var(--red)" shade="var(--red-deep)" reduceMotion={reduceMotion} />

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
        {SOCIALS.map((social) => (
          <Fragment key={social.name}>
            <Dot />
            <span>{social.name}</span>
          </Fragment>
        ))}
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

      <SiteFooter
        copy={copy}
        lang={lang}
        reduceMotion={reduceMotion}
        onToggleMotion={onToggleMotion}
      />
    </section>
  );
}

/* ---------- Project page ---------- */

function ProjectPage({ project, copy, lang, onLangChange, reduceMotion, onToggleMotion }) {
  const { zoom, openZoom, closeZoom, zoomClose } = useScreenshotZoom();
  const pageCopy = copy.projectPage;
  const loc = pageCopy.projects[project.id];
  const workLoc = copy.work.projects[project.id];
  const homeHref = `${import.meta.env.BASE_URL}${sitePathForLang(lang)}`;
  const projectsHref = `${homeHref}#work`;
  const pageUrl = projectUrlForLang(lang, project.id);
  const otherProjects = PROJECTS.filter((item) => item.id !== project.id);
  const status = project.version
    ? fill(copy.work.version, { version: VERSIONS[project.id] })
    : copy.work.openSource;
  const platform = pageCopy.platforms[project.platform] || project.platform;
  const category = pageCopy.categories[project.category] || project.category;
  const downloads = downloadsFor(project.id, RELEASE_ASSET_ENV[project.id]);
  const downloadCopy = loc.download || null;
  const shareLabels = { ...copy.contact.share, sheetTitle: loc.title };

  return (
    <>
      <section className={`project-hero project-hero--${project.theme}`} id="top">
        <header className="hero-top">
          <Brand href={homeHref} label={pageCopy.brandAria} />
          <span className="hero-top__label">
            {copy.hero.portfolio} <Dot /> {currentYear()}
          </span>
          <div className="hero-top__actions">
            <LanguagePicker lang={lang} label={copy.langLabel} onChange={onLangChange} />
          </div>
        </header>

        <nav className="project-crumbs" aria-label={pageCopy.breadcrumbAria}>
          <ol>
            <li>
              <a href={homeHref}>{copy.contact.footer.portfolio}</a>
            </li>
            <li>
              <a href={projectsHref}>{copy.nav.work}</a>
            </li>
            <li>
              <span aria-current="page">{project.name}</span>
            </li>
          </ol>
        </nav>

        <div className="project-hero__grid" id="project-content" tabIndex={-1}>
          <div className="project-hero__text">
            <Kicker>
              {fill(pageCopy.projectLabel, { n: project.n })} <Dot /> {platform}
            </Kicker>
            <PosterWord
              text={project.name}
              split
              as="h1"
              className="poster-word--project"
              label={project.name}
            />
            <p className="project-hero__tagline">{workLoc.desc}</p>
            <p className="project-hero__outcome">{loc.outcome}</p>
            <p className="project-hero__meta">
              <span className="status-pill status-pill--plain">{status}</span>
              <Dot />
              <span>{category}</span>
            </p>
            <div className="btn-row project-hero__actions">
              {project.download && (
                <a
                  className="btn btn--solid"
                  href={project.download}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={fill(copy.work.getAppAria, { name: project.name })}
                >
                  {copy.work.getApp}
                  <ArrowButton>
                    <IconArrowDown size={18} />
                  </ArrowButton>
                </a>
              )}
              {project.live && (
                <a
                  className={`btn ${project.download ? 'btn--ghost' : 'btn--solid'}`}
                  href={project.live}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={fill(
                    project.liveKind === 'play' ? copy.work.playAria : copy.work.liveAria,
                    { name: project.name }
                  )}
                >
                  {project.liveKind === 'play' ? copy.work.play : copy.work.live}
                  <ArrowButton>
                    <IconArrowUpRight size={18} />
                  </ArrowButton>
                </a>
              )}
              <a
                className="btn btn--ghost"
                href={project.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={fill(copy.work.sourceAria, { name: project.name })}
              >
                {copy.work.source}
                <ArrowButton>
                  <IconArrowUpRight size={18} />
                </ArrowButton>
              </a>
              <ShareButton className="project-share" labels={shareLabels} url={pageUrl} />
            </div>
          </div>

          <figure className="project-hero__shot">
            <img
              src={`${import.meta.env.BASE_URL}projects/${project.shot}`}
              srcSet={`${import.meta.env.BASE_URL}projects/${project.shotSmall} 400w, ${
                import.meta.env.BASE_URL
              }projects/${project.shot} 607w`}
              sizes="(min-width: 940px) 360px, (min-width: 761px) 440px, 80vw"
              alt={workLoc.alt}
              width={project.shotWidth}
              height={project.shotHeight}
              decoding="async"
            />
            <button
              type="button"
              className="shot-expand"
              aria-label={fill(copy.work.expandAria, { name: project.name })}
              onClick={(event) => openZoom(project, event)}
            >
              <IconExpand size={18} />
            </button>
          </figure>
        </div>

        <TornEdge fill="var(--cream)" shade="var(--cream-deep)" reduceMotion={reduceMotion} />
      </section>

      <section className="section project-details" id="details">
        <div className="poster-top">
          <Kicker>
            {pageCopy.overviewKicker} <Dot /> {project.name}
          </Kicker>
          <Kicker className="kicker--muted">{project.n}</Kicker>
        </div>

        <h2 className="project-details__title">
          {fill(pageCopy.overviewTitle, { name: project.name })}
        </h2>
        <p className="project-details__lead">{loc.summary}</p>

        <div className="project-details__grid">
          <div className="project-highlights">
            <h3 className="project-details__label">{pageCopy.highlightsLabel}</h3>
            <ul className="project-highlights__list">
              {loc.highlights.map((item, i) => (
                <li key={item}>
                  <span
                    className={`project-highlights__num project-highlights__num--${project.theme}`}
                    aria-hidden="true"
                  >
                    0{i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="project-facts">
            <h3 className="project-details__label">{pageCopy.factsKicker}</h3>
            <dl className="project-facts__list">
              <div>
                <dt>{pageCopy.facts.builtWith}</dt>
                <dd>{workLoc.tech}</dd>
              </div>
              <div>
                <dt>{pageCopy.facts.platform}</dt>
                <dd>{platform}</dd>
              </div>
              {project.requires && (
                <div>
                  <dt>{pageCopy.facts.requires}</dt>
                  <dd>{project.requires}</dd>
                </div>
              )}
              <div>
                <dt>{pageCopy.facts.type}</dt>
                <dd>{category}</dd>
              </div>
              <div>
                <dt>{pageCopy.facts.status}</dt>
                <dd>{status}</dd>
              </div>
              {project.license && (
                <div>
                  <dt>{pageCopy.facts.license}</dt>
                  <dd>{project.license}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {downloads.length > 0 && downloadCopy && (
          <div className="project-download" id="download">
            <div className="project-download__head">
              <h3 className="project-details__label">{pageCopy.downloadTitle}</h3>
              <p className="project-download__note">{downloadCopy.note}</p>
            </div>
            <ul className="project-download__list">
              {downloads.map((file) => (
                <li key={file.id}>
                  <a
                    className="project-download__link"
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="project-download__icon" aria-hidden="true">
                      <IconArrowDown size={18} />
                    </span>
                    <span className="project-download__text">
                      <span className="project-download__label">
                        {downloadCopy.labels[file.id] || file.name}
                      </span>
                      <span className="project-download__file">{file.name}</span>
                    </span>
                    <span className="project-download__go" aria-hidden="true">
                      <IconArrowUpRight size={16} />
                    </span>
                    <span className="sr-only"> {copy.work.updates.newTab}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="section project-more" id="more">
        <div className="poster-top">
          <Kicker className="kicker--yellow">{pageCopy.moreKicker}</Kicker>
          <Kicker className="kicker--dim">{project.name}</Kicker>
        </div>

        <h2 className="project-more__title">{pageCopy.moreTitle}</h2>

        <div className="project-more__grid">
          {otherProjects.map((p) => (
            <a
              key={p.id}
              className={`project-more__card project-more__card--${p.theme}`}
              href={`${import.meta.env.BASE_URL}${projectPathForLang(lang, p.id)}`}
            >
              <span className="project-more__num">
                {fill(pageCopy.projectLabel, { n: p.n })}
              </span>
              <span className="project-more__arrow" aria-hidden="true">
                <IconArrowRight size={20} />
              </span>
              <span className="project-more__name">{p.name}</span>
              <span className="project-more__desc">{copy.work.projects[p.id].desc}</span>
            </a>
          ))}
        </div>

        <div className="project-more__actions">
          <a className="btn btn--solid" href={projectsHref}>
            {pageCopy.back}
            <ArrowButton>
              <IconArrowRight size={18} />
            </ArrowButton>
          </a>
          <a className="btn btn--ghost" href={`${homeHref}#contact`}>
            {copy.hero.sayHi}
            <ArrowButton>
              <IconArrowUpRight size={18} />
            </ArrowButton>
          </a>
        </div>

        <SiteFooter
          copy={copy}
          lang={lang}
          className="site-footer--ink"
          reduceMotion={reduceMotion}
          onToggleMotion={onToggleMotion}
        />
      </section>

      <ShotModal zoom={zoom} copy={copy} zoomClose={zoomClose} closeZoom={closeZoom} />
    </>
  );
}

/* ---------- App ---------- */

export default function App() {
  const base = import.meta.env.BASE_URL;
  const [lang, setLang] = useState(() => initialLang(base));
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [reduceMotion, setReduceMotion] = useState(() => initialReducedMotion());
  const [updateReady, setUpdateReady] = useState(false);
  const waitingWorker = useRef(null);
  const reloadingForUpdate = useRef(false);
  const copy = STRINGS[lang];
  const projectId = projectFromPath(pathname, base);
  const project = projectId ? findProject(projectId) : null;
  // The navigation effect stays mounted across page swaps, so it reads the
  // current copy and project from a ref instead of its closure.
  const routeRef = useRef({ copy, project });
  routeRef.current = { copy, project };
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const toggleReducedMotion = () => {
    setReduceMotion((current) => {
      const next = !current;
      saveReducedMotion(next);
      return next;
    });
  };

  // Keep the root class in step with the motion option.
  useEffect(() => {
    applyReducedMotion(reduceMotion);
  }, [reduceMotion]);

  // Follow the system setting while the visitor has not picked an option.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      let saved = null;
      try {
        saved = window.localStorage.getItem(MOTION_STORAGE_KEY);
      } catch {
        // Storage can be blocked.
      }
      if (saved === null) setReduceMotion(query.matches);
    };
    if (query.addEventListener) query.addEventListener('change', onChange);
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', onChange);
    };
  }, []);

  // Tell returning visitors when a new service worker is waiting, and check
  // for a new version when the app comes back online or into view.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const sw = navigator.serviceWorker;
    let cancelled = false;
    let registration = null;
    let hadController = Boolean(sw.controller);
    const offerUpdate = (worker) => {
      if (cancelled || !worker || !sw.controller || reloadingForUpdate.current) return;
      waitingWorker.current = worker;
      setUpdateReady(true);
    };
    const watch = (reg) => {
      if (reg.waiting) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && reg.waiting === worker) offerUpdate(worker);
        });
      });
    };
    sw.ready
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        watch(reg);
      })
      .catch(() => {});
    const onController = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (!reloadingForUpdate.current) setUpdateReady(true);
    };
    sw.addEventListener('controllerchange', onController);
    const checkForUpdate = () => {
      if (registration && document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    };
    window.addEventListener('online', checkForUpdate);
    document.addEventListener('visibilitychange', checkForUpdate);
    return () => {
      cancelled = true;
      sw.removeEventListener('controllerchange', onController);
      window.removeEventListener('online', checkForUpdate);
      document.removeEventListener('visibilitychange', checkForUpdate);
    };
  }, []);

  const refreshForUpdate = () => {
    if (reloadingForUpdate.current) return;
    reloadingForUpdate.current = true;
    let reloaded = false;
    const reload = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    const waiting = waitingWorker.current;
    if (waiting) {
      navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
      waiting.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(reload, 700);
    } else {
      reload();
    }
  };

  const changeLang = (next) => {
    if (!STRINGS[next]) return;
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Storage can be blocked.
    }
    try {
      const page = new URL(
        project ? projectUrlForLang(next, project.id) : siteUrlForLang(next)
      );
      const url = new URL(window.location.href);
      url.pathname = page.pathname;
      url.searchParams.delete('lang');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      setPathname(page.pathname);
    } catch {
      // Keep working when history cannot change.
    }
  };

  // Move between the home page and project pages without a full page load.
  // A short wipe in the target project colour covers the swap, the new page
  // draws underneath it, then the wipe lifts to show it. The address bar and
  // history keep the real page paths. Modifier clicks and reduced motion keep
  // the browser's normal navigation.
  useEffect(() => {
    // Keep these times in step with the page-wipe animations in styles.css.
    const WIPE_IN = 380;
    const WIPE_HOLD = 70;
    const WIPE_OUT = 460;
    const homePaths = new Set([
      `${base}`,
      `${base}index.html`,
      `${base}fr/`,
      `${base}fr/index.html`,
      `${base}ja/`,
      `${base}ja/index.html`,
    ]);
    let busy = false;
    let wipe = null;
    let timers = [];

    const stopTimers = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    };
    const wait = (fn, ms) => {
      const id = window.setTimeout(() => {
        timers = timers.filter((item) => item !== id);
        fn();
      }, ms);
      timers.push(id);
    };
    const finish = () => {
      stopTimers();
      if (wipe) {
        wipe.remove();
        wipe = null;
      }
      document.documentElement.classList.remove('is-swapping');
      busy = false;
    };
    const decodeHash = (hash) => {
      try {
        return hash ? decodeURIComponent(hash.slice(1)) : '';
      } catch {
        return '';
      }
    };
    const scrollToHash = (hash) => {
      const id = decodeHash(hash);
      const el = id ? document.getElementById(id) : null;
      const top = el ? el.getBoundingClientRect().top + window.scrollY : 0;
      window.scrollTo({ top, left: 0, behavior: 'instant' });
      return el;
    };

    const onClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      let url;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      // Old ?lang= links and other query links keep normal navigation.
      if (url.search) return;
      const targetId = projectFromPath(url.pathname, base);
      const target = targetId ? findProject(targetId) : null;
      const isHome = homePaths.has(url.pathname);
      if (!target && !isHome) return;
      // A hash link on the page that is already open keeps its smooth scroll.
      if (url.pathname === window.location.pathname) return;
      // Let the browser handle the click when motion is reduced.
      if (motionIsReduced()) return;
      if (busy) {
        event.preventDefault();
        return;
      }

      event.preventDefault();
      const { copy: text, project: current } = routeRef.current;
      const theme = target ? target.theme : current ? current.theme : 'red';
      const labelText = target
        ? `${text.work.projectLabel} ${target.n}`
        : text.hero.portfolio;
      busy = true;
      wipe = document.createElement('div');
      wipe.className = `page-wipe page-wipe--${theme}`;
      wipe.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('div');
      inner.className = 'page-wipe__inner';
      const label = document.createElement('span');
      label.className = 'page-wipe__label';
      label.textContent = labelText;
      const name = document.createElement('span');
      name.className = 'page-wipe__name';
      name.textContent = target ? target.name : 'MOH23RD';
      const bar = document.createElement('span');
      bar.className = 'page-wipe__bar';
      inner.append(label, name, bar);
      wipe.append(inner);
      document.body.append(wipe);
      // Paint the starting position before the slide starts.
      void wipe.offsetWidth;
      wipe.classList.add('is-active');

      wait(() => {
        if (!wipe) return;
        // Hold the new page entrance until the wipe starts to lift.
        document.documentElement.classList.add('is-swapping');
        try {
          const state = window.history.state;
          window.history.replaceState(
            {
              ...(state && typeof state === 'object' ? state : {}),
              mohScroll: window.scrollY,
            },
            '',
            window.location.href
          );
          window.history.pushState(
            { mohScroll: 0 },
            '',
            `${url.pathname}${url.search}${url.hash}`
          );
        } catch {
          // History can be blocked; show the page directly.
          wipe.classList.remove('is-active');
          wipe.classList.add('is-leaving');
          document.documentElement.classList.remove('is-swapping');
          window.location.assign(url.href);
          return;
        }
        setPathname(url.pathname);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!wipe) return;
            const jump = scrollToHash(url.hash);
            const focusEl = jump || document.querySelector('main h1');
            if (focusEl) {
              if (!focusEl.hasAttribute('tabindex')) focusEl.setAttribute('tabindex', '-1');
              focusEl.focus({ preventScroll: true });
            }
            wait(() => {
              if (!wipe) return;
              wipe.classList.add('is-leaving');
              document.documentElement.classList.remove('is-swapping');
              wait(finish, WIPE_OUT);
            }, WIPE_HOLD);
          });
        });
      }, WIPE_IN);
    };

    // Back and Forward swap the page in place and restore the saved scroll.
    const onPop = (event) => {
      const nextPathname = window.location.pathname;
      // A link to a section on the same page (or hash Back/Forward) changes
      // only the hash. Leave it to the browser so CSS smooth scrolling runs.
      if (nextPathname === pathnameRef.current) return;
      finish();
      setPathname(nextPathname);
      setLang(initialLang(base));
      const saved =
        event.state && typeof event.state.mohScroll === 'number' ? event.state.mohScroll : null;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (window.location.hash) {
            scrollToHash(window.location.hash);
            return;
          }
          window.scrollTo({ top: saved ?? 0, left: 0, behavior: 'instant' });
        });
      });
    };

    document.addEventListener('click', onClick);
    window.addEventListener('popstate', onPop);
    window.addEventListener('pageshow', finish);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('pageshow', finish);
      finish();
    };
  }, [base]);

  // Keep the document language, tab title and preview text in step with the
  // chosen language.
  useEffect(() => {
    const projectCopy = project ? copy.projectPage.projects[project.id] : null;
    const metaCopy = projectCopy
      ? {
          title: projectCopy.title,
          description: projectCopy.description,
          imageAlt: projectCopy.imageAlt,
        }
      : copy.meta;
    document.documentElement.lang = lang;
    document.title = metaCopy.title;
    const meta = (selector, content) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    meta('meta[name="description"]', metaCopy.description);
    meta('meta[property="og:title"]', metaCopy.title);
    meta('meta[property="og:description"]', metaCopy.description);
    meta('meta[property="og:locale"]', copy.meta.ogLocale);
    meta('meta[name="twitter:title"]', metaCopy.title);
    meta('meta[name="twitter:description"]', metaCopy.description);
    // Each language page and project page is its own address for search
    // engines and link previews. Keep the canonical link, preview image and
    // og:url in step with it.
    const pageUrl = project ? projectUrlForLang(lang, project.id) : siteUrlForLang(lang);
    const imageUrl = project
      ? projectOgImageUrlForLang(lang, project.id)
      : ogImageUrlForLang(lang);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', pageUrl);
    meta('meta[property="og:url"]', pageUrl);
    meta('meta[property="og:image"]', imageUrl);
    meta('meta[property="og:image:secure_url"]', imageUrl);
    meta('meta[property="og:image:alt"]', metaCopy.imageAlt);
    meta('meta[name="twitter:image"]', imageUrl);
    meta('meta[name="twitter:image:alt"]', metaCopy.imageAlt);
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      manifest.setAttribute(
        'href',
        `${import.meta.env.BASE_URL}${MANIFEST_FILES[lang] || MANIFEST_FILES.en}`
      );
    }
  }, [lang, copy, project]);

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
  }, [pathname]);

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
  }, [pathname]);

  // Scroll reveal: all content stays visible until the visitor scrolls.
  // This keeps full-page captures and no-JS views complete.
  useEffect(() => {
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!items.length || !('IntersectionObserver' in window)) return;
    if (reduceMotion) return;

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
      // Items that never came into view stay visible if motion changes.
      items.forEach((el) => {
        if (!el.classList.contains('is-in')) el.classList.remove('reveal--armed');
      });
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
  }, [pathname, reduceMotion]);

  return (
    <>
      <a className="skip-link" href={project ? '#project-content' : '#about'}>
        {copy.skip}
      </a>

      {/* CSS fixes the pill to the right edge. In page order it comes before
          the main content, so keyboard and screen reader users reach the
          section links near the top. Project pages use the breadcrumb and
          links instead. */}
      {!project && <SectionNav copy={copy} />}

      <main>
        {project ? (
          <ProjectPage
            project={project}
            copy={copy}
            lang={lang}
            onLangChange={changeLang}
            reduceMotion={reduceMotion}
            onToggleMotion={toggleReducedMotion}
          />
        ) : (
          <>
            <Hero copy={copy} lang={lang} onLangChange={changeLang} reduceMotion={reduceMotion} />
            <About copy={copy} lang={lang} />
            <Ticker copy={copy} lang={lang} />
            <Favourites copy={copy} />
            <Work copy={copy} lang={lang} />
            <Contact
              copy={copy}
              lang={lang}
              reduceMotion={reduceMotion}
              onToggleMotion={toggleReducedMotion}
            />
          </>
        )}
      </main>

      {updateReady && (
        <div className="update-toast" role="status" aria-live="polite">
          <span className="update-toast__text">{copy.update.ready}</span>
          <button type="button" className="update-toast__action" onClick={refreshForUpdate}>
            {copy.update.refresh}
          </button>
        </div>
      )}
    </>
  );
}
