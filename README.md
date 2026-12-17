# Moh23rd — Portfolio

A standalone one-page portfolio, copied from the maker page inside EXIFolio and rebuilt as plain HTML, CSS and JavaScript. It has no build step and no link to the app. You can host it for free on GitHub Pages.

![Portfolio preview](assets/img/preview.png)

## What is inside

- A portrait card that turns through the photos every 30 seconds, with a slow crossfade. It reads the list from `data/photos.json` when the site is served over HTTP, and falls back to the local photos in `assets/portraits/` when offline or opened from a file.
- A peel intro on every fresh load. The page starts on a big `Explore MOH23RD` pill with a `PULL UP OR TAP` hint. Pull up anywhere on the intro to drive live grain, blur and a ghost word, with the same falloff as EXIFolio. Let go past the last notch, tap the pill, or press Enter, Space or ArrowUp to open. A short pull springs back. Around the pill, seven small 3D objects from Moh23rd's interests (soccer ball, goal net, camera, books, laptop, headphones and game controller) float with spring physics. They sit behind the pill, never move it, react to the pointer and the pull gesture, and stop when the tab is hidden. On portrait phones, six objects sit in the requested loose three-row layout (soccer and camera at the top, goal net and headphones in the middle, books and laptop lower down) with open space between them; the game controller is hidden there. On landscape phones, all seven are scattered across the top and middle of the intro. On desktop, all seven keep their wide positions around the pill. Tap or click any object to show a small message bubble under it in the handwritten Caveat font: soccer, goal net, camera, headphones, books (The Mortal Instruments series by Cassandra Clare), laptop and game controller (Wuthering Waves, WUWA). The bubble follows the object while it floats, and it hides on a tap outside, a pull, or opening the page. Reduced-motion hides the objects and the bubble.
- The grain wash also plays on the way in, then fades to the page. The dot texture, moving word strip, parallax portrait and sections that rise once when they reach the screen follow it.
- Vibration where the browser supports it: small ticks at each third of the pull, a light tap if a pull falls back, and a medium tap when the page opens. Devices and browsers without `navigator.vibrate` (such as iOS Safari) stay quiet.
- The back arrow in the top bar returns to the intro, so the pull can play again. Without JavaScript it falls back to back-to-top.
- Light and dark themes that follow the system setting. Both use the same black, white and marker-yellow palette.
- A layout that fits phones in portrait and landscape, tablets and wide desktops. Landscape phones and short windows use a compact side-by-side hero; notch and home-bar safe areas are respected.
- Keyboard focus styles, semantic headings, a skip link, and a `prefers-reduced-motion` mode.
- Installable as an app (PWA). It has a web app manifest, app icons, an Apple touch icon, screenshots and shortcuts, plus a service worker. After the first visit, the page, fonts, local photos and the photo list open offline. Remote photos are stored as they load, and the page falls back to the local photos when a remote photo is not cached. When a new version is ready, a small notice offers a Refresh button.
- The wash drops its 8 px blur after a few slow frames on slower phones. The grain, ghost word and fade still play.
- No blue tap flash or blue text selection on buttons and links. Keyboard focus still shows a clear outline.
- All fonts and photos are local. Only the optional photo list uses Pexels links.
- App and favicon icons use the same marker-yellow background and slanted serif `M` as the intro pill badge. The maskable icons use a smaller `M` inside the safe area.
- A README, credits, a license, a `.gitignore`, a `.nojekyll` file and a favicon. Everything a GitHub repo needs.

## Files

```
.
├── index.html                  Page content and layout
├── manifest.webmanifest        App name, colors and icons for install
├── sw.js                       Service worker for offline use
├── assets/
│   ├── css/style.css           Theme, layout, animation
│   ├── js/main.js              Photo list, wash, scroll effects, app setup
│   ├── fonts/                  Plus Jakarta Sans, Instrument Serif, Caveat, licenses
│   ├── img/                    Favicon, app icons, screenshots and README preview
│   ├── toys/                   Microsoft Fluent Emoji 3D intro objects + license
│   └── portraits/              Local fallback photos (shot-1 to shot-6)
├── data/
│   └── photos.json             Optional list of photo links
├── tests/
│   └── smoke_test.py           Small regression check for the site
├── .github/workflows/check.yml Runs the check on push and pull request
├── README.md
├── CREDITS.md
├── LICENSE
├── .gitignore
└── .nojekyll
```

## Run it locally

Open `index.html` in a browser to see the page with the local photos. On a `file://` link, some browsers block local fonts and skip `data/photos.json`, so the text may use a fallback font.

To see the exact fonts and test the full behavior (including `data/photos.json`), start a small local server from this folder:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080/`.

## Put it on GitHub Pages

1. Create a new repository on GitHub. For example, `portfolio`, or `Moh23rd.github.io` if you want the site at the root of your GitHub Pages address.
2. Upload the contents of this folder to the root of the repository, or push them with Git:

   ```sh
   git init
   git add .
   git commit -m "Add portfolio site"
   git branch -M main
   git remote add origin https://github.com/Moh23rd/portfolio.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Pick branch **main** and folder **/ (root)**, then press **Save**.
6. Wait a minute. The site will be at:
   - `https://moh23rd.github.io/portfolio/` for a repo named `portfolio`.
   - `https://moh23rd.github.io/` for a repo named `Moh23rd.github.io`.

All paths are relative, so the site works in a subfolder without changes. No workflow file or build tool is needed. To use a custom domain, add `CNAME` in the repository root with your domain and set the domain in the Pages settings.

## Install it on a phone

The site is a PWA (a web app that can be installed). It needs HTTPS, which GitHub Pages gives you.

- **Android Chrome:** open the site, then use the browser menu and choose **Install app** or **Add to Home screen**.
- **iPhone and iPad Safari:** open the site, tap **Share**, then choose **Add to Home Screen**.

After the first visit, the page, fonts, icons, local photos and the photo list are stored for offline use. Remote photos are stored as they load. When you change local files, bump `CACHE_VERSION` at the top of `sw.js`. Installed copies then get a `New version ready.` notice with a **Refresh** button. The browser checks `sw.js` without the normal HTTP cache (`updateViaCache: 'none'`), and the page checks again when it becomes visible. The new worker also fetches its precache files with `cache: 'reload'`, so a version bump does not pick up stale browser cache.

## Test on a phone

Run these checks on a real Android phone and a real iPhone:

1. Open the live site in Chrome on Android or Safari on iPhone.
2. Install the app from the browser menu (Android) or **Share → Add to Home Screen** (iPhone). Open it from the home screen.
3. Check the spacing at the notch, status bar and home bar.
4. Pull up to open. Tap the pill to open. Tap back and check the peel returns to the top.
5. On Android, check the short vibration ticks. On iPhone, check that nothing errors and there is no vibration.
6. Turn on airplane mode and reload. Check the page, fonts, local photos and photo list still load.
7. Tap buttons and check there is no blue flash. Select text and check it is yellow.

## Run the checks

The repo has a small smoke test. It checks the manifest, icons, screenshots, shortcuts, service worker, offline reload, update notice, tap-to-open, back scroll reset, mobile touch input and the slow-phone blur fallback.

```sh
pip install websockets
python3 tests/smoke_test.py
```

It needs Chrome or Chromium. Set `CHROME_BIN` if Chrome is not in a usual place. GitHub Actions runs the same check on every push and pull request.

## Make it yours

### Change the words and links

Edit `index.html`. The layout is split into clear sections:

- Hero name, rule and tagline
- `01 ABOUT` and the facts card
- Ticker strip
- `02 SELECTED WORK` project rows
- `03 SAY HELLO` email and social links
- Footer

Links open in a new tab. Email uses a `mailto:` link.

### Change the photos

Two places hold photos:

1. **Local photos** — replace the files in `assets/portraits/`. Keep the same names (`shot-1.jpg` to `shot-6.jpg`) or update the `BUNDLED_PHOTOS` list at the top of `assets/js/main.js`.
2. **Remote list** — edit `data/photos.json`:

   ```json
   {
     "photos": [
       "https://images.pexels.com/photos/1234567/pexels-photo-1234567.jpeg?auto=compress&cs=tinysrgb&w=1200"
     ]
   }
   ```

   Rules:
   - Every entry must be a full `https` link whose path ends in `.jpg`, `.jpeg`, `.png` or `.webp`.
   - The card crops each photo to 4:5, so any size works.
   - An empty list, a broken fetch or a broken link keeps the site working with the local photos or a monogram fallback.
   - The card holds each photo for 30 seconds. Change `HOLD_MS` and `FADE_MS` near the top of `assets/js/main.js` to change the timing.

### Change the colors or fonts

- Colors live in the `:root` variables at the top of `assets/css/style.css`. Dark values are in the `@media (prefers-color-scheme: dark)` block.
- Fonts are loaded with `@font-face` in the same file from `assets/fonts/`. Their licenses are next to them. The intro message bubbles use Caveat through the `--font-hand` variable.
- The page name and footer note can be edited in `index.html`.

### Change metadata

Edit the `<title>`, description, and Open Graph and Twitter tags in the `<head>` of `index.html`. Shared links use the existing preview image at `https://moh23rd.github.io/portfolio/assets/img/preview.png` (1280 × 1898), which is served from `assets/img/preview.png`. Replace that file with the same name to update the README image and link preview together. If you host the site under a different address, update the absolute `og:url`, `og:image` and `twitter:image` links to match.

The app name, colors, install icons, screenshots and shortcuts live in `manifest.webmanifest`. The icons are `assets/img/icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png` and `apple-touch-icon.png`; all use the yellow background and slanted `M` from the intro pill badge. The intro objects are the PNG files in `assets/toys/` and their positions, rotations and float amounts are set with `data-x`, `data-y`, `data-rot` and `data-float` on each `.intro-toy` button in `index.html`. `data-message` holds the text shown in the bubble when an object is tapped or clicked. The bubble text uses Caveat, a local handwriting font. The install screenshots are `assets/img/screenshot-mobile.png` (390 × 844) and `assets/img/screenshot-desktop.png` (1280 × 800). The shortcuts open `#work` and `#contact` after the peel opens.

## Credits and license

See [CREDITS.md](CREDITS.md). The site is licensed under the GNU General Public License v3.0 — see [LICENSE](LICENSE). Fonts are under the SIL Open Font License 1.1, with license files in `assets/fonts/`. The intro objects are from Microsoft Fluent Emoji, licensed under the MIT License (see `assets/toys/LICENSE.txt`). Photos belong to Moh23rd.
