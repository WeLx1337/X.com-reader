# Cadence Reader

A calm, modern web app that scrapes public **X.com** posts & X Articles (no X login required) and turns them into a relaxing reading & voice-listening experience with saved accounts and reading journeys.

## Features
- **No-login X.com scraper** (FxTwitter → X Syndication → VxTwitter fallback chain)
- **Comfortable Editorial Read Mode** with automatic scroll progress saving
- **Voice Reader Mode** with Spotify-lyrics spotlight view, auto language detection, curated top voice actors per language, and sample playback
- **Adaptive Banner Theme** extracted from each article's cover/banner image + 5 ambient preset moods
- **Zoomable Photo Viewer** (up to 600% zoom + drag-to-pan) for maps, diagrams, and scientific figures
- **Local Accounts & SQLite Persistence** via Node 24's built-in `node:sqlite`

## Requirements
- **Node.js 24+** (uses built-in `node:sqlite`)

## Run on Another PC
```bash
npm install
npm run build
npm start
```
Then open **http://localhost:3456**.

For live frontend + backend development:
```bash
npm run dev
```
