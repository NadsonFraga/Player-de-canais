# Handover: Live Channels Direct Player Extraction & Restoration

> **Date:** 2026-12-02
> **Branch:** `staging` (from `feat/channels-direct-player-fix`)
> **Version Stamp:** `20261202_1718`
> **Preview URL:** `https://staging.tvzinhaonline.pages.dev`

---

## 1. Summary of Changes
- **Root Cause & Archive:**
  - Confirmed `rfc-infinite.top` and `apontaaimeupatrao.lat:80` return `404`/`403` to Cloudflare Pages Functions `/api/stream` while `rdembed.online` returns `403` WAF and `w7.embedtv.*` is NXDOMAIN.
  - Archived all 26 unavailable channels and 55 active channels' Cloudflare-blocked IPTV entries in `.archives/scopes/fontes-que-a-cloudflare-bloqueia.md` and removed them from `data/canais.json` and `assets/js/core/fallbackChannels.js`.
- **Direct HTTPS+CORS Restoration (67 Active Channels):**
  - Extracted active EmbedTV cluster streams (`w1/w3/w5.ebtv.lat` -> `sv-nl-05-cloudfront-net.lat`) plus verified open/kids HTTPS+CORS sources (`maissbt.com`, `multtv.tv.br`, `jmvstream.com`, `nxtv.com.br`) into `data/canais.json` and `assets/js/core/fallbackChannels.js`.
  - Updated `tools/extract_channel_stream.py` to support `--slug`, `--all`, and concurrent `--check`.
- **HTTPS-First Player & Edge Parity:**
  - Updated `mountTvDirectStream` in `assets/js/player/engine.js` to play `https://` streams directly first, falling back once to `/api/stream` on error, and auto-healing via `w1/w3/w5.ebtv.lat`.
  - Synchronized `functions/api/resolve.js`, `functions/api/stream.js`, and `tools/local_server.py` (`ebtv.lat` resolution, `png: "video/mp2t"`, `error.txt` / `cloudfront-net.lat` playlist rewrite, referer stripping).
- **Verification & Cache Busting:**
  - Stamped `20261202_1718` via `python tools/bump_version.py`.
  - All automated checks and headless Chrome live playback tests passed.

---

## 2. Next Steps
1. User testing & validation on `https://staging.tvzinhaonline.pages.dev`.
2. Upon user approval, merge `staging` into `master`.
3. Later: provision a non-Cloudflare proxy relay to restore the 26 channels archived in `.archives/scopes/fontes-que-a-cloudflare-bloqueia.md`.
