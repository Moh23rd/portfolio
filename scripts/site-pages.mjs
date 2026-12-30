// Builds the fixed HTML tags for each language page and project page: title,
// preview text, preview image, canonical link, language links and search data.
// The same values feed the app at runtime, so the fixed HTML and the app match.
import {
  DEFAULT_RELEASES,
  MANIFEST_FILES,
  OG_IMAGES,
  PROJECTS,
  SITE_URL,
  SOCIALS,
  findProject,
  ogImageUrlForLang,
  projectOgImageUrlForLang,
  projectUrlForLang,
  siteUrlForLang,
} from '../src/data.js';
import { LANGS, STRINGS } from '../src/i18n.js';

// Clean the values the deploy workflow reads from GitHub. A bad or missing
// value falls back to the last known value in src/data.js.
export function normalizeVersion(value, fallback = DEFAULT_RELEASES.exifolio.version) {
  const clean = String(value || '').trim().replace(/^v/i, '');
  return /^[0-9A-Za-z][0-9A-Za-z._-]*$/.test(clean) ? clean : fallback;
}

export function normalizeCommit(value, fallback = DEFAULT_RELEASES.melo.commit) {
  const clean = String(value || '').trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(clean) ? clean.slice(0, 7) : fallback;
}

export function normalizeDate(value, fallback) {
  const clean = String(value || '').trim();
  const time = Date.parse(`${clean}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) && !Number.isNaN(time) ? clean : fallback;
}

export function resolveReleases(env = process.env) {
  return {
    melo: {
      commit: normalizeCommit(env.VITE_MELO_COMMIT),
      date: normalizeDate(env.VITE_MELO_DATE, DEFAULT_RELEASES.melo.date),
    },
    sixfold: {
      version: normalizeVersion(env.VITE_SIXFOLD_VERSION, DEFAULT_RELEASES.sixfold.version),
      date: normalizeDate(env.VITE_SIXFOLD_DATE, DEFAULT_RELEASES.sixfold.date),
    },
    exifolio: {
      version: normalizeVersion(env.VITE_EXIFOLIO_VERSION, DEFAULT_RELEASES.exifolio.version),
      date: normalizeDate(env.VITE_EXIFOLIO_DATE, DEFAULT_RELEASES.exifolio.date),
    },
    phonokeep: {
      version: normalizeVersion(env.VITE_PHONOKEEP_VERSION, DEFAULT_RELEASES.phonokeep.version),
      date: normalizeDate(env.VITE_PHONOKEEP_DATE, DEFAULT_RELEASES.phonokeep.date),
    },
  };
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

function personNode(lang) {
  const copy = STRINGS[lang];
  return {
    '@type': 'Person',
    '@id': `${SITE_URL}#person`,
    name: 'Moh23rd',
    alternateName: 'MOH23RD',
    url: SITE_URL,
    image: `${SITE_URL}${OG_IMAGES.en}`,
    description: copy.meta.description,
    knowsAbout: ['CSS', 'Flutter', 'JavaScript', 'Kotlin', 'UI/UX'],
    sameAs: SOCIALS.map((social) => social.href),
  };
}

// The page data for search engines, built from the same project facts and
// copy as the visible page.
export function siteSchema(lang = 'en', releases = resolveReleases()) {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      personNode(lang),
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
            url: projectUrlForLang(lang, project.id),
            sameAs: project.href,
            ...(project.download ? { downloadUrl: project.download } : {}),
            ...(project.version ? { softwareVersion: releases[project.id].version } : {}),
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

// Search data for one project page: the page, the app and its breadcrumb trail.
export function projectPageSchema(lang = 'en', projectId, releases = resolveReleases()) {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  const project = findProject(projectId);
  if (!project) throw new Error(`site-pages: unknown project "${projectId}"`);
  const loc = copy.projectPage.projects[project.id];
  const pageUrl = projectUrlForLang(lang, project.id);
  const homeUrl = siteUrlForLang(lang);
  const appId = `${SITE_URL}#project-${project.id}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      personNode(lang),
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: loc.title,
        description: loc.description,
        inLanguage: lang,
        primaryImageOfPage: projectOgImageUrlForLang(lang, project.id),
        about: { '@id': appId },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': appId,
        name: project.name,
        url: pageUrl,
        sameAs: project.href,
        ...(project.download ? { downloadUrl: project.download } : {}),
        ...(project.version ? { softwareVersion: releases[project.id].version } : {}),
        description: copy.work.projects[project.id].desc,
        screenshot: `${SITE_URL}projects/${project.shot}`,
        applicationCategory: project.category,
        operatingSystem: project.platform,
        isAccessibleForFree: true,
        author: { '@id': `${SITE_URL}#person` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: copy.contact.footer.portfolio,
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: copy.nav.work,
            item: `${homeUrl}#work`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: project.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}

// Page URLs, preview values and search data for a home page or a project page.
export function pageMeta(lang, projectId = null) {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  const project = projectId ? findProject(projectId) : null;
  if (projectId && !project) throw new Error(`site-pages: unknown project "${projectId}"`);
  if (project) {
    const loc = copy.projectPage.projects[project.id];
    return {
      title: loc.title,
      description: loc.description,
      imageAlt: loc.imageAlt,
      ogLocale: copy.meta.ogLocale,
      url: projectUrlForLang(lang, project.id),
      image: projectOgImageUrlForLang(lang, project.id),
      alternates: Object.fromEntries(
        LANGS.map(({ code }) => [code, projectUrlForLang(code, project.id)])
      ),
      defaultUrl: projectUrlForLang('en', project.id),
    };
  }
  return {
    title: copy.meta.title,
    description: copy.meta.description,
    imageAlt: copy.meta.imageAlt,
    ogLocale: copy.meta.ogLocale,
    url: siteUrlForLang(lang),
    image: ogImageUrlForLang(lang),
    alternates: Object.fromEntries(LANGS.map(({ code }) => [code, siteUrlForLang(code)])),
    defaultUrl: SITE_URL,
  };
}

// Fill the fixed HTML for one language home page or one project page. The
// input can be the source index.html or a built copy of it.
export function localizeHtml(html, lang, options = {}) {
  const copy = STRINGS[lang];
  if (!copy) throw new Error(`site-pages: unknown language "${lang}"`);
  const projectId = options.project || null;
  const project = projectId ? findProject(projectId) : null;
  if (projectId && !project) throw new Error(`site-pages: unknown project "${projectId}"`);
  const meta = pageMeta(lang, project ? project.id : null);
  const releases = resolveReleases(options.env || process.env);

  let out = html;
  out = replaceOnce(out, /<html lang="[^"]*">/, `<html lang="${lang}">`, 'html lang');
  out = replaceOnce(
    out,
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(meta.title)}</title>`,
    'title'
  );
  out = setMeta(out, 'name', 'description', meta.description);
  out = setCanonical(out, meta.url);
  for (const { code } of LANGS) out = setHreflang(out, code, meta.alternates[code]);
  out = setHreflang(out, 'x-default', meta.defaultUrl);

  out = setMeta(out, 'property', 'og:url', meta.url);
  out = setMeta(out, 'property', 'og:title', meta.title);
  out = setMeta(out, 'property', 'og:description', meta.description);
  out = setMeta(out, 'property', 'og:locale', meta.ogLocale);
  out = setMeta(out, 'property', 'og:image', meta.image);
  out = setMeta(out, 'property', 'og:image:secure_url', meta.image);
  out = setMeta(out, 'property', 'og:image:alt', meta.imageAlt);
  out = setMeta(out, 'name', 'twitter:title', meta.title);
  out = setMeta(out, 'name', 'twitter:description', meta.description);
  out = setMeta(out, 'name', 'twitter:image', meta.image);
  out = setMeta(out, 'name', 'twitter:image:alt', meta.imageAlt);
  out = setMeta(out, 'name', 'melo-commit', releases.melo.commit);
  out = setMeta(out, 'name', 'sixfold-version', releases.sixfold.version);
  out = setMeta(out, 'name', 'exifolio-version', releases.exifolio.version);
  out = setMeta(out, 'name', 'phonokeep-version', releases.phonokeep.version);
  // The install file is injected by vite-plugin-pwa. Fill the language link
  // when it is present; the English root file already points to the right one.
  out = out.replace(
    /<link rel="manifest" href="[^"]*"\s*\/?>/,
    `<link rel="manifest" href="/portfolio/${MANIFEST_FILES[lang] || MANIFEST_FILES.en}">`
  );

  const schema = project ? projectPageSchema(lang, project.id, releases) : siteSchema(lang, releases);
  out = replaceOnce(
    out,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2).replace(/</g, '\\u003c')}\n    </script>`,
    'JSON-LD block'
  );
  return out;
}
