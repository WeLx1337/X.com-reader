# Cadence Reader — Project Context

## Overview
**Cadence** is a calm, modern web app that scrapes public **X.com** posts & X Articles (without requiring X login) and turns them into a relaxing reading & voice-listening experience with saved accounts and reading journeys.

## Architecture
- **Frontend (`src/`)**: React 19 + Vite + custom CSS (`src/styles.css`).
  - `src/components/HomeView.jsx`: URL paste bar, sample articles, reading journey stats & library.
  - `src/components/LyricsReader.jsx`: Dual-mode reader:
    - **Comfortable Read Mode** (default): crisp editorial layout with automatic scroll progress saving.
    - **Voice Reader Mode**: Spotify-lyrics spotlight view using Web Speech API (`speechSynthesis`), auto language detection + curated top 4 voices per language (`src/utils/voiceCurator.js`), and Listen-to-Sample buttons.
    - **Adaptive Banner Theme** (`src/utils/extractBannerTheme.js`): samples dominant hues from the article banner via `/api/image-proxy` and applies a calm high-contrast theme.
    - **Zoomable Photo Lightbox** (`src/components/ImageLightbox.jsx`): up to 600% zoom + drag-to-pan for maps/diagrams/photos.
    - **Direct Shareable Links**: `/<handle>/status/<id>` and `/?url=<x-url>` auto-open directly into the reader.
- **Shared Scraper (`server/scrapers/xScraper.js`)**: Pure Web-API X.com scraper (FxTwitter → X Syndication → VxTwitter fallback). Shared by both local Express and Cloudflare Workers.
- **Local Backend (`server/`)**: Express + Node 24 built-in `node:sqlite` (`data/cadence.db`). Run with `npm run build && npm start` (serves on `http://localhost:3456`).
- **Cloudflare Workers + D1 Backend (`worker/index.js`, `worker/schema.sql`, `wrangler.toml`)**: Forever-free public deployment using Cloudflare Workers Assets (`dist/`), Cloudflare D1 SQLite, Web Crypto PBKDF2 auth, and rate-limited `/api/scrape`.

## Key Commands
- `npm install` — install dependencies
- `npm run build` — build Vite production bundle to `dist/`
- `npm start` — run local Express server at `http://localhost:3456`
- `npm run dev` — run Vite + Express concurrently for development
- `npm run deploy` — build and deploy to Cloudflare Workers + D1
