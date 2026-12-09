# X Reader

[![Try X Reader Live](https://img.shields.io/badge/Try%20It%20Live-xreader--app.pages.dev-4bb892?style=for-the-badge)](https://xreader-app.pages.dev)
[![Free to Use](https://img.shields.io/badge/Free%20%26%20No%20X%20Login-Required-1f473b?style=for-the-badge)](https://xreader-app.pages.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=for-the-badge)](./LICENSE)

**X Reader** is a free, distraction-free web app and browser extension that turns public **X.com** posts, **long-form X Articles**, and **multi-post threads** into a calm reading experience and mini audiobook—with automatic progress tracking and zero X login required.

> **Quick URL Trick:** Replace `x.com` with `xreader-app.pages.dev` in any public X post or thread link to open it straight in reader mode.  
> Example: [`https://xreader-app.pages.dev/naval/status/1002103360646823936`](https://xreader-app.pages.dev/naval/status/1002103360646823936)

---

## What X Reader Does

- **Full Thread Unroller & X Article Reader**  
  Paste any post from a public X thread (first, middle, or last tweet) or any long-form X Article—X Reader automatically collects the entire thread, inline images, and quoted posts into one clean editorial page.
- **Pick Up Right Where You Stopped**  
  Saves your exact reading passage, completion status, word count, and reading time automatically on your device—and syncs seamlessly across devices when you sign in.
- **Audiobook Voice Mode**  
  Turns any X article or thread into a synchronized audiobook with Spotify-lyrics-style paragraph highlighting, automatic language detection, curated voice actors, sample playback, and adjustable speed.
- **Daily Trending on X**  
  Automatically surfaces the **Top 3 Trending X Articles** and **Top 3 Trending X Threads** every day with live engagement counts—ready to read or listen in one click.
- **Bilingual English & Arabic (RTL)**  
  Full Arabic and English interface with **IBM Plex Sans Arabic** typography, automatic per-article RTL/LTR direction, and country-aware default language detection.
- **Adaptive Ambient Themes & 600% Image Lightbox**  
  Samples dominant hues from each article's banner image to build a calm high-contrast reading palette, plus a zoom-and-pan viewer for maps, charts, and diagrams.
- **Companion Browser Extension (Firefox, Edge & Chrome)**  
  Adds a 1-click **X Reader** button directly onto X.com posts and right-click context menus across the web ([`extension/`](./extension)).

---

## Engineering & Architecture

Built as a full-stack edge application with zero third-party auth SDKs and sub-second global latency:

```mermaid
flowchart LR
  User["Web App / MV3 Extension"] --> SPA["React 19 + Vite SPA (Cloudflare Pages)"]
  SPA --> API["Edge API (Cloudflare Pages Functions)"]
  API --> D1[("Cloudflare D1 SQLite")]
  API --> Scraper["Multi-Source X Scraper & Thread Unroller"]
  Scraper --> FX["FxTwitter Thread & Status API"]
  Scraper --> SYN["X Syndication Fallback"]
  Scraper --> VX["VxTwitter Fallback"]
  API --> XOAuth["Custom X OAuth 2.0 + PKCE"]
  API --> Proxy["CORS-Safe Image Proxy (twimg.com)"]
```

### Technical Highlights
- **Custom Auth from Scratch:** Web Crypto `PBKDF2` password hashing, `HttpOnly` session cookies, and full **Sign in with X (OAuth 2.0 + `S256` PKCE)** without external auth libraries.
- **Resilient Scraping Pipeline:** Automatic fallback chain (**FxTwitter Thread/Status API → X Syndication → VxTwitter**) with DraftJS X Article parsing, thread deduplication, and per-IP rate limiting.
- **Guest-First Persistence:** Instant `localStorage` library & reading stats for guests that automatically migrate into Cloudflare D1 upon login.
- **Daily Edge Caching:** Trending X articles and threads are discovered, enriched with live engagement metrics, and cached per day in D1 for fast responses.
- **Manifest V3 Extension:** Lightweight content script + context menu + popup with minimal permissions (`activeTab`, `contextMenus`) and zero user data collection.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Custom CSS, Web Speech API, Canvas Banner Color Extraction |
| **Edge Backend** | Cloudflare Pages Functions (Workers), Web Crypto API |
| **Database** | Cloudflare D1 (SQLite) + local Node.js `node:sqlite` support |
| **Authentication** | Email/Password (`PBKDF2`) + Sign in with X (`OAuth 2.0 PKCE`) |
| **Browser Extension** | Manifest V3 (Firefox, Microsoft Edge, Google Chrome) |

---

## Repository Overview

```text
├── src/                      # React 19 frontend, themes, EN/AR i18n, voice curator, guest store
├── worker/                   # Cloudflare Pages Functions API, D1 schema & SQL migrations
├── server/scrapers/          # Shared X.com article/thread scraper & daily trending engine
├── extension/                # Manifest V3 companion browser extension
└── public/                   # SEO metadata, sitemap.xml, robots.txt, SVG branding
```

---

## Author
Built by **Abdullah Salem** ([@WeLx1337](https://github.com/WeLx1337)) · [xreader-app.pages.dev](https://xreader-app.pages.dev)

## License
MIT License — see [LICENSE](./LICENSE).
