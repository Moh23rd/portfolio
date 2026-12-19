# MOH23RD — Portfolio

Personal portfolio for **Moh23rd**: "I build pretty much anything fun".
A fully static site with no backend. Built with Vite and React, and deployed to GitHub Pages with GitHub Actions.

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

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`. It builds the site and deploys `dist/` with GitHub Pages (`actions/deploy-pages`). In the repo, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

## Edit content

All text, projects, links and hobbies are in `src/App.jsx` (the data blocks near the top). Colours and type are in `src/styles.css`.
