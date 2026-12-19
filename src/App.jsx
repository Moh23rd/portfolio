import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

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

const IconHome = (p) => (
  <Svg {...p}>
    <path d="M3.5 10.8 12 3.5l8.5 7.3" />
    <path d="M5.5 9.4V20.5h13V9.4" />
    <path d="M9.8 20.5v-5.6h4.4v5.6" />
  </Svg>
);
const IconUser = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.2 20.6c1.4-3.8 4.6-5.8 7.8-5.8s6.4 2 7.8 5.8" />
  </Svg>
);
const IconStar = (p) => (
  <Svg {...p}>
    <path d="M12 3.2c.6 5.2 3.7 8.3 8.9 8.9-5.2.6-8.3 3.7-8.9 8.9-.6-5.2-3.7-8.3-8.9-8.9 5.2-.6 8.3-3.7 8.9-8.9Z" />
  </Svg>
);
const IconGrid = (p) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </Svg>
);
const IconMail = (p) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4.2 7.4 7.8 5.8 7.8-5.8" />
  </Svg>
);
const IconArrowRight = (p) => (
  <Svg {...p}>
    <path d="M4 12h15" />
    <path d="m13 6 6 6-6 6" />
  </Svg>
);
const IconArrowDown = (p) => (
  <Svg {...p}>
    <path d="M12 4v15" />
    <path d="m6 13 6 6 6-6" />
  </Svg>
);
const IconArrowUpRight = (p) => (
  <Svg {...p}>
    <path d="M7 17 17 7" />
    <path d="M8.5 7H17v8.5" />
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
    <path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.4l-.6 3.1a2.5 2.5 0 0 1-4.4 1.1L14.6 16H9.4l-1.3 1.6a2.5 2.5 0 0 1-4.4-1.1l-.6-3.1A4.5 4.5 0 0 1 7.5 8Z" />
    <path d="M8 11v3M6.5 12.5h3" />
    <circle cx="15.6" cy="11.6" r=".5" fill="currentColor" />
    <circle cx="17.4" cy="13.4" r=".5" fill="currentColor" />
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
  'L1341,48 L1364,30 L1383,40 L1404,25 L1421,41 L1440,32 L1440,92 Z';

function TornEdge({ fill, shade, className = '' }) {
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
    <div className={`tear ${className}`} aria-hidden="true">
      <svg ref={ref} viewBox="0 0 1440 92" preserveAspectRatio="none">
        <path d={TEAR_PATH} fill={shade} transform="translate(-9,-11)" />
        <path d={TEAR_PATH} fill={fill} />
      </svg>
    </div>
  );
}

/* ---------- Poster word: display face fitted to the full width ---------- */

function PosterWord({ text, split = false, className = '', as: Tag = 'div', label }) {
  const wrapRef = useRef(null);
  const innerRef = useRef(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    let raf = 0;
    const fit = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        inner.style.fontSize = '100px';
        const natural = inner.scrollWidth || inner.getBoundingClientRect().width;
        const avail = wrap.clientWidth;
        if (natural > 0 && avail > 0) {
          inner.style.fontSize = `${((avail / natural) * 100 * 0.992).toFixed(2)}px`;
        }
      });
    };

    fit();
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
      className={`poster-word ${split ? 'poster-word--split' : ''} ${className}`}
      role="img"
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
                {ch === ' ' ? '\u00A0' : ch}
              </span>
            ))
          : text}
      </span>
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

const HOBBIES = [
  { label: 'Photography', tone: 'red' },
  { label: 'Soccer', tone: 'green' },
  { label: 'Reading', tone: 'yellow' },
  { label: 'Coding', tone: 'ink' },
  { label: 'Music', tone: 'red' },
  { label: 'Podcasts', tone: 'green' },
];

const TICKER = [
  'Currently building — EXIFolio',
  'UI/UX',
  'Photography',
  'Soccer',
  'Reading',
  'Coding',
  'Music',
  'Podcasts',
];

const PROJECTS = [
  {
    n: '01',
    name: 'Sixfold',
    desc: 'Six offline puzzle games in one pocket arcade.',
    href: 'https://github.com/Moh23rd/Sixfold',
    theme: 'green',
  },
  {
    n: '02',
    name: 'Melo',
    desc: 'A local-first music player for files on your own device.',
    href: 'https://github.com/Moh23rd/Melo',
    theme: 'red',
  },
  {
    n: '03',
    name: 'EXIFolio',
    desc: 'An Android app that turns a photo and its EXIF data into a paper frame.',
    href: 'https://github.com/Moh23rd/EXIFolio',
    theme: 'yellow',
    status: 'In progress',
  },
];

const SOCIALS = [
  { name: 'GitHub', handle: '@Moh23rd', href: 'https://github.com/Moh23rd' },
  { name: 'X', handle: '@Moh23rd', href: 'https://x.com/Moh23rd' },
  {
    name: 'Pexels',
    handle: '@MOH23rd-2154063191',
    href: 'https://www.pexels.com/@moh23rd-2154063191/',
  },
];

const DOCK = [
  { id: 'top', label: 'Home', Icon: IconHome },
  { id: 'about', label: 'About', Icon: IconUser },
  { id: 'favourites', label: 'Favourites', Icon: IconStar },
  { id: 'work', label: 'Projects', Icon: IconGrid },
  { id: 'contact', label: 'Contact', Icon: IconMail },
];

/* ---------- Sections ---------- */

function Hero() {
  return (
    <section className="hero" id="top">
      <header className="hero-top">
        <a className="brand" href="#top" aria-label="MOH23RD, back to top">
          <span className="brand__dot" aria-hidden="true" />
          MOH23RD
        </a>
        <span className="hero-top__label">
          Portfolio <Dot /> 2026
        </span>
        <a className="round-btn" href="#about" aria-label="Scroll to about">
          <IconArrowDown size={20} />
        </a>
      </header>

      <div className="hero-inner">
        <Kicker className="reveal">
          Hey <Dot /> I&apos;m Moh23rd
        </Kicker>

        <PosterWord text="MOH" split className="poster-word--hero reveal" label="MOH" />

        <p className="hero-tagline reveal" style={{ '--i': 1 }}>
          I build pretty much <span className="hl">anything fun</span>
        </p>

        <p className="hero-meta reveal" style={{ '--i': 2 }}>
          <span>Currently building EXIFolio</span>
          <Dot />
          <span>Interests: UI/UX</span>
        </p>

        <div className="btn-row reveal" style={{ '--i': 3 }}>
          <a className="btn btn--solid" href="#work">
            See projects
            <ArrowButton>
              <IconArrowRight size={18} />
            </ArrowButton>
          </a>
          <a className="btn btn--ghost" href="#contact">
            Say hi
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

function About() {
  return (
    <section className="section about" id="about">
      <div className="poster-top">
        <Kicker>
          01 <Dot /> About
        </Kicker>
        <Kicker className="kicker--muted">MOH23RD</Kicker>
      </div>

      <PosterWord text="ABOUT" className="reveal" label="About" />

      <div className="about-lead reveal" style={{ '--i': 1 }}>
        <p>
          I&apos;m Moh23rd. I build pretty much anything fun. Right now I&apos;m building{' '}
          <strong>EXIFolio</strong>, and I care a lot about clean UI/UX.
        </p>
      </div>

      <div className="rows">
        <article className="row reveal">
          <span className="row__num" aria-hidden="true">
            01
          </span>
          <div className="row__body">
            <Kicker className="row__label">Currently building</Kicker>
            <p className="row__value">
              <span className="live-dot" aria-hidden="true" />
              EXIFolio
            </p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 1 }}>
          <span className="row__num" aria-hidden="true">
            02
          </span>
          <div className="row__body">
            <Kicker className="row__label">Interests</Kicker>
            <p className="row__value">UI/UX</p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 2 }}>
          <span className="row__num" aria-hidden="true">
            03
          </span>
          <div className="row__body">
            <Kicker className="row__label">Hobbies</Kicker>
            <ul className="chips" aria-label="Hobbies">
              {HOBBIES.map((h) => (
                <li key={h.label} className={`chip chip--${h.tone}`}>
                  {h.label}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}

function Ticker() {
  const group = (hidden) => (
    <span className="ticker__group" aria-hidden={hidden ? 'true' : undefined}>
      {TICKER.map((item) => (
        <span className="ticker__item" key={item}>
          {item}
          <span className="ticker__sep" aria-hidden="true" />
        </span>
      ))}
    </span>
  );

  return (
    <div className="ticker" aria-label="Currently building EXIFolio. UI/UX, photography, soccer, reading, coding, music and podcasts.">
      <div className="ticker__track">
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}

function Favourites() {
  return (
    <section className="section favourites" id="favourites">
      <div className="poster-top">
        <Kicker>
          02 <Dot /> Favourites
        </Kicker>
        <Kicker className="kicker--muted">Books &amp; games</Kicker>
      </div>

      <PosterWord text="FAVS" className="poster-word--redshadow reveal" label="Favourites" />

      <p className="meta-line reveal" style={{ '--i': 1 }}>
        <span>The Mortal Instruments</span>
        <Dot />
        <span>Wuthering Waves</span>
      </p>

      <div className="fav-grid">
        <article className="fav-card fav-card--red reveal">
          <div className="fav-card__top">
            <Kicker>
              01 <Dot /> Book series
            </Kicker>
            <ArrowButton className="fav-card__icon">
              <IconBook size={22} />
            </ArrowButton>
          </div>
          <h3 className="fav-card__title">The Mortal Instruments</h3>
          <p className="fav-card__foot">
            <span className="fav-card__tag">Favourite book series</span>
            <span className="fav-card__by">by Cassandra Clare</span>
          </p>
        </article>

        <article className="fav-card fav-card--ink reveal" style={{ '--i': 1 }}>
          <div className="fav-card__top">
            <Kicker>
              02 <Dot /> Game
            </Kicker>
            <ArrowButton className="fav-card__icon">
              <IconGame size={22} />
            </ArrowButton>
          </div>
          <h3 className="fav-card__title">Wuthering Waves</h3>
          <p className="fav-card__foot">
            <span className="fav-card__tag">Favourite game</span>
          </p>
        </article>
      </div>
    </section>
  );
}

function Work() {
  return (
    <section className="section work" id="work">
      <div className="poster-top">
        <Kicker className="kicker--yellow">
          03 <Dot /> Projects
        </Kicker>
        <Kicker className="kicker--dim">Three builds</Kicker>
      </div>

      <PosterWord text="WORK" className="poster-word--redshadow reveal" label="Work" />

      <p className="meta-line meta-line--dim reveal" style={{ '--i': 1 }}>
        <span>Sixfold</span>
        <Dot />
        <span>Melo</span>
        <Dot />
        <span>EXIFolio</span>
      </p>

      <div className="project-list">
        {PROJECTS.map((p, i) => (
          <a
            key={p.name}
            className={`project-card project-card--${p.theme} reveal`}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ '--i': i }}
            aria-label={`${p.name} on GitHub (opens in a new tab)`}
          >
            <div className="project-card__top">
              <Kicker>Project {p.n}</Kicker>
              {p.status ? (
                <span className="status-pill">
                  <span className="live-dot live-dot--ink" aria-hidden="true" />
                  {p.status}
                </span>
              ) : (
                <span className="status-pill status-pill--plain">Open source</span>
              )}
            </div>

            <h3 className="project-card__name">{p.name}</h3>

            <div className="project-card__bottom">
              <p className="project-card__desc">{p.desc}</p>
              <span className="project-card__cta">
                Open on GitHub
                <ArrowButton>
                  <IconArrowUpRight size={18} />
                </ArrowButton>
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section className="section contact" id="contact">
      <TornEdge fill="var(--red)" shade="#c82a10" />

      <div className="poster-top">
        <Kicker>
          04 <Dot /> Contact
        </Kicker>
        <Kicker className="kicker--muted">Say hi any time</Kicker>
      </div>

      <PosterWord text="SAY HI" split className="poster-word--paper-shadow reveal" label="Say hi" />

      <p className="meta-line reveal" style={{ '--i': 1 }}>
        <span>Email</span>
        <Dot />
        <span>GitHub</span>
        <Dot />
        <span>X</span>
        <Dot />
        <span>Pexels</span>
      </p>

      <div className="contact-body">
        <a className="email-pill reveal" href="mailto:mohrd9685@gmail.com">
          <span className="email-pill__text">mohrd9685@gmail.com</span>
          <ArrowButton>
            <IconMail size={20} />
          </ArrowButton>
        </a>

        <div className="socials reveal" style={{ '--i': 1 }}>
          {SOCIALS.map((s) => (
            <a
              key={s.name}
              className="social"
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${s.name} ${s.handle} (opens in a new tab)`}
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
          MOH23RD <Dot /> Portfolio <Dot /> Built for fun
        </span>
        <a href="#top" className="to-top">
          Back to top <IconArrowDown size={16} style={{ transform: 'rotate(180deg)' }} />
        </a>
      </footer>
    </section>
  );
}

/* ---------- App ---------- */

export default function App() {
  const [active, setActive] = useState('top');

  // Scroll reveal
  useEffect(() => {
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Active dock button
  useEffect(() => {
    const ids = DOCK.map((d) => d.id);
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!('IntersectionObserver' in window) || sections.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const handleDock = useCallback((e, id) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    setActive(id);
    if (history.replaceState) history.replaceState(null, '', `#${id}`);
  }, []);

  return (
    <>
      <a className="skip-link" href="#about">
        Skip to content
      </a>

      <nav className="dock" aria-label="Section shortcuts">
        {DOCK.map(({ id, label, Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            className={active === id ? 'is-active' : ''}
            aria-label={label}
            aria-current={active === id ? 'true' : undefined}
            title={label}
            onClick={(e) => handleDock(e, id)}
          >
            <Icon size={19} />
          </a>
        ))}
      </nav>

      <main>
        <Hero />
        <About />
        <Ticker />
        <Favourites />
        <Work />
        <Contact />
      </main>
    </>
  );
}
