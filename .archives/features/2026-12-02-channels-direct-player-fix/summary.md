# Feature Summary: Live Channels Direct Player Extraction & Restoration

> **Date:** 2026-12-02
> **Branch:** `feat/channels-direct-player-fix` -> `staging`
> **Version Stamp:** `20261202_1718`

---

## 1. Root Cause Recap
On `origin/master` (`8b5d352`), direct-player TV channels failed in production because:
1. `rfc-infinite.top` and `apontaaimeupatrao.lat:80` serve plain `http://` (self-signed `:443` fails SSL with `526`) and return `404`/`403` to Cloudflare Workers (`/api/stream`).
2. `resolveLiveChannel()` in `functions/api/resolve.js` queried `rdembed.online` (blocked with `403` WAF), while `engine.js` auto-heal queried dead `w7.embedtv.cc` (`NXDOMAIN`).
3. Legacy `s25-cloudfront-net.lat`, `s23-cloudfront-net.lat`, and `bombrilhoso.lat` tokens returned `403`.
4. `mountTvDirectStream` in `assets/js/player/engine.js` unconditionally wrapped even valid `https://` streams through `/api/stream`, preventing direct HTTPS+CORS CDN playback.

---

## 2. Implemented Changes
- **Cloudflare-Blocked Sources Archived:** Saved all 26 unavailable channels and all 55 kept-channel `rfc-infinite.top` / `apontaaimeupatrao.lat` / expired CDN entries in `.archives/scopes/fontes-que-a-cloudflare-bloqueia.md` for future non-Cloudflare relay restoration, and removed the blocked channels and entries from the live site.
- **Direct HTTPS+CORS Catalog Restored (`data/canais.json`, `assets/js/core/fallbackChannels.js`):**
  - Upgraded `tools/extract_channel_stream.py` to scrape `w1/w3/w5.ebtv.lat` and build multi-CDN `sv-nl-05-cloudfront-net.lat` HTTPS+CORS endpoints (`83bd6be8efcaa9e14801e99e469801a4`, `5eae58763dcbe2a0584afac0ef91415a`, `52d080a3e172c33fd6886a37e7`).
  - Restored **67 active channels** (including Globo, Band, SBT, Record, Record News, TV Cultura, Rede Brasil, TV Câmara, SporTV 1-3, Premiere 1-6 & Clubes, BandSports, Combate, UFC Fight Pass, XSports, F1 TV, HBO/HBO 2/HBO Plus/HBO Family, Disney+, Max, Paramount+, Prime Video, Telecine 1-6, Megapix, TNT Séries/Novelas, Cartoon Network, Cartoonito, Boomerang, DreamWorks TV, Discovery Kids, Gloob, Discovery Channel, Animal Planet, GloboNews, BandNews, Multishow, MTV, CNN Brasil, and all 14 24h channels), plus verified `maissbt.com`, `multtv.tv.br`, `jmvstream.com`, and `nxtv.com.br` HTTPS+CORS streams.
  - Pruned dead `embedtv.cc`, `embedtv.lat`, and `rdembed.online` contingency links and added `https://w1.ebtv.lat/<slug>` contingencies.
- **HTTPS-First Player Engine (`assets/js/player/engine.js`):**
  - `mountTvDirectStream` now plays `https://` streams directly first with zero `/api/stream` proxy latency, falling back once to `/api/stream` only on direct load failure, while `http://` URLs continue signing immediately via `signStreamUrl`.
  - Removed pre-mount blocking `/api/resolve?type=channel` when `currentSource.url` is already present, and updated dynamic auto-heal (`resolveChannelLiveUrl`) to query `w1/w3/w5.ebtv.lat` directly in browser (`ACAO=*`) with `/api/resolve` fallback.
- **Backend & Local Parity (`functions/api/resolve.js`, `functions/api/stream.js`, `tools/local_server.py`):**
  - Updated `resolveLiveChannel` to use `w1/w3/w5.ebtv.lat`.
  - Added `png: "video/mp2t"` segment MIME mapping, `error.txt` / `cloudfront-net.lat` playlist rewriting, and clean referer stripping for all new live CDNs.

---

## 3. Verification
All automated suites (`check_js.py`, `bump_version.py --check` at `20261202_1718`, `test_stream_proxy.py`, `test_security_headers.py`, `test_resolve_cors.py`, `test_xss_protection.mjs`, `channels_redesign_check.mjs`) and real-browser Chrome playback checks passed cleanly.
