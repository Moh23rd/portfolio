import { useEffect, useLayoutEffect, useRef } from 'react';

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
  const isHeading = Tag === 'h1' || Tag === 'h2' || Tag === 'h3';

  return (
    <Tag
      ref={wrapRef}
      className={`poster-word ${split ? 'poster-word--split' : ''} ${className}`}
      role={isHeading ? undefined : 'img'}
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
    live: 'https://moh23rd.github.io/Sixfold/',
    shot: `${import.meta.env.BASE_URL}projects/sixfold.webp`,
    shotAlt:
      'Sixfold home screen in a phone frame, with the title “Six games. No filler.”, six coloured game tiles and the Daily Sixfold Minesweeper card.',
    shotWidth: 608,
    shotHeight: 1080,
    theme: 'green',
  },
  {
    n: '02',
    name: 'Melo',
    desc: 'A local-first music player for files on your own device.',
    href: 'https://github.com/Moh23rd/Melo',
    live: 'https://moh23rd.github.io/Melo/',
    shot: `${import.meta.env.BASE_URL}projects/melo.webp`,
    shotAlt:
      'Melo Home screen in a phone frame, with My Supermix, album picks and the Sprinter mini player.',
    shotWidth: 608,
    shotHeight: 1080,
    theme: 'red',
  },
  {
    n: '03',
    name: 'EXIFolio',
    desc: 'An Android app that turns photos into paper frames and removes photo data from copies.',
    href: 'https://github.com/Moh23rd/EXIFolio',
    download: 'https://github.com/Moh23rd/EXIFolio/releases/latest',
    shot: `${import.meta.env.BASE_URL}projects/exifolio.webp`,
    shotAlt:
      'EXIFolio Adaptive editor in a phone frame, with a bokeh bird photo as an Instax print, template choices and the bottom toolbar.',
    shotWidth: 608,
    shotHeight: 1080,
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

        <PosterWord text="MOH" split as="h1" className="poster-word--hero reveal" label="MOH23RD" />

        <p className="hero-tagline reveal" style={{ '--i': 1 }}>
          I build pretty much <span className="hl">anything fun</span>
        </p>

        <p className="hero-meta reveal" style={{ '--i': 2 }}>
          <span>Currently building EXIFolio</span>
          <Dot />
          <span>Open for freelance</span>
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

      <PosterWord text="ABOUT" as="h2" className="reveal" label="About" />

      <div className="about-lead reveal" style={{ '--i': 1 }}>
        <p>
          I&apos;m Moh23rd. I build pretty much anything fun with Flutter, JavaScript and CSS. I
          freelance, care a lot about clean UI/UX, and right now I&apos;m building EXIFolio.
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
            <Kicker className="row__label">I build with</Kicker>
            <p className="row__value">Flutter, JavaScript and CSS</p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 2 }}>
          <span className="row__num" aria-hidden="true">
            03
          </span>
          <div className="row__body">
            <Kicker className="row__label">Work</Kicker>
            <p className="row__value">
              <span className="live-dot" aria-hidden="true" />
              Open for freelance
            </p>
          </div>
        </article>

        <article className="row reveal" style={{ '--i': 3 }}>
          <span className="row__num" aria-hidden="true">
            04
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
    <div className="ticker" aria-hidden="true">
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

      <PosterWord text="FAVS" as="h2" className="poster-word--redshadow reveal" label="Favourites" />

      <p className="meta-line reveal" style={{ '--i': 1 }}>
        <span>The Mortal Instruments</span>
        <Dot />
        <span>Wuthering Waves</span>
      </p>

      <div className="fav-grid">
        <a
          className="fav-card fav-card--red reveal"
          href="https://shadowhunters.com/shadowhunters-novels/the-mortal-instruments/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="The Mortal Instruments by Cassandra Clare, official website (opens in a new tab)"
        >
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
        </a>

        <a
          className="fav-card fav-card--ink reveal"
          style={{ '--i': 1 }}
          href="https://wutheringwaves.kurogames.com/main?lang=en"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Wuthering Waves official website (opens in a new tab)"
        >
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
        </a>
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

      <PosterWord text="WORK" as="h2" className="poster-word--redshadow reveal" label="Work" />

      <p className="meta-line meta-line--dim reveal" style={{ '--i': 1 }}>
        <span>Sixfold</span>
        <Dot />
        <span>Melo</span>
        <Dot />
        <span>EXIFolio</span>
      </p>

      <div className="project-list">
        {PROJECTS.map((p, i) => (
          <article
            key={p.name}
            className={`project-card project-card--${p.theme} reveal`}
            style={{ '--i': i }}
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

            <figure className="project-card__shot">
              <img
                src={p.shot}
                alt={p.shotAlt}
                width={p.shotWidth}
                height={p.shotHeight}
                decoding="async"
              />
            </figure>

            <div className="project-card__bottom">
              <p className="project-card__desc">{p.desc}</p>
              <div className="project-card__actions">
                {p.live && (
                  <a
                    className="project-card__cta project-card__cta--primary"
                    href={p.live}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${p.name} live demo (opens in a new tab)`}
                  >
                    Live demo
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
                    aria-label={`Download ${p.name} APK (opens in a new tab)`}
                  >
                    Download APK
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
                  aria-label={`${p.name} source on GitHub (opens in a new tab)`}
                >
                  Source on GitHub
                  <IconArrowUpRight size={16} />
                </a>
              </div>
            </div>
          </article>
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
        <Kicker>Open for freelance</Kicker>
      </div>

      <PosterWord text="SAY HI" split as="h2" className="poster-word--paper-shadow reveal" label="Say hi" />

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
  // Scroll reveal: all content stays visible until the visitor scrolls.
  // This keeps full-page captures and no-JS views complete.
  useEffect(() => {
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!items.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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

    let armed = false;
    const arm = () => {
      if (armed) return;
      armed = true;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      items.forEach((el) => {
        if (el.getBoundingClientRect().top >= vh) {
          el.classList.add('reveal--armed');
          io.observe(el);
        }
      });
    };
    const onKey = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'End' || e.key === ' ') {
        arm();
      }
    };

    window.addEventListener('wheel', arm, { passive: true, once: true });
    window.addEventListener('touchmove', arm, { passive: true, once: true });
    window.addEventListener('keydown', onKey);
    return () => {
      io.disconnect();
      window.removeEventListener('wheel', arm);
      window.removeEventListener('touchmove', arm);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#about">
        Skip to content
      </a>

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
