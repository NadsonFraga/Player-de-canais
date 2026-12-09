# Summary: Pre-Paint Profile Gate & Early Picker Initialization

**Date:** 2026-12-03  
**Branch:** `feat/profile-gate-pre-paint`  
**Version Stamp:** `20261203_0930`

## What Changed

1. **Synchronous Pre-Paint Gate (`assets/js/guard.js`, `assets/css/15-profiles.css`):**
   - Added a CSP-compliant synchronous check in `assets/js/guard.js` (`<head>`) reading `tvzinha_account_v1` and `tvzinha_profile_v1` from `localStorage`.
   - When signed in and a profile pick is required (missing/invalid `profileId`, missing `lastSeen`, or `Date.now() - lastSeen > 3 * 3600 * 1000`), adds `html.profile-gate-pending` before first paint.
   - Added CSS rules in `assets/css/15-profiles.css` hiding `body > :not(#profile-page):not(#app-toast)` with `visibility: hidden` and locking scroll while `html.profile-gate-pending` is active so only `--bg-base` (`#080808`) is visible until `#profile-page` opens.

2. **Early Bootstrap Execution (`assets/js/main.js`):**
   - Reordered `bootstrapApp()` so UI setup (`setupProfilePage()`, `initHomeView()`, `switchAppView('home')`, linked title check, and `checkProfileOnStart()`) executes synchronously inside a `try/finally` block **before** `await initChannelsCatalog()`.
   - Ensures `#profile-page` opens immediately without waiting for `fetch("data/canais.json")` and guarantees `html.profile-gate-pending` is always cleared.

3. **Idle / Wake-from-Sleep Lifecycle Guard (`assets/js/modules/profilePage.js`):**
   - Added `clearProfileGate()` called on `checkProfileOnStart()` and on `ACCOUNT_EVENT` sign-out.
   - Unified the 60-second timer and return listeners (`visibilitychange`, `focus`, `pageshow`) through `checkIdleProfile()`, checking `needsPick()` before `touchProfile()` so waking from sleep with a visible tab no longer overwrites an expired `lastSeen`.

4. **Regression Test & Versioning (`tools/profile_check.mjs`, `bump_version.py`):**
   - Extended `tools/profile_check.mjs` step 7 to verify immediate picker activation, `profile-gate-pending` cleanup, and pre-paint CSS hiding.
   - Stamped unified version `20261203_0930` via `python tools/bump_version.py`.
