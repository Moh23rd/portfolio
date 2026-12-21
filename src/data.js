// Site facts that more than one place needs. The page, the generated
// language pages, the search data and the link checks all read this file.

export const SITE_URL = 'https://moh23rd.github.io/portfolio/';
export const SOURCE_URL = 'https://github.com/Moh23rd/portfolio';
export const GITHUB_URL = 'https://github.com/Moh23rd';
export const EMAIL = 'mohrd9685@gmail.com';
export const PROFILE = {
  building: 'EXIFolio',
};

// The deploy workflow reads the latest EXIFolio release and sets
// VITE_EXIFOLIO_VERSION. Local builds use this fallback.
export const DEFAULT_EXIFOLIO_VERSION = '1.0.4';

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

export function siteUrlForLang(lang) {
  return `${SITE_URL}${LANG_PATHS[lang] ?? LANG_PATHS.en}`;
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
    shot: 'melo.webp',
    shotSmall: 'melo-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'red',
    category: 'MultimediaApplication',
    platform: 'Web browser',
  },
  {
    id: 'sixfold',
    n: '02',
    name: 'Sixfold',
    href: 'https://github.com/Moh23rd/Sixfold',
    live: 'https://moh23rd.github.io/Sixfold/',
    shot: 'sixfold.webp',
    shotSmall: 'sixfold-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'green',
    category: 'GameApplication',
    platform: 'Web browser',
  },
  {
    id: 'exifolio',
    n: '03',
    name: 'EXIFolio',
    href: 'https://github.com/Moh23rd/EXIFolio',
    download: 'https://github.com/Moh23rd/EXIFolio/releases/latest',
    shot: 'exifolio.webp',
    shotSmall: 'exifolio-sm.webp',
    shotWidth: 607,
    shotHeight: 1080,
    theme: 'yellow',
    category: 'MultimediaApplication',
    platform: 'Android',
    version: true,
  },
];

export const FAVOURITES = [
  {
    id: 'book',
    name: 'The Mortal Instruments',
    href: 'https://shadowhunters.com/shadowhunters-novels/the-mortal-instruments/',
  },
  {
    id: 'game',
    name: 'Wuthering Waves',
    href: 'https://wutheringwaves.kurogames.com/main?lang=en',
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
