# X Reader

[![Live Demo](https://img.shields.io/badge/Live%20Demo-xreader--app.pages.dev-4bb892?style=flat-square)](https://xreader-app.pages.dev)
[![Cloudflare Pages + D1](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20D1-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://pages.cloudflare.com)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Manifest V3 Extension](https://img.shields.io/badge/Extension-Firefox%20%7C%20Edge%20%7C%20Chrome-5c6bc0?style=flat-square)](./extension)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

A calm, distraction-free web application and Manifest V3 browser extension that turns public **X.com** posts, **long-form X Articles**, and **multi-post threads** into a clean reading & audiobook-style listening experience — **no X login required**.

**[Try it live → https://xreader-app.pages.dev](https://xreader-app.pages.dev)**

---

## Why I Built This
Reading long X Articles and multi-tweet threads inside the X feed is noisy—popups, autoplay clutter, and losing your reading position every time you close a tab. **X Reader** strips away the noise, unrolls full threads into a single page, tracks your exact reading progress, and lets you listen to any post like a mini audiobook.

## Key Features
- **No-Login X Article & Thread Unroller:** Paste any public `x.com` post, thread (first, middle, or last tweet), or X Article URL—or replace `x.com` with `xreader-app.pages.dev` in any link. Uses a resilient public fallback chain (**FxTwitter Thread/Status API → X Syndication → VxTwitter**).
- **Audiobook Voice Mode:** Spotify-lyrics-style spotlight view powered by the Web Speech API with automatic language detection, curated top voices per language, sample playback, and adjustable speed.
- **Zero-Friction Progress Tracking:** Automatically saves your exact passage, reading stats, and completion status locally in `localStorage` for guests—and seamlessly syncs to **Cloudflare D1** when you sign in.
- **Sign in with X (OAuth 2.0 + PKCE) & Email Auth:** Built from scratch using Web Crypto (`PBKDF2` password hashing + `S256` PKCE + `HttpOnly` sessions) with zero third-party auth SDKs.
- **Daily Trending on X:** Automatically discovers and ranks the **Top 3 Trending X Articles** and **Top 3 Trending X Threads** daily, cached in D1 for instant loading.
- **Full English & Arabic (RTL) Support:** Complete bilingual interface with **IBM Plex Sans Arabic** typography, automatic per-article RTL/LTR detection, and Cloudflare GeoIP (`request.cf.country`) language detection.
- **Adaptive Ambient Themes & 600% Image Lightbox:** Samples dominant colors from each article's cover image via a CORS-safe `/api/image-proxy` and supports zoom/pan inspection for diagrams and maps.
- **Manifest V3 Browser Extension:** Lightweight companion extension (`extension/`) for **Firefox, Microsoft Edge, and Chrome** that adds a 1-click **X Reader** button directly on X.com posts and right-click context menus.

---

## Architecture

```mermaid
flowchart LR
  User["Browser / MV3 Extension"] --> SPA["React 19 + Vite SPA (Cloudflare Pages)"]
  SPA --> API["Pages Functions API (worker/index.js)"]
  API --> D1[("Cloudflare D1 SQLite")]
  API --> Scraper["Shared X Scraper & Thread Unroller"]
  Scraper --> FX["FxTwitter Thread & Status API"]
  Scraper --> SYN["X Syndication Fallback"]
  Scraper --> VX["VxTwitter Fallback"]
  API --> XOAuth["X OAuth 2.0 + PKCE"]
  API --> Proxy["/api/image-proxy (twimg.com)"]
```

## Project Structure

```text
├── src/                      # React 19 + Vite frontend
│   ├── components/           # HomeView, LyricsReader, AuthModal, Avatar, ImageLightbox
│   ├── utils/                # guestLibrary (localStorage), voiceCurator, extractBannerTheme
│   ├── i18n.js               # English & Arabic (RTL) translations
│   └── themes.js             # 5 ambient reading moods
├── worker/                   # Cloudflare Pages Functions backend & D1 schema/migrations
├── functions/api/[[path]].js # Cloudflare Pages catch-all API adapter
├── server/                   # Local Node 24 (node:sqlite) + Express server & shared scrapers
├── extension/                # Manifest V3 browser extension (Firefox, Edge, Chrome)
└── public/                   # SEO files (robots.txt, sitemap.xml, favicon.svg, webmanifest)
```

---

## Local Development (Node.js 24+)

```bash
git clone https://github.com/WeLx1337/cadence-reader.git
cd cadence-reader
npm install
cp .env.example .env   # Optional: add X_CLIENT_ID / X_CLIENT_SECRET for X login
npm run dev            # Runs Vite + local Node 24 SQLite server concurrently
```

Or build and run the production bundle locally:
```bash
npm run build
npm start
# Open http://localhost:3456
```

## Deploy Your Own for \$0/Month (Cloudflare Pages + D1)

1. Log in to Cloudflare and create a free D1 database:
   ```bash
   npx wrangler login
   npx wrangler d1 create cadence-db
   ```
2. Put your `database_id` into `wrangler.toml` and initialize the schema:
   ```bash
   npx wrangler d1 execute cadence-db --remote --file=./worker/schema.sql
   ```
3. *(Optional)* Add X OAuth 2.0 secrets for **Continue with X**:
   ```bash
   npx wrangler pages secret put X_CLIENT_ID --project-name=xreader-app
   npx wrangler pages secret put X_CLIENT_SECRET --project-name=xreader-app
   ```
4. Build and deploy:
   ```bash
   npm run deploy
   ```

## Load the Browser Extension Locally
1. Open `chrome://extensions` or `edge://extensions` (or `about:debugging` in Firefox).
2. Enable **Developer mode** and click **Load unpacked**.
3. Select the `extension/` directory.

---

## License
Distributed under the **MIT License**. See [LICENSE](./LICENSE) for details.
