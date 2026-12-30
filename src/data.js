// Site facts that more than one place needs. The page, the generated
// language pages, the search data and the link checks all read this file.

export const SITE_URL = 'https://moh23rd.github.io/portfolio/';
export const SOURCE_URL = 'https://github.com/Moh23rd/portfolio';
export const GITHUB_URL = 'https://github.com/Moh23rd';
export const EMAIL = 'mohrd9685@gmail.com';
export const PROFILE = {
  building: 'Phonokeep',
};

// The deploy workflow reads the latest project versions and sets the VITE_*
// values. Local builds use these fallbacks. Melo has no releases, so its
// fallback is the latest commit on main and the date of that commit.
export const DEFAULT_RELEASES = {
  melo: { commit: '6529e5c', date: '2026-12-19' },
  sixfold: { version: '7.0.7', date: '2026-12-11' },
  exifolio: { version: '1.0.4', date: '2026-12-15' },
  phonokeep: { version: '1.0', date: '2026-12-30' },
};

// Link preview image for each language.
export const OG_IMAGES = {
  en: 'og-image.png',
  fr: 'og-image-fr.png',
  ja: 'og-image-ja.png',
};

export const MANIFEST_FILES = {
  en: 'manifest.webmanifest',
  fr: 'manifest.fr.webmanifest',
  ja: 'manifest.ja.webmanifest',
};

// Each language has its own page: the home address for English, and a folder
// for French and Japanese.
export const LANG_PATHS = {
  en: '',
  fr: 'fr/',
  ja: 'ja/',
};

export function sitePathForLang(lang) {
  return LANG_PATHS[lang] ?? LANG_PATHS.en;
}

export function siteUrlForLang(lang) {
  return `${SITE_URL}${sitePathForLang(lang)}`;
}

export function ogImageUrlForLang(lang) {
  return `${SITE_URL}${OG_IMAGES[lang] || OG_IMAGES.en}`;
}

export const PROJECTS = [
  {
    id: 'melo',
    n: '01',
    name: 'Melo',
    href: 'https://github.com/Moh23rd/Melo',
    live: 'https://moh23rd.github.io/Melo/',
    updates: 'https://github.com/Moh23rd/Melo/commits/main/',
    shot: 'melo.webp',
    shotSmall: 'melo-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'red',
    category: 'MultimediaApplication',
    platform: 'Web browser',
    license: 'GPL-3.0',
  },
  {
    id: 'sixfold',
    n: '02',
    name: 'Sixfold',
    href: 'https://github.com/Moh23rd/Sixfold',
    live: 'https://moh23rd.github.io/Sixfold/',
    liveKind: 'play',
    download: 'https://github.com/Moh23rd/Sixfold/releases/latest',
    updates: 'https://github.com/Moh23rd/Sixfold/releases/latest',
    version: true,
    license: 'GPL-3.0',
    shot: 'sixfold.webp',
    shotSmall: 'sixfold-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'green',
    category: 'GameApplication',
    platform: 'Web browser and Android APK',
  },
  {
    id: 'exifolio',
    n: '03',
    name: 'EXIFolio',
    href: 'https://github.com/Moh23rd/EXIFolio',
    download: 'https://github.com/Moh23rd/EXIFolio/releases/latest',
    updates: 'https://github.com/Moh23rd/EXIFolio/releases/latest',
    shot: 'exifolio.webp',
    shotSmall: 'exifolio-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'yellow',
    category: 'MultimediaApplication',
    platform: 'Android',
    version: true,
    requires: 'Android 7.0+',
    license: 'GPL-3.0',
  },
  {
    id: 'phonokeep',
    n: '04',
    name: 'Phonokeep',
    href: 'https://github.com/Moh23rd/Phonokeep',
    download: 'https://github.com/Moh23rd/Phonokeep/releases/latest',
    updates: 'https://github.com/Moh23rd/Phonokeep/releases/latest',
    shot: 'phonokeep.webp',
    shotSmall: 'phonokeep-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'red',
    category: 'MultimediaApplication',
    platform: 'Android',
    version: true,
    requires: 'Android 13+',
    license: 'GPL-3.0',
  },
];

// Each project has its own page in each language:
//   /portfolio/projects/melo/  (English)
//   /portfolio/fr/projects/melo/
//   /portfolio/ja/projects/melo/
export function projectPathForLang(lang, id) {
  return `${sitePathForLang(lang)}projects/${id}/`;
}

export function projectUrlForLang(lang, id) {
  return `${SITE_URL}${projectPathForLang(lang, id)}`;
}

export function projectOgImage(lang, id) {
  return `og-${id}${lang && lang !== 'en' ? `-${lang}` : ''}.png`;
}

export function projectOgImageUrlForLang(lang, id) {
  return `${SITE_URL}${projectOgImage(lang, id)}`;
}

export function findProject(id) {
  return PROJECTS.find((project) => project.id === id) || null;
}

// Read the project from the page path: /projects/<id>/, with an optional
// language folder (fr/ or ja/) in front.
export function projectFromPath(pathname, base = '/portfolio/') {
  if (!pathname.startsWith(base)) return null;
  const rel = pathname.slice(base.length);
  const match = /^(?:(?:fr|ja)\/)?projects\/([^/]+)(?:\/(?:index\.html)?)?$/.exec(rel);
  if (!match) return null;
  return PROJECTS.some((project) => project.id === match[1]) ? match[1] : null;
}

export const FAVOURITES = [
  {
    id: 'anime',
    name: 'Chainsaw Man',
    href: 'https://chainsawman.dog/',
  },
  {
    id: 'game',
    name: 'Wuthering Waves',
    href: 'https://wutheringwaves.kurogames.com/main?lang=en',
  },
  {
    id: 'book',
    name: 'The Mortal Instruments',
    href: 'https://shadowhunters.com/shadowhunters-novels/the-mortal-instruments/',
  },
];

export const SOCIALS = [
  { name: 'GitHub', handle: '@Moh23rd', href: GITHUB_URL },
  { name: 'X', handle: '@Moh23rd', href: 'https://x.com/Moh23rd' },
  {
    name: 'Pexels',
    handle: '@Moh23rd',
    href: 'https://www.pexels.com/@moh23rd-2154063191/',
  },
];
