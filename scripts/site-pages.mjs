// Builds the fixed HTML tags for each language page: title, preview text,
// preview image, canonical link, language links and search data.
// The same values feed the app at runtime, so the fixed HTML and the app match.
import {
  DEFAULT_EXIFOLIO_VERSION,
  MANIFEST_FILES,
  OG_IMAGES,
  PROJECTS,
  SITE_URL,
  SOCIALS,
  ogImageUrlForLang,
  siteUrlForLang,
} from '../src/data.js';
import { LANGS, STRINGS } from '../src/i18n.js';

export function normalizeVersion(value) {
  return String(value || '').replace(/^v/i, '') || DEFAULT_EXIFOLIO_VERSION;
}

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`site-pages: could not find ${label} in the HTML`);
  return html.replace(pattern, () => replacement);
}

function setMeta(html, attr, key, value) {
  const pattern = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  return replaceOnce(
    html,
    pattern,
    `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`,
    `meta ${attr}="${key}"`
  );
}

function setCanonical(html, href) {
  return replaceOnce(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(href)}" />`,
    'canonical link'
  );
}

function setHreflang(html, code, href) {
  return replaceOnce(
    html,
    new RegExp(`<link rel="alternate" hreflang="${code}" href="[^"]*"\\s*/?>`),
    `<link rel="alternate" hreflang="${code}" href="${escapeHtml(href)}" />`,
    `hreflang ${code} link`
  );
}

// The page data for search engines, built from the same project facts and
// copy as the visible page.
export function siteSchema(lang = 'en') {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${SITE_URL}#person`,
        name: 'Moh23rd',
        alternateName: 'MOH23RD',
        url: SITE_URL,
        image: `${SITE_URL}${OG_IMAGES.en}`,
        description: copy.meta.description,
        knowsAbout: ['Flutter', 'JavaScript', 'CSS', 'UI/UX'],
        sameAs: SOCIALS.map((social) => social.href),
      },
      {
        '@type': 'ItemList',
        '@id': `${SITE_URL}#projects`,
        name: copy.work.listName,
        itemListElement: PROJECTS.map((project, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: project.name,
            url: project.live || project.download || project.href,
            sameAs: project.href,
            description: copy.work.projects[project.id].desc,
            applicationCategory: project.category,
            operatingSystem: project.platform,
            isAccessibleForFree: true,
            author: { '@id': `${SITE_URL}#person` },
          },
        })),
      },
    ],
  };
}

// Fill the fixed HTML for one language. The input can be the source
// index.html or a built copy of it.
export function localizeHtml(html, lang, options = {}) {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  const url = siteUrlForLang(lang);
  const image = ogImageUrlForLang(lang);
  const version = normalizeVersion(
    options.version !== undefined ? options.version : process.env.VITE_EXIFOLIO_VERSION
  );

  let out = html;
  out = replaceOnce(out, /<html lang="[^"]*">/, `<html lang="${lang}">`, 'html lang');
  out = replaceOnce(
    out,
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(copy.meta.title)}</title>`,
    'title'
  );
  out = setMeta(out, 'name', 'description', copy.meta.description);
  out = setCanonical(out, url);
  for (const { code } of LANGS) out = setHreflang(out, code, siteUrlForLang(code));
  out = setHreflang(out, 'x-default', SITE_URL);

  out = setMeta(out, 'property', 'og:url', url);
  out = setMeta(out, 'property', 'og:title', copy.meta.title);
  out = setMeta(out, 'property', 'og:description', copy.meta.description);
  out = setMeta(out, 'property', 'og:locale', copy.meta.ogLocale);
  out = setMeta(out, 'property', 'og:image', image);
  out = setMeta(out, 'property', 'og:image:secure_url', image);
  out = setMeta(out, 'property', 'og:image:alt', copy.meta.imageAlt);
  out = setMeta(out, 'name', 'twitter:title', copy.meta.title);
  out = setMeta(out, 'name', 'twitter:description', copy.meta.description);
  out = setMeta(out, 'name', 'twitter:image', image);
  out = setMeta(out, 'name', 'twitter:image:alt', copy.meta.imageAlt);
  out = setMeta(out, 'name', 'exifolio-version', version);
  // The install file is injected by vite-plugin-pwa. Fill the language link
  // when it is present; the English root file already points to the right one.
  out = out.replace(
    /<link rel="manifest" href="[^"]*"\s*\/?>/,
    `<link rel="manifest" href="/portfolio/${MANIFEST_FILES[lang] || MANIFEST_FILES.en}">`
  );

  const schema = JSON.stringify(siteSchema(lang), null, 2).replace(/</g, '\\u003c');
  out = replaceOnce(
    out,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${schema}\n    </script>`,
    'JSON-LD block'
  );
  return out;
}
