# CINEMORA

A cinematic discovery platform for movie lovers: hero-featured films, trending and top-rated shelves, TV series with seasons and episodes, anime, fourteen genre worlds, editorial collections, a discovery lab, and a personal watchlist stored in the browser.

Built with plain **HTML5, CSS3 and vanilla JavaScript** (ES modules, no build step, no framework) and designed to deploy on **Vercel**.

---

## Run it locally

Any static file server works — ES modules need HTTP, not `file://`:

```bash
node scripts/dev-server.mjs        # then open http://localhost:3001
# or: python3 -m http.server 3001
```

The site works immediately with the **bundled sample catalogue** (~196 films, 44 series, real posters and backdrops). No key, no signup, no backend.

`scripts/dev-server.mjs` additionally mounts the real `api/tmdb.js` handler at `/api/tmdb`, so live mode can be exercised locally the same way it runs on Vercel:

```bash
TMDB_ACCESS_TOKEN=your-read-token node scripts/dev-server.mjs
```

A plain static server (like `python3 -m http.server`) serves the site but has no `/api/tmdb` route, so it always stays in sample mode.

## Connect live TMDB data (recommended)

CINEMORA reads metadata from [TMDB](https://www.themoviedb.org/). A credential is never committed or bundled — choose one of two arrangements:

**1. Server-side proxy (best for deployment)**

1. Create a TMDB account → Settings → API → request an API key, then copy the **API Read Access Token**.
2. In Vercel: *Project → Settings → Environment Variables* → add `TMDB_ACCESS_TOKEN` (or `TMDB_API_KEY`).
3. Redeploy. `api/tmdb.js` proxies allow-listed TMDB paths and the front end detects it on load.

The token stays on the server; the browser only ever calls `/api/tmdb?path=…`.

**2. Your own token in this browser (quick local testing)**

Open the header's **Sample / TMDB** chip → paste a TMDB read access token → *Connect TMDB*. It is stored in `localStorage` on that device and sent only to `api.themoviedb.org`.

If neither is present — or TMDB fails — the app silently falls back to the sample catalogue and says so in the same panel.

## Telegram delivery bot

Deep links point at `@CinemoraBot` with a title identifier:

```
https://t.me/CinemoraBot?start=movie_27205
https://t.me/CinemoraBot?start=series_1396
```

Change the handle in `js/config.js` (`CONFIG.telegram.bot`). The bot is responsible for confirming licensing per region and returning file details. This repository contains no download links.

## Sample catalogue

`js/data/sample.js` is generated, not hand-written:

```bash
node scripts/build-sample-data.mjs
```

It pulls a curated list of titles from Cinemeta's public metadata addon (IMDb ratings, artwork from `images.metahub.space`) so the interface is complete before TMDB is connected. Ratings in sample mode are IMDb ratings from that source, not TMDB's.

## Project layout

```
index.html              shell: header, footer, search overlay, modal layer
css/tokens.css          design tokens, reset, typography
css/components.css      navigation, buttons, cards, shelves, modals, toasts
css/pages.css           hero, detail, browse, collections, discovery layouts
js/main.js              boot, shell wiring, global actions, search overlay
js/router.js            hash router with async page rendering
js/api.js               provider facade (TMDB ↔ sample) + title registry
js/providers/tmdb.js    live provider, normalised to the UI's title shape
js/providers/sample.js  offline provider over the bundled catalogue
js/collections.js       genres, curated collections, moods
js/pages/*.js           home, browse, detail, genres, collections, discover,
                        search, watchlist, person, 404
js/store.js             watchlist, favourites, history, settings (localStorage)
js/data/sample.js       generated sample catalogue
api/tmdb.js             Vercel function: server-side TMDB proxy
scripts/                sample-data builder
```

## Deploy to Vercel

```bash
npx vercel            # or connect the repository in the Vercel dashboard
```

Static assets are served directly; `api/tmdb.js` becomes a serverless function. `vercel.json` adds basic security headers and cache policy. Add `TMDB_ACCESS_TOKEN` in project settings for live data.

## Content policy

Cinemora hosts only metadata and artwork. Trailers are embedded from YouTube in privacy-enhanced mode. Download requests are delegated to the Telegram bot, which serves a title only when it holds distribution rights for that title and region.

This product uses the TMDB API but is not endorsed or certified by TMDB. Sample-mode artwork and ratings are provided by Cinemeta / IMDb via Metahub; they are used here to demonstrate the interface before a TMDB credential is configured.
