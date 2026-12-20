# MOH23RD — Portfolio

Personal site for **Moh23rd**: "I build pretty much anything fun".
A public page about me: my projects, favourites, hobbies and ways to say hi.
A fully static site with no backend. Built with Vite and Preact, and deployed to GitHub Pages with GitHub Actions. It is also an installable PWA that works offline.

**Live site:** https://moh23rd.github.io/portfolio/

## Style

Acid-pop liquid brutalism: flat racing red, neon green, acid yellow, deep black and sage cream blocks; a fat liquid display face (Bagel Fat One) for poster words; torn-paper edges; no glass effects.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

The built site goes to `dist/`. `vite.config.js` sets `base: '/portfolio/'` so the site works from the project-repo URL `https://moh23rd.github.io/portfolio/`. The production JavaScript file is about 65 KB (about 22 KB gzipped).

`public/404.html` is a standalone custom 404 page (inline CSS, no app bundle). It copies to `dist/404.html`, so GitHub Pages shows it for missing paths under `/portfolio/`. It uses absolute `/portfolio/` links so it works at any path depth.

`index.html` also holds a small `<noscript>` block with the email address and GitHub link for visitors with JavaScript off. The main page needs JavaScript.

## Check before deploy

```bash
npm run check
```

`scripts/check-site.cjs` serves `dist/` under `/portfolio/` on a local port and opens it in headless Chrome through `playwright-core`. It checks the English default for first-time visitors, the French and Japanese pages, the language picker, the Share link, the app install file and contact card per language, the custom 404 page, the no-JavaScript fallback, the search tags and sitemap, and that each small project card shot matches its full image. The deploy workflow runs it after the build and stops before upload if a check fails.

Run `npm run build` first. On a computer with Google Chrome installed, the script finds Chrome itself; on other systems, set `CHROME_PATH` to a Chrome or Chromium binary.

## Project screenshots

Each project card shows a small preview image from `public/projects/` (`melo-sm.webp`, `sixfold-sm.webp`, `exifolio-sm.webp`) and opens the full image (`melo.webp`, `sixfold.webp`, `exifolio.webp`) in the large view. Do not crop the small images by hand. The script makes them from the full images, keeps the whole frame and the same proportions, and puts them on a white background.

Rebuild all three small images after you change a full image:

```bash
npm run shots:rebuild
```

`scripts/rebuild-project-shots.cjs` needs `playwright-core` (installed by `npm ci` or `npm install`) and a Chrome or Chromium binary. On a computer with Google Chrome installed, the script finds Chrome itself; on other systems, set `CHROME_PATH` to a Chrome or Chromium binary. The script opens each full image in headless Chrome, draws it at 400 px wide, writes the `-sm.webp` file in `public/projects/`, and checks the saved width and height.

`npm run check` rebuilds each small image in memory from its full image and compares the pixels with the built small image. A missing small image, wrong size or changed image fails the check, so the deploy stops before upload.

## Demo videos

`video/` holds the tools for the 30-second demo films. The finished films are in `video/out/`: `moh23rd-demo-16x9.mp4` (landscape) and `moh23rd-demo-9x16.mp4` (portrait). Both are real captures of the site at 60 fps, with the "Pop Track 03" soundtrack (credits and licence are in `video/audio/README.md`).

Rebuild both films with:

```bash
npm run demo:rebuild
```

The rebuild needs `ffmpeg` and `ffprobe` (set `FFMPEG` and `FFPROBE` if they are not on PATH), `playwright-core` (installed by `npm ci` or `npm install`), and a Chrome or Chromium binary (set `CHROME_PATH` if Playwright cannot find one). The script renders frames from a local preview server, builds the 30-second audio cut from `video/audio/mixkit-729-pop-track-03.mp3`, and checks the frame rate, frame count, duration and format of both files. The temporary `video/build/` folder is ignored by git.

## Install as an app (PWA)

Every production build writes `sw.js` and `manifest.webmanifest` with `vite-plugin-pwa` (Workbox).

- On Android and desktop Chrome, use the install icon in the address bar.
- On iPhone and iPad, open Share and choose **Add to Home Screen**.
- After the first visit, the page and its fonts open offline.

Icons live in `public/icons/`. Manifest and service worker settings are in `vite.config.js`.

- Long-press the installed app icon for shortcuts. Their icons are `public/icons/shortcut-*.png`. The shortcut names, install text and screenshot labels follow the site language: English uses the manifest from `vite.config.js`; French and Japanese use `public/manifest.fr.webmanifest` and `public/manifest.ja.webmanifest`. `src/App.jsx` switches the manifest link when the visitor picks a language.
- Chrome's install dialog shows app screenshots from `public/screenshots/` (two phone shots and one wide shot, real captures of the site).
- iPhones show a red launch screen with the M mark from `public/splash/`. `index.html` links one image for each common screen size, portrait and landscape.
- The offline cache holds only what the page needs to open without a network: the app shell, the fonts and the small project shots. Full-size project shots are saved only when the layout asks for them (at most three, refreshed in the background). Icons, the link preview image, the 404 page, launch screens and install screenshots stay out of the cache. Cache settings are in `vite.config.js`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`. It builds the site and deploys `dist/` with GitHub Pages (`actions/deploy-pages`). Pages is set to build with **GitHub Actions**.

The workflow reads the latest release tag of `Moh23rd/EXIFolio` and passes it to the build as `VITE_EXIFOLIO_VERSION`, so the EXIFolio card shows the current version. Local builds fall back to `1.0.4`. The workflow also sets every sitemap date to the deploy day and shows it as "Updated" in the footer. It runs `npm run check` before upload, and passes the optional `GOATCOUNTER_CODE` repository variable to the build as `VITE_GOATCOUNTER_CODE`.

## Edit content

All copy for the main page in English, French and Japanese is in `src/i18n.js`. The custom 404 page keeps its own copy in `public/404.html`. `index.html` holds the static English text for link previews and search engines; the page updates those tags when the visitor picks another language. The language picker sits in the hero top bar. The page uses the URL `?lang=fr` or `?lang=ja` when present, then a saved choice, and otherwise English, so first-time visitors always start in English. The Share button adds the current language to the shared link. Project names, links and hobby order are in `src/App.jsx` (the data blocks near the top). Facts that appear in more than one place (current project) are in `PROFILE`. Colours and type are in `src/styles.css`. Fonts are self-hosted in `public/fonts/`: Latin files of Bagel Fat One and DM Sans, plus small Japanese subsets for the text on the site. The "Save contact" button downloads `public/moh23rd.vcf` in English, `public/moh23rd-fr.vcf` in French or `public/moh23rd-ja.vcf` in Japanese.

The page uses Preact instead of React to keep the JavaScript file small. `vite.config.js` maps the `react` and `react-dom` imports to `preact/compat` and sets Preact as the JSX runtime, so `src/App.jsx` keeps the usual hooks and JSX style.

### Rebuild the Japanese font subsets

`public/fonts/moh-sans-jp-subset.woff2` is a subset of **Noto Sans JP** and `public/fonts/moh-display-jp-subset.woff2` is a subset of **Dela Gothic One**. Both fonts are open source under the SIL Open Font License. The subsets hold only the characters used on the site now. If you add Japanese text with new characters, those characters use the device's Japanese font instead of the site font.

To rebuild the subsets after you change Japanese copy:

```bash
pip install fonttools brotli
curl -L -o /tmp/NotoSansJP.ttf 'https://github.com/google/fonts/raw/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf'
curl -L -o /tmp/DelaGothicOne-Regular.ttf 'https://github.com/google/fonts/raw/main/ofl/delagothicone/DelaGothicOne-Regular.ttf'
python3 - <<'PY'
import pathlib

def jp(c):
    o = ord(c)
    return 0x3000 <= o <= 0x30FF or 0x4E00 <= o <= 0x9FFF or 0xFF00 <= o <= 0xFFEF

files = [pathlib.Path('src/i18n.js'), pathlib.Path('public/404.html')]
text = ''.join(p.read_text(encoding='utf-8') for p in files)
pathlib.Path('/tmp/jp-chars.txt').write_text(''.join(sorted({c for c in text if jp(c)})), encoding='utf-8')
PY
node --input-type=module -e "import { STRINGS } from './src/i18n.js'; console.log([STRINGS.ja.about.poster, STRINGS.ja.favourites.poster, STRINGS.ja.work.poster, STRINGS.ja.contact.poster].join(''))" > /tmp/jp-display.txt
pyftsubset /tmp/NotoSansJP.ttf --text-file=/tmp/jp-chars.txt --flavor=woff2 --no-hinting --output-file=public/fonts/moh-sans-jp-subset.woff2
pyftsubset /tmp/DelaGothicOne-Regular.ttf --text-file=/tmp/jp-display.txt --flavor=woff2 --no-hinting --output-file=public/fonts/moh-display-jp-subset.woff2
```

The first subset holds every Japanese character on the site and loads with the body text. The second holds only the four Japanese poster words (`about.poster`, `favourites.poster`, `work.poster`, `contact.poster`) and loads with the display face. If you change those poster words in `src/i18n.js`, the `node` command picks up the new text. After you rebuild the files, run `npm run build` and check the Japanese pages. Keep the `unicode-range` values in `src/styles.css` as they are: they stop the Japanese fonts from loading on English and French pages.

## Search engines

`index.html` holds the page data for search engines: a `Person` block and an `ItemList` of the three projects. It also has `hreflang` links for the English, French and Japanese pages. When the visitor picks a language, the page updates the canonical URL and `og:url` to match: `?lang=fr` or `?lang=ja`, and the base URL for English. `public/sitemap.xml` lists all three language URLs with the same alternate links, and the deploy workflow sets every `<lastmod>` date to the deploy day.

`public/google1806c06f5ed10d73.html` is the Google Search Console verification file. Keep it in the site, or Google may lose ownership verification. The sitemap `https://moh23rd.github.io/portfolio/sitemap.xml` is submitted in Google Search Console. After big changes, use **URL Inspection → Request indexing** there.

## Visit counts

Visit counts use [GoatCounter](https://www.goatcounter.com/) (open source, no cookies, no personal data). The script stays off by default and turns on only when a GoatCounter site code is present at build time.

To turn it on:

1. Create a free GoatCounter site at https://www.goatcounter.com/signup and pick a site code (for example `moh23rd`). Your dashboard is then `https://<code>.goatcounter.com`.
2. In the GitHub repo, open **Settings → Secrets and variables → Actions → Variables**, and add a repository variable named `GOATCOUNTER_CODE` with your site code.
3. Run the deploy workflow (push to `main` or use **Run workflow**).

`src/main.jsx` loads `https://gc.zgo.at/count.js` with the GoatCounter URL for your code when `VITE_GOATCOUNTER_CODE` is set. Without the variable, the page makes no request to GoatCounter. The dashboard shows page views, referrers, browsers and countries. GoatCounter's hosted service is free for reasonable public use, including a personal site.

## Credits and licences

- **Code:** GNU General Public License v3.0 (see `LICENSE`).
- **Fonts:** Bagel Fat One and DM Sans (Latin), plus subsets of Noto Sans JP and Dela Gothic One (Japanese). All are self-hosted from `public/fonts/` under the SIL Open Font License 1.1.
- **Icons:** interface icons come from [Lucide](https://lucide.dev/) (ISC licence); a few shapes are adjusted for the layout.
- **Demo video music:** "Pop Track 03" by Lily J from Mixkit, under the Mixkit Stock Music Free License. See `video/audio/README.md`.
