# Tests: Pre-Paint Profile Gate & Early Picker Initialization

**Date:** 2026-12-03  
**Branch:** `feat/profile-gate-pre-paint`  
**Version Stamp:** `20261203_0930`

## Automated Verification (Local)

| Check | Command | Result | Scope / Notes |
| --- | --- | --- | --- |
| Import Integrity | `python tools/check_js.py` | Passed (0 missing) | All ES module imports across `assets/js/` |
| Version Integrity | `python tools/bump_version.py --check` | Passed (`20261203_0930`) | Unified `?v=` stamp across `index.html` and JS modules |
| Security & CSP Headers | `python tools/test_security_headers.py` | Passed (0 failures) | SRI + `_headers` + `local_server.py` parity, no `'unsafe-inline'` |
| Resolve CORS Parity | `python tools/test_resolve_cors.py` | Passed (0 failures) | Origin validation across `resolve.js` and `local_server.py` |
| XSS Protection | `node tools/test_xss_protection.mjs` | Passed (24/24) | Unit tests + Headless Chromium DOM execution |
| Profiles E2E | `node tools/profile_check.mjs --browser=chrome` | Passed (15/15) | Includes pre-paint gate CSS check & immediate picker open on >3h reload |
| Settings E2E | `node tools/settings_check.mjs --browser=chrome` | Passed (8/8) | Settings navigation, profile management flow, account lifecycle |
| Header E2E (local) | `node tools/header_check.mjs --browser=chrome` | Partial (10/14) | Nav & menu passed; 4 TMDB search cases failed locally due to missing `TMDB_API_KEY` env var |
