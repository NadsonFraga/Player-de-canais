# Test Record: Live Channels Direct Player Extraction & Restoration

> **Date:** 2026-12-02
> **Branch:** `feat/channels-direct-player-fix`
> **Version Stamp:** `20261202_1718`

---

## 1. Automated Verification Suites

| Check | Command | Result |
|---|---|---|
| ES Module Imports | `python tools/check_js.py` | Passed (0 missing imports) |
| Version Stamp Parity | `python tools/bump_version.py --check` | Passed (`['20261202_1718']`) |
| Stream Proxy Parity | `python tools/test_stream_proxy.py` | Passed (8/8 positive, 21/21 negative on both `stream.js` and `local_server.py`) |
| Security Headers & SRI | `python tools/test_security_headers.py` | Passed (0 failures) |
| CORS & Origin Validation | `python tools/test_resolve_cors.py` | Passed (0 failures) |
| XSS Protection (Unit + Chromium) | `node tools/test_xss_protection.mjs` | Passed (24/24 passed, 0 failed) |
| Channels UI Redesign | `node tools/channels_redesign_check.mjs --browser=chrome` | Passed (10/10 passed, 0 JS exceptions) |

---

## 2. Live Stream & Real-Browser Playback Checks (`--mute-audio`)

- **Channel Catalog Health Audit:**
  - `python tools/extract_channel_stream.py --check` -> 64/67 returned HTTP 200 on first pass; the 3 timed-out channels (`TNT Novelas`, `Discovery Channel`, `Animal Planet`) were re-verified at HTTP 200 `#EXTM3U` across all 3 CDN endpoints (`8s` timeout). Total active channels: **67/67**.
- **Headless Chrome Real-Browser Playback (`http://127.0.0.1:8787/#tv`):**
  - `Globo`: `1920x1080`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `Band`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `SBT`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `Record`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `SporTV`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `Premiere`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `Telecine Premium`: `1920x1080`, `readyState=4`, `proxyHits=0`
  - `HBO`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `Cartoon Network`: `1280x720`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `DreamWorks TV`: `1920x1080`, `readyState=4`, `proxyHits=0`, `resolveHits=0`
  - `CNN Brasil`: `1280x720`, `readyState=4`, `proxyHits=0` (prioritized H.264 `sv-nl-05` stream ahead of HEVC CloudFront fallback)
  - `Chaves 24h`: `640x480`, `readyState=4`, `proxyHits=0`
  - `Naruto 24h`: `1216x684`, `readyState=4`, `proxyHits=0`
- **Proxy Fallback Edge Case (`Fetch.failRequest` on `https://*.sv-nl-05-cloudfront-net.lat/*`):**
  - `SporTV` automatically retried via `/api/resolve?action=sign` -> `/api/stream` (`proxyHits=8`).
