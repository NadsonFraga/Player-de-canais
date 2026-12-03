# Handover: Pre-Paint Profile Gate & Early Picker Initialization

> **Date:** 2026-12-03  
> **Branch:** `staging` (from `feat/profile-gate-pre-paint`)  
> **Version Stamp:** `20261203_0930`  
> **Preview URL:** `https://staging.tvzinhaonline.pages.dev`

---

## 1. Summary of Changes
- **Root Cause:** `#profile-page` started with `.hidden` in static `index.html`, no `<head>` check existed, and `checkProfileOnStart()` in `assets/js/main.js` only ran after `await initChannelsCatalog()` (`fetch("data/canais.json")`), letting `#view-home` and `#floating-nav-capsule` paint briefly before `"Quem está assistindo?"` opened.
- **Fix Delivered:**
  - `assets/js/guard.js`: Synchronous pre-paint `localStorage` check (`tvzinha_account_v1` / `tvzinha_profile_v1`) applying `html.profile-gate-pending` before first render when signed in with no valid active profile or >3h inactivity.
  - `assets/css/15-profiles.css`: Hides underlying shell (`visibility: hidden !important; pointer-events: none !important; overflow: hidden`) while `html.profile-gate-pending` is set.
  - `assets/js/main.js`: Executes `setupProfilePage()`, `switchAppView('home')`, and `checkProfileOnStart()` synchronously inside `try/finally` before `await initChannelsCatalog()`.
  - `assets/js/modules/profilePage.js`: Clears `profile-gate-pending` reliably and unifies `setInterval`, `visibilitychange`, `focus`, and `pageshow` under `checkIdleProfile()` so `touchProfile()` never overwrites an expired `lastSeen`.
  - `tools/profile_check.mjs`: Added regression checks for immediate picker display and pre-paint CSS isolation.

---

## 2. Next Steps
1. Verify both live channel direct playback and the pre-paint profile gate on `https://staging.tvzinhaonline.pages.dev`.
2. Upon explicit user approval, merge `staging` into `master`.
