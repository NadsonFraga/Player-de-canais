# Feature Plan: Live Channels Direct Player Extraction & Restoration

> **Date:** 2026-12-02
> **Target Branch:** `feat/channels-direct-player-fix` (from synced `staging`)
> **Production Reference:** `origin/master` (`8b5d352` / `https://tvzinhaonline.pages.dev`)

---

## 1. Objective & Scope

### Root Causes & New Extraction Findings
1. **Why `master` Fails Today:**
   - `rfc-infinite.top` (101 entries) and `apontaaimeupatrao.lat:80` (7 entries) are `http://` only (self-signed HTTPS fails with `526`) and block Cloudflare datacenter IPs (`404` / `403` via `/api/stream`), though they still work from residential IPs (`tools/local_server.py`).
   - `resolveLiveChannel()` in `functions/api/resolve.js` queries `rdembed.online` (blocked by Cloudflare WAF `403`), and `engine.js` auto-heal queries dead `w7.embedtv.cc` (`NXDOMAIN`).
   - `s25-cloudfront-net.lat`, `s23-cloudfront-net.lat`, and `bombrilhoso.lat` tokens are expired/blocked (`403`).
   - `engine.js` unconditionally proxies all `https://` channel URLs through `/api/stream`, causing even valid HTTPS+CORS streams to fail or time out on Cloudflare Workers.

2. **Verified Working Sources Extracted from `https://tvacabo.top/json.php` & `https://w1.ebtv.lat/`:**
   - **Active EmbedTV Cluster (`w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat`):**
     - Returns `HTTP 200` with `Access-Control-Allow-Origin: *` and embeds `const src = "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/<token>/error.txt"`.
     - Also supports backup CDN prefixes `5eae58763dcbe2a0584afac0ef91415a` and `52d080a3e172c33fd6886a37e7` on `sv-nl-05-cloudfront-net.lat`.
     - Both playlists (`.txt`) and MPEG-TS segments (`/assets/*.png`, sync byte `0x47`) serve **HTTP 200 over valid HTTPS with `Access-Control-Allow-Origin: *`** and play cleanly in browser `Hls.js` (verified `1280x720`, `readyState: 4` in headless Chrome on `https://tvzinhaonline.pages.dev` origin) **without needing `/api/stream`**.
     - **56 channels** in our 93-channel catalog resolved and returned `200 #EXTM3U` on `w1.ebtv.lat` (including Globo, Band, SBT, Record, Record News, SporTV 1-3, Premiere 1-6 & Clubes, BandSports, Combate, UFC Fight Pass, XSports, F1 TV, HBO/HBO 2/HBO Plus/HBO Family, Disney+, Max, Paramount+, Prime Video, all 6 Telecines, Megapix, TNT Séries/Novelas, Cartoon Network, Cartoonito, Boomerang, Discovery Kids, Gloob, Discovery Channel, Animal Planet, GloboNews, BandNews, Multishow, MTV, CNN Brasil, and 7 non-Pluto 24h channels).
   - **Additional Verified Direct HTTPS+CORS Open/Kids Streams (from `tvacabo.top/json.php` & `iptv-org`):**
     - **DreamWorks TV:** `https://cdn-aovivo-atualplay.nxtv.com.br/DREAMWORKS/index.m3u8?token=ff3ca6a3-1f5e-4ad2-a2fc-609daadc8b88` (`200 ACAO=*`)
     - **SBT:** `https://aovivo.maissbt.com/indexMobile.m3u8`, `https://cdn.live.br1.jmvstream.com/w/LVW-10801/LVW10801_Xvg4R0u57n/chunklist.m3u8`, `https://sbt.cdnsimba.com.br/bpk-tv/SBTrj/default/index.m3u8` (`200 ACAO=*`)
     - **Band:** `https://vipwaytvcdn.multtv.tv.br:5444/TVThathi_Band/index.m3u8` (`200 ACAO=*`)
     - **Record:** `https://cdn.live.br1.jmvstream.com/w/LVW-10841/LVW10841_mT77z9o2cP/playlist.m3u8`, `https://cdn.jmvstream.com/w/LVW-10842/LVW10842_513N26MDBL/chunklist.m3u8` (`200 ACAO=*`)
     - **Already Working (13 channels, 10 non-overlapping with `w1.ebtv.lat`):** 8 Pluto TV 24h channels + TV Cultura, Record News, Rede Brasil, TV Câmara, CNN Brasil.
   - **Total Restored on `master`:** **67 of 93 channels** verified working directly in production.
   - **Still Unavailable on `master` (26 channels):**
     - `ESPN`, `ESPN 2`–`6`, `ESPN Extra`, `FOX Sports`, `FOX Sports 2`, `CazéTV`, `SporTV 4`, `Premiere 7`, `Premiere 8`, `HBO Signature`, `Comedy Central`, `FOX (Star Channel)`, `Disney Channel`, `Disney Junior`, `Disney XD`, `Nickelodeon`, `Nick Jr.`, `Gloobinho`, `National Geographic`, `NatGeo Wild`, `NatGeo Kids`, `Jovem Pan News` (whose `sv-nl-05` stream currently returns `404` or has no active HLS URL; we will retain `rfc-infinite.top` as secondary/local-server fallback where present so `local_server.py` keeps playing them and client-side `w1.ebtv.lat` auto-heal picks them up automatically if `sv-nl-05` comes back).

### Scope Included
1. Synchronize local `master` and `staging` branches with `origin` (`8b5d352`) and branch `feat/channels-direct-player-fix` from `staging`.
2. Update `tools/extract_channel_stream.py` to scrape `w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat`, extract `sv-nl-05-cloudfront-net.lat` primary/backup CDN URLs, verify health, and update `data/canais.json` & `assets/js/core/fallbackChannels.js`.
3. Refactor `mountTvDirectStream` in `assets/js/player/engine.js` to:
   - Play `https://` streams directly first (no forced `/api/stream` wrap) and fall back once to `/api/stream` (`signStreamUrl`) only if direct loading fails.
   - Keep immediate `signStreamUrl` proxy wrapping for `http://` URLs (preventing Mixed Content).
   - Remove blocking `/api/resolve?type=channel` call when `currentSource.url` is already present; instead perform non-blocking/fallback dynamic browser-side auto-heal against `https://w1.ebtv.lat/{slug}` (and `w3.ebtv.lat/{slug}`) when a direct source fails, replacing dead `w7.embedtv.*` domains.
4. Update `resolveLiveChannel()` in `functions/api/resolve.js` (and `tools/local_server.py` for 100% parity) to use `w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat` before `rdembed.online`, and ensure `stream.js` / `local_server.py` handle `sv-nl-05-cloudfront-net.lat` and `.png` MPEG-TS segments (`png: "video/mp2t"` in `TYPE_BY_EXTENSION`) if fallback proxy is ever triggered.
5. Update `data/canais.json` and `assets/js/core/fallbackChannels.js` 1:1 with the extracted `sv-nl-05-cloudfront-net.lat` CDN servers, open-TV/DreamWorks HTTPS streams, and `rfc-infinite.top` secondary local-dev fallbacks, pruning dead `w7.embedtv.*` contingencies.

### Scope Excluded
- Bypassing Cloudflare Bot Fight Mode on `rdembed.online` or deploying external relay infrastructure.
- Adding new channels beyond the existing 93-channel catalog unless requested later.

---

## 2. Impacted Files

- `tools/extract_channel_stream.py` — Add `w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat` extraction, `sv-nl-05-cloudfront-net.lat` multi-CDN generation, and catalog sync.
- `assets/js/player/engine.js` — HTTPS-first playback with single `/api/stream` fallback on failure, browser-side `w1.ebtv.lat` auto-heal in `triggerDirectCascade`, removal of pre-mount blocking `/api/resolve` and dead `w7.embedtv.*` fetches.
- `functions/api/resolve.js` & `tools/local_server.py` — Update `resolveLiveChannel` endpoints to `w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat`.
- `functions/api/stream.js` & `tools/local_server.py` — Add `png: "video/mp2t"` in `TYPE_BY_EXTENSION` and clean referer stripping for `sv-nl-05-cloudfront-net.lat` / `ebtv.lat` / `maissbt.com` / `multtv.tv.br` / `jmvstream.com` / `nxtv.com.br` if proxy fallback is ever used.
- `data/canais.json` — Updated direct HLS sources across all recovered channels + pruned dead contingencies.
- `assets/js/core/fallbackChannels.js` — 1:1 synchronized copy of `data/canais.json`.
- `tools/bump_version.py` — Stamp unified `?v=` across assets before merging to `staging`.

---

## 3. Step-by-Step Strategy

1. **Multi-Machine Git Sync:**
   - Clean the 3 trailing-newline diffs on `2026-11-01` files, fast-forward local `master` and `staging` to `origin/master` and `origin/staging` (`8b5d352`), update local `docs/02_CURRENT_STATE/ACTIVE_CONTEXT.md`, and checkout `feat/channels-direct-player-fix` from `staging`.
2. **Upgrade Extractor & Refresh Catalog (`tools/extract_channel_stream.py`):**
   - Update `EMBED_ENDPOINTS` to `https://w1.ebtv.lat/{slug}`, `https://w3.ebtv.lat/{slug}`, `https://w5.ebtv.lat/{slug}` and CDN prefixes (`83bd6be8efcaa9e14801e99e469801a4`, `5eae58763dcbe2a0584afac0ef91415a`, `52d080a3e172c33fd6886a37e7`) on `sv-nl-05-cloudfront-net.lat`.
   - Run extraction + health check across all 93 channels, keeping verified open/DreamWorks HTTPS streams (`maissbt`, `multtv`, `jmvstream`, `cdnsimba`, `nxtv`) and keeping `rfc-infinite.top` as trailing fallback for local server compatibility where `sv-nl-05` is unavailable.
   - Sync `data/canais.json` and `assets/js/core/fallbackChannels.js` 1:1.
3. **Update Direct Player Engine (`assets/js/player/engine.js`):**
   - Implement HTTPS-first loading in `mountTvDirectStream`: pass `https://` URLs directly to Artplayer/Hls.js; if initial playback fails before `isStreamWorking`, sign via `signStreamUrl` and retry once via `/api/stream` before cascading to `nextIndex`.
   - Keep immediate `signStreamUrl` for `http://` URLs.
   - Replace dead `w7.embedtv.*` auto-heal in `triggerDirectCascade` with `https://w1.ebtv.lat/{slug}` and `https://w3.ebtv.lat/{slug}`, and avoid blocking initial mount on `/api/resolve?type=channel` when `currentSource.url` is already present.
4. **Update Edge Functions & Local Parity (`functions/api/resolve.js`, `functions/api/stream.js`, `tools/local_server.py`):**
   - Update `resolveLiveChannel` to use `w1.ebtv.lat` / `w3.ebtv.lat` / `w5.ebtv.lat` (`const src = "..."`).
   - Add `png: "video/mp2t"` to `TYPE_BY_EXTENSION` and clean host referer handling in both `stream.js` and `local_server.py`.
5. **Version Bump, Test Suite, Staging Merge & Live Verification:**
   - Run `python tools/bump_version.py`, execute all automated tests, verify live channel playback in headless Chrome (`--mute-audio`), merge `--no-ff` into `staging`, push to `origin/staging`, and verify live on `https://staging.tvzinhaonline.pages.dev` before requesting production merge approval.

---

## 4. Testing & Edge Cases

- **Automated Verification Suite:**
  - `python tools/check_js.py`
  - `python tools/bump_version.py --check`
  - `python tools/test_security_headers.py`
  - `python tools/test_resolve_cors.py`
  - `python tools/test_stream_proxy.py`
  - `node tools/test_xss_protection.mjs`
- **Live Browser & Stream Checks (`--mute-audio`):**
  - Run `python tools/extract_channel_stream.py --check` to audit channel health.
  - Verify real-browser Hls.js + Artplayer playback via `tools/local_server.py` and headless Chrome CDP on representative channels from every restored category (`Globo`, `Band`, `SBT`, `Record`, `SporTV`, `Premiere`, `Telecine Premium`, `HBO`, `Cartoon Network`, `DreamWorks TV`, `Discovery Channel`, `CNN Brasil`, `Chaves 24h`, `Naruto 24h`).
  - Edge cases:
    1. `https://` source plays directly without hitting `/api/stream`; when blocked/CORS-failed, retries once via `/api/stream` before cascading.
    2. `sv-nl-05` `.png` segments (`video/mp2t`) work both directly in Hls.js and through `/api/stream` fallback.
    3. Rapid channel switching cancels superseded mounts via `tvMountCounter`.
    4. All temporary test servers and Chrome instances are terminated cleanly after verification.
