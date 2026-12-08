# X Reader

**Live App:** https://xreader-app.pages.dev

A calm, modern web app that scrapes public **X.com** posts & X Articles (no X login required) and turns them into a relaxing reading & voice-listening experience with saved accounts and reading journeys.

## Features
- **No-login X.com scraper** (FxTwitter → X Syndication → VxTwitter fallback chain)
- **Comfortable Editorial Read Mode** with automatic scroll progress saving
- **Voice Reader Mode** with Spotify-lyrics spotlight view, auto language detection, curated top voice actors per language, and sample playback
- **Adaptive Banner Theme** extracted from each article's cover/banner image + 5 ambient preset moods
- **Zoomable Photo Viewer** (up to 600% zoom + drag-to-pan) for maps, diagrams, and scientific figures
- **Direct Shareable Links**: open `/<handle>/status/<id>` or `/?url=https://x.com/...` directly into the reader
- **Forever-Free Hosting**: runs locally with Node 24 `node:sqlite` OR deploys publicly for \$0/month on **Cloudflare Workers + D1**

## Local Development (Node.js 24+)
```bash
npm install
npm run build
npm start
```
Then open **http://localhost:3456**.

## Publish Publicly for \$0/Month (Cloudflare Pages + D1)
Gives you a short, forever-free 2-part URL (`https://<name>.pages.dev`):

1. Pick your short project name in `wrangler.toml` (e.g. `name = "cadence"` or another short available name).
2. Log in to Cloudflare once and create your free D1 SQLite database:
   ```bash
   npx wrangler login
   npx wrangler d1 create cadence-db
   ```
   Copy the `database_id` printed by Wrangler into `wrangler.toml`, then initialize the tables:
   ```bash
   npx wrangler d1 execute cadence-db --remote --file=./worker/schema.sql
   ```
3. Build and deploy:
   ```bash
   npm run deploy
   ```
Your public HTTPS URL (`https://<name>.pages.dev`) will be live immediately for \$0/month!
