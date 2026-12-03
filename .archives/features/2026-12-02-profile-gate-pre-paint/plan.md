# Plan: Pre-Paint Profile Gate & Early Picker Initialization

**Date:** 2026-12-02  
**Slug:** `profile-gate-pre-paint`  
**Branch Target:** `feat/profile-gate-pre-paint` (branched from updated `staging`)

---

## 1. Objective & Scope

### Objective
Eliminate the visual flash of the home screen (`#view-home`, `#floating-nav-capsule`, and cached profile data) when opening or reloading the site while a profile selection is required (no valid active profile, or elapsed time since `lastSeen` exceeds `PICK_AFTER_MS` = 3 hours).

### In Scope
- Synchronous pre-paint profile gate in `<head>` via `assets/js/guard.js` (strictly CSP-compliant, zero inline scripts) that marks `<html>` before first paint when a profile pick is required.
- CSS rules in `assets/css/15-profiles.css` hiding page chrome/content behind the base dark background (`--bg-base`) while the pre-paint gate is pending, and clearing it atomically once `#profile-page` is opened (or when the gate is not needed).
- Reordering `bootstrapApp()` in `assets/js/main.js` so `setupProfilePage()`, `switchAppView('home')`, and `checkProfileOnStart()` execute synchronously before `await initChannelsCatalog()`, preventing network latency (`fetch("data/canais.json")`) from delaying `#profile-page`.
- Ensuring `setInterval`, `visibilitychange`, `focus`, and `pageshow` handlers in `assets/js/modules/profilePage.js` do not accidentally call `touchProfile()` over an expired `lastSeen` (e.g., after system sleep) and re-check `needsPick()` consistently.
- Automated verification in `tools/profile_check.mjs` confirming that `#view-home` / `#floating-nav-capsule` are never visibly painted before `#profile-page` when `lastSeen` is older than 3 hours.

### Explicitly Excluded
- Changes to the 3-hour threshold (`PICK_AFTER_MS`) or backend session/account endpoints (`functions/api/account/*`).
- Auto-hiding the screen on tab blur (`document.hidden = true`) for short absences under 3 hours (would cause an unnecessary black flash on normal tab switching).
- Modifying unrelated pre-existing uncommitted files (`tools/extract_channel_stream.py` or `2026-11-01-all-channels-stream-restoration` archives).

---

## 2. Impacted Files

| File | Action | Purpose |
| --- | --- | --- |
| `assets/js/guard.js` | Modify | Add synchronous pre-paint `localStorage` check (`tvzinha_account_v1` + `tvzinha_profile_v1`) to apply `html.profile-gate-pending` before first render. |
| `assets/css/15-profiles.css` | Modify | Hide non-picker elements (`visibility: hidden`, `overflow: hidden`) while `html.profile-gate-pending` is active so only `#080808` (`--bg-base`) is visible until `#profile-page` opens. |
| `assets/js/main.js` | Modify | Run `setupProfilePage()`, `switchAppView('home')`, linked-title check, and `checkProfileOnStart()` before `await initChannelsCatalog()`; ensure `profile-gate-pending` is always cleared even on unexpected errors. |
| `assets/js/modules/profilePage.js` | Modify | Clear `html.profile-gate-pending` inside `checkProfileOnStart()` / `ACCOUNT_EVENT` sign-out; guard `setInterval` against overwriting expired `lastSeen`; also check `needsPick()` on `pageshow` / `focus`. |
| `tools/profile_check.mjs` | Modify | Add regression assertion verifying pre-paint gate activation and no visible home flash on expired `lastSeen` reload. |
| `index.html` & `assets/js/**/*.js` | Stamp | Updated `?v=` stamps via `python tools/bump_version.py` prior to merge. |

---

## 3. Step-by-Step Strategy

### Step 1: Repository Sync & Branch Creation (Execution Phase Pre-check)
- Inspect and preserve/stash any unrelated pre-existing local modifications only after user instruction, fetch `origin`, update `staging`, and branch `feat/profile-gate-pre-paint` from `staging`.

### Step 2: Synchronous Pre-Paint Gate in `assets/js/guard.js`
- Keeping full CSP compliance (`_headers`: `script-src 'self'`, no `'unsafe-inline'`), append a self-contained synchronous IIFE in `assets/js/guard.js`:
  - Read `tvzinha_account_v1` (`account.nickname`, `profiles`) and `tvzinha_profile_v1` (`profileId`, `lastSeen`) inside `try/catch`.
  - Use the same 3-hour threshold (`3 * 3600 * 1000` ms) and validation logic as `needsPick()`:
    - Only applies when cached `account.nickname` is present (signed-in state).
    - Requires pick if `!profileId`, `profileId` is not found in cached `profiles`, or `!lastSeen || (Date.now() - Number(lastSeen)) > 3 * 3600 * 1000`.
  - When a pick is required, add class `profile-gate-pending` to `document.documentElement` (`<html>`) synchronously in `<head>`.

### Step 3: Pre-Paint CSS Isolation in `assets/css/15-profiles.css`
- Add styling for `html.profile-gate-pending`:
  - Lock scroll (`overflow: hidden`) on `html.profile-gate-pending, html.profile-gate-pending body`.
  - Set `html.profile-gate-pending body > :not(#profile-page):not(#app-toast)` to `visibility: hidden !important; pointer-events: none !important;`.
  - Keep `#profile-page` and `--bg-base` (`#080808`) rendering naturally so once `hidden` is removed from `#profile-page`, no home element ever paints beneath or before it.
  - Using `visibility: hidden` (instead of `display: none`) ensures `router.js` (`switchAppView('home')`), `data-app-view`, and layout initialization behave identically without breaking DOM geometry or test selectors.

### Step 4: Early Bootstrap Ordering in `assets/js/main.js`
- Inside `bootstrapApp()`:
  1. Keep `installImageFallbacks()`, `readTitleFromAddress()`, `initHistoryManager(...)`, `registerViewHook(...)`, `setupSpaNavigation()`, `setupTvRemoteNavigation()`.
  2. Call `setupProfilePage()`, `setupAccountPage()`, `setupHeader()`, `setupSettingsPage(...)`, `setupCollection()`, `setupTitlePage()`, `setupSiteFooter()` synchronously before network I/O.
  3. Call `switchAppView('home')` (and `if (linkedTitle) openTitle(...)`) synchronously, then immediately call `checkProfileOnStart()` inside a `try/finally` that guarantees `document.documentElement.classList.remove('profile-gate-pending')` once `openProfilePicker({ required: true })` has revealed `#profile-page` (or when `needsPick()` is `false`).
  4. Then run `await initChannelsCatalog()`, followed by `renderMatchesSection()`, `renderHomeContinueWatching()`, `initHomeView()`, `refreshAccount()`, `setupSync()`, `checkAdblockNoticeStatus()`, `runWhenHomeIdle(...)`, and `preloadPlayerLibs()`.
  5. Note: When `initChannelsCatalog()` completes while `#view-home` is active (or behind `#profile-page`), call `refreshHomeContent()` if needed so Home channel rows populate once `canais.json` arrives. Also verify that `switchAppView('home')` running before `initHomeView()` does not break hero/home initialization (`initHomeView()` sets listeners and calls `refreshHomeContent()`).

### Step 5: `profilePage.js` Lifecycle & Wake-From-Sleep Guard
- In `assets/js/modules/profilePage.js`:
  - Export or encapsulate `clearProfileGate()` (`document.documentElement.classList.remove('profile-gate-pending')`) called at the end of `checkProfileOnStart()` and on `ACCOUNT_EVENT` sign-out.
  - In the 60-second `setInterval`: before calling `touchProfile()`, check `if (needsPick())` — if the device slept while the tab remained visible (`!document.hidden`) and exceeded 3 hours, open the picker instead of overwriting `lastSeen` with `Date.now()`.
  - Add `pageshow` (for bfcache restores) and `focus` listeners alongside `visibilitychange` calling the same visibility/idle check helper so returning to an existing tab or waking a device triggers `openProfilePicker({ required: true })` reliably without duplicate opens.
  - Avoid redundant `renderHomeContinueWatching()` / `initHomeView()` visual flash when `openProfilePicker` is already open: when the user picks a profile in `applyProfile()`, `setActiveProfile` + `PROFILE_EVENT` already triggers `renderHomeContinueWatching()`, `store`, and `sync`.

### Step 6: Cache Busting & Verification
- Run `python tools/bump_version.py` after edits to stamp a single `?v=` across `index.html` and `assets/js/`.
- Run automated tests and checks.

---

## 4. Testing & Edge Cases

### Edge Cases to Verify
1. **Guest user (not signed in):** `tvzinha_account_v1` absent -> `guard.js` does NOT add `profile-gate-pending`; Home loads immediately as normal.
2. **Signed-in user within 3 hours (`lastSeen` = 30 min ago, valid `profileId`):** `guard.js` does NOT add `profile-gate-pending`; Home loads immediately without picker.
3. **Signed-in user after >3 hours (`lastSeen` = 4h ago) or missing/invalid `profileId`:** `guard.js` adds `profile-gate-pending` synchronously before first paint; `main.js` opens `#profile-page` before `await initChannelsCatalog()` and clears `profile-gate-pending`. Zero visible paint of `#view-home` or `#floating-nav-capsule` before `#profile-page`.
4. **Expired session cookie on server (`refreshAccount()` returns 401):** `ACCOUNT_EVENT` fires with `signedIn: false`, closes `#profile-page`, clears `profile-gate-pending`, and reveals Home as guest.
5. **Deep link (`?filme=ID`, `?serie=ID`, `?anime=ID`) after >3h:** `readTitleFromAddress()` reads it before `switchAppView('home')`, `openTitle(...)` opens underneath, `#profile-page` covers it (`z-index: 1300`), and choosing a profile handles navigation cleanly.
6. **Device sleep while tab stayed visible (`!document.hidden`):** Next interval tick / `focus` / `pageshow` detects `needsPick()` instead of calling `touchProfile()` and opens `#profile-page` (unless a player is currently open, preserving existing `!playerOpen()` behavior).
7. **CSP Compliance:** No inline `<script>` tags added to `index.html`; `script-src 'self'` remains intact.

### Automated Verification Commands
- `python tools/check_js.py`
- `python tools/bump_version.py --check`
- `python tools/test_security_headers.py`
- `node tools/test_xss_protection.mjs`
- `node tools/profile_check.mjs --browser=chrome` (against local dev server `python tools/local_server.py`)
- `node tools/header_check.mjs` (verify header/navigation interactions remain intact)
