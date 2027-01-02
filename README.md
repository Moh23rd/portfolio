# MOH23RD — Portfolio

[![License: GPL-3.0](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

Personal site for **Moh23rd**: "I build pretty much anything fun".
It shows my projects, favourites, hobbies and ways to say hi. The site is fully static, with no backend. It uses Vite and Preact, deploys to GitHub Pages with GitHub Actions, and installs as a PWA that works offline.

**Live site:** [moh23rd.github.io/portfolio](https://moh23rd.github.io/portfolio/)

## Style

Acid-pop liquid brutalism: flat racing red, neon green, acid yellow, deep black and sage cream blocks; a fat liquid display face (Bagel Fat One) for poster words; torn-paper edges; no glass effects.

## Run locally

You need Node.js 22.12 or newer. The GitHub Actions workflows use Node 22.

```bash
npm install
npm run dev
```

`npm run dev` starts Vite with the `/portfolio/` base path. Open the local URL it prints.

## Build

```bash
npm run build
npm run preview
```

The built site goes to `dist/`. `vite.config.js` sets `base: '/portfolio/'` so the site works from the project-repo URL `https://moh23rd.github.io/portfolio/`. The main production JavaScript file is about 90 KB (about 28 KB gzipped). The build also writes `dist/fr/index.html`, `dist/ja/index.html` and one page for each project in each language (`dist/projects/<id>/index.html`, `dist/fr/projects/<id>/index.html`, `dist/ja/projects/<id>/index.html`); see [Language pages and link previews](#language-pages-and-link-previews).

`public/404.html` is a standalone custom 404 page (inline CSS, no app bundle). It copies to `dist/404.html`, so GitHub Pages shows it for missing paths under `/portfolio/`. It uses absolute `/portfolio/` links so it works at any path depth.

`index.html` also holds a small `<noscript>` block with the email address and GitHub link for visitors with JavaScript off. The main page needs JavaScript.

## Language pages and link previews

Each language has its own home page: `/portfolio/` for English, `/portfolio/fr/` for French and `/portfolio/ja/` for Japanese. Each project also has its own page in each language, such as `/portfolio/projects/melo/`, `/portfolio/fr/projects/melo/` and `/portfolio/ja/projects/melo/`; the same pattern applies to `sixfold`, `exifolio` and `phonokeep`. The build fills the fixed English HTML from `src/data.js` and `src/i18n.js`, then `scripts/site-pages.mjs` writes the French, Japanese and project pages. Each page has its own title, description, canonical link, language links, search data and link preview image. Link preview bots do not run JavaScript, so these tags must be in the fixed files.

The home project cards link to the project pages. Each project page shows the project description, highlights, facts and links, plus a Share button for that project page. The Share button sends the link to the current page and language. Old `?lang=fr` and `?lang=ja` links still work and open the page for that language. When a visitor picks a language, the address changes to the page for that language and keeps the section at the end, such as `#work`, or keeps the same project page.

The home preview images are `public/og-image.png` (English), `public/og-image-fr.png` (French) and `public/og-image-ja.png` (Japanese), all 1200 x 630. Each project page also has its own preview image: `public/og-<id>.png` for English, `public/og-<id>-fr.png` for French and `public/og-<id>-ja.png` for Japanese, for example `og-melo.png`, `og-melo-fr.png` and `og-melo-ja.png`. `scripts/build-og-images.cjs` draws all 15 images from the site copy, fonts, colours and project screenshots. The deploy workflow runs `npm run og:rebuild` on each deploy, so the live images show the current year. Each image also holds the year it shows as a small PNG text record (`Year`), which `scripts/og-image-year.py` reads. `npm run check` confirms that each built preview image holds the current year. Rebuild them locally after you change the hero text, a project card description, a project name, label, platform or category, a project screenshot, or the year. Rebuild them too after you change the fonts or theme colours used by the script:

```bash
npm run og:rebuild
```

The rebuild needs `playwright-core` and a Chrome or Chromium binary (set `CHROME_PATH` if needed).

## Checks before deploy

```bash
npm run check
npm run layout:check
```

Run `npm run build` first. Both checks serve `dist/` under `/portfolio/` and drive headless Chrome through `playwright-core`. If Google Chrome is installed, they find it. If not, set `CHROME_PATH` to a Chrome or Chromium binary.

`scripts/check-site.cjs` opens the built site in headless Chrome and checks the fixed HTML and preview tags for the three home pages and twelve project pages. It also checks:

- that the search data matches `src/data.js` and `src/i18n.js`
- the English default for first-time visitors, the French and Japanese pages at `/fr/` and `/ja/`, and all project pages in three languages
- old `?lang=` links, the language picker with mouse and keyboard, Copy email, and Share on the home and project pages
- links from the home cards to project pages, the screenshot zoom view, the install manifest and contact card for each language, and the custom 404 page in three languages
- the no-JavaScript fallback, the sitemap, preview image dimensions, the `Year` record in each preview image, project version tags and the Latest updates block
- that the Japanese copy fits the font subsets, and that each small project card shot matches its full image

The check also loads the French page with the offline cache turned on, turns the network off, reloads, and confirms that the French page, the home page and a project page still open. An axe scan runs on the three home pages and twelve project pages with the WCAG A and AA rules from versions 2.0, 2.1 and 2.2. Any problem fails the check.

`scripts/check-layout.cjs` checks the layout in headless Chrome at five screen sizes (320x700 and 390x844 phones, 768x1024 tablet, 800x357 landscape and 1440x900 desktop) in English, French and Japanese. It checks that the Latest Updates cards, about rows, hobby chips, favourite cards, project cards, contact heading and controls, home hero buttons, footer controls, side menu, top language and scroll buttons, poster words, project pages and screenshot view stay inside the page without overlap.

The deploy workflow runs `npm run check` and `npm run layout:check` after the build and stops before upload if either check fails.

## Links that leave the site

`scripts/check-links.cjs` reads every external link from `src/data.js`: project source, live demo, download and update links, favourites, social profiles and the site source. It checks each unique URL once. Run it here:

```bash
npm run links:check
```

`.github/workflows/link-check.yml` runs it every Monday and can also be started by hand from the Actions tab. The check retries a temporary rate limit or a 502, 503 or 504 error first. A dead address, a 404 or a 500 fails the run, and the run summary lists every link. Some sites, such as Pexels, show a challenge page to computer checks or rate-limit the check; those links show `BLOCKED` and do not fail the run.

## Project screenshots

Each project card shows a small preview image from `public/projects/` (`melo-sm.webp`, `sixfold-sm.webp`, `exifolio-sm.webp`, `phonokeep-sm.webp`) and opens the full image (`melo.webp`, `sixfold.webp`, `exifolio.webp`, `phonokeep.webp`) in the large view. Do not crop the small images by hand. The script makes them from the full images, keeps the whole frame and the same proportions, and puts them on a white background.

Rebuild the small images after you change a full image:

```bash
npm run shots:rebuild
```

`scripts/rebuild-project-shots.cjs` needs `playwright-core` (installed by `npm ci` or `npm install`) and a Chrome or Chromium binary. If Google Chrome is installed, the script finds it; on other systems, set `CHROME_PATH` to a Chrome or Chromium binary. The script opens each full image in headless Chrome, draws it at 400 px wide, checks the new image width and height in memory, and writes the `-sm.webp` file in `public/projects/`.

`npm run check` rebuilds each small image in memory from its full image and compares the pixels with the saved small image. A missing small image, wrong size or changed image fails the check, so the deploy stops before upload.

## Demo videos

`video/` holds the tools for the 30-second demo films. The finished films are in `video/out/`: `moh23rd-demo-16x9.mp4` (landscape) and `moh23rd-demo-9x16.mp4` (portrait). Both are real captures of the site at 60 fps, with the "Pop Track 03" soundtrack. Credits and license terms are in `video/audio/README.md`.

Rebuild both films with:

```bash
npm run demo:rebuild
```

The rebuild needs `ffmpeg` and `ffprobe` (set `FFMPEG` and `FFPROBE` if they are not on PATH), `playwright-core` (installed by `npm ci` or `npm install`), and a Chrome or Chromium binary (set `CHROME_PATH` if Playwright cannot find one). The script renders frames from a local preview server, builds the 30-second audio cut from `video/audio/mixkit-729-pop-track-03.mp3`, and checks the frame rate, frame count, duration and format of both files. The temporary `video/build/` folder is ignored by git.

## Install as an app (PWA)

Every production build writes the web app manifest (`manifest.webmanifest`) and service worker (`sw.js`) with `vite-plugin-pwa` (Workbox).

- On Android and desktop Chrome, use the install icon in the address bar.
- On iPhone and iPad, open Share and choose **Add to Home Screen**.
- After the first visit, the page and its fonts open offline.

App icons live in `public/icons/`. Manifest and service worker settings are in `vite.config.js`.

- Long-press the installed app icon for shortcuts. Their icons are `public/icons/shortcut-*.png`. The shortcut names, install text and screenshot labels follow the site language: English uses the manifest from `vite.config.js`; French and Japanese use `public/manifest.fr.webmanifest` and `public/manifest.ja.webmanifest`. The French and Japanese install files start at `/portfolio/fr/` and `/portfolio/ja/`. `src/App.jsx` switches the manifest link when the visitor picks a language.
- Chrome's install dialog shows app screenshots from `public/screenshots/` (two phone shots and one wide shot, real captures of the site).
- iPhones show a red launch screen with the M mark from `public/splash/`. `index.html` links one image for each common screen size, portrait and landscape.
- The offline cache holds only the app shell (HTML, JavaScript, CSS, favicon and manifest), the fonts and the small project shots. It does not hold the app icons in `public/icons/`, the link preview images, the 404 page, launch screens or install screenshots. Home pages and project pages open offline from the cached app shell. Full-size project shots are saved only when the layout asks for them (at most four, refreshed in the background). Cache settings are in `vite.config.js`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`. It builds the site and deploys `dist/` with GitHub Pages (`actions/deploy-pages`). Pages is set to build with **GitHub Actions**.

The workflow reads the latest project values and passes them to the build: the latest commit on `Moh23rd/Melo`, the latest release of `Moh23rd/Sixfold`, the latest release of `Moh23rd/EXIFolio` and the latest release of `Moh23rd/Phonokeep`. These are `VITE_MELO_COMMIT`, `VITE_MELO_DATE`, `VITE_SIXFOLD_VERSION`, `VITE_SIXFOLD_DATE`, `VITE_EXIFOLIO_VERSION`, `VITE_EXIFOLIO_DATE`, `VITE_PHONOKEEP_VERSION` and `VITE_PHONOKEEP_DATE`. It also reads the APK assets of the latest EXIFolio and Phonokeep releases and passes them as `VITE_EXIFOLIO_ASSETS` and `VITE_PHONOKEEP_ASSETS`. The Download block on those project pages uses these links; local builds fall back to `DEFAULT_RELEASE_ASSETS` in `src/data.js`. The build writes the values into the `melo-commit`, `sixfold-version`, `exifolio-version` and `phonokeep-version` meta tags on every page. The Sixfold, EXIFolio and Phonokeep cards and pages show their current version. The Latest updates block under the project cards shows each project with its latest version and date, or its update date for Melo, and links to the release page or commit list. The workflow also sets every `<lastmod>` date in `dist/sitemap.xml` to the deploy day. Before the build, it runs `npm run og:rebuild`, so the link preview images show the current year. The year in the top bar and the "Updated" month and year in the footer come from the visitor's clock when the page opens, so they change without a new build. It runs `npm run check` and `npm run layout:check` before upload.

The workflow also runs each Monday. On that run it compares the latest Melo commit and the latest Sixfold, EXIFolio and Phonokeep releases with the matching meta tags on the live home page. It also reads the year record in the live home preview image (`og-image.png`) and compares it with the current year. It builds and deploys only when at least one value is different or the preview image year is out of date. A push to `main` or a manual run always deploys.

## Edit content

All copy for the main page and project pages in English, French and Japanese is in `src/i18n.js`: home copy at the top of each language, project card text under `work.projects`, and project page text under `projectPage`. The custom 404 page keeps its own copy in `public/404.html`.

Site facts are in `src/data.js`: the current project, email, social links, favourites, fallback release values, fallback release APK files (`DEFAULT_RELEASE_ASSETS`) and the project list (names, links, screenshot files, app type, platform, update link and which projects show a release version; a project can also set `requires` and `license` to add rows to its Details list). `PROFILE.building` and `PROFILE.buildingId` set the "Currently building" name, its link to the project page and the mark on that project card. Project page paths and preview image names are built from the same project list. The page, the generated language and project pages, the search data and the link check all use those facts. Hobby order is in `src/App.jsx`.

If you add a project, add its entry to `src/data.js`, its copy in `src/i18n.js`, its full screenshot in `public/projects/` (then run `npm run shots:rebuild`), its link preview images (`npm run og:rebuild`), and its URLs to `public/sitemap.xml`. `scripts/check-site.cjs` and `scripts/check-layout.cjs` read the project list from `src/data.js`, so the counts for project cards, Latest Updates rows, next-project cards and screenshot modals follow `PROJECTS` automatically. Then run all checks.

`scripts/site-pages.mjs` writes the title, description and preview tags for each home page and project page into the fixed HTML. `src/App.jsx` updates those tags when the visitor picks another language. The language picker sits in the top bar. The page reads the language from the URL `?lang=fr` or `?lang=ja` when present, then the page folder (`/fr/`, `/ja/`), then a saved choice, and otherwise English, so a first-time visitor at `/portfolio/` starts in English unless the URL sets a language. The Share button sends the link to the current home page or project page in the current language. Colours and type are in `src/styles.css`. Fonts are self-hosted in `public/fonts/`: Latin files of Bagel Fat One and DM Sans, plus small Japanese subsets for the text on the site. The "Save contact" button downloads `public/moh23rd.vcf` in English, `public/moh23rd-fr.vcf` in French or `public/moh23rd-ja.vcf` in Japanese.

The page uses Preact instead of React to keep the JavaScript file small. `vite.config.js` maps the `react` and `react-dom` imports to `preact/compat` and sets Preact as the JSX runtime, so `src/App.jsx` keeps the usual hooks and JSX style.

### Rebuild the Japanese font subsets

`public/fonts/moh-sans-jp-subset.woff2` is a subset of **Noto Sans JP** and `public/fonts/moh-display-jp-subset.woff2` is a subset of **Dela Gothic One**. Both fonts are open source under the SIL Open Font License. The subsets hold only the characters used on the site now. If you add Japanese text with new characters, those characters use the device's Japanese font instead of the site font, and `npm run check` fails until you rebuild the subsets. The glyph list in `scripts/jp-font-glyphs.json` is written by `scripts/jp-font-manifest.py` (`npm run fonts:manifest`) from the two `.woff2` files.

To rebuild the subsets after you change Japanese copy:

```bash
pip install fonttools brotli
curl -fL -o /tmp/NotoSansJP.ttf 'https://github.com/google/fonts/raw/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf'
curl -fL -o /tmp/DelaGothicOne-Regular.ttf 'https://github.com/google/fonts/raw/main/ofl/delagothicone/DelaGothicOne-Regular.ttf'
python3 - <<'PY'
import pathlib

def jp(c):
    o = ord(c)
    return 0x3000 <= o <= 0x30FF or 0x4E00 <= o <= 0x9FFF or 0xFF00 <= o <= 0xFFEF

files = [pathlib.Path('src/i18n.js'), pathlib.Path('public/404.html')]
text = ''.join(p.read_text(encoding='utf-8') for p in files)
# 年 and 月 come from the Japanese date in the footer, which is not in the
# source text. Keep them in the subset.
chars = {c for c in text if jp(c)} | {'年', '月'}
pathlib.Path('/tmp/jp-chars.txt').write_text(''.join(sorted(chars)), encoding='utf-8')
PY
node --input-type=module -e "import { STRINGS } from './src/i18n.js'; console.log([STRINGS.ja.about.poster, STRINGS.ja.favourites.poster, STRINGS.ja.work.poster, STRINGS.ja.contact.poster].join(''))" > /tmp/jp-display.txt
pyftsubset /tmp/NotoSansJP.ttf --text-file=/tmp/jp-chars.txt --flavor=woff2 --no-hinting --output-file=public/fonts/moh-sans-jp-subset.woff2
pyftsubset /tmp/DelaGothicOne-Regular.ttf --text-file=/tmp/jp-display.txt --flavor=woff2 --no-hinting --output-file=public/fonts/moh-display-jp-subset.woff2
python3 scripts/jp-font-manifest.py
```

The last line writes `scripts/jp-font-glyphs.json` from the new font files. Run it after every rebuild, or `npm run check` will fail on the new characters. The first subset holds every Japanese character on the site and loads with the body text. The second holds only the four Japanese poster words (`about.poster`, `favourites.poster`, `work.poster`, `contact.poster`) and loads with the display face. If you change those poster words in `src/i18n.js`, the `node` command picks up the new text. Display text falls back to the body subset for Japanese characters outside the poster words, such as the ticker items; keep `'MOH Sans JP'` in the `--display` font list in `src/styles.css`. After you rebuild the files, run `npm run build` and check the Japanese pages. Keep the `unicode-range` values in `src/styles.css` as they are: they stop the Japanese fonts from loading on English and French pages.

## Search engines

The build writes page data for search engines into each page from `src/data.js` and `src/i18n.js` with `scripts/site-pages.mjs`. Each home page has a `Person` block and an `ItemList` of the four projects that links to their pages. Each project page has a `Person` block, a `WebPage`, a `SoftwareApplication` and a `BreadcrumbList`. Each page has `hreflang` links for its English, French and Japanese versions, plus its own canonical URL and preview image. When the visitor picks a language, the page updates the canonical URL, `og:url` and preview image to match its page folder or project page folder. `public/sitemap.xml` lists all 15 pages (three home pages and twelve project pages) with alternate links; the deploy workflow sets every `<lastmod>` date to the deploy day. `public/robots.txt` points to the sitemap.

`public/google1806c06f5ed10d73.html` is the Google Search Console verification file. Keep it in the site, or Google may lose ownership verification. The sitemap `https://moh23rd.github.io/portfolio/sitemap.xml` is submitted in Google Search Console. After big changes, use **URL Inspection → Request indexing** there.

## License

The code in this repository is licensed under the **GNU General Public License v3.0**. See [`LICENSE`](LICENSE) for the full terms.

GPL-3.0 is a copyleft license. You can use, share and change the code. If you share the code or a changed version, you must keep the same license and the license notices. If you share a binary or other non-source form, you must also provide the corresponding source code.

The fonts, icons and music used by the site have their own licenses. See [Credits](#credits) below.

## Credits

- **Fonts:** Bagel Fat One and DM Sans (Latin), plus subsets of Noto Sans JP and Dela Gothic One (Japanese). All are self-hosted from `public/fonts/` under the SIL Open Font License 1.1; the license texts are in `public/fonts/OFL-*.txt`.
- **Icons:** Interface icons come from [Lucide](https://lucide.dev/) (ISC license). A few shapes are adjusted for the layout.
- **Demo video music:** "Pop Track 03" by Lily J from Mixkit, under the Mixkit Stock Music Free License. See `video/audio/README.md`.
