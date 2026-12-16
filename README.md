# Moh23rd — Portfolio

A standalone one-page portfolio, copied from the maker page inside EXIFolio and rebuilt as plain HTML, CSS and JavaScript. It has no build step and no link to the app. You can host it for free on GitHub Pages.

![Portfolio preview](assets/img/preview.png)

## What is inside

- A portrait card that turns through the photos every 30 seconds, with a slow crossfade. It reads the list from `data/photos.json` when the site is served over HTTP, and falls back to the local photos in `assets/portraits/` when offline or opened from a file.
- A grain wash on entry, a fading dot texture, a moving word strip, a parallax portrait, and sections that rise once when they reach the screen.
- Light and dark themes that follow the system setting. Both use the same black, white and marker-yellow palette.
- A layout that fits phones in portrait and landscape, tablets and wide desktops. Landscape phones and short windows use a compact side-by-side hero; notch and home-bar safe areas are respected.
- Keyboard focus styles, semantic headings, a skip link, and a `prefers-reduced-motion` mode.
- All fonts and photos are local. Only the optional photo list uses Pexels links.
- A README, credits, a license, a `.gitignore`, a `.nojekyll` file and a favicon. Everything a GitHub repo needs.

## Files

```
.
├── index.html                  Page content and layout
├── assets/
│   ├── css/style.css           Theme, layout, animation
│   ├── js/main.js              Photo list, wash, scroll effects
│   ├── fonts/                  Plus Jakarta Sans, Instrument Serif, licenses
│   ├── img/                    Favicon and README preview
│   └── portraits/              Local fallback photos (shot-1 to shot-6)
├── data/
│   └── photos.json             Optional list of photo links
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
- Fonts are loaded with `@font-face` in the same file from `assets/fonts/`. Their licenses are next to them.
- The page name and footer note can be edited in `index.html`.

### Change metadata

Edit the `<title>`, description, and Open Graph tags in the `<head>` of `index.html`. Replace `assets/img/preview.png` with a new screenshot if you want the README image to match.

## Credits and license

See [CREDITS.md](CREDITS.md). The site is licensed under the GNU General Public License v3.0 — see [LICENSE](LICENSE). Fonts are under the SIL Open Font License 1.1, with license files in `assets/fonts/`. Photos belong to Moh23rd.
