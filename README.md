# Unwrapped

**Your whole year, one story.** Every song. Every video. One recap.

Unwrapped combines your Spotify listening history and YouTube watch history into one animated, story-style recap of your year, ending in share cards designed for Instagram Stories.

- **Privacy-first:** everything is processed in your browser. Uploaded files are never sent to a server.
- **Mobile-first:** designed for phones, at 9:16.
- **Cross-platform:** insights that only appear when your listening and watching are combined.

> Works with your Spotify and YouTube data. Not affiliated with Spotify or Google.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint
```

### YouTube API key (optional)

Video lengths come from the YouTube Data API v3. Copy `.env.example` to `.env` and set `VITE_YOUTUBE_API_KEY`. In Google Cloud Console, restrict the key to your domains (HTTP referrers) and to the YouTube Data API. Without a key, everything else still works and video lengths are estimated.

Each lookup costs 1 quota unit per 50 videos, and a key gets 10,000 units a day shared by all visitors. Lookups are cached in IndexedDB and capped at 20,000 videos per person, newest first.

## Stack

React + Vite + TypeScript · Tailwind CSS v4 · Motion · Zustand · JSZip · React Router

## Project layout

```
src/
  components/
    layout/      App shell (header, footer)
    ui/          Buttons, dropzone, logo, tiles, charts
    story/       Story player + the slides built from a year's insights
  lib/
    detect/      Finds history files inside uploaded zips (by filename pattern)
    parse/       Spotify + YouTube parsers → normalized records
    data/        Data model (types.ts) and cleaning (dedupe, overlap, year totals)
    enrich/      YouTube Data API video lookups (IDs only)
    insights/    computeInsights(dataset, year) + the 12 personalities
    quick/       Quick Mode: screenshot OCR (Tesseract.js), layout-aware parser, quick card
    demo/        Generated sample year for "Try with sample data"
    share/       Share cards drawn on a canvas (1080×1920 JPEG), no server
    storage/     IndexedDB: saved dataset + video lookup cache
    pipeline/    Messages between the page and the worker
  workers/       pipeline.worker.ts: read → parse → clean → enrich → save
  pages/         Landing, Upload, Processing, Recap, Story, Share, Quick, Guide, Privacy
  store/         Global state (Zustand)
  index.css      Theme tokens: colors, fonts, utilities
```

## Supported exports

| Source | Files detected |
|---|---|
| Spotify extended streaming history | `Streaming_History_Audio_*.json` |
| Spotify account data | `StreamingHistory_music_*.json`, `StreamingHistory_podcast_*.json`, `StreamingHistory0.json` |
| Spotify Wrapped data | `Wrapped*.json` |
| Google Takeout (YouTube) | `watch-history.json` (localized names are detected by content) |

If Takeout was exported as HTML, the upload page explains how to re-export as JSON.

## Roadmap

- [x] **Phase 1, Foundation:** theme, landing, upload, zip reading, file detection
- [x] **Phase 2, Data:** parsers, normalization, cleaning, Web Worker, YouTube enrichment, IndexedDB
- [x] **Phase 3, Insights:** single-platform and cross-platform insights, archetypes, demo dataset
- [x] **Phase 4, Experience:** story player, slides, animations
- [x] **Phase 5, Sharing:** share cards, image export, Web Share API
- [x] **Phase 6, Quick Mode:** screenshot upload + OCR
- [ ] **Phase 7, Launch**
