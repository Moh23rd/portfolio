# MOH23RD — Portfolio

Personal portfolio for **Moh23rd**: "I build pretty much anything fun".
A fully static site with no backend. Built with Vite and React, and deployed to GitHub Pages with GitHub Actions. It is also an installable PWA that works offline.

**Live site:** https://moh23rd.github.io/portfolio/

## Style

Acid-pop liquid brutalism: flat racing red, neon green, acid yellow, deep black and sage cream blocks; a fat liquid display face (Bagel Fat One) for poster words; torn-paper edges; a floating pill dock; no glass effects.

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

The built site goes to `dist/`. `vite.config.js` sets `base: '/portfolio/'` so the site works from the project-repo URL `https://moh23rd.github.io/portfolio/`.

## Install as an app (PWA)

Every production build writes `sw.js` and `manifest.webmanifest` with `vite-plugin-pwa` (Workbox).

- On Android and desktop Chrome, use the install icon in the address bar.
- On iPhone and iPad, open Share and choose **Add to Home Screen**.
- After the first visit, the page and its fonts open offline.

Icons live in `public/icons/`. Manifest and service worker settings are in `vite.config.js`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`. It builds the site and deploys `dist/` with GitHub Pages (`actions/deploy-pages`). Pages is set to build with **GitHub Actions**.

## Edit content

All text, projects, links and hobbies are in `src/App.jsx` (the data blocks near the top). Colours and type are in `src/styles.css`.
