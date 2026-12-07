/**
 * TVZINHA ONLINE - Streaming Engine V3 (Player Unified Controller)
 * Pure player controller with zero upward imports into business or navigation modules
 */

import { store } from '../core/state.js?v=20261207_1750';
import { STREAM_ENGINE_API_BASE } from '../core/constants.js?v=20261207_1750';
import { showToast } from '../core/toast.js?v=20261207_1750';
import { setPlaybackActiveState } from '../core/wakeLock.js?v=20261207_1750';
import { syncToLiveEdge, updateLiveStatusBadge, setupLiveLatencySync } from './liveLatency.js?v=20261207_1750';
import { getPlayerPrefs, setPlayerPref } from '../core/playerPrefs.js?v=20261207_1750';
import { formatClock } from '../core/resume.js?v=20261207_1750';
import { fetchAniSkipSegments, fetchTvSkipSegments, complementSegments } from './skipSegments.js?v=20261207_1750';
import { liveSourceLabel } from '../core/serverGroups.js?v=20261207_1750';
import { CLIENT_PROVIDERS, resolveClientProvider, signStreamUrl } from './clientProviders.js?v=20261207_1750';
import { getFlagSvg, srtToVtt } from './flags.js?v=20261207_1750';
import { escapeHtml, escapeAttr } from '../core/sanitize.js?v=20261207_1750';
import { fetchTmdb } from '../core/tmdb.js?v=20261207_1750';

// Global player references for cross-environment inspection and controls
if (typeof window !== 'undefined') {
    window.tvArtInstance = null;
    window.tvHlsInstance = null;
    window.tvWatchdogTimer = null;
    window.tvLiveInterval = null;
    window.artInstance = null;
    window.hlsInstance = null;
    window.cascadeTimer = null;
    window.activeAniSkipData = null;
}

/* ---------- Player libraries (hls.js + Artplayer), loaded on demand ---------- */

// Same files and Subresource Integrity hashes as the old <script> tags (D7); the CSP allows cdn.jsdelivr.net.
// They used to block the whole app while the CDN was slow; now only a player waits for them.
const PLAYER_LIBS = [
    {
        url: 'https://cdn.jsdelivr.net/npm/hls.js@1.5.8/dist/hls.min.js',
        integrity: 'sha384-xLhS5rbIdhv65H3GLX+caQgMSiEK/Hkw8Z6HITolgRxvXs0omcbeYD639tkJ2Wu6',
        ready: () => typeof window.Hls === 'function',
        pending: null
    },
    {
        url: 'https://cdn.jsdelivr.net/npm/artplayer@5.1.7/dist/artplayer.js',
        integrity: 'sha384-LjKKmyj09xPIr/srcAiLFrPjAMi28Sz1pQNHGLknpHAebKxQXQb/UtuCeMBPbl2P',
        ready: () => typeof window.Artplayer === 'function',
        pending: null
    }
];
// After this long the loader says the connection is slow. The download itself is never cut: only a real
// failure reported by the browser (network error, integrity mismatch) shows the error panel.
const PLAYER_LIBS_SLOW_MS = 8000;
// Bumped by the player resets: a mount still waiting for the libraries is dropped when its counter changes.
// Separate counters: the TV reset also runs on every tab switch and must not drop a waiting movie or episode.
const mountEpochs = { tv: 0, native: 0 };

export function playerLibsReady() {
    return PLAYER_LIBS.every(lib => lib.ready());
}

function loadPlayerLib(lib) {
    if (lib.ready()) return Promise.resolve();
    if (!lib.pending) {
        lib.pending = new Promise((resolve, reject) => {
            const tag = document.createElement('script');
            tag.src = lib.url;
            tag.integrity = lib.integrity;
            tag.crossOrigin = 'anonymous';
            tag.onload = () => (lib.ready() ? resolve() : reject(new Error(`biblioteca sem efeito: ${lib.url}`)));
            tag.onerror = () => {
                tag.remove();
                reject(new Error(`falha ao baixar ${lib.url}`));
            };
            document.head.appendChild(tag);
        }).catch(err => {
            // A retry starts a fresh download
            lib.pending = null;
            throw err;
        });
    }
    return lib.pending;
}

/** Loads hls.js and Artplayer once (shared by every caller); rejects only when the browser reports a failure. */
export function ensurePlayerLibs() {
    return Promise.all(PLAYER_LIBS.map(loadPlayerLib)).then(() => undefined);
}

/**
 * The viewer's download speed in bytes/s, or 0 when unknown. First the timed download of the player libraries
 * (jsDelivr sends Timing-Allow-Origin; nothing to time when they came from the cache), else the browser's own
 * estimate (Chrome, Edge, Android; capped at 10 Mbps).
 */
function viewerBandwidth() {
    let measured = 0;
    try {
        for (const lib of PLAYER_LIBS) {
            const entry = performance.getEntriesByName(lib.url)[0];
            const seconds = entry ? (entry.responseEnd - entry.responseStart) / 1000 : 0;
            if (entry && entry.transferSize > 20000 && seconds > 0) measured = Math.max(measured, entry.transferSize / seconds);
        }
    } catch (e) {
        // Timing is optional
    }
    if (measured > 0) return measured;
    const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
    return conn && conn.downlink > 0 ? conn.downlink * 1e6 / 8 : 0;
}

/** Fetches the libraries in the background once the browser is idle, so the first player opens right away. */
export function preloadPlayerLibs(delayMs = 2000) {
    const run = () => ensurePlayerLibs().catch(err => console.warn('[PlayerEngine] Pré-carga do player falhou:', err.message));
    const schedule = typeof window.requestIdleCallback === 'function'
        ? () => window.requestIdleCallback(run, { timeout: 5000 })
        : run;
    setTimeout(schedule, delayMs);
}

/** "Não foi possível carregar o player" with a retry button, inside a player stage. */
function renderPlayerLibsError(container, onRetry) {
    if (!container) return;
    container.classList.remove('hidden');
    container.innerHTML = `
        <div class="channel-direct-error-overlay">
            <svg width="44" height="44" fill="none" stroke="#ef4444" stroke-width="1.6" viewBox="0 0 24 24" style="margin-bottom:14px;">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>
            </svg>
            <div class="error-overlay-title">Não foi possível carregar o player</div>
            <div class="error-overlay-desc">Verifique a conexão com a internet e tente de novo.</div>
            <div class="error-overlay-actions">
                <button type="button" class="btn-error-retry">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="23 4 23 10 17 10"></polyline>
                        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                    </svg>
                    Tentar de novo
                </button>
            </div>
        </div>
    `;
    const retry = container.querySelector('.btn-error-retry');
    if (retry && typeof onRetry === 'function') retry.addEventListener('click', onRetry);
}

/**
 * Runs `mount` once the libraries are loaded. Call it right after the player reset: a reset of the same kind
 * ('tv' or 'native') in the meantime (player closed, other channel or episode, Canais left) drops the waiting mount.
 */
function mountWhenPlayerLibsReady(kind, mount, { onSlow, onFailed }) {
    const epoch = mountEpochs[kind];
    const current = () => epoch === mountEpochs[kind];
    const slowTimer = setTimeout(() => {
        if (current()) onSlow();
    }, PLAYER_LIBS_SLOW_MS);
    ensurePlayerLibs().then(() => {
        clearTimeout(slowTimer);
        if (current()) mount();
    }, (err) => {
        clearTimeout(slowTimer);
        console.warn('[PlayerEngine] Bibliotecas do player indisponíveis:', err.message);
        if (current()) onFailed();
    });
}

/**
 * Automatically locks mobile device orientation to landscape upon entering True Fullscreen,
 * and restores default orientation upon exit (Android / Chromium Screen Orientation API).
 */
export function setupMobileOrientationLock(art) {
    if (!art) return;

    const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (!isMobileDevice) return;

    // Direct user-gesture hook on fullscreen control to ensure browser allows orientation lock
    const bindFsBtn = () => {
        const fsBtn = art.template?.$controls?.querySelector('.art-control-fullscreen');
        if (fsBtn && !fsBtn._hasOrientLock) {
            fsBtn._hasOrientLock = true;
            fsBtn.addEventListener('pointerdown', () => {
                if (!art.fullscreen && typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
                    try {
                        const p = screen.orientation.lock('landscape');
                        if (p && typeof p.catch === 'function') p.catch(() => {});
                    } catch (e) {}
                }
            });
        }
    };
    bindFsBtn();
    art.on('ready', bindFsBtn);
    art.on('resize', bindFsBtn);

    art.on('fullscreen', (isFullscreen) => {
        const card = getActivePlayerCard(art);
        if (card) {
            card.classList.toggle('art-fullscreen-active', Boolean(isFullscreen));
        }
        document.body.classList.toggle('tvz-has-fullscreen', Boolean(isFullscreen));
        if (isFullscreen) {
            if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
                try {
                    const p = screen.orientation.lock('landscape');
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                } catch (e) {}
            }
        } else {
            if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.unlock) {
                try {
                    screen.orientation.unlock();
                } catch (e) {}
            }
        }
    });

    art.on('fullscreenWeb', (isFsWeb) => {
        const card = getActivePlayerCard(art);
        if (card) {
            card.classList.toggle('art-fullscreen-active', Boolean(isFsWeb));
        }
    });
}

// Fallback document listener to guarantee orientation locks/unlocks upon system fullscreenchange
if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', () => {
        const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
        if (!isMobileDevice) return;

        if (!document.fullscreenElement && typeof screen !== 'undefined' && screen.orientation && screen.orientation.unlock) {
            try {
                screen.orientation.unlock();
            } catch (e) {}
        } else if (document.fullscreenElement && typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
            try {
                const p = screen.orientation.lock('landscape');
                if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch (e) {}
        }
    });
}

/**
 * Stops a <video> download for good. Artplayer.destroy() only detaches the element,
 * which keeps an MP4 transfer open; hosts that cap connections per account
 * (fontedecanais allows ~3) then stall every next title.
 */
function releaseVideoElement(video) {
    if (!video) return;
    try {
        video.pause();
        video.muted = true;
        video.removeAttribute('src');
        if (typeof video.replaceChildren === 'function') {
            video.replaceChildren();
        } else {
            while (video.firstChild) {
                video.removeChild(video.firstChild);
            }
        }
        video.load();
    } catch (e) {
        // Element already gone
    }
}

// Arrow keys and the mobile double tap skip this many seconds in movies, series and anime
const NATIVE_SEEK_STEP_S = 10;
// A double tap in the outer 33% on each side skips; the middle keeps play/pause
const DOUBLE_TAP_SIDE_ZONE = 0.33;
const CHEVRON_ATTRS = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const SEEK_FLASH_ICONS = {
    left: `<svg ${CHEVRON_ATTRS}><polyline points="15 18 9 12 15 6"></polyline></svg>`,
    right: `<svg ${CHEVRON_ATTRS}><polyline points="9 18 15 12 9 6"></polyline></svg>`,
};

const VOLUME_ICONS = {
    high: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    low: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    muted: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>',
};

/**
 * Replaces Artplayer's volume control (a vertical panel that opens over the progress bar) with a button
 * plus a horizontal slider that grows to its right, so it never covers the bar. The original is hidden by CSS.
 */
export function installHorizontalVolume(art) {
    if (!art || !art.controls || art.tvzVolumeInstalled) return;
    art.tvzVolumeInstalled = true;
    try {
        art.controls.add({
            name: 'tvz-volume',
            position: 'left',
            index: 20,
            html: `<button type="button" class="tvz-volume-btn" aria-label="Silenciar ou ativar o som"></button><input class="tvz-volume-range" type="range" min="0" max="100" step="1" aria-label="Volume">`,
            mounted($control) {
                const button = $control.querySelector('.tvz-volume-btn');
                const range = $control.querySelector('.tvz-volume-range');
                const sync = () => {
                    const level = art.muted ? 0 : art.volume;
                    range.value = Math.round(level * 100);
                    range.style.setProperty('--tvz-fill', `${range.value}%`);
                    button.innerHTML = level === 0 ? VOLUME_ICONS.muted : (level < 0.5 ? VOLUME_ICONS.low : VOLUME_ICONS.high);
                };
                button.addEventListener('click', () => {
                    art.muted = !art.muted;
                    if (!art.muted && art.volume === 0) art.volume = 0.5;
                    sync();
                });
                range.addEventListener('input', () => {
                    const level = Number(range.value) / 100;
                    art.volume = level;
                    art.muted = level === 0;
                    sync();
                });
                art.on('video:volumechange', sync);
                sync();
            },
        });
    } catch (e) {
        console.warn("[PlayerEngine] Falha ao instalar o controle de volume:", e);
    }
}

/**
 * Mobile only: double tap on the left side goes back 10 s, on the right side forward 10 s (the middle toggles
 * play/pause as before). Needs Artplayer.MOBILE_DBCLICK_PLAY = false, otherwise Artplayer toggles play first.
 * A short label confirms the jump. Live players do not use it.
 */
export function installDoubleTapSeek(art) {
    const player = art && art.template && art.template.$player;
    if (!player || art.tvzDoubleTapSeek) return;
    art.tvzDoubleTapSeek = true;

    const flash = document.createElement('div');
    flash.className = 'tvz-seek-flash';
    player.appendChild(flash);
    let hideTimer = null;
    const showFlash = (side, text) => {
        flash.innerHTML = side === 'left'
            ? `${SEEK_FLASH_ICONS.left}<span>${text}</span>`
            : `<span>${text}</span>${SEEK_FLASH_ICONS.right}`;
        flash.dataset.side = side;
        flash.classList.add('is-visible');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => flash.classList.remove('is-visible'), 650);
    };

    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let singleTapTimer = null;

    art._tvzCancelPendingTap = () => {
        if (singleTapTimer) {
            clearTimeout(singleTapTimer);
            singleTapTimer = null;
        }
    };

    const handleTap = (clientX, clientY, target) => {
        if (!art.duration || art.duration <= 0) return;
        if (target && target.closest && target.closest(
            '.tvz-settings-panel, .tvz-subtitles-panel, .tvz-servers-panel, .series-player-drawer, ' +
            '.tvz-settings-backdrop, .tvz-subtitles-backdrop, .tvz-servers-backdrop, ' +
            '.art-controls, .art-bottom, .art-top, .movie-player-top-bar, .series-player-top-bar, ' +
            '.tvz-side-card, .art-control, button, a, select, input'
        )) {
            return;
        }

        const box = player.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const x = clientX - box.left;
        const y = clientY - box.top;
        const zone = x / box.width;
        const now = Date.now();
        const timeDiff = now - lastTapTime;
        const dist = Math.hypot(x - lastTapX, y - lastTapY);

        if (timeDiff < 320 && dist < 70) {
            // Consecutive tap inside double-tap threshold
            if (zone <= DOUBLE_TAP_SIDE_ZONE) {
                art._tvzCancelPendingTap();
                art.seek = Math.max(0, art.currentTime - NATIVE_SEEK_STEP_S);
                showFlash('left', `- ${NATIVE_SEEK_STEP_S} s`);
                lastTapTime = 0;
                return true;
            } else if (zone >= 1 - DOUBLE_TAP_SIDE_ZONE) {
                art._tvzCancelPendingTap();
                art.seek = Math.min(art.duration - 0.5, art.currentTime + NATIVE_SEEK_STEP_S);
                showFlash('right', `+ ${NATIVE_SEEK_STEP_S} s`);
                lastTapTime = 0;
                return true;
            } else {
                // Middle double tap: toggles play/pause
                art._tvzCancelPendingTap();
                art.toggle();
                lastTapTime = 0;
                return true;
            }
        }

        lastTapTime = now;
        lastTapX = x;
        lastTapY = y;
        return false;
    };

    art._tvzHandleTapSeek = handleTap;
}

/**
 * Mobile only: Artplayer seeks when a finger drags sideways over the video (half the duration per screen width).
 * Android's back and app-switch gestures start at the screen edge and drag inward over the video in fullscreen, so
 * they jumped the episode minutes back. Artplayer 5.1.7 has no option for it: its touchmove listener sits on the
 * video, so the event is stopped on the way down. Double tap, the progress bar and the controls are unaffected.
 */
export function installNoSwipeSeek(art) {
    const player = art && art.template && art.template.$player;
    const video = art && art.template && art.template.$video;
    if (!player || !video || art.tvzNoSwipeSeek) return;
    art.tvzNoSwipeSeek = true;
    player.addEventListener('touchmove', (event) => {
        if (event.target === video) event.stopPropagation();
    }, { capture: true, passive: true });
}

/**
 * Resets the TV player instances, timers, and containers cleanly
 */
export function atomicTvPlayerReset() {
    // Cancels a TV mount waiting for the player libraries
    mountEpochs.tv += 1;
    if (typeof window !== 'undefined' && window.tvzinhaSetContingencyState) {
        window.tvzinhaSetContingencyState(false);
    }
    setPlaybackActiveState(false);

    if (window.tvWatchdogTimer) {
        clearTimeout(window.tvWatchdogTimer);
        window.tvWatchdogTimer = null;
    }
    if (window.tvLiveInterval) {
        clearInterval(window.tvLiveInterval);
        window.tvLiveInterval = null;
    }

    if (window.tvArtInstance) {
        try {
            window.tvArtInstance.pause();
        } catch (_) {}
        try {
            releaseVideoElement(window.tvArtInstance.video);
        } catch (_) {}
        try {
            window.tvArtInstance.destroy(true);
        } catch (e) {
            console.warn("[TvArtplayer] Notice during instance destruction:", e);
        }
        window.tvArtInstance = null;
    }

    if (window.tvHlsInstance) {
        try {
            window.tvHlsInstance.stopLoad();
            window.tvHlsInstance.detachMedia();
            window.tvHlsInstance.destroy();
        } catch (e) {
            console.warn("[TvHLS] Notice during Hls.js destruction:", e);
        }
        window.tvHlsInstance = null;
    }

    const tvContainer = document.getElementById("tv-artplayer-container");
    if (tvContainer) {
        tvContainer.innerHTML = "";
        tvContainer.classList.add("hidden");
    }

    // The contingency player is an iframe: only emptying it stops its audio. (A hidden iframe keeps playing.)
    const contingencyFrame = document.getElementById("stream-iframe");
    if (contingencyFrame) {
        contingencyFrame.onload = null;
        contingencyFrame.src = "about:blank";
        contingencyFrame.classList.add("hidden");
    }
}

/**
 * Resets all active players (TV, Movies, Series, Anime) across the application
 */
export function atomicPlayerReset() {
    // Cancels a movie/series mount waiting for the player libraries (the TV reset below cancels a TV one)
    mountEpochs.native += 1;
    if (activeNativeSession && activeNativeSession.qualityRollbackTimer) {
        clearTimeout(activeNativeSession.qualityRollbackTimer);
        activeNativeSession.qualityRollbackTimer = null;
    }
    reportProgress(activeNativeSession, true);
    // Detach the native session first so events from the instances being destroyed are ignored
    activeNativeSession = null;
    atomicTvPlayerReset();
    setPlaybackActiveState(false);

    if (window.cascadeTimer) {
        clearTimeout(window.cascadeTimer);
        window.cascadeTimer = null;
    }

    if (window.artInstance) {
        try {
            window.artInstance.pause();
        } catch (_) {}
        try {
            releaseVideoElement(window.artInstance.video);
        } catch (_) {}
        try {
            window.artInstance.destroy(true);
        } catch (e) {
            console.warn("[Artplayer] Notice during instance destruction:", e);
        }
        window.artInstance = null;
    }

    // Safeguard: Ensure no orphaned Artplayer instance remains registered on containers
    if (window.Artplayer && Array.isArray(window.Artplayer.instances)) {
        window.Artplayer.instances.slice().forEach(inst => {
            try {
                inst.destroy(true);
            } catch (_) {}
        });
        window.Artplayer.instances.length = 0;
    }

    if (window.hlsInstance) {
        try {
            window.hlsInstance.stopLoad();
            window.hlsInstance.detachMedia();
            window.hlsInstance.destroy();
        } catch (e) {
            console.warn("[HLS] Notice during Hls.js destruction:", e);
        }
        window.hlsInstance = null;
    }

    const movieContainer = document.getElementById("movie-artplayer-container");
    if (movieContainer) {
        movieContainer.innerHTML = "";
        movieContainer.classList.add("hidden");
    }

    const seriesContainer = document.getElementById("series-artplayer-container");
    if (seriesContainer) {
        seriesContainer.innerHTML = "";
        seriesContainer.classList.add("hidden");
    }

    // Comprehensive DOM media sweep: force silence and detonate any orphan media elements
    const mediaElements = document.querySelectorAll("#movie-player-view video, #movie-player-view audio, #movie-player-view iframe, #series-player-view video, #series-player-view audio, #series-player-view iframe, #movie-artplayer-container video, #series-artplayer-container video");
    mediaElements.forEach(el => {
        try {
            if (el.tagName === "VIDEO" || el.tagName === "AUDIO") {
                el.pause();
                el.removeAttribute("src");
                el.load();
            } else if (el.tagName === "IFRAME") {
                el.src = "about:blank";
            }
        } catch (e) {
            console.warn("[PlayerEngine] Error during media element purge:", e);
        }
    });
}

/**
 * Keyboard shortcuts handler for the TV Player
 */
export function handleTvKeyboardShortcuts(e, art) {
    if (!art || !art.video) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const vid = art.video;
    switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
            e.preventDefault();
            art.toggle();
            break;
        case 'm':
        case 'M':
            e.preventDefault();
            art.muted = !art.muted;
            showToast(art.muted ? "Mudo ativado" : "Som ativado");
            break;
        case 'f':
        case 'F':
            e.preventDefault();
            art.fullscreen.toggle();
            break;
        case 'l':
        case 'L':
            e.preventDefault();
            syncToLiveEdge(art, window.tvHlsInstance, document.getElementById("tv-artplayer-container"));
            break;
        case 'ArrowLeft':
            e.preventDefault();
            if (vid.seekable && vid.seekable.length > 0) {
                const start = vid.seekable.start(0);
                vid.currentTime = Math.max(start, vid.currentTime - 10);
            } else {
                vid.currentTime = Math.max(0, vid.currentTime - 10);
            }
            break;
        case 'ArrowRight':
            e.preventDefault();
            if (vid.seekable && vid.seekable.length > 0) {
                const end = vid.seekable.end(vid.seekable.length - 1);
                vid.currentTime = Math.min(end, vid.currentTime + 10);
            } else {
                vid.currentTime += 10;
            }
            break;
        case 'ArrowUp':
            e.preventDefault();
            art.volume = Math.min(1, art.volume + 0.05);
            break;
        case 'ArrowDown':
            e.preventDefault();
            art.volume = Math.max(0, art.volume - 0.05);
            break;
    }
}

// Global document keyboard listener for TV player shortcuts (e.g. L to sync, space/k to toggle, m to mute, f to fullscreen)
if (typeof document !== 'undefined') {
    document.addEventListener("keydown", (e) => {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;

        if (window.tvArtInstance && window.tvArtInstance.video) {
            if (['l', 'L', ' ', 'k', 'K', 'm', 'M', 'f', 'F'].includes(e.key)) {
                handleTvKeyboardShortcuts(e, window.tvArtInstance);
            }
        }
        if ((e.key === 'c' || e.key === 'C') && activeNativeSession) {
            e.preventDefault();
            toggleSubtitlesFlyout(activeNativeSession);
        }
    });
}

/**
 * Handles error state when all direct HLS sources of a channel fail
 */
export function handleAllDirectSourcesFailed(onRetry = null, onContingency = null) {
    atomicTvPlayerReset();

    const tvContainer = document.getElementById("tv-artplayer-container");
    const loader = document.getElementById("video-loader");
    const iframe = document.getElementById("stream-iframe");

    if (loader) loader.classList.add("hidden");
    if (iframe) {
        iframe.src = "";
        iframe.classList.add("hidden");
    }

    const hasContingency = typeof onContingency === 'function';
    if (tvContainer) {
        tvContainer.classList.remove("hidden");
        tvContainer.innerHTML = `
            <div class="channel-direct-error-overlay">
                <svg width="44" height="44" fill="none" stroke="#ef4444" stroke-width="1.6" viewBox="0 0 24 24" style="margin-bottom:14px;">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>
                </svg>
                <div class="error-overlay-title">Player Principal sem resposta</div>
                <div class="error-overlay-desc">
                    Nenhuma fonte do Player Principal deste canal respondeu agora.
                    ${hasContingency ? 'Você pode tentar um servidor alternativo ou reconectar.' : 'Você pode tentar reconectar ou escolher um servidor externo no seletor abaixo.'}
                </div>
                <div class="error-overlay-actions" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                    ${hasContingency ? `
                        <button id="btn-contingency-channel" class="btn-error-contingency">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="5 3 19 12 5 21 5 3"></polygon>
                            </svg>
                            Usar Servidor Alternativo
                        </button>
                    ` : ''}
                    <button id="btn-retry-direct-channel" class="${hasContingency ? 'btn-error-secondary' : 'btn-error-retry'}">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="23 4 23 10 17 10"></polyline>
                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                        </svg>
                        Tentar Reconectar
                    </button>
                </div>
            </div>
        `;

        const retryBtn = tvContainer.querySelector("#btn-retry-direct-channel");
        if (retryBtn && typeof onRetry === 'function') {
            retryBtn.addEventListener("click", onRetry);
        }
        const contingencyBtn = tvContainer.querySelector("#btn-contingency-channel");
        if (contingencyBtn && hasContingency) {
            contingencyBtn.addEventListener("click", onContingency);
        }
    }

    showToast(hasContingency ? "Player Principal sem resposta. Use o servidor alternativo." : "Nenhuma fonte do Player Principal respondeu. Escolha um servidor externo abaixo.", 4500);
}

/**
 * Extracts a fresh stream URL via /api/resolve?type=channel first (rdembed.online + ebtv.lat),
 * falling back to direct browser extraction from the EmbedTV cluster when needed.
 */
async function resolveChannelLiveUrl(slug) {
    if (!slug) return "";
    try {
        const res = await fetch(`/api/resolve?type=channel&id=${encodeURIComponent(slug)}`);
        if (res.ok) {
            const data = await res.json();
            const src = data && data.primary_source;
            if (data && data.success && src) {
                return src.direct_url || src.stream_url || "";
            }
        }
    } catch (err) {
        console.warn(`[TvPlayer] Falha ao resolver token dinâmico para ${slug}:`, err);
    }
    const endpoints = [
        `https://w1.ebtv.lat/${slug}`,
        `https://w3.ebtv.lat/${slug}`,
        `https://w5.ebtv.lat/${slug}`
    ];
    for (const ep of endpoints) {
        try {
            const res = await fetch(ep, { cache: 'no-store' });
            if (!res.ok) continue;
            const html = await res.text();
            const m = html.match(/const\s+src\s*=\s*"([^"]+)"/);
            if (m && m[1] && m[1].startsWith("https://")) {
                return m[1].trim();
            }
        } catch (err) {
            // Try next mirror
        }
    }
    return "";
}

/**
 * Mounts a TV channel using direct HLS stream via Artplayer + Hls.js
 */
export async function mountTvDirectStream(channelData, sourceIndex = 0, onAllDirectFailed = null, onSourceChanged = null, forceProxyFallback = false) {
    if (!playerLibsReady()) {
        // The 12 s source watchdog only starts once the libraries are here, so a slow connection never drops good sources
        atomicTvPlayerReset();
        const waitLoader = document.getElementById("video-loader");
        const stage = document.getElementById("tv-artplayer-container");
        const waitIframe = document.getElementById("stream-iframe");
        if (waitIframe) {
            waitIframe.src = "";
            waitIframe.classList.add("hidden");
        }
        if (stage) {
            stage.innerHTML = "";
            stage.classList.remove("hidden");
        }
        if (waitLoader) waitLoader.classList.remove("hidden");
        mountWhenPlayerLibsReady('tv', () => {
            setLoaderText(waitLoader, "Carregando transmissão...");
            mountTvDirectStream(channelData, sourceIndex, onAllDirectFailed, onSourceChanged, forceProxyFallback);
        }, {
            onSlow: () => setLoaderText(waitLoader, "Conexão lenta, carregando o player..."),
            onFailed: () => {
                if (waitLoader) {
                    waitLoader.classList.add("hidden");
                    setLoaderText(waitLoader, "Carregando transmissão...");
                }
                renderPlayerLibsError(stage, () => mountTvDirectStream(channelData, sourceIndex, onAllDirectFailed, onSourceChanged));
            }
        });
        return;
    }

    atomicTvPlayerReset();

    const tvContainer = document.getElementById("tv-artplayer-container");
    const loader = document.getElementById("video-loader");
    const iframe = document.getElementById("stream-iframe");

    if (iframe) {
        iframe.src = "";
        iframe.classList.add("hidden");
    }
    if (tvContainer) {
        tvContainer.innerHTML = "";
        tvContainer.classList.remove("hidden");
    }
    if (loader) {
        setLoaderText(loader, "Conectando transmissão ao vivo...");
        loader.classList.remove("hidden");
    }

    const sources = (channelData && channelData.sources) || [];
    if (!sources || sources.length === 0) {
        if (typeof onAllDirectFailed === 'function') onAllDirectFailed();
        else handleAllDirectSourcesFailed();
        return;
    }

    let currentIndex = sourceIndex >= 0 && sourceIndex < sources.length ? sourceIndex : 0;
    const currentSource = sources[currentIndex];
    let isStreamWorking = false;

    // Concurrency guard: ignore outdated async mount requests if channel changes rapidly
    window.tvMountCounter = (window.tvMountCounter || 0) + 1;
    const mountId = window.tvMountCounter;

    let finalStreamUrl = currentSource.url || "";

    // Only resolve dynamically upfront when the source entry has no static URL yet
    if (!finalStreamUrl && currentSource && currentSource.slug && !currentSource._autoHealed) {
        currentSource._autoHealed = true;
        const resolvedUrl = await resolveChannelLiveUrl(currentSource.slug);
        if (mountId !== window.tvMountCounter) return;
        if (resolvedUrl) {
            finalStreamUrl = resolvedUrl;
            currentSource.url = resolvedUrl;
        }
    }

    if (mountId !== window.tvMountCounter) return;

    async function triggerDirectCascade(reason) {
        if (isStreamWorking || mountId !== window.tvMountCounter) return;
        console.warn(`[TvPlayer] Falha na fonte ${currentIndex + 1}/${sources.length} (${currentSource.name}): ${reason}`);

        // For HTTPS sources (except CDNs known to block Cloudflare Workers while serving ACAO=*),
        // try a single /api/stream proxy fallback before auto-healing or cascading
        const rawUrl = currentSource.url || "";
        const skipProxyFallback = /cloudfront-net\.lat/i.test(rawUrl);
        if (!forceProxyFallback && !skipProxyFallback && rawUrl.startsWith("https://") && !rawUrl.includes("/api/stream")) {
            console.log(`[TvPlayer] Tentando fallback via proxy seguro para fonte ${currentIndex + 1}...`);
            mountTvDirectStream(channelData, currentIndex, onAllDirectFailed, onSourceChanged, true);
            return;
        }

        // Dynamic auto-heal: fetch a fresh EmbedTV stream URL if the source has a slug
        if (currentSource && currentSource.slug && !currentSource._autoHealed) {
            currentSource._autoHealed = true;
            console.log(`[TvPlayer] Tentando auto-cura dinâmica para slug: ${currentSource.slug}...`);
            const freshUrl = await resolveChannelLiveUrl(currentSource.slug);
            if (mountId !== window.tvMountCounter) return;
            if (freshUrl && freshUrl !== rawUrl) {
                console.log(`[TvPlayer] Auto-cura bem sucedida para ${currentSource.slug}:`, freshUrl);
                currentSource.url = freshUrl;
                if (freshUrl.includes("cloudfront-net.lat")) {
                    const altPrefixes = ["83bd6be8efcaa9e14801e99e469801a4", "5eae58763dcbe2a0584afac0ef91415a", "52d080a3e172c33fd6886a37e7"];
                    let altIdx = 1;
                    for (let s = currentIndex + 1; s < sources.length && altIdx < altPrefixes.length; s++) {
                        if (sources[s] && sources[s].slug === currentSource.slug && (sources[s].url || "").includes("cloudfront-net.lat")) {
                            sources[s].url = freshUrl.replace(/https:\/\/[^.]+\./, `https://${altPrefixes[altIdx++]}.`);
                        }
                    }
                }
                mountTvDirectStream(channelData, currentIndex, onAllDirectFailed, onSourceChanged, false);
                return;
            }
        }

        if (currentIndex + 1 < sources.length) {
            const nextIndex = currentIndex + 1;
            showToast(`Fonte ${currentIndex + 1} não respondeu. Tentando a ${liveSourceLabel(sources[nextIndex], nextIndex)}...`, 2500);
            if (typeof onSourceChanged === 'function') onSourceChanged(nextIndex);
            mountTvDirectStream(channelData, nextIndex, onAllDirectFailed, onSourceChanged, false);
        } else {
            console.warn("[TvPlayer] Todas as fontes diretas esgotadas.");
            if (typeof onAllDirectFailed === 'function') onAllDirectFailed();
            else handleAllDirectSourcesFailed(() => mountTvDirectStream(channelData, 0, onAllDirectFailed, onSourceChanged, false));
        }
    }

    // If source url is empty or unavailable after dynamic resolve, cascade immediately
    if (!finalStreamUrl) {
        triggerDirectCascade("Fonte sem endereço de transmissão disponível");
        return;
    }

    // Play HTTPS+CORS directly first; proxy HTTP streams immediately and HTTPS only on fallback retry
    const mustProxy = finalStreamUrl.startsWith("http://") || (forceProxyFallback && finalStreamUrl.startsWith("https://"));
    if (mustProxy && !finalStreamUrl.includes("/api/stream")) {
        try {
            const signed = await signStreamUrl(finalStreamUrl);
            if (signed && signed.includes("/api/stream")) {
                finalStreamUrl = signed;
            } else {
                console.warn("[TvPlayer] Falha ao obter proxy seguro para a transmissão — cascateando.");
                triggerDirectCascade("Proxy seguro indisponível");
                return;
            }
        } catch (err) {
            console.warn("[TvPlayer] Erro ao assinar URL de transmissão:", err);
            triggerDirectCascade("Erro ao assinar URL de transmissão");
            return;
        }
    }

    if (mountId !== window.tvMountCounter) return;

    // Watchdog Timer: fail fast if a live source stalls before starting playback
    const watchdogMs = 12000;
    window.tvWatchdogTimer = setTimeout(() => {
        if (!isStreamWorking && mountId === window.tvMountCounter) {
            triggerDirectCascade(`Tempo limite de carregamento (${watchdogMs / 1000}s) esgotado`);
        }
    }, watchdogMs);

    try {
        window.Artplayer.SEEK_STEP = 5;
        window.Artplayer.MOBILE_DBCLICK_PLAY = true;
        const art = new window.Artplayer({
            container: '#tv-artplayer-container',
            url: finalStreamUrl,
            type: 'm3u8',
            isLive: true,
            autoplay: true,
            autoMini: true,
            theme: '#22c55e',
            volume: 0.9,
            muted: false,
            fullscreen: true,
            fullscreenWeb: false,
            pip: true,
            setting: true,
            loop: false,
            flip: false,
            playbackRate: false,
            aspectRatio: false,
            customType: {
                m3u8: function (video, url, artInstance) {
                    if (window.Hls && window.Hls.isSupported()) {
                        if (window.tvHlsInstance) {
                            window.tvHlsInstance.destroy();
                        }
                        const hls = new window.Hls({
                            enableWorker: true,
                            lowLatencyMode: true,
                            backBufferLength: 60,
                            maxBufferLength: 20,
                            maxMaxBufferLength: 40,
                            liveSyncDurationCount: 3,
                            liveMaxLatencyDurationCount: 8,
                            liveDurationInfinity: true,
                            manifestLoadingTimeOut: 10000,
                            manifestLoadingMaxRetry: 3,
                            levelLoadingTimeOut: 10000,
                            levelLoadingMaxRetry: 3,
                            abrEwmaDefaultEstimate: 50000000
                        });
                        hls.loadSource(url);
                        hls.attachMedia(video);
                        window.tvHlsInstance = hls;

                        hls.on(window.Hls.Events.MANIFEST_PARSED, (event, data) => {
                            if (data.levels && data.levels.length > 1) {
                                let bestIdx = 0;
                                let bestScore = -1;
                                data.levels.forEach((lvl, idx) => {
                                    const height = lvl.height || (lvl.width ? Math.round(lvl.width * 9 / 16) : 0);
                                    const score = (height * 10000000) + (lvl.bitrate || 0);
                                    if (score > bestScore) {
                                        bestScore = score;
                                        bestIdx = idx;
                                    }
                                });
                                hls.startLevel = bestIdx;
                                hls.currentLevel = -1;

                                const audioSelectors = data.levels.map((lvl, idx) => ({
                                    default: idx === hls.currentLevel,
                                    html: `${lvl.height ? lvl.height + 'p' : 'Auto'} (${Math.round(lvl.bitrate / 1000)}k)`,
                                    levelIndex: idx
                                }));
                                audioSelectors.unshift({ default: true, html: 'Automático', levelIndex: -1 });

                                artInstance.setting.add({
                                    id: 'tv-quality-selector',
                                    name: 'Qualidade',
                                    width: 200,
                                    tooltip: 'Auto',
                                    selector: audioSelectors,
                                    onSelect: function (item) {
                                        hls.currentLevel = item.levelIndex;
                                        return item.html;
                                    }
                                });
                            }

                            // Start live latency background monitor
                            if (window.tvLiveInterval) clearInterval(window.tvLiveInterval);
                            window.tvLiveInterval = setInterval(() => {
                                updateLiveStatusBadge(tvContainer, artInstance, hls);
                            }, 2500);
                        });

                        hls.on(window.Hls.Events.ERROR, (event, data) => {
                            if (data.fatal) {
                                switch (data.type) {
                                    case window.Hls.ErrorTypes.NETWORK_ERROR:
                                        if (!isStreamWorking && data.details && (/manifest|level/i.test(data.details) || (data.response && data.response.code >= 400))) {
                                            console.warn(`[TvHLS] Fatal manifest network error (${data.details}, code: ${data.response?.code}). Cascading immediately...`);
                                            triggerDirectCascade(`HLS Manifest Error: ${data.details}`);
                                        } else {
                                            console.warn("[TvHLS] Fatal Network Error. Tentando recuperar...");
                                            hls.startLoad();
                                        }
                                        break;
                                    case window.Hls.ErrorTypes.MEDIA_ERROR:
                                        console.warn("[TvHLS] Fatal Media Error. Tentando recuperar...");
                                        hls.recoverMediaError();
                                        break;
                                    default:
                                        triggerDirectCascade(`HLS Fatal Error: ${data.details}`);
                                        break;
                                }
                            }
                        });
                    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                        video.src = url;
                    } else {
                        triggerDirectCascade("HLS não suportado neste navegador");
                    }
                }
            }
        });

        window.tvArtInstance = art;

        // Settings items
        art.setting.add({
            id: 'tv-sync-mode',
            name: 'Modo Sincronia',
            width: 240,
            tooltip: 'Tempo Real',
            selector: [
                { default: true, html: 'Tempo Real (Baixa Latência)' },
                { default: false, html: 'Estabilidade (Buffer Expandido)' }
            ],
            onSelect: function (item) {
                const hls = window.tvHlsInstance;
                if (hls && hls.config) {
                    if (item.html.includes('Estabilidade')) {
                        hls.config.maxLiveSyncPlaybackRate = 1.0;
                        hls.config.liveSyncDurationCount = 5;
                        showToast("Modo Estabilidade ativado (buffer expandido)");
                    } else {
                        hls.config.maxLiveSyncPlaybackRate = 1.15;
                        hls.config.liveSyncDurationCount = 3;
                        showToast("Modo Tempo Real ativado");
                    }
                }
                return item.html;
            }
        });

        art.setting.add({
            id: 'tv-server-info',
            name: 'Fonte ativa',
            width: 250,
            tooltip: liveSourceLabel(currentSource, currentIndex),
            selector: [
                { default: true, html: `${liveSourceLabel(currentSource, currentIndex)} • ${currentSource.cdn || 'CDN 1'}` }
            ],
            onSelect: function (item) {
                return item.html;
            }
        });

        // Live-Edge Sync Control Button
        art.controls.add({
            name: 'live-sync-button',
            position: 'left',
            html: '<button type="button" class="art-live-badge-btn is-live" title="Sincronizar com transmissão ao vivo (L)"><span class="art-live-dot"></span><span class="art-live-label">AO VIVO</span></button>',
            click: function () {
                syncToLiveEdge(art, window.tvHlsInstance, tvContainer);
            }
        });

        window.tvArtInstance = art;
        setupMobileOrientationLock(art);
        installHorizontalVolume(art);

        // Artplayer Life-Cycle Events
        art.on('ready', () => {
            isStreamWorking = true;
            if (loader) loader.classList.add("hidden");
            setPlaybackActiveState(true);
            if (window.tvWatchdogTimer) {
                clearTimeout(window.tvWatchdogTimer);
                window.tvWatchdogTimer = null;
            }
            updateLiveStatusBadge(tvContainer, art, window.tvHlsInstance, true, 0);
        });

        art.on('video:playing', () => {
            isStreamWorking = true;
            if (window.tvWatchdogTimer) {
                clearTimeout(window.tvWatchdogTimer);
                window.tvWatchdogTimer = null;
            }
            if (loader) loader.classList.add("hidden");
            setPlaybackActiveState(true);
            updateLiveStatusBadge(tvContainer, art, window.tvHlsInstance, true, 0);
        });

        art.on('video:pause', () => {
            setPlaybackActiveState(false);
            updateLiveStatusBadge(tvContainer, art, window.tvHlsInstance);
        });

        art.on('error', (err) => {
            console.warn("[TvArtplayer] Error on video element:", err);
            triggerDirectCascade("Erro no elemento de vídeo");
        });

        art.on('keydown', (event) => {
            handleTvKeyboardShortcuts(event, art);
        });

    } catch (e) {
        console.error("[TvPlayer] Exception during native mount:", e);
        triggerDirectCascade("Exceção na montagem");
    }
}

/**
 * Mounts a TV channel using an authorized contingency iframe
 */
export function mountTvContingencyIframe(contingencyUrl) {
    atomicTvPlayerReset();

    const tvContainer = document.getElementById("tv-artplayer-container");
    const iframe = document.getElementById("stream-iframe");
    const loader = document.getElementById("video-loader");

    if (tvContainer) {
        tvContainer.innerHTML = "";
        tvContainer.classList.add("hidden");
    }
    if (loader) {
        loader.classList.remove("hidden");
    }
    if (iframe) {
        iframe.allow = "autoplay *; encrypted-media *; picture-in-picture *; fullscreen *";
        iframe.allowFullscreen = true;
        iframe.setAttribute("allowfullscreen", "true");
        iframe.setAttribute("webkitallowfullscreen", "true");
        iframe.setAttribute("mozallowfullscreen", "true");
        if (window.tvzinhaArmIframeGuard) {
            window.tvzinhaArmIframeGuard(iframe);
        }
        if (window.tvzinhaSetContingencyState) {
            window.tvzinhaSetContingencyState(true);
        }
        iframe.classList.remove("hidden");
        iframe.src = contingencyUrl;
        iframe.onload = () => {
            if (loader) loader.classList.add("hidden");
            setPlaybackActiveState(true);
        };
        setTimeout(() => {
            if (loader) loader.classList.add("hidden");
        }, 3000);
    }
}

// Source URLs carry expiring tokens, so cached resolves are kept for a short time only
const RESOLVE_CACHE_TTL_MS = 20 * 60 * 1000;
const resolveCache = new Map();

async function fetchServerDirectStream(options = {}) {
    const { id, type, season = 1, episode = 1, lang = 'dub', title = '', original_title = '', year = '', season_name = '', mal_id = null, imdb_id = null, absolute_episode = '', total_episodes = '', aniskip_only = false, source = '' } = options;
    const params = new URLSearchParams();
    if (id) params.set("id", id);
    if (type) params.set("type", type);
    params.set("season", season);
    params.set("episode", episode);
    if (absolute_episode) params.set("absolute_episode", absolute_episode);
    if (total_episodes) params.set("total_episodes", total_episodes);
    params.set("lang", lang);
    if (title) params.set("title", title);
    if (original_title) params.set("original_title", original_title);
    if (year) params.set("year", year);
    if (season_name) params.set("season_name", season_name);
    if (mal_id) params.set("mal_id", mal_id);
    if (imdb_id) params.set("imdb_id", imdb_id);
    const quality_mode = options.quality_mode || getPlayerPrefs().quality_mode || 'balanced';
    if (aniskip_only) params.set("aniskip_only", "1");
    if (source) params.set("source", source);
    if (quality_mode) params.set("quality_mode", quality_mode);

    const url = `${STREAM_ENGINE_API_BASE}/api/resolve?${params.toString()}`;

    // Reuse a fresh (or in-flight) resolve: prefetched next episodes and reopened titles skip the wait
    const cached = resolveCache.get(url);
    if (cached && Date.now() - cached.at < RESOLVE_CACHE_TTL_MS) return cached.promise;

    const promise = (async () => {
        try {
            const res = await fetch(url);
            if (!res.ok) return null;
            const data = await res.json();
            return data && data.success ? data : null;
        } catch (err) {
            console.error("[StreamEngine] Erro ao resolver stream no servidor:", err);
            return null;
        }
    })();
    resolveCache.set(url, { at: Date.now(), promise });
    // Failures are not cached, so the next attempt asks the server again
    promise.then(data => {
        if (!data && resolveCache.get(url)?.promise === promise) resolveCache.delete(url);
    });
    return promise;
}

/**
 * Resolves direct media stream via local or remote proxy API
 */
export async function resolveDirectStream(options = {}) {
    const { id, type, season = 1, episode = 1, lang = 'dub', aniskip_only = false, source = '', imdb_id = null } = options;
    // The player libraries download while the sources are looked up
    if (typeof window !== 'undefined' && !aniskip_only) ensurePlayerLibs().catch(() => { /* the mount shows the error */ });

    // Client-side extraction for direct providers (bypasses Cloudflare cross-zone blocks)
    if (!aniskip_only && source && CLIENT_PROVIDERS.includes(source)) {
        const clientKey = `client_${source}_${id}_${imdb_id}_${type}_${season}_${episode}_${lang}`;
        const cached = resolveCache.get(clientKey);
        if (cached && Date.now() - cached.at < RESOLVE_CACHE_TTL_MS) return cached.promise;

        const promise = (async () => {
            try {
                const data = await resolveClientProvider(source, options);
                if (data && data.success) return data;
            } catch (err) {
                console.warn(`[StreamEngine] Client-side extraction falhou (${source}), tentando servidor:`, err);
            }
            return fetchServerDirectStream(options);
        })();

        resolveCache.set(clientKey, { at: Date.now(), promise });
        promise.then(data => {
            if (!data && resolveCache.get(clientKey)?.promise === promise) resolveCache.delete(clientKey);
        });
        return promise;
    }

    return fetchServerDirectStream(options);
}

/** Resolves in the background (e.g. the next episode) so a later resolveDirectStream() is instant. */
export function prefetchDirectStream(options) {
    resolveDirectStream(options).then(data => {
        if (data) console.info("[StreamEngine] Pré-carregado:", options.title, `T${options.season}E${options.episode}`);
    });
}

/* ============================================================
 * NATIVE PLAYER (Movies, Series, Anime)
 * Sources arrive ranked best-first from /api/resolve (quality, qualities, kind).
 * One session holds every source so the "Qualidade" menu can list all
 * resolutions and switch between sources while keeping the position.
 * ============================================================ */

// Start budget per source before failing over to the next one
const NATIVE_START_BUDGET_HLS_MS = 12000;
// MP4 reports no progress until its moov box (often 4-6 MB) is downloaded, so it gets more time
const NATIVE_START_BUDGET_MP4_MS = 20000;
// The last remaining source is given up to this long before the error screen
const NATIVE_START_BUDGET_LAST_SOURCE_MS = 90000;
// Past its budget, a source still receiving data may only be slow because the viewer's connection is (3G: one 2 MB
// segment takes ~21 s). It then keeps its turn while bytes keep arriving, at least once per NATIVE_START_DATA_IDLE_MS,
// up to the caps. A source much slower than the viewer's connection is a slow host instead: next source, as before.
const NATIVE_START_DATA_IDLE_MS = 10000;
const NATIVE_SLOW_START_CAP_MS = 90000;
const NATIVE_SLOW_START_LAST_CAP_MS = 180000;
// "Much slower": under this share of the viewer's measured speed
const NATIVE_SLOW_HOST_RATIO = 0.5;
// Below this the viewer's connection counts as slow (2 Mbps, in bytes/s); used when the source speed is unknown (MP4)
const SLOW_CONNECTION_BPS = 250000;
// This much buffered ahead without playback means the source is stuck, not slow
const NATIVE_STUCK_BUFFER_S = 10;
const NATIVE_STUCK_GRACE_MS = 3000;
// Largest gap at the start (empty first segments) the player jumps over
const NATIVE_START_GAP_MAX_S = 30;
// onNearEnd fires with this much left (next-episode prefetch keeps fresh links)
const NATIVE_NEAR_END_S = 180;
// "Próximo episódio" countdown length before the end when the ending is known (it is offered at the ending already)
const NATIVE_UP_NEXT_S = 10;
// Same countdown when the ending is not known: earlier, since there was no offer before. It ends with the video,
// so a scene after the credits is covered by the card, never cut
const NATIVE_UP_NEXT_NO_DATA_S = 30;
// An ending followed by more than this (a scene or a preview) also offers "Pular encerramento"
const SKIP_OUTRO_TAIL_S = 10;
const NATIVE_SETTING_WIDTH = 230;
const NATIVE_SETTING_ORDER = ['quality', 'audio', 'subtitle', 'playback-rate', 'fit', 'cast'];
// "Buscar qualidade melhor": the server cannot measure some hosts (they block datacenters) that the viewer's browser
// plays fine, often 1080p MP4s on a slow host. On request, the browser reads their real frame size while the video
// keeps playing; reading the header of a 4 GB file there took 13-17 s
const QUALITY_SEARCH_BUDGET_MS = 30000;
const QUALITY_SEARCH_MAX = 4;
// The source the viewer asked for is slow by nature: it gets this long to start before going back
const QUALITY_SEARCH_START_BUDGET_MS = 45000;
// Web Video Caster (Android) takes the playing source and sends it to a TV or projector
const CAST_APP_PACKAGE = 'com.instantbits.cast.webvideo';
const CAST_APP_STORE_URL = `https://play.google.com/store/apps/details?id=${CAST_APP_PACKAGE}`;
// "Tela": Ajustar shows the whole picture (bars when the shape differs), Preencher covers the box and crops the edges
const FIT_OPTIONS = [{ value: 'contain', html: 'Ajustar' }, { value: 'cover', html: 'Preencher' }];
// Shown when the stream carries a single audio track (no separate dub/sub renditions to choose from)
const AUDIO_SINGLE_LABEL = 'Original';
const SUBTITLES_NONE_LABEL = 'Nenhuma disponível';

const NATIVE_ICONS = {
    quality: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.2" fill="#000"/><circle cx="15" cy="12" r="2.2" fill="#000"/><circle cx="7" cy="17" r="2.2" fill="#000"/></svg>',
    audio: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    fit: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" style="fill:none !important;stroke:currentColor !important;"/><polyline points="12 6 12 12 16 14" style="fill:none !important;stroke:currentColor !important;"/></svg>',
    subtitle: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="3.5" style="fill:none !important;stroke:currentColor !important;"/><path style="fill:none !important;stroke:currentColor !important;" d="M9.5 9.2a2.4 2.4 0 0 0-2.2 2.4v.8a2.4 2.4 0 0 0 2.2 2.4"/><path style="fill:none !important;stroke:currentColor !important;" d="M16.5 9.2a2.4 2.4 0 0 0-2.2 2.4v.8a2.4 2.4 0 0 0 2.2 2.4"/></svg>',
    cast: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M3 12a8 8 0 0 1 8 8"/><path d="M3 16a4 4 0 0 1 4 4"/><path d="M3 20h.01"/></svg>',
    backward10: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path style="fill:none !important;stroke:currentColor !important;" d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path style="fill:none !important;stroke:currentColor !important;" d="M3 3v5h5"/><text x="12" y="15.5" font-family="system-ui, sans-serif" font-size="8.5" font-weight="700" text-anchor="middle" style="fill:currentColor !important;stroke:none !important;">10</text></svg>',
    forward10: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path style="fill:none !important;stroke:currentColor !important;" d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path style="fill:none !important;stroke:currentColor !important;" d="M21 3v5h-5"/><text x="12" y="15.5" font-family="system-ui, sans-serif" font-size="8.5" font-weight="700" text-anchor="middle" style="fill:currentColor !important;stroke:none !important;">10</text></svg>',
    server: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect style="fill:none !important;stroke:currentColor !important;" x="2" y="3" width="20" height="6" rx="2"/><rect style="fill:none !important;stroke:currentColor !important;" x="2" y="15" width="20" height="6" rx="2"/><line style="fill:none !important;stroke:currentColor !important;" x1="6" y1="6" x2="6.01" y2="6"/><line style="fill:none !important;stroke:currentColor !important;" x1="6" y1="18" x2="6.01" y2="18"/></svg>',
    episodes: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect style="fill:none !important;stroke:currentColor !important;" x="3" y="3" width="7" height="7" rx="1.5"/><rect style="fill:none !important;stroke:currentColor !important;" x="14" y="3" width="7" height="7" rx="1.5"/><rect style="fill:none !important;stroke:currentColor !important;" x="14" y="14" width="7" height="7" rx="1.5"/><rect style="fill:none !important;stroke:currentColor !important;" x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
    setting: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" style="fill:none !important;stroke:currentColor !important;"/><path style="fill:none !important;stroke:currentColor !important;" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    speed: '<svg viewBox="0 0 24 24" width="22" height="22" style="fill:none !important;stroke:currentColor !important;" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" style="fill:none !important;stroke:currentColor !important;"/><polyline points="12 6 12 12 16 14" style="fill:none !important;stroke:currentColor !important;"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
};

const NATIVE_I18N = {
    'pt-br': {
        'Play': 'Reproduzir',
        'Pause': 'Pausar',
        'Volume': 'Volume',
        'Fullscreen': 'Tela cheia',
        'Exit Fullscreen': 'Sair da tela cheia',
        'Web Fullscreen': 'Tela cheia na janela',
        'Exit Web Fullscreen': 'Sair da tela cheia na janela',
        'PIP Mode': 'Picture-in-picture',
        'Exit PIP Mode': 'Sair do picture-in-picture',
        'PIP Not Supported': 'Picture-in-picture não suportado',
        'Fullscreen Not Supported': 'Tela cheia não suportada',
        'Show Setting': 'Configurações',
        'Hide Setting': 'Fechar configurações',
        'Play Speed': 'Velocidade',
        'Normal': 'Normal',
        'Aspect Ratio': 'Proporção',
        'Default': 'Padrão',
        'Video Flip': 'Espelhar',
        'Horizontal': 'Horizontal',
        'Vertical': 'Vertical',
        'Screenshot': 'Captura de tela',
        'Close': 'Fechar',
        'Reconnect': 'Reconectando',
        'Video Load Failed': 'Falha ao carregar o vídeo',
        'Switch Video': 'Trocar vídeo',
        'Switch Subtitle': 'Trocar legenda',
        'Subtitle Offset': 'Atraso da legenda',
        'AirPlay': 'AirPlay',
        'AirPlay Not Available': 'AirPlay indisponível',
        'Video Info': 'Informações do vídeo'
    }
};

// Only the most recent native session may react to player events
let activeNativeSession = null;
let nativeSessionCounter = 0;

// Cross-server in-memory subtitle cache per media item/episode
const mediaSubtitlesCache = new Map();

function getMediaSubtitleCacheKey(ctx) {
    if (!ctx) return null;
    const type = String(ctx.type || 'movie').toLowerCase();
    const isSeries = type === 'tv' || type === 'anime' || type === 'series' || type === 'serie';
    const s = ctx.tmdb_season != null ? ctx.tmdb_season : (ctx.season || 1);
    const e = ctx.tmdb_episode != null ? ctx.tmdb_episode : (ctx.episode || 1);
    const primaryId = ctx.id || ctx.imdbId || ctx.imdb_id;
    if (!primaryId) return null;
    return isSeries ? `series:${primaryId}:${s}:${e}` : `movie:${primaryId}`;
}

/**
 * Maps a frame size to a standard quality class (2160, 1440, 1080, 720, 480, 360, 240).
 * Mirrors qualityClass() in functions/api/resolve.js.
 */
export function qualityClass(width, height) {
    const w = Number(width) || 0;
    const h = Number(height) || 0;
    const byW = w >= 3800 ? 2160 : w >= 2500 ? 1440 : w >= 1900 ? 1080 : w >= 1260 ? 720 : w >= 840 ? 480 : w >= 620 ? 360 : w > 0 ? 240 : 0;
    const byH = h >= 2000 ? 2160 : h >= 1400 ? 1440 : h >= 1000 ? 1080 : h >= 700 ? 720 : h >= 460 ? 480 : h >= 340 ? 360 : h > 0 ? 240 : 0;
    return Math.max(byW, byH) || null;
}

function qualityLabel(quality) {
    if (!quality) return 'Original';
    return quality >= 720 ? `${quality}p <sup class="tvz-quality-hd">HD</sup>` : `${quality}p`;
}

function qualityText(quality) {
    return quality ? `${quality}p` : '';
}

/**
 * Normalizes the sources accepted by mountNativePlayer: the `sources` list (objects or plain URLs), or a single
 * `streamUrl`. `directUrl` is the host's own address when the browser may fetch it without our proxy.
 */
function normalizeNativeSources({ sources, streamUrl }) {
    const list = Array.isArray(sources) && sources.length ? sources : [streamUrl];
    return list
        .filter(Boolean)
        .map(src => {
            const obj = typeof src === 'string' ? { stream_url: src } : src;
            const url = obj.stream_url || obj.url || '';
            const qualities = Array.isArray(obj.qualities) && obj.qualities.length
                ? [...obj.qualities].sort((a, b) => b - a)
                : (obj.quality ? [obj.quality] : []);
            const isDubbed = Boolean(obj.isDubbed || (obj.label && /dublado|dual|nacional|pt-?br/i.test(obj.label)));
            const isSubbed = Boolean(obj.isSubbed || (obj.label && /legendado|original|subbed/i.test(obj.label)));
            return {
                url,
                directUrl: obj.direct_url || '',
                // Set once the direct address failed: the source plays through the proxy from then on
                useProxy: false,
                type: obj.type || '',
                kind: obj.kind || 'unknown',
                label: obj.label || '',
                quality: qualities[0] || null,
                originalQuality: obj.originalQuality || obj.quality || qualities[0] || null,
                qualities,
                alive: obj.alive !== false,
                isDubbed,
                isSubbed,
                audio: obj.audio || (isDubbed ? 'dubbed' : (isSubbed ? 'subtitled' : ''))
            };
        })
        .filter(src => src.url);
}

// Hosts whose own address failed in this visit (they need our proxy): their sources start on the proxy
const directRefusedHosts = new Set();

function hostOf(url) {
    try {
        return new URL(url).host;
    } catch (e) {
        return '';
    }
}

function isHlsSource(src) {
    if (src.type === 'hls') return true;
    if (src.type === 'mp4') return false;
    let decoded = src.url;
    try { decoded = decodeURIComponent(src.url); } catch (e) { /* keep raw URL */ }
    if (decoded.includes('.m3u8')) return true;
    if (decoded.includes('.mp4')) return false;
    return true;
}

/**
 * Mounts native Artplayer for Movies, Series and Anime.
 * Accepts `sources` (ranked list from /api/resolve) or a single `streamUrl`.
 * `onNearEnd` runs once when NATIVE_NEAR_END_S or less is left (also right away on short videos),
 * e.g. to prefetch the next episode while its links are still fresh.
 * `getNextUp` returns { title, play } or null; when set, the last seconds show an
 * "Próximo episódio" countdown that plays it (cancelable), and the end of the video plays it too.
 * `aniskip` ({ mal_id, episode } or a promise of it) looks up the opening, recap and ending of an anime once the video
 * length is known; `tvskip` ({ tmdbId, imdbId, season, episode } in TMDB numbering) does the same from the series
 * bases, which for an anime only fill the parts AniSkip lacks. `noRecap` (first episode of a show) drops any recap.
 */
export function mountNativePlayer(options) {
    if (!playerLibsReady()) {
        // The source start budget only runs once the libraries are here, so a slow connection never drops good sources
        atomicPlayerReset();
        const stage = document.getElementById(options.containerId);
        if (!stage) return null;
        stage.classList.remove("hidden");
        stage.innerHTML = `<div class="video-loader-overlay"><div class="spinner"></div><span>Carregando o player...</span></div>`;
        mountWhenPlayerLibsReady('native', () => mountNativePlayer(options), {
            onSlow: () => setLoaderText(stage.querySelector('.video-loader-overlay'), "Conexão lenta, carregando o player..."),
            onFailed: () => renderPlayerLibsError(stage, () => mountNativePlayer(options))
        });
        return null;
    }

    const { containerId, streamUrl, sources, title, poster, audio = 'dubbed', subtitles = [], startTime = 0, onAllFailed = null, onNearEnd = null, getNextUp = null, aniskip = null, tvskip = null, noRecap = false, onProgress = null, resumeNotice = false } = options;
    const normalized = normalizeNativeSources({ sources, streamUrl });
    if (normalized.length === 0) {
        atomicPlayerReset();
        if (typeof onAllFailed === 'function') onAllFailed();
        return null;
    }

    const mediaCacheKey = getMediaSubtitleCacheKey(options.mediaContext);
    const initialSubtitles = Array.isArray(subtitles) ? subtitles.map(s => ({
        ...s,
        isNative: true,
        badge: '(Original da Fonte)'
    })) : [];

    // Inherit cached subtitles from previous server runs on the same title/episode
    if (mediaCacheKey && mediaSubtitlesCache.has(mediaCacheKey)) {
        const cachedList = mediaSubtitlesCache.get(mediaCacheKey) || [];
        const existingUrls = new Set(initialSubtitles.map(s => s.url || s.file));
        cachedList.forEach(cachedSub => {
            const u = cachedSub.url || cachedSub.file;
            if (u && !existingUrls.has(u)) {
                initialSubtitles.push(cachedSub);
                existingUrls.add(u);
            }
        });
    }
    if (mediaCacheKey && initialSubtitles.length) {
        mediaSubtitlesCache.set(mediaCacheKey, [...initialSubtitles]);
    }

    const session = {
        id: ++nativeSessionCounter,
        containerId,
        title,
        poster,
        audio,
        userSelectedAudio: false,
        subtitles: initialSubtitles,
        userToggledSubtitles: false,
        activeSubtitleUrl: null,
        onAllFailed,
        onNearEnd,
        nearEndFired: false,
        getNextUp,
        upNextCancelled: false,
        // { mal_id, episode } or a promise of it (looked up in the background for anime played from another host)
        aniskip: aniskip || null,
        tvskip: tvskip || null,
        noRecap: Boolean(noRecap),
        skipRequested: false,
        skipSegments: [],
        skipDismissed: new Set(),
        // Saves where the viewer is (see reportProgress); `startAt` is where this episode began
        onProgress,
        startAt: Number(startTime) || 0,
        resumeNotice: Boolean(resumeNotice) && Number(startTime) > 0,
        resumeNoticeShown: false,
        progressReady: !(Number(startTime) > 0),
        lastReportedAt: 0,
        sources: normalized,
        failed: new Set(),
        currentIndex: 0,
        autoMode: true,
        lockedQuality: null,
        mediaContext: options.mediaContext || null,
        provider: options.provider || null,
        serversList: options.servers || [],
        activeServerId: options.activeServerId || null,
        onSelectServer: options.onSelectServer || null,
        fenixSearched: false,
        art: null,
        hls: null,
        mountToken: 0
    };
    // A fixed quality chosen before is kept: start on a source that has it
    const prefs = getPlayerPrefs();
    let firstIndex = 0;
    if (typeof prefs.quality === 'number') {
        const primary = normalized[0];
        const primaryUnmeasured = primary && primary.alive !== false && !primary.quality;

        // Check if an alternative source explicitly satisfies the preferred quality
        const withExactQuality = normalized.findIndex(src => src.alive !== false && (
            (src.qualities && src.qualities.includes(prefs.quality)) || src.quality === prefs.quality
        ));

        if (withExactQuality >= 0) {
            firstIndex = withExactQuality;
            session.autoMode = false;
            session.lockedQuality = prefs.quality;
        } else if (primaryUnmeasured) {
            // The primary source chosen by backend has not been probed yet (e.g. direct Brazilian CDN MP4).
            // Give the primary source the first chance; actual resolution will be measured in loadedmetadata.
            firstIndex = 0;
            session.autoMode = false;
            session.lockedQuality = prefs.quality;
        } else {
            // None of the available sources match the preferred quality (e.g. user prefers 1080p, but only 480p exists).
            // Do NOT lock to 480p! Start in Auto mode at best available source, showing "Automático (480p)".
            session.autoMode = true;
            session.lockedQuality = null;

            const allQualities = [...new Set(
                normalized.filter(s => s.alive !== false).flatMap(s => s.qualities || (s.quality ? [s.quality] : []))
            )].sort((a, b) => b - a);

            if (allQualities.length > 0) {
                const bestQ = allQualities[0];
                const withQuality = normalized.findIndex(src => src.alive !== false && (
                    (src.qualities && src.qualities.includes(bestQ)) || src.quality === bestQ
                ));
                if (withQuality >= 0) firstIndex = withQuality;
            }
        }
    }
    const mounted = mountNativeSource(session, firstIndex, { startTime });
    fetchExternalSubtitles(session);
    return mounted;
}

/* ---------- Where the viewer is (resume) ---------- */

// Saved every this many seconds of playback, and on pause, episode change and when the page is hidden
const PROGRESS_EVERY_S = 10;

/**
 * Hands the current time to the page (`onProgress`). Nothing is reported before a resumed episode reached its saved
 * time, so a reopened episode never overwrites it with 0.
 */
function reportProgress(session, force = false) {
    if (!session || typeof session.onProgress !== 'function') return;
    const video = session.art && session.art.video;
    if (!video || !(video.duration > 0) || !Number.isFinite(video.duration)) return;
    const t = video.currentTime;
    if (!session.progressReady) {
        if (t >= session.startAt - 2) session.progressReady = true;
        else return;
    }
    if (!force && Math.abs(t - session.lastReportedAt) < PROGRESS_EVERY_S) return;
    session.lastReportedAt = t;
    const outro = session.skipSegments.find(seg => seg.type === 'outro');
    try {
        session.onProgress({ position: t, duration: video.duration, inEnding: Boolean(outro && t >= outro.start) || video.ended });
    } catch (e) {
        // Saving progress is optional
    }
}

if (typeof document !== 'undefined') {
    const flush = () => reportProgress(activeNativeSession, true);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);
    window.addEventListener('tvzinha:prefs', () => {
        if (activeNativeSession) {
            updatePlayerEndTime(activeNativeSession);
        }
    });
    window.addEventListener('resize', () => {
        if (activeNativeSession) {
            updatePlayerEndTime(activeNativeSession);
        }
    });
}

/** Formats seconds into "00:00" or "01:00:00" string matching Artplayer format. */
export function formatPlayerTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = Math.floor(total % 60);
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Toggles time display mode: on mobile portrait, between total duration and projected finish time; on PC/landscape, between elapsed and remaining (YouTube countdown mode). */
export function togglePlayerTimeDisplay(session) {
    if (!session || !session.art) return;
    const art = session.art;
    const timeEl = (art.controls && art.controls.time) || art.template?.$player?.querySelector('.art-control-time') || document.querySelector('.art-control-time');
    const isMobilePortrait = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 768px) and (orientation: portrait)').matches;

    if (isMobilePortrait) {
        const showEndTime = getPlayerPrefs().show_end_time !== false;
        const currentMode = session.timeDisplayMode || (typeof localStorage !== 'undefined' && localStorage.getItem('tvz-mobile-time-mode')) || (showEndTime ? 'end_time' : 'duration');
        const nextMode = currentMode === 'end_time' ? 'duration' : 'end_time';
        session.timeDisplayMode = nextMode;
        try {
            localStorage.setItem('tvz-mobile-time-mode', nextMode);
        } catch (_) {}

        const targetEl = timeEl?.querySelector('.tvz-time-target') || timeEl;
        if (targetEl) {
            targetEl.classList.add('tvz-time-fade');
            setTimeout(() => {
                updatePlayerEndTime(session);
                targetEl.classList.remove('tvz-time-fade');
            }, 120);
        } else {
            updatePlayerEndTime(session);
        }
    } else {
        const currentPcMode = session.pcTimeMode || (typeof localStorage !== 'undefined' && localStorage.getItem('tvz-pc-time-mode')) || 'elapsed';
        const nextPcMode = currentPcMode === 'remaining' ? 'elapsed' : 'remaining';
        session.pcTimeMode = nextPcMode;
        try {
            localStorage.setItem('tvz-pc-time-mode', nextPcMode);
        } catch (_) {}

        const curEl = timeEl?.querySelector('.tvz-time-current') || timeEl;
        if (curEl) {
            curEl.classList.add('tvz-time-fade');
            setTimeout(() => {
                updatePlayerEndTime(session);
                curEl.classList.remove('tvz-time-fade');
            }, 120);
        } else {
            updatePlayerEndTime(session);
        }
    }
}

/** Installs the interactive TVZ time control on Artplayer, replacing the default un-tappable control. */
export function installTvzTimeControl(session) {
    if (!session || !session.art) return;
    const art = session.art;
    try {
        if (art.controls && art.controls.time) {
            art.controls.remove('time');
        }
        art.controls.add({
            name: 'time',
            position: 'left',
            index: 30,
            html: '<div class="tvz-control-time-inner"></div>',
            mounted: () => {
                updatePlayerEndTime(session);
            },
            click: (e) => {
                if (e) {
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                }
                togglePlayerTimeDisplay(session);
            }
        });
        updatePlayerEndTime(session);
    } catch (err) {
        console.warn('[PlayerEngine] Erro ao instalar controle customizado de tempo:', err);
    }
}

/** Updates the projected finish time ("Termina às HH:mm") beside current / total duration. */
export function updatePlayerEndTime(session) {
    if (!session || !session.art) return;
    const art = session.art;
    const timeEl = (art.controls && art.controls.time) || art.template?.$player?.querySelector('.art-control-time') || document.querySelector('.art-control-time');
    if (!timeEl) return;

    let inner = timeEl.querySelector('.tvz-control-time-inner');
    if (!inner) {
        timeEl.innerHTML = '<div class="tvz-control-time-inner"></div>';
        inner = timeEl.querySelector('.tvz-control-time-inner');
    }

    const duration = art.duration;
    const current = art.currentTime;
    const curStr = formatPlayerTime(current);
    const durStr = Number.isFinite(duration) && duration > 0 ? formatPlayerTime(duration) : '--:--';

    let endTimeStr = '';
    if (Number.isFinite(duration) && duration > 0) {
        const remainingS = Math.max(0, duration - current);
        const endDate = new Date(Date.now() + remainingS * 1000);
        const hours = String(endDate.getHours()).padStart(2, '0');
        const mins = String(endDate.getMinutes()).padStart(2, '0');
        endTimeStr = `Termina às ${hours}:${mins}`;
    }

    const prefs = getPlayerPrefs();
    const isMobilePortrait = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 768px) and (orientation: portrait)').matches;
    const showEndTime = prefs.show_end_time !== false;
    const activeMode = session.timeDisplayMode || (showEndTime ? 'end_time' : 'duration');

    let curEl = inner.querySelector('.tvz-time-current');
    let sepEl = inner.querySelector('.tvz-time-sep');
    let targetEl = inner.querySelector('.tvz-time-target');
    let endEl = inner.querySelector('.tvz-time-end');

    if (isMobilePortrait) {
        // Mobile portrait: toggle between total duration and projected finish time (defaults to finish time)
        if (endEl) {
            endEl.remove();
            endEl = null;
        }
        if (!curEl || !sepEl || !targetEl) {
            inner.innerHTML = '<span class="tvz-time-current"></span><span class="tvz-time-sep"></span><span class="tvz-time-target"></span>';
            curEl = inner.querySelector('.tvz-time-current');
            sepEl = inner.querySelector('.tvz-time-sep');
            targetEl = inner.querySelector('.tvz-time-target');
        }
        const useEndTime = showEndTime && activeMode !== 'duration' && Boolean(endTimeStr);
        const sepStr = useEndTime ? ' • ' : ' / ';
        const targetStr = useEndTime ? endTimeStr : durStr;

        if (curEl.textContent !== curStr) curEl.textContent = curStr;
        if (sepEl.textContent !== sepStr) sepEl.textContent = sepStr;
        if (targetEl.textContent !== targetStr) targetEl.textContent = targetStr;
    } else {
        // Desktop / Landscape: duration + optional finish time, with toggleable elapsed / remaining countdown mode
        if (!curEl || !sepEl || !targetEl) {
            inner.innerHTML = '<span class="tvz-time-current"></span><span class="tvz-time-sep"> / </span><span class="tvz-time-target"></span>';
            curEl = inner.querySelector('.tvz-time-current');
            sepEl = inner.querySelector('.tvz-time-sep');
            targetEl = inner.querySelector('.tvz-time-target');
        }
        const pcMode = session.pcTimeMode || (typeof localStorage !== 'undefined' && localStorage.getItem('tvz-pc-time-mode')) || 'elapsed';
        let displayCurStr = curStr;
        if (pcMode === 'remaining' && Number.isFinite(duration) && duration > 0) {
            const remSeconds = Math.max(0, duration - current);
            displayCurStr = `-${formatPlayerTime(remSeconds)}`;
        }

        if (curEl.textContent !== displayCurStr) curEl.textContent = displayCurStr;
        if (sepEl.textContent !== ' / ') sepEl.textContent = ' / ';
        if (targetEl.textContent !== durStr) targetEl.textContent = durStr;

        if (showEndTime && endTimeStr) {
            const endLabel = ` • ${endTimeStr}`;
            if (!endEl) {
                endEl = document.createElement('span');
                endEl.className = 'tvz-time-end';
                inner.appendChild(endEl);
            }
            if (endEl.textContent !== endLabel) endEl.textContent = endLabel;
        } else if (endEl) {
            endEl.remove();
        }
    }
}

/** "Continuando de 12:34" with "Começar do início"; says nothing about the episode itself. */
function showResumeNotice(session) {
    const art = session.art;
    if (!art || !art.layers || session.resumeNoticeShown || !session.resumeNotice) return;
    session.resumeNoticeShown = true;
    try {
        art.layers.add({
            name: 'tvz-resume',
            html: `<div class="tvz-skip tvz-resume">
                <span class="tvz-resume-text"></span>
                <button type="button" class="tvz-skip-go tvz-resume-restart">Começar do início</button>
            </div>`,
            style: { position: 'absolute', left: '16px', pointerEvents: 'auto' },
            mounted: ($el) => {
                $el.classList.add('tvz-side-card');
                placeSideCards(art);
                $el.querySelector('.tvz-resume-text').textContent = `Continuando de ${formatClock(session.startAt)}`;
                $el.querySelector('.tvz-resume-restart').addEventListener('click', (e) => {
                    e.stopPropagation();
                    art.currentTime = 0;
                    if (art.layers['tvz-resume']) art.layers.remove('tvz-resume');
                });
                setTimeout(() => { try { if (art.layers && art.layers['tvz-resume']) art.layers.remove('tvz-resume'); } catch (e) { /* gone */ } }, 7000);
            }
        });
    } catch (e) {
        // Optional UI
    }
}

function isSessionLive(session, token) {
    return activeNativeSession === session && (token === undefined || session.mountToken === token);
}

function nextPlayableIndex(session, preferQuality = null) {
    const candidates = session.sources
        .map((src, idx) => ({ src, idx }))
        .filter(({ src, idx }) => !session.failed.has(idx) && src.alive);
    if (preferQuality) {
        const match = candidates.find(({ src }) => src.qualities.includes(preferQuality));
        if (match) return match.idx;
    }
    if (candidates.length) return candidates[0].idx;
    // Sources the server flagged as unreachable are only tried as a last resort
    const lastResort = session.sources.findIndex((src, idx) => !session.failed.has(idx));
    return lastResort;
}

function currentPlaybackTime(session) {
    try {
        const t = session.art ? session.art.currentTime : 0;
        return Number.isFinite(t) && t > 1 ? t : 0;
    } catch (e) {
        return 0;
    }
}

/**
 * Marks the current source as failed and mounts the next best one,
 * resuming from the current position.
 */
function failoverNativeSource(session, reason) {
    if (!isSessionLive(session)) return;
    const resumeAt = currentPlaybackTime(session) || session.resumeAt || 0;
    // The host's own address failed: the same source through our proxy first, from the same time
    const current = session.sources[session.currentIndex];
    if (session.viaDirect && current && !current.useProxy) {
        current.useProxy = true;
        // Other episodes and titles on this host skip the direct try for the rest of the visit
        directRefusedHosts.add(hostOf(current.directUrl));
        console.warn(`[PlayerEngine] Fonte ${session.currentIndex + 1} sem o proxy falhou (${reason}). Tentando pelo proxy.`);
        mountNativeSource(session, session.currentIndex, { startTime: resumeAt });
        return;
    }
    session.failed.add(session.currentIndex);
    (session.failReasons || (session.failReasons = {}))[session.currentIndex] = reason;

    // Check if we were in the middle of a manual cross-source quality switch attempt that has a rollback target
    if (session.qualityRollback) {
        const rb = session.qualityRollback;
        session.qualityRollback = null;
        if (session.qualityRollbackTimer) {
            clearTimeout(session.qualityRollbackTimer);
            session.qualityRollbackTimer = null;
        }
        const prevIdx = rb.previousSourceIndex;
        const prevTime = rb.previousPlaybackTime;
        const failedQuality = rb.targetQuality;
        const backQuality = session.sources[prevIdx]?.quality;
        if (backQuality) session.lockedQuality = backQuality;
        else session.autoMode = true;
        const msg = (backQuality && failedQuality && backQuality !== failedQuality)
            ? `A qualidade ${qualityText(failedQuality)} não respondeu. Retornando para ${qualityText(backQuality)}...`
            : `A nova fonte não respondeu. Retornando para a fonte anterior...`;
        showToast(msg, 4000);
        mountNativeSource(session, prevIdx, { startTime: prevTime });
        return;
    }

    const nextIdx = nextPlayableIndex(session, session.autoMode ? null : session.lockedQuality);
    if (nextIdx < 0) {
        console.warn("[PlayerEngine] Todas as fontes diretas falharam.", reason || '');
        const onFailedCb = session.onAllFailed;
        atomicPlayerReset();
        if (typeof onFailedCb === 'function') onFailedCb();
        return;
    }
    console.warn(`[PlayerEngine] Fonte ${session.currentIndex + 1} falhou (${reason}). Alternando para fonte ${nextIdx + 1}.`);
    session.statusNote = 'Fonte anterior não respondeu.';
    // The better source the viewer asked for did not start: say so, instead of silently going back
    if (session.currentIndex === session.slowStartIndex) {
        const back = session.sources[nextIdx]?.quality;
        const currentQ = session.sources[session.currentIndex]?.quality;
        const msg = (back && currentQ && back !== currentQ)
            ? `A fonte em ${qualityText(currentQ)} não respondeu. Voltando para ${qualityText(back)}.`
            : `A fonte testada não respondeu. Retornando para a fonte anterior.`;
        showToast(msg, 5000);
        session.slowStartIndex = null;
    }
    mountNativeSource(session, nextIdx, { startTime: resumeAt });
}

const STATE_PLAY_SVG = '<svg width="56" height="56" viewBox="0 0 24 24" fill="#ffffff" style="filter: drop-shadow(0 2px 10px rgba(0,0,0,0.85));"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
const STATE_PAUSE_SVG = '<svg width="56" height="56" viewBox="0 0 24 24" fill="#ffffff" style="filter: drop-shadow(0 2px 10px rgba(0,0,0,0.85));"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>';

export function getActivePlayerCard(art) {
    if (art && art.template && art.template.$player) {
        const direct = art.template.$player.closest('.player-page-card');
        if (direct) return direct;
    }
    const seriesView = document.getElementById('series-player-view');
    if (seriesView && !seriesView.classList.contains('hidden')) {
        const card = seriesView.querySelector('.player-page-card');
        if (card) return card;
    }
    const movieView = document.getElementById('movie-player-view');
    if (movieView && !movieView.classList.contains('hidden')) {
        const card = movieView.querySelector('.player-page-card');
        if (card) return card;
    }
    return document.querySelector('.player-page-card');
}

export function updateCenterStateIcon(art) {
    if (!art || !art.template || !art.template.$player) return;
    const stateEl = art.template.$player.querySelector('.art-state');
    if (!stateEl) return;
    const card = getActivePlayerCard(art);
    const playerEl = art.template.$player;
    const isPlayerLoading = Boolean(
        (card && card.classList.contains('is-loading')) ||
        (art.loading && art.loading.show) ||
        playerEl.classList.contains('art-loading-show') ||
        playerEl.classList.contains('is-buffering') ||
        playerEl.classList.contains('is-loading') ||
        (art.video && art.video.readyState < 3 && !art.video.paused)
    );
    if (isPlayerLoading) {
        stateEl.style.setProperty('display', 'none', 'important');
        stateEl.style.setProperty('opacity', '0', 'important');
        stateEl.style.setProperty('pointer-events', 'none', 'important');
        stateEl.style.setProperty('visibility', 'hidden', 'important');
        return;
    }
    stateEl.style.removeProperty('display');
    stateEl.style.removeProperty('opacity');
    stateEl.style.removeProperty('pointer-events');
    stateEl.style.removeProperty('visibility');
    const iconWrap = stateEl.querySelector('.art-icon-state') || stateEl;
    const isPaused = Boolean(art.video && art.video.paused);
    iconWrap.innerHTML = isPaused ? STATE_PLAY_SVG : STATE_PAUSE_SVG;
    stateEl.setAttribute('aria-label', isPaused ? 'Reproduzir' : 'Pausar');
    stateEl.setAttribute('title', isPaused ? 'Reproduzir' : 'Pausar');
}

/**
 * Mounts one source of a session. Recreates Artplayer/Hls but keeps the session state.
 */
function mountNativeSource(session, index, { startTime = 0 } = {}) {
    atomicPlayerReset();
    stopUpNextCountdown(session);
    activeNativeSession = session;
    session.currentIndex = index;
    session.mountToken += 1;
    session.resumeAt = startTime;
    session.hls = null;
    session.art = null;
    const token = session.mountToken;
    const source = session.sources[index];

    const container = document.getElementById(session.containerId);
    if (!container) return null;

    // Strict Modal Visibility Check: Abort instantly if user closed the modal before resolution completed
    if (session.containerId === "movie-artplayer-container") {
        const moviePlayer = document.getElementById("movie-player-view");
        if (!moviePlayer || moviePlayer.classList.contains("hidden")) {
            console.warn("[PlayerEngine] Aborting mountNativePlayer: movie player view is closed/hidden.");
            activeNativeSession = null;
            return null;
        }
    } else if (session.containerId === "series-artplayer-container") {
        const seriesView = document.getElementById("series-player-view");
        if (!seriesView || seriesView.classList.contains("hidden")) {
            console.warn("[PlayerEngine] Aborting mountNativePlayer: series player view is closed/hidden.");
            activeNativeSession = null;
            return null;
        }
    }

    container.innerHTML = "";
    container.classList.remove("hidden");

    const isHls = isHlsSource(source);
    // The host's own address when the browser may fetch it (no proxy call per segment); the proxy is the fallback
    const viaDirect = Boolean(source.directUrl) && !source.useProxy && !directRefusedHosts.has(hostOf(source.directUrl));
    session.viaDirect = viaDirect;
    let hasStarted = false;
    let controlsHideTimer = null;
    const mountedAt = Date.now();

    function markStreamSuccess() {
        if (hasStarted || !isSessionLive(session, token)) return;
        hasStarted = true;
        if (window.cascadeTimer) {
            clearInterval(window.cascadeTimer);
            window.cascadeTimer = null;
        }
        if (session.qualityRollbackTimer) {
            clearTimeout(session.qualityRollbackTimer);
            session.qualityRollbackTimer = null;
        }
        if (session.qualityRollback) {
            if (session.qualityRollback.targetQuality) {
                session.lockedQuality = session.qualityRollback.targetQuality;
                session.autoMode = false;
                setPlayerPref('quality', session.lockedQuality);
            }
            session.qualityRollback = null;
        }
        session.statusNote = '';
        setSourceStatus(session, '');
        setPlaybackActiveState(true);
        refreshQualityMenu(session);
    }

    /**
     * Some hosts ship an empty first segment, so buffered data starts seconds after
     * the playhead and the video never starts. Jump to the first buffered range.
     */
    function jumpStartGap() {
        const video = session.art && session.art.video;
        if (hasStarted || !video || !video.buffered || !video.buffered.length) return;
        const t = video.currentTime;
        for (let i = 0; i < video.buffered.length; i++) {
            if (video.buffered.start(i) <= t + 0.1 && video.buffered.end(i) > t) return;
        }
        for (let i = 0; i < video.buffered.length; i++) {
            const start = video.buffered.start(i);
            if (start > t && start - t <= NATIVE_START_GAP_MAX_S) {
                console.info(`[PlayerEngine] Pulando ${(start - t).toFixed(1)}s sem mídia no início da fonte ${index + 1}.`);
                video.currentTime = start + 0.05;
                return;
            }
        }
    }

    function bufferedAhead() {
        const video = session.art && session.art.video;
        if (!video || !video.buffered || !video.buffered.length) return 0;
        return Math.max(0, video.buffered.end(video.buffered.length - 1) - video.currentTime);
    }

    // Data arriving from this source: playlists, fragment bytes (hls.js updates the loading fragment's byte count
    // during the download) and media progress events (MP4, Safari's own HLS)
    let lastDataAt = 0;
    let loadingFrag = null;
    let loadingBytes = 0;
    // Fragment bytes already received from this source (HLS), and when the first one arrived: the source's speed
    let doneBytes = 0;
    let fragsLoaded = 0;
    let firstByteAt = 0;
    let slowNoted = false;
    let verdictLogged = false;
    const markData = () => {
        if (isSessionLive(session, token)) lastDataAt = Date.now();
    };

    // Start monitor: fail over when the source is stuck (data buffered, no playback) or over its budget, unless
    // its data is still arriving (slow connection); the last remaining source is allowed to be slow.
    const budget = isHls ? NATIVE_START_BUDGET_HLS_MS : NATIVE_START_BUDGET_MP4_MS;
    let stuckSince = 0;
    window.cascadeTimer = setInterval(() => {
        if (hasStarted || !isSessionLive(session, token)) {
            clearInterval(window.cascadeTimer);
            return;
        }
        jumpStartGap();
        const now = Date.now();
        const elapsed = now - mountedAt;
        const hasAlternative = session.sources.some((src, idx) => idx !== session.currentIndex && !session.failed.has(idx));
        const limit = !hasAlternative ? NATIVE_START_BUDGET_LAST_SOURCE_MS
            : session.slowStartIndex === index ? QUALITY_SEARCH_START_BUDGET_MS : budget;

        stuckSince = bufferedAhead() >= NATIVE_STUCK_BUFFER_S ? (stuckSince || now) : 0;
        const stuck = stuckSince && now - stuckSince >= NATIVE_STUCK_GRACE_MS;

        const fragBytes = loadingFrag && loadingFrag.stats ? loadingFrag.stats.loaded : 0;
        if (fragBytes > loadingBytes) {
            loadingBytes = fragBytes;
            lastDataAt = now;
            if (!firstByteAt) firstByteAt = now;
        }
        const cap = Math.max(limit, hasAlternative ? NATIVE_SLOW_START_CAP_MS : NATIVE_SLOW_START_LAST_CAP_MS);
        // Whole segments arrived but nothing can play (e.g. the audio track never loads): broken, not slow
        const loadedButUnplayable = fragsLoaded >= 2 && bufferedAhead() === 0;
        const flowing = elapsed >= limit && lastDataAt > 0 && now - lastDataAt < NATIVE_START_DATA_IDLE_MS && elapsed < cap
            && !loadedButUnplayable;
        let slowButAlive = false;
        if (flowing) {
            // Whose slowness is it? Only a source about as fast as the viewer's connection is worth waiting for
            const viewer = viewerBandwidth();
            const seconds = firstByteAt ? (now - firstByteAt) / 1000 : 0;
            const sourceRate = seconds >= 2 ? (doneBytes + loadingBytes) / seconds : 0;
            if (!viewer) slowButAlive = true;
            else if (sourceRate) slowButAlive = sourceRate >= viewer * NATIVE_SLOW_HOST_RATIO;
            else slowButAlive = viewer < SLOW_CONNECTION_BPS;
            if (!verdictLogged) {
                verdictLogged = true;
                console.info(`[PlayerEngine] Fonte ${index + 1} após ${Math.round(elapsed / 1000)}s: fonte ${Math.round(sourceRate / 1024)} KB/s, conexão ${Math.round(viewer / 1024)} KB/s (0 = desconhecida). ${slowButAlive ? 'Conexão lenta: aguardando.' : 'Servidor lento: próxima fonte.'}`);
            }
            // The last source has nowhere to go: it keeps waiting while data arrives either way
            if (!hasAlternative) slowButAlive = true;
        }
        if (slowButAlive && !slowNoted) {
            slowNoted = true;
            setSourceStatus(session, 'Conexão lenta, carregando a fonte...');
        }

        if ((stuck && hasAlternative) || (elapsed >= limit && !slowButAlive)) {
            clearInterval(window.cascadeTimer);
            console.warn(`[PlayerEngine] Fonte ${index + 1} sem reprodução após ${Math.round(elapsed / 1000)}s (${stuck ? 'travada' : 'tempo esgotado'}).`);
            failoverNativeSource(session, stuck ? 'stuck' : 'timeout');
        }
    }, 1000);

    const subtitles = session.subtitles;
    const chosenSubtitle = chosenSubtitleIndex(session);
    if (chosenSubtitle >= 0 && subtitles[chosenSubtitle]) {
        session.activeSubtitleUrl = subtitles[chosenSubtitle].url || subtitles[chosenSubtitle].file;
    }
    const defaultSubtitle = subtitles[chosenSubtitle >= 0 ? chosenSubtitle : 0];
    // Taller rows and a wider main panel for the YouTube-like settings (Artplayer sizes panels from these constants)
    window.Artplayer.SETTING_ITEM_HEIGHT = 40;
    window.Artplayer.SETTING_WIDTH = 290;
    // Statics are read when the instance is created: arrows skip 10 s and the mobile double tap is ours
    window.Artplayer.SEEK_STEP = NATIVE_SEEK_STEP_S;
    window.Artplayer.MOBILE_DBCLICK_PLAY = false;

    try {
        const art = new window.Artplayer({
            container: `#${session.containerId}`,
            url: viaDirect ? source.directUrl : source.url,
            type: isHls ? 'm3u8' : 'mp4',
            title: session.title || 'Tvzinha Cinema',
            poster: session.poster || '',
            volume: getPlayerPrefs().volume,
            autoplay: true,
            autoMini: true,
            autoOrientation: false,
            theme: '#e2b755',
            lang: 'pt-br',
            i18n: NATIVE_I18N,
            fullscreen: true,
            fullscreenWeb: false,
            pip: true,
            setting: true,
            flip: false,
            playbackRate: true,
            aspectRatio: false,
            playsInline: true,
            hotkey: true,
            airplay: true,
            controls: [
                {
                    name: 'tvz-seek-backward',
                    position: 'left',
                    index: 12,
                    html: `<i class="art-icon art-control-seek-backward" role="button" aria-label="Voltar 10 segundos" title="Voltar 10s">${NATIVE_ICONS.backward10}</i>`,
                    click: () => {
                        if (session.art && session.art.video) {
                            session.art.seek = Math.max(0, session.art.currentTime - 10);
                        }
                    }
                },
                {
                    name: 'tvz-seek-forward',
                    position: 'left',
                    index: 14,
                    html: `<i class="art-icon art-control-seek-forward" role="button" aria-label="Avançar 10 segundos" title="Avançar 10s">${NATIVE_ICONS.forward10}</i>`,
                    click: () => {
                        if (session.art && session.art.video) {
                            session.art.seek = Math.min(session.art.duration || Infinity, session.art.currentTime + 10);
                        }
                    }
                },
                ...(session.mediaContext && session.mediaContext.type !== 'movie' ? [{
                    name: 'tvz-episodes-btn',
                    position: 'right',
                    index: 10,
                    html: `<i class="art-icon art-control-episodes-btn" role="button" aria-label="Lista de Episódios" title="Episódios">${NATIVE_ICONS.episodes}</i>`,
                    click: () => {
                        window.dispatchEvent(new CustomEvent('tvzinha:toggleSeriesDrawer'));
                    }
                }] : []),
                {
                    name: 'tvz-subtitles-btn',
                    position: 'right',
                    index: 20,
                    html: `<i class="art-icon art-control-subtitle-btn" role="button" aria-label="Legendas (C)" title="Legendas (C)">${NATIVE_ICONS.subtitle}</i>`,
                    click: () => {
                        toggleSubtitlesFlyout(session);
                    }
                }
            ],
            subtitle: subtitles.length > 0 && chosenSubtitle >= 0 ? {
                url: defaultSubtitle.url || defaultSubtitle.file,
                type: 'vtt',
                escape: false,
                style: {
                    color: '#ffffff',
                    fontSize: '26px',
                    textShadow: '0 2px 4px rgba(0,0,0,0.9)',
                    fontWeight: '600'
                },
                encoding: 'utf-8',
            } : {},
            customType: {
                m3u8: function (video, url, artInstance) {
                    if (window.Hls && window.Hls.isSupported()) {
                        if (window.hlsInstance) {
                            window.hlsInstance.destroy();
                        }
                        const hls = new window.Hls({
                            enableWorker: true,
                            backBufferLength: 60,
                            maxBufferLength: 30,
                            maxMaxBufferLength: 60,
                            abrEwmaDefaultEstimate: 50000000
                        });
                        hls.loadSource(url);
                        hls.attachMedia(video);
                        window.hlsInstance = hls;
                        session.hls = hls;

                        hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
                            if (!isSessionLive(session, token)) return;
                            autoSelectPortugueseAudio(session);
                            applyLockedLevel(session);
                            refreshQualityMenu(session);
                            refreshAudioMenu(session);
                        });

                        hls.on(window.Hls.Events.FRAG_BUFFERED, () => {
                            markData();
                            if (isSessionLive(session, token)) jumpStartGap();
                        });

                        // What the start monitor reads to tell a slow source from a dead one
                        hls.on(window.Hls.Events.FRAG_LOADING, (event, data) => {
                            loadingFrag = data && data.frag ? data.frag : null;
                            loadingBytes = 0;
                        });
                        hls.on(window.Hls.Events.FRAG_LOADED, (event, data) => {
                            const loaded = data && data.frag && data.frag.stats ? data.frag.stats.loaded : 0;
                            if (loaded && !firstByteAt) firstByteAt = Date.now();
                            doneBytes += loaded;
                            fragsLoaded += 1;
                            loadingFrag = null;
                            loadingBytes = 0;
                            markData();
                        });
                        [window.Hls.Events.MANIFEST_LOADED, window.Hls.Events.LEVEL_LOADED]
                            .forEach(name => hls.on(name, markData));

                        hls.on(window.Hls.Events.LEVEL_SWITCHED, (event, data) => {
                            if (data && typeof data.level === 'number') {
                                session.activeHlsLevel = data.level;
                            }
                            if (isSessionLive(session, token)) updateQualityIndicators(session);
                        });

                        hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, () => {
                            if (isSessionLive(session, token)) {
                                autoSelectPortugueseAudio(session);
                                refreshAudioMenu(session);
                            }
                        });

                        hls.on(window.Hls.Events.ERROR, (event, data) => {
                            if (!isSessionLive(session, token)) return;
                            // On the host's own address a network error (a CORS refusal, or a 403 asking for the
                            // host's Referer, often on a separate audio track) means the proxy is needed: switch at
                            // the first one instead of waiting ~10 s for hls.js to retry it
                            if (viaDirect && data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
                                failoverNativeSource(session, data.details);
                                return;
                            }
                            if (!data.fatal) return;
                            switch (data.type) {
                                case window.Hls.ErrorTypes.NETWORK_ERROR:
                                    // Manifest errors mean the source is unusable; fragment errors get one retry.
                                    // An audio track that cannot load never plays even after the video said it could
                                    // start (seen on a 1080p source whose audio host refuses the proxy): next source
                                    if (data.details && ((/manifest|level/i.test(data.details) && !hasStarted) || /audioTrack/i.test(data.details))) {
                                        failoverNativeSource(session, data.details);
                                    } else {
                                        hls.startLoad();
                                    }
                                    break;
                                case window.Hls.ErrorTypes.MEDIA_ERROR:
                                    hls.recoverMediaError();
                                    break;
                                default:
                                    failoverNativeSource(session, data.details || 'hls');
                                    break;
                            }
                        });
                    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                        video.src = url;
                    }
                }
            }
        });

        session.art = art;
        window.artInstance = art;
        setupMobileOrientationLock(art);
        installHorizontalVolume(art);
        installDoubleTapSeek(art);
        installNoSwipeSeek(art);
        installTvzTimeControl(session);
        refreshSubtitleMenu(session);
        updateSubtitlesControlActiveState(session);
        const total = session.sources.length;
        setSourceStatus(session, [session.statusNote, total > 1 ? `Conectando à fonte ${index + 1} de ${total}...` : 'Conectando...'].filter(Boolean).join(' '));

        art.on('ready', () => {
            if (!isSessionLive(session, token)) return;
            if (art.video) {
                art.video.setAttribute('playsinline', 'true');
                art.video.setAttribute('webkit-playsinline', 'true');
            }
            if (startTime > 0) {
                art.currentTime = startTime;
            }

            refreshQualityMenu(session);
            refreshAudioMenu(session);
            refreshSubtitleMenu(session);
            installFitSetting(art);
            installCastSetting(session);
            installSubtitleControl(session);
            installSubtitleSanitizer(art);
            installTvzTimeControl(session);
            routeFullscreenToStage(art);
            applyPlaybackPrefs(art);
            // The controls area changes height (window, fullscreen, phone): keep the side cards right above it
            placeSideCards(art);
            ['resize', 'fullscreen', 'control'].forEach(name => art.on(name, () => requestAnimationFrame(() => placeSideCards(art))));

            createSettingsFlyout(session);

            // Reliable auto-hide controls: hides controls on inactivity or when mouse leaves window
            controlsHideTimer = null;
            const scheduleControlsHide = (delayMs = 4000) => {
                if (controlsHideTimer) clearTimeout(controlsHideTimer);
                controlsHideTimer = null;
                if (!art.video || art.video.paused) return;
                if (session.settingsFlyoutPanel?.classList.contains('is-open') ||
                    session.subtitlesFlyoutPanel?.classList.contains('is-open') ||
                    document.getElementById('movie-servers-flyout-panel')?.classList.contains('is-open') ||
                    document.getElementById('series-servers-flyout-panel')?.classList.contains('is-open') ||
                    !document.getElementById('series-player-drawer')?.classList.contains('hidden')) return;

                controlsHideTimer = setTimeout(() => {
                    if (!art.video || art.video.paused) return;
                    if (session.settingsFlyoutPanel?.classList.contains('is-open') ||
                        session.subtitlesFlyoutPanel?.classList.contains('is-open') ||
                        document.getElementById('movie-servers-flyout-panel')?.classList.contains('is-open') ||
                        document.getElementById('series-servers-flyout-panel')?.classList.contains('is-open') ||
                        !document.getElementById('series-player-drawer')?.classList.contains('hidden')) return;

                    art.controls.show = false;
                    art.hover = false;
                    if (art.template?.$player) {
                        art.template.$player.classList.remove('art-hover', 'art-control-show');
                    }
                    if (document.activeElement && art.template.$player?.contains(document.activeElement)) {
                        document.activeElement.blur();
                    }
                }, delayMs);
            };

            // Canvas Click Handler: YouTube mobile style play/pause & HUD toggle
            if (art.template && art.template.$player) {
                const player = art.template.$player;

                const showMobileControls = () => {
                    player.classList.remove('art-clean-pause');
                    player.classList.add('art-control-show', 'art-hover');
                    const card = getActivePlayerCard(art);
                    if (card) card.classList.add('is-ui-visible');
                    art.controls.show = true;
                    updateCenterStateIcon(art);
                    if (!art.video || !art.video.paused) {
                        scheduleControlsHide(4000);
                    }
                };

                const hideMobileControls = (cleanPause = false) => {
                    art.controls.show = false;
                    player.classList.remove('art-hover', 'art-control-show');
                    const card = getActivePlayerCard(art);
                    if (card) card.classList.remove('is-ui-visible');
                    if (cleanPause) {
                        player.classList.add('art-clean-pause');
                    } else {
                        player.classList.remove('art-clean-pause');
                    }
                    updateCenterStateIcon(art);
                };

                const handleCanvasClick = (e) => {
                    if (e.button !== 0) return;

                    // A) Interactive player buttons, flyouts, drawers, or top/bottom bars:
                    // NEVER intercept their clicks!
                    if (e.target && e.target.closest && e.target.closest(
                        '.tvz-settings-panel, .tvz-subtitles-panel, .tvz-servers-panel, .series-player-drawer, ' +
                        '.tvz-settings-backdrop, .tvz-subtitles-backdrop, .tvz-servers-backdrop, ' +
                        '.art-controls, .art-bottom, .art-top, .movie-player-top-bar, .series-player-top-bar, ' +
                        '.tvz-side-card, .art-control, button, a, select, input'
                    )) {
                        return;
                    }

                    // B) If any flyout/drawer is open, clicking empty canvas closes it
                    if (session.settingsFlyoutPanel?.classList.contains('is-open') ||
                        session.subtitlesFlyoutPanel?.classList.contains('is-open') ||
                        document.getElementById('movie-servers-flyout-panel')?.classList.contains('is-open') ||
                        document.getElementById('series-servers-flyout-panel')?.classList.contains('is-open') ||
                        !document.getElementById('series-player-drawer')?.classList.contains('hidden')) {
                        window.dispatchEvent(new CustomEvent('tvzinha:closeFlyouts'));
                        e.preventDefault();
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        return;
                    }

                    // Intercept and stop propagation so Artplayer's internal bubble proxy on $video does not conflict
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();

                    const isPaused = Boolean(art.video && art.video.paused);
                    const isMobile = player.classList.contains('art-mobile') || window.innerWidth <= 768;

                    // PC / Desktop: clicking the video canvas or center toggles play/pause (standard desktop player behavior)
                    if (!isMobile) {
                        if (isPaused) {
                            art.play();
                            scheduleControlsHide(3000);
                        } else {
                            clearTimeout(controlsHideTimer);
                            controlsHideTimer = null;
                            art.pause();
                        }
                        updateCenterStateIcon(art);
                        return;
                    }

                    // Mobile YouTube-style interaction:
                    const box = player.getBoundingClientRect();
                    const clickX = Number.isFinite(e.clientX) ? e.clientX : (box.left + box.width / 2);
                    const clickY = Number.isFinite(e.clientY) ? e.clientY : (box.top + box.height / 2);
                    const x = clickX - box.left;
                    const y = clickY - box.top;
                    const zoneX = x / (box.width || 1);
                    const zoneY = y / (box.height || 1);
                    const isCenterArea = (zoneX >= 0.30 && zoneX <= 0.70 && zoneY >= 0.18 && zoneY <= 0.82);
                    const isStateIcon = Boolean(e.target && e.target.closest && e.target.closest('.art-state'));
                    const isSideZone = (zoneX <= DOUBLE_TAP_SIDE_ZONE || zoneX >= 1 - DOUBLE_TAP_SIDE_ZONE);

                    // 1. Lateral double tap to seek check (+/- 10s)
                    if (typeof art._tvzHandleTapSeek === 'function' && clickX && clickY) {
                        const isDoubleSeek = art._tvzHandleTapSeek(clickX, clickY, e.target);
                        if (isDoubleSeek) {
                            return;
                        }
                    }

                    const controlsShowing = Boolean(art.controls && art.controls.show && player.classList.contains('art-control-show'));
                    const isCleanPause = player.classList.contains('art-clean-pause');

                    // 2. Video is PAUSED:
                    if (isPaused) {
                        if (typeof art._tvzCancelPendingTap === 'function') art._tvzCancelPendingTap();
                        if (isStateIcon || isCenterArea) {
                            // Tap in middle: UNPAUSE & PLAY
                            art.play();
                            showMobileControls();
                            scheduleControlsHide(3500);
                        } else if (!isCleanPause && controlsShowing) {
                            // Tap outside middle while controls showing: HIDE all controls for clean screenshot
                            hideMobileControls(true);
                        } else {
                            // Tap outside middle while clean-paused: RESTORE controls
                            showMobileControls();
                            clearTimeout(controlsHideTimer);
                            controlsHideTimer = null;
                        }
                        return;
                    }

                    // 3. Video is PLAYING and controls ARE showing:
                    if (controlsShowing) {
                        if (typeof art._tvzCancelPendingTap === 'function') art._tvzCancelPendingTap();
                        if (isStateIcon || isCenterArea) {
                            // Tap center pause button: PAUSE video
                            clearTimeout(controlsHideTimer);
                            controlsHideTimer = null;
                            art.pause();
                        } else {
                            // Tap outside center: HIDE controls immediately
                            hideMobileControls(false);
                        }
                        return;
                    }

                    // 4. Video is PLAYING and controls are HIDDEN:
                    // Single tap shows controls (does NOT pause on the first tap!)
                    if (isSideZone) {
                        if (typeof art._tvzCancelPendingTap === 'function') art._tvzCancelPendingTap();
                        const timer = setTimeout(() => {
                            showMobileControls();
                        }, 220);
                        art._tvzCancelPendingTap = () => clearTimeout(timer);
                    } else {
                        showMobileControls();
                    }
                };

                player.addEventListener('click', handleCanvasClick, { capture: true });

                art.on('destroy', () => {
                    player.removeEventListener('click', handleCanvasClick, { capture: true });
                });

                art.on('play', () => {
                    art.template?.$player?.classList.remove('art-clean-pause', 'art-is-paused');
                    updateCenterStateIcon(art);
                });
                art.on('video:play', () => {
                    art.template?.$player?.classList.remove('art-clean-pause', 'art-is-paused');
                    updateCenterStateIcon(art);
                });
                art.on('control', (visible) => {
                    const card = getActivePlayerCard(art);
                    if (card) {
                        card.classList.toggle('is-ui-visible', Boolean(visible));
                    }
                    if (art.template && art.template.$player) {
                        art.template.$player.classList.toggle('art-control-show', Boolean(visible));
                        if (!visible) {
                            art.template.$player.classList.remove('art-hover');
                        }
                    }
                    updateCenterStateIcon(art);
                });
            }

            art.template.$player?.addEventListener('mousemove', () => {
                if (!art.template?.$player?.classList.contains('art-mobile')) scheduleControlsHide(2800);
            });
            art.template.$player?.addEventListener('mouseleave', () => {
                if (!art.template?.$player?.classList.contains('art-mobile')) scheduleControlsHide(1000);
            });
            document.documentElement.addEventListener('mouseleave', () => {
                if (!art.template?.$player?.classList.contains('art-mobile')) scheduleControlsHide(400);
            });
            window.addEventListener('blur', () => {
                if (!art.template?.$player?.classList.contains('art-mobile')) scheduleControlsHide(400);
            });

            const onCloseAllFlyouts = () => {
                if (session.settingsFlyoutPanel) toggleSettingsFlyout(session, false);
                if (session.subtitlesFlyoutPanel) toggleSubtitlesFlyout(session, false);
            };
            window.addEventListener('tvzinha:closeFlyouts', onCloseAllFlyouts);
            art.on('destroy', () => {
                if (controlsHideTimer) {
                    clearTimeout(controlsHideTimer);
                    controlsHideTimer = null;
                }
                window.removeEventListener('tvzinha:closeFlyouts', onCloseAllFlyouts);
            });

            const initialCard = getActivePlayerCard(art);
            if (initialCard) {
                initialCard.classList.add('is-ui-visible');
            }
            updateCenterStateIcon(art);

            const playPromise = art.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(err => {
                    if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
                        console.log("[PlayerEngine] Autoplay travado pela política móvel. Vídeo pronto para toque.");
                        markStreamSuccess();
                    }
                });
            }
        });

        art.on('video:progress', () => {
            // A data signal only when the browser itself downloads (MP4, Safari's HLS): with hls.js the element keeps
            // firing it while nothing arrives, and the fragment counters above are the signal
            if (!session.hls) markData();
            if (isSessionLive(session, token)) jumpStartGap();
        });

        art.on('video:loadedmetadata', () => {
            if (!isSessionLive(session, token)) return;
            const video = art.video;
            if (video && video.videoWidth && video.videoHeight) {
                const isEpisode = session.mediaContext && session.mediaContext.type !== 'movie';
                if (isEpisode && (video.videoWidth < video.videoHeight || (video.duration > 0 && video.duration < 300))) {
                    console.warn(`[PlayerEngine] Fonte descartada por proporção vertical ou duração anômala: ${video.videoWidth}x${video.videoHeight}, ${video.duration}s`);
                    failoverNativeSource(session, 'invalid-dimensions');
                    return;
                }
            }
            measureCurrentQuality(session);
            requestSkipSegments(session);
            // A source switch builds a new progress bar: draw the known ranges again
            renderSkipRanges(session);
        });

        const syncPauseUi = (paused) => {
            const card = getActivePlayerCard(art);
            if (card) {
                card.classList.toggle('is-paused', Boolean(paused));
            }
            if (art.template && art.template.$player) {
                art.template.$player.classList.toggle('art-is-paused', Boolean(paused));
                if (!paused) {
                    art.template.$player.classList.remove('art-clean-pause', 'art-hover');
                }
            }
            if (paused) {
                if (controlsHideTimer) {
                    clearTimeout(controlsHideTimer);
                    controlsHideTimer = null;
                }
                art.controls.show = true;
                if (art.template?.$player) {
                    art.template.$player.classList.add('art-control-show');
                }
                if (card) {
                    card.classList.add('is-ui-visible');
                }
            }
            updateCenterStateIcon(art);
        };

        art.on('loading', (show) => {
            if (art.template?.$player) {
                art.template.$player.classList.toggle('art-loading-show', Boolean(show));
            }
            updateCenterStateIcon(art);
        });

        art.on('video:waiting', () => {
            art.template?.$player?.classList.add('art-loading-show');
            updateCenterStateIcon(art);
        });

        art.on('video:canplay', () => {
            markStreamSuccess();
            art.template?.$player?.classList.remove('art-loading-show');
            updateCenterStateIcon(art);
        });

        art.on('video:playing', () => {
            markStreamSuccess();
            art.template?.$player?.classList.remove('art-loading-show');
            syncPauseUi(false);
            if (isSessionLive(session, token)) {
                if (session.qualityRollback && session.currentIndex !== session.qualityRollback.previousSourceIndex) {
                    const targetQ = session.qualityRollback.targetQuality;
                    session.lockedQuality = targetQ;
                    session.autoMode = false;
                    setPlayerPref('quality', targetQ);
                    session.qualityRollback = null;
                }
                showResumeNotice(session);
                if (session.autoMode && !session.qualitySearchDone && (activeQuality(session) || 0) < 720 && qualitySearchCandidates(session).length) {
                    setTimeout(() => {
                        if (isSessionLive(session, token) && (activeQuality(session) || 0) < 720) {
                            searchBetterQuality(session, false);
                        }
                    }, 1500);
                }
            }
        });

        art.on('video:pause', () => {
            syncPauseUi(true);
            setPlaybackActiveState(false);
            if (isSessionLive(session, token)) reportProgress(session, true);
        });

        art.on('play', () => syncPauseUi(false));
        art.on('pause', () => syncPauseUi(true));

        art.on('video:timeupdate', () => {
            if (!isSessionLive(session, token)) return;
            reportProgress(session);
            updatePlayerEndTime(session);
            // Some streams only report their length after a while: the lookup waits for it
            requestSkipSegments(session);
            handleEndApproach(session);
            updateSkipButton(session);
        });

        art.on('video:loadedmetadata', () => {
            if (isSessionLive(session, token)) updatePlayerEndTime(session);
        });

        art.on('video:durationchange', () => {
            if (isSessionLive(session, token)) updatePlayerEndTime(session);
        });

        art.on('video:ended', () => {
            if (!isSessionLive(session, token)) return;
            const video = session.art && session.art.video;
            if (!video || !Number.isFinite(video.duration) || video.duration < 300) {
                console.warn("[PlayerEngine] video:ended ignorado em vídeo curto ou duração inválida:", video?.duration);
                return;
            }
            if (video.currentTime < video.duration - 5) {
                console.warn("[PlayerEngine] video:ended ignorado: currentTime longe do fim:", video.currentTime, video.duration);
                return;
            }
            if (session.qualityRollback) {
                console.warn("[PlayerEngine] video:ended ignorado durante teste de qualidade.");
                return;
            }
            if (session.upNextCancelled) return;
            const next = typeof session.getNextUp === 'function' ? session.getNextUp() : null;
            if (next) playNextUp(session, next);
        });

        art.on('error', (err) => {
            if (!isSessionLive(session, token)) return;
            console.warn("[PlayerEngine] Artplayer erro no stream:", err);
            // Artplayer retries the same URL on its own; switch source on the first error instead
            failoverNativeSource(session, 'video-error');
        });

        return art;
    } catch (err) {
        console.error("[PlayerEngine] Erro ao instanciar Artplayer:", err);
        failoverNativeSource(session, 'init');
        return null;
    }
}

/**
 * Looks up the skip segments once per session, when the video length is first known (a source switch keeps them).
 */
function requestSkipSegments(session) {
    const video = session.art && session.art.video;
    if (session.skipRequested || (!session.aniskip && !session.tvskip) || !video || !(video.duration > 0) || !Number.isFinite(video.duration)) return;
    session.skipRequested = true;
    const duration = video.duration;
    const anime = Promise.resolve(session.aniskip).then(key => key && key.mal_id && key.episode
        ? fetchAniSkipSegments({ malId: key.mal_id, episode: key.episode, duration })
        : []);
    const series = session.tvskip ? fetchTvSkipSegments({ ...session.tvskip, duration }) : Promise.resolve([]);
    Promise.all([anime, series]).then(([fromAniSkip, fromSeriesBases]) => {
        if (activeNativeSession !== session) return;
        // One source per part: AniSkip first, the series bases only fill what it lacks, never overlapping
        let segments = complementSegments(fromAniSkip, fromSeriesBases, duration);
        // Nothing to recap in a show's first episode
        if (session.noRecap) segments = segments.filter(seg => seg.type !== 'recap');
        session.skipSegments = segments;
        renderSkipRanges(session);
        updateSkipButton(session);
    });
}

/* ---------- Fullscreen that survives the next episode ---------- */

const STAGE_SELECTOR = '.movie-player-stage';

function stageFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

/**
 * Artplayer puts its own element in fullscreen, and every episode builds a new Artplayer, so the browser left
 * fullscreen when the next episode started (and may not re-enter without a click). Its request is sent to the stage
 * around it instead, which stays in place between episodes. Where only the video can go fullscreen (iPhone),
 * Artplayer never makes this request and keeps its own video fullscreen, unchanged.
 */
function routeFullscreenToStage(art) {
    const player = art && art.template && art.template.$player;
    const stage = player && player.closest(STAGE_SELECTOR);
    if (!stage || !(stage.requestFullscreen || stage.webkitRequestFullscreen)) return;
    player.requestFullscreen = (options) => stage.requestFullscreen ? stage.requestFullscreen(options) : stage.webkitRequestFullscreen();
    if (stage.webkitRequestFullscreen) player.webkitRequestFullscreen = () => stage.webkitRequestFullscreen();
    // A new episode mounted while the stage is already fullscreen: tell Artplayer (button icon, phone orientation)
    if (stageFullscreenElement() === stage) {
        player.classList.add('art-fullscreen');
        art.emit('fullscreen', true);
    }
}

/** Leaves fullscreen when the player itself is closed (episode changes keep it). */
export function leaveStageFullscreen() {
    const current = stageFullscreenElement();
    if (!current || !current.matches || !current.matches(STAGE_SELECTOR)) return;
    try {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) {
            const done = exit.call(document);
            if (done && typeof done.catch === 'function') done.catch(() => {});
        }
    } catch (e) {
        // Already out of fullscreen
    }
}

// Space between the progress bar (its clickable area) and the side cards
const SIDE_CARD_GAP_PX = 6;

/**
 * Puts the skip and next-episode cards right above the progress bar. Its height depends on the layout (window,
 * fullscreen, phone), so a fixed offset either floated too high or covered the bar; the bar is measured instead.
 */
function placeSideCards(art) {
    const player = art && art.template && art.template.$player;
    const bar = player && player.querySelector('.art-control-progress');
    if (!bar) return;
    const playerBox = player.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    if (!(playerBox.height > 0) || !(barBox.height > 0)) return;
    const offset = Math.max(0, Math.round(playerBox.bottom - barBox.top + SIDE_CARD_GAP_PX));
    player.style.setProperty('--tvz-side-card-bottom', `${offset}px`);
}

const SKIP_LABELS = { intro: 'Pular abertura', recap: 'Pular recapitulação', outro: 'Pular encerramento' };
// The skip button fades after this long untouched; it comes back whenever the controls are shown
const SKIP_IDLE_MS = 8000;
const SKIP_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l7 7-7 7"/><path d="M13 5l7 7-7 7"/></svg>';
const NEXT_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5l10 7-10 7z"/><path d="M19 5v14"/></svg>';
const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/**
 * Draws the opening, recap and ending as discreet ranges on the progress bar.
 */
function renderSkipRanges(session) {
    const art = session.art;
    const video = art && art.video;
    const inner = art && art.template && art.template.$player && art.template.$player.querySelector('.art-control-progress-inner');
    if (!inner || !video || !(video.duration > 0)) return;
    const old = inner.querySelector('.tvz-skip-ranges');
    if (old) old.remove();
    if (!session.skipSegments.length) return;
    const layer = document.createElement('div');
    layer.className = 'tvz-skip-ranges';
    for (const seg of session.skipSegments) {
        const span = document.createElement('span');
        span.className = `tvz-skip-range tvz-skip-range--${seg.type}`;
        span.style.left = `${(seg.start / video.duration) * 100}%`;
        span.style.width = `${((seg.end - seg.start) / video.duration) * 100}%`;
        layer.appendChild(span);
    }
    inner.appendChild(layer);
}

/**
 * What the side card offers right now, as a list of actions ('skip' or 'next'), or null.
 * Opening/recap: skip. Ending followed by more than a few seconds (a scene or a preview): skip and next.
 * Ending that runs to the end of the video: next only. After skipping the ending: next.
 * The countdown card has priority, and the viewer can dismiss each offer with the x.
 */
function skipCardState(session) {
    const video = session.art && session.art.video;
    if (!video || session.upNextTimer || !(video.duration > 0)) return null;
    const t = video.currentTime;
    const next = !session.upNextCancelled && typeof session.getNextUp === 'function' ? session.getNextUp() : null;
    const seg = session.skipSegments.find(s => t >= s.start && t < s.end - 1);
    if (seg && !session.skipDismissed.has(seg.type)) {
        if (seg.type !== 'outro') return { key: seg.type, seg, actions: ['skip'] };
        // Times taken from a slightly different cut are a few seconds off: skipping could cut the scene after it
        const contentAfter = !seg.approx && video.duration - seg.end > SKIP_OUTRO_TAIL_S;
        const actions = [...(contentAfter ? ['skip'] : []), ...(next ? ['next'] : [])];
        return actions.length ? { key: `outro:${actions.join('+')}`, seg, actions, next } : null;
    }
    const outro = session.skipSegments.find(s => s.type === 'outro');
    if (outro && next && session.outroSkipped && t >= outro.end - 1 && !session.skipDismissed.has('after-outro')) {
        return { key: 'after-outro', actions: ['next'], next };
    }
    return null;
}

/**
 * Shows, swaps or removes the side card ("Pular abertura", "Pular encerramento", "Próximo episódio").
 */
function updateSkipButton(session) {
    const art = session.art;
    const video = art && art.video;
    if (!video || !art.layers) return;
    const state = skipCardState(session);
    const existing = art.layers['tvz-skip'];
    if (existing && (!state || existing.dataset.key !== state.key)) {
        clearTimeout(session.skipIdleTimer);
        art.layers.remove('tvz-skip');
    }
    if (!state || art.layers['tvz-skip']) return;
    const buttons = state.actions.map(action => action === 'skip'
        ? `<button type="button" class="tvz-skip-go" data-action="skip">${SKIP_ICON}<span>${SKIP_LABELS[state.seg.type]}</span></button>`
        : `<button type="button" class="tvz-skip-go tvz-skip-next" data-action="next">${NEXT_ICON}<span>Próximo episódio</span></button>`).join('');
    try {
        art.layers.add({
            name: 'tvz-skip',
            html: `<div class="tvz-skip">${buttons}<button type="button" class="tvz-skip-close" aria-label="Dispensar" title="Dispensar">${CLOSE_ICON}</button></div>`,
            style: { position: 'absolute', right: '16px', bottom: '84px', pointerEvents: 'auto' },
            mounted: ($el) => {
                $el.classList.add('tvz-side-card');
                placeSideCards(art);
                $el.dataset.key = state.key;
                const nextButton = $el.querySelector('[data-action="next"]');
                // textContent: the title comes from TMDB
                if (nextButton && state.next) nextButton.title = state.next.title || '';
                $el.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (button.dataset.action === 'next') {
                        playNextUp(session, state.next);
                        return;
                    }
                    session.skipDismissed.add(state.seg.type);
                    if (state.seg.type === 'outro') session.outroSkipped = true;
                    art.currentTime = Math.min(state.seg.end, video.duration - 0.5);
                    updateSkipButton(session);
                }));
                $el.querySelector('.tvz-skip-close').addEventListener('click', (e) => {
                    e.stopPropagation();
                    // Dismissing only hides the offer: the next episode still plays when the video ends
                    session.skipDismissed.add(state.seg ? state.seg.type : 'after-outro');
                    updateSkipButton(session);
                });
                session.skipIdleTimer = setTimeout(() => $el.classList.add('tvz-skip-layer--idle'), SKIP_IDLE_MS);
            }
        });
    } catch (e) {
        // The skip card is optional UI
    }
}

/**
 * Runs on every timeupdate: fires onNearEnd once and drives the "Próximo episódio" countdown.
 */
function handleEndApproach(session) {
    const video = session.art && session.art.video;
    if (!video || !Number.isFinite(video.duration) || video.duration < 300) return;
    const remaining = video.duration - video.currentTime;

    if (!session.nearEndFired && typeof session.onNearEnd === 'function' && remaining <= NATIVE_NEAR_END_S) {
        session.nearEndFired = true;
        try { session.onNearEnd(); } catch (e) { console.warn("[PlayerEngine] onNearEnd falhou:", e); }
    }

    if (typeof session.getNextUp !== 'function' || session.upNextCancelled) return;
    const lead = session.skipSegments.some(s => s.type === 'outro') ? NATIVE_UP_NEXT_S : NATIVE_UP_NEXT_NO_DATA_S;
    if (remaining > lead) {
        // Seeking back before the end stops the countdown
        stopUpNextCountdown(session);
        return;
    }
    if (!session.upNextTimer) startUpNextCountdown(session, Math.max(1, Math.ceil(remaining)));
}

/**
 * Counts down on its own clock: some HLS streams never fire "ended" (playback just
 * stops at the last frame), so the switch cannot depend on video events.
 */
function startUpNextCountdown(session, seconds) {
    const next = session.getNextUp();
    if (!next) return;
    let left = seconds;
    setUpNext(session, next, left);
    session.upNextTimer = setInterval(() => {
        if (!isSessionLive(session) || session.upNextCancelled) {
            stopUpNextCountdown(session);
            return;
        }
        const video = session.art && session.art.video;
        // A paused (not finished) video freezes the countdown
        if (video && video.paused && !video.ended && video.duration - video.currentTime > 1) return;
        left -= 1;
        if (left <= 0) {
            playNextUp(session, next);
            return;
        }
        setUpNext(session, next, left);
    }, 1000);
}

function stopUpNextCountdown(session) {
    if (session.upNextTimer) {
        clearInterval(session.upNextTimer);
        session.upNextTimer = null;
    }
    setUpNext(session, null);
}

/**
 * Shows (next != null) or removes the "Próximo episódio" card with its countdown.
 */
function setUpNext(session, next, seconds = 0) {
    const art = session.art;
    if (!art || !art.layers) return;
    try {
        if (!next) {
            if (art.layers['tvz-upnext']) art.layers.remove('tvz-upnext');
            return;
        }
        const existing = art.layers['tvz-upnext'];
        if (existing) {
            const counter = existing.querySelector('.tvz-upnext-count');
            if (counter) counter.textContent = String(seconds);
            return;
        }
        art.layers.add({
            name: 'tvz-upnext',
            html: `<div class="tvz-upnext">
                <div class="tvz-upnext-label">Próximo episódio em <span class="tvz-upnext-count">${seconds}</span>s</div>
                <div class="tvz-upnext-title"></div>
                <div class="tvz-upnext-actions">
                    <button type="button" class="tvz-upnext-play">Assistir agora</button>
                    <button type="button" class="tvz-upnext-cancel">Cancelar</button>
                </div>
            </div>`,
            style: { position: 'absolute', right: '16px', bottom: '84px', pointerEvents: 'auto' },
            mounted: ($el) => {
                $el.classList.add('tvz-side-card');
                placeSideCards(art);
                // textContent: the title comes from TMDB
                $el.querySelector('.tvz-upnext-title').textContent = next.title || '';
                $el.querySelector('.tvz-upnext-play').addEventListener('click', (e) => {
                    e.stopPropagation();
                    playNextUp(session, next);
                });
                $el.querySelector('.tvz-upnext-cancel').addEventListener('click', (e) => {
                    e.stopPropagation();
                    session.upNextCancelled = true;
                    stopUpNextCountdown(session);
                });
            }
        });
    } catch (e) {
        // Countdown is optional UI
    }
}

function playNextUp(session, next) {
    if (session.upNextStarted) return;
    session.upNextStarted = true;
    stopUpNextCountdown(session);
    // Defer: the handler may run inside Artplayer events of the instance being replaced
    setTimeout(() => next.play(), 0);
}

/**
 * Shows a short status line under the loading spinner ("Conectando à fonte 2 de 4...").
 * An empty text removes it.
 */
function setSourceStatus(session, text) {
    const art = session.art;
    if (!art || !art.layers) return;
    try {
        if (!text) {
            if (art.layers['tvz-status']) art.layers.remove('tvz-status');
            return;
        }
        art.layers.update({
            name: 'tvz-status',
            html: `<div class="tvz-source-status">${text}</div>`,
            style: { position: 'absolute', left: '0', right: '0', top: 'calc(50% + 46px)', display: 'flex', justifyContent: 'center', pointerEvents: 'none' }
        });
    } catch (e) {
        // Status is cosmetic
    }
}

/** Sets the text of a page loader overlay (the <span> next to its spinner). */
export function setLoaderText(loader, text) {
    if (!loader) return;
    const label = loader.querySelector('.tvz-loader-text') || loader.querySelector('span');
    if (label) label.textContent = text;
}

/** The viewer's last "Tela" choice (player preferences). */
function storedFit() {
    return getPlayerPrefs().fit === 'cover' ? 'cover' : 'contain';
}

export function applySubtitleStyles(art, prefs = getPlayerPrefs()) {
    if (!art || !art.template || !art.template.$subtitle) return;
    const el = art.template.$subtitle;
    const player = art.template.$player;
    const size = prefs.subtitle_size || 100;
    const color = prefs.subtitle_color || '#ffffff';
    const bg = prefs.subtitle_bg || 'shadow';

    const scale = (size / 100).toFixed(2);
    if (player) player.style.setProperty('--tvz-sub-scale', scale);
    el.style.setProperty('--tvz-sub-scale', scale);
    el.style.setProperty('--tvz-sub-color', color);
    el.style.fontSize = '';
    el.style.color = color;

    el.setAttribute('data-bg', bg);
    if (bg === 'box') {
        el.style.textShadow = 'none';
        el.style.webkitTextStroke = 'none';
        el.style.backgroundColor = 'transparent';
        el.style.padding = '0';
        el.style.borderRadius = '0';
    } else {
        el.style.textShadow = '0 0 3px #000000, 0 0 5px rgba(0, 0, 0, 0.95), 0 1px 3px rgba(0, 0, 0, 0.95), 0 2px 4px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.6)';
        el.style.webkitTextStroke = '0.35px rgba(0, 0, 0, 0.3)';
        el.style.backgroundColor = 'transparent';
        el.style.padding = '0';
        el.style.borderRadius = '0';
    }
}

/** Volume, mute, speed, and subtitle styling from preferences. */
function applyPlaybackPrefs(art) {
    const prefs = getPlayerPrefs();
    try {
        art.muted = Boolean(prefs.muted);
        if (prefs.playbackRate && prefs.playbackRate !== 1) art.playbackRate = prefs.playbackRate;
        applySubtitleStyles(art, prefs);
    } catch (e) {
        // Optional
    }
    art.on('video:volumechange', () => {
        setPlayerPref('volume', Math.round(art.volume * 100) / 100);
        setPlayerPref('muted', Boolean(art.muted));
    });
    art.on('video:ratechange', () => setPlayerPref('playbackRate', art.playbackRate));
}

function applyFit(art, value) {
    const player = art && art.template && art.template.$player;
    if (player) player.classList.toggle('tvz-fit-cover', value === 'cover');
}

/** "Tela: Ajustar / Preencher" row in the gear menu. */
function installFitSetting(art) {
    const current = storedFit();
    applyFit(art, current);
    upsertSetting(art, {
        name: 'fit',
        html: 'Tela',
        icon: NATIVE_ICONS.fit,
        width: NATIVE_SETTING_WIDTH,
        tooltip: FIT_OPTIONS.find(o => o.value === current).html,
        selector: FIT_OPTIONS.map(o => ({ ...o, default: o.value === current })),
        onSelect: (item) => {
            applyFit(art, item.value);
            setPlayerPref('fit', item.value);
            return item.html;
        }
    });
}

/* ---------- Settings panel helpers (idempotent: one entry per name) ---------- */

/**
 * Adds or replaces a setting by name, then keeps the panel in a fixed order.
 * Artplayer's setting.add() always appends, which is what duplicated the
 * quality rows before; update() replaces the entry with the same name.
 */
function upsertSetting(art, option) {
    if (!art || !art.setting) return;
    try {
        // Artplayer keeps every panel it drew: a list whose entries changed (a new "Buscar qualidade melhor", a quality
        // found later) must be drawn again, or the screen keeps the old one
        const signatures = art.tvzSettingSignatures || (art.tvzSettingSignatures = {});
        const signature = (option.selector || []).map(item => String(item.html)).join('\u0001');
        const listChanged = option.name in signatures && signatures[option.name] !== signature;
        signatures[option.name] = signature;
        art.setting.update(option);
        const list = art.setting.option;
        if (Array.isArray(list)) {
            const rank = name => {
                const i = NATIVE_SETTING_ORDER.indexOf(name);
                return i === -1 ? NATIVE_SETTING_ORDER.length : i;
            };
            const sorted = [...list].sort((a, b) => rank(a.name) - rank(b.name));
            const reordered = sorted.some((item, i) => item !== list[i]);
            if (reordered || listChanged) {
                list.splice(0, list.length, ...sorted);
                art.setting.destroy();
                art.setting.render(list);
            }
        }
    } catch (e) {
        console.warn("[PlayerEngine] Falha ao atualizar configurações:", e);
    }
}

function hlsLevelQuality(level) {
    return level ? qualityClass(level.width, level.height) : null;
}

/**
 * Builds the quality map across all available, verified sources in session.sources.
 * 1. Intra-stream levels of the currently playing source take highest precedence
 *    (switching levels inside the active stream does not require a player remount, 0ms switch).
 * 2. Real qualities from other alive, verified sources (not audio-mismatched) are added
 *    so the user can switch to higher/alternate resolutions not present in the active stream.
 * 3. Phantom resolutions are never shown: only resolutions actually declared in manifests or probed.
 */
function buildQualityEntries(session) {
    const entries = new Map();
    const current = session.sources && session.sources[session.currentIndex];
    const hls = session.hls;

    // 1. Current active stream's intra-stream levels
    if (hls && Array.isArray(hls.levels) && hls.levels.length) {
        const levels = hls.levels
            .map((lvl, levelIndex) => ({
                quality: hlsLevelQuality(lvl) || (hls.levels.length === 1 ? current?.quality : null),
                bitrate: lvl.bitrate || 0,
                levelIndex
            }))
            .filter(l => l.quality)
            .sort((a, b) => b.bitrate - a.bitrate);
        for (const l of levels) {
            if (!entries.has(l.quality)) {
                entries.set(l.quality, { sourceIndex: session.currentIndex, levelIndex: l.levelIndex });
            }
        }
    } else if (current && current.quality) {
        entries.set(current.quality, { sourceIndex: session.currentIndex, levelIndex: -1 });
    }

    // 2. Add qualities from other alive, valid sources within the player
    if (Array.isArray(session.sources)) {
        session.sources.forEach((src, idx) => {
            if (idx === session.currentIndex) return;
            if (src.alive === false || src.audio_mismatch) return;
            if (session.failed && session.failed.has(idx)) return;

            const qualities = src.qualities && src.qualities.length
                ? src.qualities
                : (src.quality ? [src.quality] : []);

            for (const q of qualities) {
                if (q && !entries.has(q)) {
                    entries.set(q, { sourceIndex: idx, levelIndex: -1 });
                }
            }
        });
    }

    return new Map([...entries.entries()].sort((a, b) => b[0] - a[0]));
}

/** Quality class currently on screen (active HLS level, or the measured frame). */
function activeQuality(session) {
    const hls = session.hls;
    const lvlIdx = (hls && hls.currentLevel >= 0) ? hls.currentLevel : (session.activeHlsLevel != null ? session.activeHlsLevel : -1);
    if (hls && Array.isArray(hls.levels) && lvlIdx >= 0 && hls.levels[lvlIdx]) {
        const q = hlsLevelQuality(hls.levels[lvlIdx]);
        if (q) return q;
    }
    const video = session.art && session.art.video;
    if (video && video.videoHeight) {
        const q = qualityClass(video.videoWidth, video.videoHeight);
        if (q) return q;
    }
    return (session.sources && session.sources[session.currentIndex]?.quality) || null;
}

function autoLabel(session) {
    const q = activeQuality(session);
    return q ? `Automático <span class="tvz-quality-auto-current">(${qualityText(q)})</span>` : 'Automático';
}

function refreshQualityMenu(session) {
    const art = session.art;
    if (!art) return;
    const entries = buildQualityEntries(session);
    session.qualityEntries = entries;

    // Checkmark reconciliation: ensure locked quality matches an available option
    // (If the current playing source is unmeasured, do not prematurely downgrade lockedQuality)
    const current = session.sources && session.sources[session.currentIndex];
    const currentUnmeasured = current && current.alive !== false && !current.quality;
    if (!session.autoMode && session.lockedQuality && !currentUnmeasured) {
        if (!entries.has(session.lockedQuality)) {
            if (current && (current.originalQuality === session.lockedQuality || current.quality === session.lockedQuality)) {
                entries.set(session.lockedQuality, { sourceIndex: session.currentIndex, levelIndex: -1 });
            } else {
                session.autoMode = true;
                session.lockedQuality = null;
            }
        }
    }

    const selector = [{
        html: autoLabel(session),
        value: 'auto',
        default: session.autoMode
    }];
    for (const quality of entries.keys()) {
        selector.push({
            html: qualityLabel(quality),
            value: quality,
            default: !session.autoMode && session.lockedQuality === quality
        });
    }
    if (qualitySearchCandidates(session, true).length) {
        selector.push({ html: session.qualitySearching ? 'Buscando qualidade melhor...' : 'Buscar qualidade melhor', value: 'search' });
    }

    upsertSetting(art, {
        name: 'quality',
        html: 'Qualidade',
        icon: NATIVE_ICONS.quality,
        width: NATIVE_SETTING_WIDTH,
        tooltip: qualityTooltip(session),
        selector,
        onSelect: (item) => {
            if (item.value === 'search') {
                searchBetterQuality(session, true);
                return qualityTooltip(session);
            }
            setPlayerPref('quality', item.value === 'auto' ? 'auto' : Number(item.value));
            return selectNativeQuality(session, item.value);
        }
    });
    updateQualityIndicators(session);
}

/**
 * Sources worth measuring in the browser: live MP4s the server left unmeasured, while what plays is below 1080p
 * (HLS cannot be read without hls.js, so those keep the server's word). A source that only ran out of start time
 * counts again: the slow host is exactly what the viewer accepts to wait for.
 */
function qualitySearchCandidates(session, isManual = false) {
    if (!isManual && session.qualitySearchDone) return [];
    if ((activeQuality(session) || 0) >= 1080) return [];
    const usable = idx => isManual || (!session.failed.has(idx) || (session.failReasons && session.failReasons[idx] === 'timeout'));
    const playing = activeQuality(session) || 0;
    const internal = session.sources
        .map((src, idx) => ({ src, idx }))
        .filter(({ src, idx }) => idx !== session.currentIndex && usable(idx) && src.alive && (!src.quality || src.quality > playing) && !isHlsSource(src))
        .slice(0, QUALITY_SEARCH_MAX);
    if (internal.length > 0) return internal;
    if (session.provider === 'fenixflix' && session.mediaContext && !session.fenixSearched && playing < 1080) {
        return [{ external: true }];
    }
    return [];
}

/** Real frame size of a video from its metadata only (nothing plays); null when it does not answer in time. */
function readFrameSize(url, budgetMs) {
    return new Promise(resolve => {
        const video = document.createElement('video');
        video.muted = true;
        video.preload = 'metadata';
        let done = false;
        let timer = null;
        const finish = (size) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            // Stops the download
            video.removeAttribute('src');
            video.load();
            resolve(size);
        };
        timer = setTimeout(() => finish(null), budgetMs);
        video.addEventListener('loadedmetadata', () => {
            if (!video.videoWidth || !video.videoHeight) return finish(null);
            if (video.videoWidth < video.videoHeight || (video.duration > 0 && video.duration < 300)) {
                console.warn(`[PlayerEngine] readFrameSize descartou vídeo anômalo (${video.videoWidth}x${video.videoHeight}, ${video.duration}s)`);
                return finish(null);
            }
            finish({ width: video.videoWidth, height: video.videoHeight });
        }, { once: true });
        video.addEventListener('error', () => finish(null), { once: true });
        video.src = url;
        video.load();
    });
}

/**
 * "Buscar qualidade melhor": measures the candidates while the video keeps playing, lists what it found in the
 * menu, and moves to the best one when it beats what plays (same position), or says nothing better was found.
 */
async function searchBetterQuality(session, isManual = false) {
    const candidates = qualitySearchCandidates(session, isManual);
    if (session.qualitySearching || !candidates.length) {
        if (isManual) showToast('Não encontramos uma qualidade melhor para este título.', 4500);
        return;
    }
    session.qualitySearching = true;
    refreshQualityMenu(session);
    if (isManual) showToast('Procurando uma fonte de qualidade melhor...', 4000);

    const internalCandidates = candidates.filter(c => !c.external);
    let best = null;

    if (internalCandidates.length > 0) {
        const sizes = await Promise.all(internalCandidates.map(({ src }) => readFrameSize(src.url, QUALITY_SEARCH_BUDGET_MS)));
        internalCandidates.forEach(({ src }, i) => {
            const quality = sizes[i] ? qualityClass(sizes[i].width, sizes[i].height) : null;
            if (quality) {
                src.quality = quality;
                src.qualities = [quality];
            }
        });
        console.info("[PlayerEngine] Qualidade medida no navegador:", internalCandidates.map(({ src }) => src.quality ? `${src.quality}p` : '?').join(', '));
        const playing = activeQuality(session) || 0;
        best = internalCandidates
            .filter(({ src }) => (src.quality || 0) > playing)
            .sort((a, b) => b.src.quality - a.src.quality)[0];
    }

    const playingNow = activeQuality(session) || 0;
    if (!best && playingNow < 1080 && session.provider === 'fenixflix' && session.mediaContext && !session.fenixSearched) {
        session.fenixSearched = true;
        try {
            console.info("[PlayerEngine] Buscando fontes em 1080p no FenixFlix...");
            const fenixRes = await resolveClientProvider('fenixflix', session.mediaContext);
            if (fenixRes && fenixRes.success && fenixRes.primary_source) {
                const newSources = [fenixRes.primary_source, ...(fenixRes.fallback_sources || [])];
                const existingUrls = new Set(session.sources.map(s => s.url));
                const added = [];
                for (const rawSrc of newSources) {
                    if (!existingUrls.has(rawSrc.stream_url) && !existingUrls.has(rawSrc.url)) {
                        const norm = normalizeNativeSources({ sources: [rawSrc] })[0];
                        if (norm) {
                            session.sources.push(norm);
                            added.push({ src: norm, idx: session.sources.length - 1 });
                        }
                    }
                }
                const fenixBest = added
                    .filter(({ src }) => (src.quality || 0) > playingNow)
                    .sort((a, b) => b.src.quality - a.src.quality)[0];
                if (fenixBest) {
                    best = fenixBest;
                }
            }
        } catch (fenixErr) {
            console.warn("[PlayerEngine] Erro ao buscar qualidade no FenixFlix:", fenixErr);
        }
    }

    session.qualitySearching = false;
    if (!isManual) session.qualitySearchDone = true;
    if (!isSessionLive(session)) return;
    refreshQualityMenu(session);

    if (!best) {
        if (isManual) showToast('Não encontramos uma qualidade melhor para este título.', 4500);
        return;
    }
    showToast(`Qualidade melhor encontrada (${qualityText(best.src.quality)}). Carregando...`, 3000);
    session.qualityRollback = {
        previousSourceIndex: session.currentIndex,
        previousPlaybackTime: currentPlaybackTime(session),
        targetQuality: best.src.quality
    };
    session.slowStartIndex = best.idx;
    session.failed.delete(best.idx);
    remountFromMenu(session, best.idx);
}

function qualityTooltip(session) {
    const q = activeQuality(session);
    if (session.autoMode) {
        return q ? `Auto (${qualityText(q)})` : 'Automático';
    }
    return qualityText(q || session.lockedQuality) || 'Automático';
}

/** Updates the tooltip, the Auto item text and the HD badge without re-rendering the panel. */
function updateQualityIndicators(session) {
    const art = session.art;
    if (!art) return;
    try {
        const option = art.setting && art.setting.find('quality');
        if (option) {
            option.tooltip = qualityTooltip(session);
            const autoItem = (option.selector || []).find(item => item.value === 'auto');
            if (autoItem) autoItem.html = autoLabel(session);
        }
        const q = activeQuality(session);
        art.template.$player.classList.toggle('tvz-playing-hd', Boolean(q && q >= 720));
        // A real element: the gear's ::before/::after are taken by its hover tooltip
        const gear = art.template.$player.querySelector('.art-control-setting');
        if (gear && !gear.querySelector('.tvz-hd-badge')) {
            gear.insertAdjacentHTML('beforeend', '<span class="tvz-hd-badge">HD</span>');
        }
    } catch (e) {
        // Panel not rendered yet
    }
}

function applyLockedLevel(session) {
    const hls = session.hls;
    if (!hls || !Array.isArray(hls.levels) || !hls.levels.length) return;

    // Helper: find best (highest resolution/bitrate) level index
    const getBestLevelIndex = () => {
        let bestIdx = 0;
        let bestScore = -1;
        hls.levels.forEach((lvl, idx) => {
            const height = lvl.height || (lvl.width ? Math.round(lvl.width * 9 / 16) : 0);
            const score = (height * 10000000) + (lvl.bitrate || 0);
            if (score > bestScore) {
                bestScore = score;
                bestIdx = idx;
            }
        });
        return bestIdx;
    };

    if (!session.autoMode && session.lockedQuality) {
        const exactIdx = hls.levels.findIndex(lvl => hlsLevelQuality(lvl) === session.lockedQuality);
        if (exactIdx >= 0) {
            hls.currentLevel = exactIdx;
            return;
        }
        let bestIdx = -1;
        let bestQ = -1;
        hls.levels.forEach((lvl, idx) => {
            const q = hlsLevelQuality(lvl) || 0;
            if (q <= session.lockedQuality && q > bestQ) {
                bestQ = q;
                bestIdx = idx;
            }
        });
        if (bestIdx >= 0) {
            hls.currentLevel = bestIdx;
            return;
        }
    }

    // Auto mode: optimistic start at the highest available quality
    const bestIdx = getBestLevelIndex();
    hls.startLevel = bestIdx;
    hls.currentLevel = -1;
}

/**
 * Handles a pick in the quality menu. Returns the tooltip text for Artplayer.
 */
function selectNativeQuality(session, value) {
    if (!isSessionLive(session)) return '';

    if (value === 'auto') {
        if (session.qualityRollbackTimer) {
            clearTimeout(session.qualityRollbackTimer);
            session.qualityRollbackTimer = null;
        }
        session.qualityRollback = null;
        session.autoMode = true;
        session.lockedQuality = null;
        if (session.hls) session.hls.currentLevel = -1;
        updateQualityIndicators(session);
        return qualityTooltip(session);
    }

    const quality = Number(value);
    const entry = session.qualityEntries && session.qualityEntries.get(quality);
    if (!entry) return qualityTooltip(session);
    session.autoMode = false;
    session.lockedQuality = quality;

    if (entry.sourceIndex === session.currentIndex) {
        if (session.qualityRollbackTimer) {
            clearTimeout(session.qualityRollbackTimer);
            session.qualityRollbackTimer = null;
        }
        session.qualityRollback = null;
        if (session.hls && entry.levelIndex >= 0) session.hls.currentLevel = entry.levelIndex;
        updateQualityIndicators(session);
        return qualityText(quality);
    }

    showToast(`Alterando para ${qualityText(quality)}...`, 2000);
    const resumeAt = currentPlaybackTime(session);
    const prevIdx = session.currentIndex;
    session.qualityRollback = {
        previousSourceIndex: prevIdx,
        previousPlaybackTime: resumeAt,
        targetQuality: quality,
        targetSourceIndex: entry.sourceIndex,
        token: session.mountToken + 1
    };

    if (session.qualityRollbackTimer) clearTimeout(session.qualityRollbackTimer);
    session.qualityRollbackTimer = setTimeout(() => {
        session.qualityRollbackTimer = null;
        if (isSessionLive(session) && session.qualityRollback && session.currentIndex === entry.sourceIndex) {
            console.warn(`[PlayerEngine] Fonte de qualidade ${qualityText(quality)} demorou mais de 9s para iniciar. Executando rollback.`);
            failoverNativeSource(session, 'quality-timeout');
        }
    }, 9000);

    remountFromMenu(session, entry.sourceIndex);
    return qualityText(quality);
}

/** Switches source after the click handler returns, so Artplayer is not destroyed mid-event. */
function remountFromMenu(session, sourceIndex) {
    const resumeAt = currentPlaybackTime(session);
    const token = session.mountToken;
    setTimeout(() => {
        if (isSessionLive(session, token)) mountNativeSource(session, sourceIndex, { startTime: resumeAt });
    }, 0);
}

/**
 * Records the real frame size of single-quality sources once the video reports it,
 * so the menu shows the true resolution even when the server could not probe it.
 */
function measureCurrentQuality(session) {
    const video = session.art && session.art.video;
    if (!video || !video.videoHeight) return;
    const measured = qualityClass(video.videoWidth, video.videoHeight);
    const src = session.sources[session.currentIndex];
    const isMultiLevel = session.hls && session.hls.levels && session.hls.levels.length > 1;
    if (measured && !isMultiLevel && src.quality !== measured) {
        src.quality = measured;
        src.qualities = [measured];
        refreshQualityMenu(session);
        return;
    }
    updateQualityIndicators(session);

    // Automatic quality upgrade safeguard: if playing < 720p, silently search for a better quality in background
    const playingQ = activeQuality(session) || 0;
    const wantsBetter = session.autoMode || (session.lockedQuality && session.lockedQuality > playingQ);
    if (wantsBetter && playingQ < 720 && !session.qualitySearching && !session.qualitySearchDone) {
        if (!session.autoQualityTimer) {
            session.autoQualityTimer = setTimeout(() => {
                session.autoQualityTimer = null;
                const curQ = activeQuality(session) || 0;
                if (isSessionLive(session) && curQ < 720 && !session.qualitySearchDone) {
                    searchBetterQuality(session, false);
                }
            }, 1500);
        }
    }
}

function canCastToApp() {
    return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

/**
 * Android intent that opens a stream in Web Video Caster (the Play Store page when the app is missing).
 * The address is made absolute; proxied sources already carry the Referer their host needs.
 */
export function castIntentUrl(streamUrl, title = '', isHls = false) {
    const url = new URL(streamUrl, window.location.href);
    const extras = [
        'action=android.intent.action.VIEW',
        `scheme=${url.protocol.replace(':', '')}`,
        `type=${isHls ? 'application/x-mpegURL' : 'video/mp4'}`,
        `package=${CAST_APP_PACKAGE}`,
        title ? `S.title=${encodeURIComponent(title)}` : '',
        `S.browser_fallback_url=${encodeURIComponent(CAST_APP_STORE_URL)}`,
    ].filter(Boolean).join(';');
    return `intent://${url.host}${url.pathname}${url.search}#Intent;${extras};end`;
}

/**
 * "Transmitir" row (Android only): hands the source that is playing to Web Video Caster. The browser
 * itself cannot: hls.js plays through a blob: address and the proxy address has no media ending.
 */
function installCastSetting(session) {
    if (!session.art || !canCastToApp()) return;
    upsertSetting(session.art, {
        name: 'cast',
        html: 'Transmitir',
        icon: NATIVE_ICONS.cast,
        width: NATIVE_SETTING_WIDTH,
        tooltip: 'Web Video Caster',
        selector: [{ html: 'Abrir no Web Video Caster', value: 'open' }],
        onSelect: () => {
            const source = session.sources[session.currentIndex];
            if (source && isSessionLive(session)) {
                session.art.pause();
                window.location.href = castIntentUrl(source.url, session.title, isHlsSource(source));
            }
            return 'Web Video Caster';
        }
    });
}

/**
 * Detects whether an HLS audio track is Portuguese (pt, pt-BR, etc).
 */
function isPortugueseAudioTrack(track) {
    if (!track) return false;
    const lang = String(track.lang || '').toLowerCase();
    const name = String(track.name || '').toLowerCase();
    return /(?:^|[^a-z])(pt|pt-br|pt_br|por)(?:[^a-z]|$)/i.test(lang) ||
           /portugu[eê]s|dublado|brasil|brazil/i.test(name);
}

/**
 * Automatically selects Brazilian Portuguese audio when available in multi-audio HLS streams.
 * If explicit audio tracks exist and none is Portuguese (during dubbed playback), failover to
 * the next source strictly within the active player (session.sources), never jumping players.
 */
function autoSelectPortugueseAudio(session) {
    const hls = session.hls;
    if (!hls || !Array.isArray(hls.audioTracks) || hls.audioTracks.length <= 1) return;
    if (session.userSelectedAudio) return;

    const currentSrc = session.sources && session.sources[session.currentIndex];
    if (currentSrc && currentSrc.isSubbed) return;

    const isDubbed = session.audio !== 'subtitled';
    if (!isDubbed) return;

    const ptIdx = hls.audioTracks.findIndex(isPortugueseAudioTrack);
    if (ptIdx >= 0) {
        if (hls.audioTrack !== ptIdx) {
            console.info(`[PlayerEngine] Faixa de áudio PT-BR detectada (#${ptIdx}: "${hls.audioTracks[ptIdx].name || hls.audioTracks[ptIdx].lang}"). Selecionando automaticamente.`);
            hls.audioTrack = ptIdx;
        }
    } else {
        console.warn('[PlayerEngine] Nenhuma faixa PT-BR nas faixas declaradas pelo stream:', hls.audioTracks.map(t => t.name || t.lang));
        if (session.sources && session.sources.length > 1) {
            const hasOtherSource = session.sources.some((s, idx) => idx !== session.currentIndex && !session.failed.has(idx));
            if (hasOtherSource) {
                console.warn(`[PlayerEngine] Fonte ${session.currentIndex + 1} sem áudio PT-BR. Alternando para próxima fonte interna.`);
                failoverNativeSource(session, 'no_pt_audio');
            }
        }
    }
}

function refreshAudioMenu(session) {
    const hls = session.hls;
    if (!session.art) return;
    if (!hls || !hls.audioTracks || hls.audioTracks.length <= 1) {
        const hasDub = session.sources && session.sources.some(s => s.isDubbed && s.alive !== false);
        const hasSub = session.sources && session.sources.some(s => s.isSubbed && s.alive !== false);
        const currentSrc = session.sources && session.sources[session.currentIndex];
        if (hasDub && hasSub && currentSrc) {
            const isDub = Boolean(currentSrc.isDubbed);
            const selector = [
                { default: isDub, html: 'Dublado (Português)', audioMode: 'dubbed' },
                { default: !isDub, html: 'Áudio Original', audioMode: 'subtitled' }
            ];
            upsertSetting(session.art, {
                name: 'audio',
                html: 'Áudio',
                icon: NATIVE_ICONS.audio,
                width: NATIVE_SETTING_WIDTH,
                tooltip: isDub ? 'Dublado' : 'Original',
                selector,
                onSelect: (item) => {
                    session.userSelectedAudio = true;
                    const targetMode = item.audioMode;
                    const curQuality = currentSrc.quality || 1080;
                    const candidates = session.sources
                        .map((s, idx) => ({ s, idx }))
                        .filter(({ s, idx }) => {
                            if (s.alive === false || (session.failed && session.failed.has(idx))) return false;
                            return targetMode === 'dubbed' ? s.isDubbed : s.isSubbed;
                        });
                    if (candidates.length) {
                        const sameQ = candidates.find(c => c.s.quality === curQuality);
                        const targetIdx = (sameQ || candidates[0]).idx;
                        if (targetIdx !== session.currentIndex) {
                            session.qualityEntries = null;
                            setPlayerPref('audio_mode', targetMode);
                            window.dispatchEvent(new CustomEvent('tvzinha:audioChanged', {
                                detail: { audioMode: targetMode }
                            }));
                            remountFromMenu(session, targetIdx);
                        }
                    }
                    return item.html;
                }
            });
            return;
        }

        // One audio track (or an MP4): the row still tells what is playing. It carries a one-entry list because
        // Artplayer swaps the icon of a row without a selector for its own (hidden) check mark.
        upsertSetting(session.art, {
            name: 'audio',
            html: 'Áudio',
            icon: NATIVE_ICONS.audio,
            width: NATIVE_SETTING_WIDTH,
            tooltip: AUDIO_SINGLE_LABEL,
            selector: [{ default: true, html: AUDIO_SINGLE_LABEL }],
            onSelect: (item) => item.html,
        });
        return;
    }
    const selector = hls.audioTracks.map((trk, idx) => ({
        default: idx === hls.audioTrack,
        html: trk.name || trk.lang || `Áudio ${idx + 1}`,
        trackIndex: idx
    }));
    upsertSetting(session.art, {
        name: 'audio',
        html: 'Áudio',
        icon: NATIVE_ICONS.audio,
        width: NATIVE_SETTING_WIDTH,
        tooltip: hls.audioTracks[hls.audioTrack]?.name || 'Padrão',
        selector,
        onSelect: (item) => {
            session.userSelectedAudio = true;
            hls.audioTrack = item.trackIndex;
            return item.html;
        }
    });
}

/**
 * Index of the subtitle to start with: Brazilian Portuguese, then Portuguese, then the one the host marks as
 * default, then English. The host's own order is alphabetical (Arabic first), so it must not decide.
 */
/**
 * Fetches external subtitles in background without blocking video playback.
 */
async function fetchExternalSubtitles(session) {
    const ctx = session.mediaContext;
    if (!ctx || (!ctx.id && !ctx.imdbId && !ctx.imdb_id)) return;
    const sessionId = session.id;
    const cacheKey = getMediaSubtitleCacheKey(ctx);

    // If already cached, populate immediately without wait
    if (cacheKey && mediaSubtitlesCache.has(cacheKey)) {
        const cachedList = mediaSubtitlesCache.get(cacheKey) || [];
        const existingUrls = new Set(session.subtitles.map(s => s.url || s.file));
        let added = false;
        cachedList.forEach(c => {
            const u = c.url || c.file;
            if (u && !existingUrls.has(u)) {
                session.subtitles.push(c);
                existingUrls.add(u);
                added = true;
            }
        });
        if (added) {
            refreshSubtitleMenu(session);
            updateSubtitlesControlActiveState(session);
        }
    }

    session.fetchingSubtitles = true;
    refreshSubtitleMenu(session);

    const rawType = String(ctx.type || 'movie').toLowerCase();
    const type = rawType === 'tv' || rawType === 'anime' || rawType === 'series' || rawType === 'serie' ? 'series' : 'movie';
    let imdbId = ctx.imdbId || ctx.imdb_id;

    if (!imdbId && ctx.id) {
        try {
            const tmdbPath = type === 'movie' ? `movie/${ctx.id}` : `tv/${ctx.id}/external_ids`;
            const tmdbData = await fetchTmdb(tmdbPath);
            if (tmdbData && tmdbData.imdb_id) {
                imdbId = String(tmdbData.imdb_id);
                ctx.imdbId = imdbId;
            }
        } catch (e) {
            // Keep going, server also has fallback resolver
        }
    }

    if (session.id !== sessionId || (activeNativeSession && activeNativeSession.id !== sessionId)) {
        session.fetchingSubtitles = false;
        return;
    }

    const season = String(ctx.tmdb_season != null ? ctx.tmdb_season : (ctx.season || 1));
    const episode = String(ctx.tmdb_episode != null ? ctx.tmdb_episode : (ctx.episode || 1));

    const params = new URLSearchParams({
        type,
        season,
        episode
    });
    if (ctx.id) {
        params.set('tmdb_id', String(ctx.id));
        params.set('id', String(ctx.id));
    }
    if (imdbId) {
        params.set('imdb_id', String(imdbId));
    }

    fetch(`/api/subtitles?${params.toString()}`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
            session.fetchingSubtitles = false;
            if (session.id !== sessionId || (activeNativeSession && activeNativeSession.id !== sessionId)) return;
            if (!data || !Array.isArray(data.subtitles) || !data.subtitles.length) {
                refreshSubtitleMenu(session);
                return;
            }

            const existingUrls = new Set(session.subtitles.map(s => s.url || s.file));
            const newTracks = data.subtitles.filter(s => !existingUrls.has(s.url)).map(s => ({
                ...s,
                isExternal: true
            }));

            if (!newTracks.length) {
                refreshSubtitleMenu(session);
                return;
            }

            // Retain native tracks at top, external underneath
            session.subtitles = [...session.subtitles, ...newTracks];
            if (cacheKey) {
                mediaSubtitlesCache.set(cacheKey, [...session.subtitles]);
            }

            const art = session.art;
            // Smart auto-activation on subtitled audio if user hasn't explicitly chosen yet
            if (art && !session.userToggledSubtitles) {
                const isSubtitledAudio = session.audio === 'subtitled' || (session.mediaContext && session.mediaContext.type === 'anime');
                const userPref = getPlayerPrefs().subtitle;
                if (userPref !== 'off' && isSubtitledAudio) {
                    const bestIdx = defaultSubtitleIndex(session.subtitles);
                    if (bestIdx >= 0) {
                        const best = session.subtitles[bestIdx];
                        const currentSub = session.subtitles.find(s => (s.url || s.file) === session.activeSubtitleUrl);
                        const currentRank = currentSub ? subtitleLanguageRank(currentSub) : 999;
                        if (!session.activeSubtitleUrl || subtitleLanguageRank(best) < currentRank) {
                            session.activeSubtitleUrl = best.url || best.file;
                            patchArtplayerSubtitleEngine(art);
                            art.subtitle.switch(session.activeSubtitleUrl, { name: best.release || best.label, type: 'vtt' })
                                .then(() => {
                                    art.subtitle.show = true;
                                    disableEmbeddedTextTracks(art);
                                    applySubtitleStyles(art);
                                })
                                .catch(() => {});
                        }
                    }
                }
            }

            refreshSubtitleMenu(session);
            refreshSubtitleMenu(session);
            updateSubtitlesControlActiveState(session);
        })
        .catch(err => {
            session.fetchingSubtitles = false;
            console.warn('[PlayerEngine] Falha ao carregar legendas externas:', err);
            refreshSubtitleMenu(session);
        });
}

/**
 * Subtitle to start with: respects user profile preference, title context, and dubbed/sub heuristics.
 * -1 means off.
 */
function chosenSubtitleIndex(session) {
    const subtitles = session.subtitles;
    if (!subtitles || !subtitles.length) return -1;
    const pref = getPlayerPrefs().subtitle;
    if (pref === 'off') return -1;
    if (session.userToggledSubtitles && !session.activeSubtitleUrl) return -1;

    if (pref) {
        const wanted = String(pref).toLowerCase();
        const lang = sub => String(sub.lang || '').toLowerCase();
        let match = subtitles.findIndex(sub => lang(sub) === wanted);
        if (match < 0) match = subtitles.findIndex(sub => lang(sub).split(/[-_]/)[0] === wanted.split(/[-_]/)[0]);
        if (match >= 0) return match;
    }

    // Heuristic: dubbed content starts with subtitles OFF to avoid screen clutter;
    // subtitled/anime content starts with subtitles ON.
    const isSubtitledAudio = session.audio === 'subtitled' || (session.mediaContext && session.mediaContext.type === 'anime');
    if (!isSubtitledAudio) {
        return -1;
    }
    return defaultSubtitleIndex(subtitles);
}

const LANG_PRIORITIES = {
    'pt-BR': 1, 'pt': 2, 'en': 3, 'es': 4, 'fr': 5, 'it': 6, 'de': 7,
    'ja': 8, 'ko': 9, 'zh': 10, 'ru': 11, 'pl': 12, 'ar': 13, 'id': 14,
    'tr': 15, 'vi': 16, 'sr': 17, 'ro': 18, 'nl': 19, 'sv': 20,
    'el': 21, 'cs': 22, 'hu': 23, 'ms': 24, 'th': 25, 'hi': 26
};

const LANG_NAMES = {
    'pt-BR': 'Português (Brasil)', 'pt': 'Português', 'en': 'Inglês', 'es': 'Espanhol',
    'fr': 'Francês', 'it': 'Italiano', 'de': 'Alemão', 'ja': 'Japonês', 'ko': 'Coreano',
    'zh': 'Chinês', 'ru': 'Russo', 'pl': 'Polonês', 'ar': 'Árabe', 'id': 'Indonésio',
    'tr': 'Turco', 'vi': 'Vietnamita', 'sr': 'Sérvio', 'ro': 'Romeno', 'nl': 'Holandês',
    'sv': 'Sueco', 'el': 'Grego', 'cs': 'Tcheco', 'hu': 'Húngaro', 'ms': 'Malaio',
    'th': 'Tailandês', 'hi': 'Hindi'
};

function normLang(l) {
    if (!l) return 'other';
    const s = String(l).toLowerCase().replace('_', '-').trim();
    if (s === 'pt-br' || s === 'pob' || s === 'br' || s.includes('brasil')) return 'pt-BR';
    if (s === 'pt' || s === 'por' || s.startsWith('portug')) return 'pt';
    if (s === 'en' || s === 'eng' || s === 'us' || s.startsWith('ingl')) return 'en';
    if (s === 'es' || s === 'spa' || s === 'spl' || s === 'cat' || s === 'ca' || s.startsWith('espan')) return 'es';
    if (s === 'fr' || s === 'fre' || s === 'fra' || s.startsWith('franc')) return 'fr';
    if (s === 'it' || s === 'ita' || s.startsWith('ital')) return 'it';
    if (s === 'de' || s === 'ger' || s === 'deu' || s.startsWith('alem')) return 'de';
    if (s === 'ja' || s === 'jpn' || s === 'jp' || s.startsWith('japon')) return 'ja';
    if (s === 'ko' || s === 'kor' || s === 'kr' || s.startsWith('core')) return 'ko';
    if (s === 'zh' || s === 'chi' || s === 'zho' || s === 'zht' || s === 'cn' || s.startsWith('chin')) return 'zh';
    if (s === 'ru' || s === 'rus' || s.startsWith('russ')) return 'ru';
    if (s === 'pl' || s === 'pol' || s.startsWith('polon')) return 'pl';
    if (s === 'ar' || s === 'ara' || s.startsWith('árab') || s.startsWith('arab')) return 'ar';
    if (s === 'id' || s === 'ind' || s.startsWith('indon')) return 'id';
    if (s === 'tr' || s === 'tur' || s.startsWith('turc')) return 'tr';
    if (s === 'vi' || s === 'vie' || s.startsWith('viet')) return 'vi';
    if (s === 'sr' || s === 'srp' || s.startsWith('sérv') || s.startsWith('serv')) return 'sr';
    if (s === 'ro' || s === 'ron' || s.startsWith('romen')) return 'ro';
    if (s === 'nl' || s === 'nld' || s === 'dut' || s.startsWith('holan')) return 'nl';
    if (s === 'sv' || s === 'swe' || s.startsWith('suec')) return 'sv';
    if (s === 'el' || s === 'ell' || s === 'gre' || s.startsWith('greg')) return 'el';
    if (s === 'cs' || s === 'cze' || s === 'ces' || s.startsWith('tchec') || s.startsWith('czech')) return 'cs';
    if (s === 'hu' || s === 'hun' || s === 'mag' || s.startsWith('húng') || s.startsWith('hung')) return 'hu';
    if (s === 'ms' || s === 'mal' || s === 'may' || s === 'msa' || s.startsWith('malai') || s.startsWith('malay')) return 'ms';
    if (s === 'th' || s === 'tha' || s.startsWith('tail') || s.startsWith('thai')) return 'th';
    if (s === 'hi' || s === 'hin' || s.startsWith('hind')) return 'hi';
    return s;
}

function subtitleLanguageRank(sub) {
    if (!sub) return 999;
    const lang = String(sub.lang || '').toLowerCase().replace('_', '-');
    // PT-BR is ALWAYS highest priority (#1)
    if (lang === 'pt-br' || lang === 'pob' || lang === 'br' || lang.includes('brasil')) {
        return sub.isNative ? 1 : 2;
    }
    // PT (Portugal) is second priority (#2)
    if (lang === 'pt' || lang === 'por' || lang.startsWith('portug')) {
        return sub.isNative ? 3 : 4;
    }
    // English
    if (lang === 'en' || lang === 'eng' || lang === 'us' || lang.startsWith('ingl')) {
        return sub.isNative ? 10 : 11;
    }
    // Spanish
    if (lang === 'es' || lang === 'spa' || lang === 'spl' || lang.startsWith('espan')) {
        return sub.isNative ? 12 : 13;
    }
    // Other languages
    return sub.isNative ? 20 : 21;
}

function defaultSubtitleIndex(subtitles) {
    if (!subtitles || !subtitles.length) return -1;
    let best = 0;
    for (let i = 1; i < subtitles.length; i++) {
        if (subtitleLanguageRank(subtitles[i]) < subtitleLanguageRank(subtitles[best])) {
            best = i;
        }
    }
    return best;
}

function installSettingSubtitleInterceptor(art, session) {
    if (!art || !art.template || !art.template.$setting || art.template.$setting._tvzSubClick) return;
    art.template.$setting._tvzSubClick = true;
    art.template.$setting.addEventListener('click', (e) => {
        const item = e.target && e.target.closest && e.target.closest('.art-setting-item');
        if (!item) return;
        const panel = item.closest('.art-setting-panel');
        const isRoot = panel && panel === panel.parentNode?.firstElementChild;
        if (!isRoot) return;
        const text = item.querySelector('.art-setting-item-left-text')?.textContent || item.textContent;
        if (text && text.trim().startsWith('Legendas')) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            session.openedFromSettings = true;
            art.setting.show = false;
            toggleSubtitlesFlyout(session, true);
        }
    }, true);
}

function refreshSubtitleMenu(session) {
    const art = session.art;
    if (!art) return;

    renderSubtitlesFlyout(session);

    let activeTooltip = 'Desativada';
    if (session.activeSubtitleUrl) {
        const activeSub = (session.subtitles || []).find(s => (s.url || s.file) === session.activeSubtitleUrl);
        if (activeSub) {
            const norm = String(activeSub.lang || '').toLowerCase();
            if (norm.includes('brasil') || norm === 'pt-br' || norm === 'pob' || norm === 'br') {
                activeTooltip = 'Português (Brasil)';
            } else if (norm.startsWith('portug') || norm === 'pt' || norm === 'por') {
                activeTooltip = 'Português';
            } else if (norm.startsWith('ingl') || norm === 'en' || norm === 'eng' || norm === 'us') {
                activeTooltip = 'Inglês';
            } else {
                activeTooltip = activeSub.label || activeSub.release || 'Ativada';
            }
        } else {
            activeTooltip = 'Ativada';
        }
    }

    const subtitles = session.subtitles || [];
    const isOff = !session.activeSubtitleUrl;
    const selector = [];
    selector.push({
        default: isOff,
        html: 'Desativada',
        url: '',
        lang: 'off'
    });

    const sortedSubs = [...subtitles].map((sub, origIdx) => ({ sub, origIdx }))
        .sort((a, b) => subtitleLanguageRank(a.sub) - subtitleLanguageRank(b.sub));

    const langCounts = {};
    sortedSubs.forEach(({ sub }) => {
        const k = normLang(sub.lang);
        langCounts[k] = (langCounts[k] || 0) + 1;
    });

    sortedSubs.forEach(({ sub }) => {
        const k = normLang(sub.lang);
        const isCurrent = (sub.url || sub.file) === session.activeSubtitleUrl;
        let label = sub.label || (LANG_NAMES[k] || k.toUpperCase());
        if (langCounts[k] > 1 && sub.release) {
            label = `${LANG_NAMES[k] || k.toUpperCase()} (${sub.release})`;
        }
        selector.push({
            default: isCurrent,
            html: label,
            url: sub.url || sub.file,
            lang: sub.lang
        });
    });

    upsertSetting(art, {
        name: 'subtitle',
        html: 'Legendas',
        icon: NATIVE_ICONS.subtitle,
        tooltip: activeTooltip,
        selector
    });

    installSettingSubtitleInterceptor(art, session);
}

function getSubtitleDelayKey(session) {
    const ctx = session.mediaContext;
    if (!ctx) return null;
    const s = ctx.tmdb_season != null ? ctx.tmdb_season : (ctx.season || 1);
    const e = ctx.tmdb_episode != null ? ctx.tmdb_episode : (ctx.episode || 1);
    const primaryId = ctx.id || ctx.imdbId || ctx.imdb_id;
    const type = ctx.type === 'movie' ? 'movie' : 'series';
    return type === 'movie'
        ? `tvz_sub_delay:movie:${primaryId}`
        : `tvz_sub_delay:series:${primaryId}:${s}:${e}`;
}

function getStoredSubtitleDelay(session) {
    try {
        const key = getSubtitleDelayKey(session);
        if (!key) return 0;
        const val = parseFloat(localStorage.getItem(key));
        return isNaN(val) ? 0 : val;
    } catch (e) {
        return 0;
    }
}

function setStoredSubtitleDelay(session, delay) {
    try {
        const key = getSubtitleDelayKey(session);
        if (!key) return;
        if (Math.abs(delay) < 0.05) {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, String(Math.round(delay * 10) / 10));
        }
    } catch (e) {
        // Optional
    }
}

function setSubtitleDelay(session, delay) {
    const art = session.art;
    const clamped = Math.max(-10, Math.min(10, Math.round(delay * 10) / 10));
    session.subDelay = clamped;
    if (art) art.subtitleOffset = clamped;
    setStoredSubtitleDelay(session, clamped);
    showToast(`Sincronia: ${clamped >= 0 ? '+' : ''}${clamped.toFixed(1)}s`);
}

function updateSubtitlesControlActiveState(session) {
    const art = session.art;
    if (!art || !art.template) return;
    const btn = art.template.$controls?.querySelector('.art-control-subtitle-btn');
    if (btn) {
        const isActive = Boolean(session.activeSubtitleUrl && art.subtitle && art.subtitle.show);
        btn.classList.toggle('is-active', isActive);
    }
}

function createSubtitlesFlyout(session) {
    const art = session.art;
    const player = art && art.template && art.template.$player;
    if (!player) return;

    installSubtitleSanitizer(art);

    let backdrop = player.querySelector(`.tvz-subtitles-backdrop[data-session="${session.id}"]`);
    if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'tvz-subtitles-backdrop';
        backdrop.dataset.session = String(session.id);
        player.appendChild(backdrop);
    }

    let panel = player.querySelector(`.tvz-subtitles-panel[data-session="${session.id}"]`);
    if (!panel) {
        panel = document.createElement('div');
        panel.className = 'tvz-subtitles-panel';
        panel.dataset.session = String(session.id);
        player.appendChild(panel);
    }

    session.subtitlesBackdrop = backdrop;
    session.subtitlesFlyoutPanel = panel;
    session.activeLangDrilldown = null;
    session.activeView = 'list';

    // Prevent any tap/gesture on the panel from bleeding through to underlying video or timeline
    ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click'].forEach(evt => {
        panel.addEventListener(evt, (e) => {
            e.stopPropagation();
        }, { passive: false });
    });

    // Tapping the backdrop closes the flyout safely without triggering video seek or controls
    const onBackdropDismiss = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSubtitlesFlyout(session, false);
    };
    ['pointerdown', 'touchstart', 'click'].forEach(evt => {
        backdrop.addEventListener(evt, onBackdropDismiss, { passive: false });
    });

    renderSubtitlesFlyout(session);

    const onDocPointerDown = (e) => {
        if (!panel.classList.contains('is-open')) return;
        if (!panel.contains(e.target) && !e.target.closest('.art-control-subtitle-btn')) {
            toggleSubtitlesFlyout(session, false);
        }
    };
    document.addEventListener('pointerdown', onDocPointerDown);

    art.on('destroy', () => {
        document.removeEventListener('pointerdown', onDocPointerDown);
        try { if (backdrop) backdrop.remove(); } catch (e) {}
        try { if (panel) panel.remove(); } catch (e) {}
    });
}

function toggleSubtitlesFlyout(session, forceState) {
    let panel = session.subtitlesFlyoutPanel;
    let backdrop = session.subtitlesBackdrop;
    if (!panel && session.art) {
        createSubtitlesFlyout(session);
        panel = session.subtitlesFlyoutPanel;
        backdrop = session.subtitlesBackdrop;
    }
    if (!panel) return;

    const willOpen = typeof forceState === 'boolean' ? forceState : !panel.classList.contains('is-open');
    if (willOpen) {
        if (session.settingsFlyoutPanel && typeof toggleSettingsFlyout === 'function') {
            toggleSettingsFlyout(session, false);
        }
        if (session.art && session.art.setting) session.art.setting.show = false;
        session.activeLangDrilldown = null;
        session.activeView = 'list';
        renderSubtitlesFlyout(session);
        panel.classList.add('is-open');
        if (backdrop) backdrop.classList.add('is-open');
        if (session.art && session.art.controls) {
            session.art.controls.show = true;
        }
    } else {
        panel.classList.remove('is-open');
        if (backdrop) backdrop.classList.remove('is-open');
    }
}

function renderSubtitlesFlyout(session) {
    const panel = session.subtitlesFlyoutPanel;
    if (!panel) return;

    // View: Customizer / Configurações de Legenda
    if (session.activeView === 'customize') {
        const prefs = getPlayerPrefs();
        const curDelay = session.subDelay || 0;
        const curSize = prefs.subtitle_size || 100;
        const curColor = prefs.subtitle_color || '#ffffff';
        const curBg = prefs.subtitle_bg || 'shadow';

        panel.innerHTML = `
        <div class="tvz-sub-header tvz-sub-header-customize">
            <div class="tvz-sub-header-left">
                <button type="button" class="tvz-panel-back-btn tvz-sub-back-to-list" title="Voltar" aria-label="Voltar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <span class="tvz-sub-title">Customizar Legendas</span>
            </div>
        </div>
        <div class="tvz-sub-custom-body">
            <!-- Delay / Sync -->
            <div class="tvz-custom-section">
                <div class="tvz-custom-label">
                    <span>Atraso / Sincronia</span>
                    <span class="tvz-delay-value">${curDelay >= 0 ? '+' : ''}${curDelay.toFixed(1)}s</span>
                </div>
                <div class="tvz-delay-controls">
                    <button type="button" class="tvz-delay-btn" data-step="-0.5">-0.5s</button>
                    <button type="button" class="tvz-delay-btn" data-step="0">Zerar</button>
                    <button type="button" class="tvz-delay-btn" data-step="0.5">+0.5s</button>
                </div>
                <input type="range" class="tvz-delay-slider" min="-10" max="10" step="0.1" value="${curDelay}">
            </div>

            <!-- Font Size -->
            <div class="tvz-custom-section">
                <div class="tvz-custom-label"><span>Tamanho da Fonte</span></div>
                <div class="tvz-pills-row">
                    <button type="button" class="tvz-pill-btn tvz-size-pill ${curSize === 75 ? 'is-active' : ''}" data-size="75">75%</button>
                    <button type="button" class="tvz-pill-btn tvz-size-pill ${curSize === 100 ? 'is-active' : ''}" data-size="100">100%</button>
                    <button type="button" class="tvz-pill-btn tvz-size-pill ${curSize === 125 ? 'is-active' : ''}" data-size="125">125%</button>
                    <button type="button" class="tvz-pill-btn tvz-size-pill ${curSize === 150 ? 'is-active' : ''}" data-size="150">150%</button>
                </div>
            </div>

            <!-- Font Color -->
            <div class="tvz-custom-section">
                <div class="tvz-custom-label"><span>Cor do Texto</span></div>
                <div class="tvz-color-swatches">
                    <button type="button" class="tvz-color-swatch ${curColor === '#ffffff' ? 'is-active' : ''}" data-color="#ffffff" style="background:#ffffff;" title="Branco"></button>
                    <button type="button" class="tvz-color-swatch ${curColor === '#facc15' ? 'is-active' : ''}" data-color="#facc15" style="background:#facc15;" title="Amarelo"></button>
                    <button type="button" class="tvz-color-swatch ${curColor === '#22d3ee' ? 'is-active' : ''}" data-color="#22d3ee" style="background:#22d3ee;" title="Ciano"></button>
                    <button type="button" class="tvz-color-swatch ${curColor === '#4ade80' ? 'is-active' : ''}" data-color="#4ade80" style="background:#4ade80;" title="Verde"></button>
                </div>
            </div>

            <!-- Background Contrast -->
            <div class="tvz-custom-section">
                <div class="tvz-custom-label"><span>Contraste do Fundo</span></div>
                <div class="tvz-pills-row">
                    <button type="button" class="tvz-pill-btn tvz-bg-pill ${curBg === 'shadow' ? 'is-active' : ''}" data-bg="shadow">Sombra</button>
                    <button type="button" class="tvz-pill-btn tvz-bg-pill ${curBg === 'box' ? 'is-active' : ''}" data-bg="box">Caixa</button>
                </div>
            </div>
        </div>`;

        const backBtn = panel.querySelector('.tvz-sub-back-to-list');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                session.activeView = 'list';
                renderSubtitlesFlyout(session);
            });
        }

        const closeBtn = panel.querySelector('.tvz-sub-close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                session.openedFromSettings = false;
                toggleSubtitlesFlyout(session, false);
            });
        }

        panel.querySelectorAll('.tvz-delay-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const step = parseFloat(btn.getAttribute('data-step') || '0');
                let nextDelay = step === 0 ? 0 : Math.round(((session.subDelay || 0) + step) * 10) / 10;
                nextDelay = Math.max(-10, Math.min(10, nextDelay));
                setSubtitleDelay(session, nextDelay);
                renderSubtitlesFlyout(session);
            });
        });

        const slider = panel.querySelector('.tvz-delay-slider');
        if (slider) {
            slider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                setSubtitleDelay(session, val);
                const disp = panel.querySelector('.tvz-delay-value');
                if (disp) disp.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)}s`;
            });
        }

        panel.querySelectorAll('.tvz-size-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                const size = parseInt(btn.getAttribute('data-size') || '100', 10);
                setPlayerPref('subtitle_size', size);
                applySubtitleStyles(session.art);
                renderSubtitlesFlyout(session);
            });
        });

        panel.querySelectorAll('.tvz-color-swatch').forEach(btn => {
            btn.addEventListener('click', () => {
                const color = btn.getAttribute('data-color') || '#ffffff';
                setPlayerPref('subtitle_color', color);
                applySubtitleStyles(session.art);
                renderSubtitlesFlyout(session);
            });
        });

        panel.querySelectorAll('.tvz-bg-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                const bg = btn.getAttribute('data-bg') || 'shadow';
                setPlayerPref('subtitle_bg', bg);
                applySubtitleStyles(session.art);
                renderSubtitlesFlyout(session);
            });
        });
        return;
    }

    const subtitles = session.subtitles || [];
    const activeUrl = session.activeSubtitleUrl;
    const isDrilldown = Boolean(session.activeLangDrilldown);

    let html = '';

    // Header
    if (isDrilldown) {
        html += `
        <div class="tvz-sub-header tvz-sub-header-drilldown">
            <div class="tvz-sub-header-left">
                <button type="button" class="tvz-panel-back-btn tvz-sub-back-btn" title="Voltar" aria-label="Voltar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <span class="tvz-sub-title">${escapeHtml(session.activeLangDrilldownLabel || 'Voltar')}</span>
            </div>
        </div>`;
    } else {
        html += `
        <div class="tvz-sub-header tvz-sub-header-main">
            <div class="tvz-sub-header-left">
                <button type="button" class="tvz-panel-back-btn tvz-sub-close-btn" title="Voltar" aria-label="Voltar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <span class="tvz-sub-title">Legendas</span>
            </div>
            <div class="tvz-sub-header-right">
                <button type="button" class="tvz-panel-action-btn tvz-sub-custom-trigger" title="Personalizar sincronia e aparência">Customizar</button>
            </div>
        </div>`;
    }

    html += '<div class="tvz-sub-list">';

    if (isDrilldown) {
        const groupSubs = subtitles.filter(s => normLang(s.lang) === session.activeLangDrilldown);
        // Native tracks first in drilldown list
        groupSubs.sort((a, b) => (b.isNative ? 1 : 0) - (a.isNative ? 1 : 0));
        groupSubs.forEach((sub, idx) => {
            const isSelected = activeUrl === (sub.url || sub.file);
            const releaseLabel = sub.isNative
                ? `${sub.label || 'Original da Fonte'}`
                : (sub.release || `Versão ${idx + 1}`);
            html += `
            <div class="tvz-sub-item ${isSelected ? 'is-selected' : ''}" data-url="${escapeAttr(sub.url || sub.file)}" data-lang="${escapeAttr(sub.lang)}">
                <div class="tvz-sub-item-left">
                    <span class="tvz-sub-item-text">${escapeHtml(releaseLabel)}</span>
                    ${sub.isNative ? '<span class="tvz-sub-badge">Fonte</span>' : ''}
                </div>
                <div class="tvz-sub-item-right">
                    ${isSelected ? '<span class="tvz-sub-check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></span>' : ''}
                </div>
            </div>`;
        });
    } else {
        const isOff = !activeUrl;
        html += `
        <div class="tvz-sub-item ${isOff ? 'is-selected' : ''}" data-url="" data-lang="off">
            <div class="tvz-sub-item-left">
                <span class="tvz-sub-item-text">Desativada</span>
            </div>
            <div class="tvz-sub-item-right">
                ${isOff ? '<span class="tvz-sub-check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></span>' : ''}
            </div>
        </div>`;

        // Group subtitles by normalized language
        const groups = {};
        subtitles.forEach(sub => {
            const k = normLang(sub.lang);
            if (!groups[k]) {
                groups[k] = {
                    key: k,
                    label: LANG_NAMES[k] || sub.label || k.toUpperCase(),
                    items: []
                };
            }
            groups[k].items.push(sub);
        });

        const sortedGroups = Object.values(groups).sort((a, b) => {
            const pA = LANG_PRIORITIES[a.key] || 99;
            const pB = LANG_PRIORITIES[b.key] || 99;
            return pA - pB;
        });

        sortedGroups.forEach(group => {
            const langKey = group.key;
            const items = group.items;
            const hasActiveInGroup = items.some(s => (s.url || s.file) === activeUrl);
            const activeSubInGroup = items.find(s => (s.url || s.file) === activeUrl);

            if (items.length === 1) {
                const sub = items[0];
                const isSelected = activeUrl === (sub.url || sub.file);
                html += `
                <div class="tvz-sub-item ${isSelected ? 'is-selected' : ''}" data-url="${escapeAttr(sub.url || sub.file)}" data-lang="${escapeAttr(sub.lang)}">
                    <div class="tvz-sub-item-left">
                        ${getFlagSvg(langKey)}
                        <span class="tvz-sub-item-text">${escapeHtml(group.label)}</span>
                        ${sub.isNative ? '<span class="tvz-sub-badge">Original da Fonte</span>' : ''}
                    </div>
                    <div class="tvz-sub-item-right">
                        ${isSelected ? '<span class="tvz-sub-check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></span>' : ''}
                    </div>
                </div>`;
            } else {
                html += `
                <div class="tvz-sub-item ${hasActiveInGroup ? 'is-selected' : ''}" data-drill="${escapeAttr(langKey)}" data-label="${escapeAttr(group.label)}">
                    <div class="tvz-sub-item-left">
                        ${getFlagSvg(langKey)}
                        <span class="tvz-sub-item-text">${escapeHtml(group.label)}</span>
                        ${activeSubInGroup && activeSubInGroup.isNative ? '<span class="tvz-sub-badge">Fonte</span>' : ''}
                    </div>
                    <div class="tvz-sub-item-right">
                        <span class="tvz-sub-count">${items.length}</span>
                        <span class="tvz-sub-chevron"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></span>
                    </div>
                </div>`;
            }
        });

        if (session.fetchingSubtitles) {
            html += `
            <div class="tvz-sub-item" style="opacity: 0.65; cursor: default;">
                <div class="tvz-sub-item-left" style="gap: 8px;">
                    <svg class="tvz-sub-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                    <span class="tvz-sub-item-text" style="font-size: 13px;">Buscando legendas online...</span>
                </div>
            </div>`;
        } else if (subtitles.length === 0) {
            html += `
            <div class="tvz-sub-item" style="opacity: 0.6; cursor: default;">
                <div class="tvz-sub-item-left">
                    <span class="tvz-sub-item-text" style="font-size: 13px;">Nenhuma legenda encontrada</span>
                </div>
            </div>`;
        }

        html += `
        <div class="tvz-sub-divider"></div>
        <label class="tvz-sub-item tvz-sub-upload-trigger" role="button">
            <div class="tvz-sub-item-left">
                <span class="tvz-sub-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                </span>
                <span class="tvz-sub-item-text">Enviar arquivo (.srt / .vtt)</span>
            </div>
            <input type="file" accept=".srt,.vtt" class="tvz-sub-file-input" style="display:none">
        </label>`;
    }
    html += '</div>';

    panel.innerHTML = html;

    panel.querySelectorAll('.tvz-sub-item').forEach(el => {
        el.addEventListener('click', (e) => {
            if (e.target && e.target.tagName === 'INPUT') return;

            const drillLang = el.getAttribute('data-drill');
            if (drillLang) {
                session.activeLangDrilldown = drillLang;
                session.activeLangDrilldownLabel = el.getAttribute('data-label') || '';
                renderSubtitlesFlyout(session);
                return;
            }

            const url = el.getAttribute('data-url');
            if (url !== null) {
                const lang = el.getAttribute('data-lang');
                session.userToggledSubtitles = true;
                session.activeSubtitleUrl = url || null;
                setPlayerPref('subtitle', url ? (lang || null) : 'off');
                if (!url) {
                    session.art.subtitle.show = false;
                    disableEmbeddedTextTracks(session.art);
                    updateSubtitlesControlActiveState(session);
                    renderSubtitlesFlyout(session);
                    refreshSubtitleMenu(session);
                } else {
                    patchArtplayerSubtitleEngine(session.art);
                    const matchedSub = (session.subtitles || []).find(s => (s.url || s.file) === url);
                    const name = matchedSub ? (matchedSub.release || matchedSub.label || 'Legenda') : 'Legenda';
                    (async () => {
                        try {
                            await session.art.subtitle.switch(url, { name, type: 'vtt' });
                            session.art.subtitle.show = true;
                            disableEmbeddedTextTracks(session.art);
                            applySubtitleStyles(session.art);
                        } catch (err) {
                            console.warn('[Subtitles] Falha ao carregar faixa selecionada:', err);
                            const sameLangSubs = matchedSub
                                ? (session.subtitles || []).filter(s => s.lang === matchedSub.lang && (s.url || s.file) !== url)
                                : [];
                            if (sameLangSubs.length > 0) {
                                const fallback = sameLangSubs[0];
                                const fbUrl = fallback.url || fallback.file;
                                const fbName = fallback.release || fallback.label || 'Legenda alternativa';
                                if (session.art.notice) session.art.notice.show = 'Legenda indisponível. Tentando alternativa...';
                                try {
                                    await session.art.subtitle.switch(fbUrl, { name: fbName, type: 'vtt' });
                                    session.activeSubtitleUrl = fbUrl;
                                    session.art.subtitle.show = true;
                                    disableEmbeddedTextTracks(session.art);
                                    applySubtitleStyles(session.art);
                                    renderSubtitlesFlyout(session);
                                    updateSubtitlesControlActiveState(session);
                                    return;
                                } catch (fbErr) {}
                            }
                            if (session.art.notice) session.art.notice.show = 'Não foi possível carregar a legenda.';
                        }
                        updateSubtitlesControlActiveState(session);
                        renderSubtitlesFlyout(session);
                        refreshSubtitleMenu(session);
                    })();
                }
            }
        });
    });

    const backBtn = panel.querySelector('.tvz-sub-back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            session.activeLangDrilldown = null;
            renderSubtitlesFlyout(session);
        });
    }

    const backToSettings = panel.querySelector('.tvz-sub-back-to-settings');
    if (backToSettings) {
        backToSettings.addEventListener('click', (e) => {
            e.stopPropagation();
            session.openedFromSettings = false;
            toggleSubtitlesFlyout(session, false);
            toggleSettingsFlyout(session, true);
        });
    }

    panel.querySelectorAll('.tvz-sub-close-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (session.openedFromSettings) {
                session.openedFromSettings = false;
                toggleSubtitlesFlyout(session, false);
                toggleSettingsFlyout(session, true);
            } else {
                session.openedFromSettings = false;
                toggleSubtitlesFlyout(session, false);
            }
        });
    });

    const customTrigger = panel.querySelector('.tvz-sub-custom-trigger');
    if (customTrigger) {
        customTrigger.addEventListener('click', () => {
            session.activeView = 'customize';
            renderSubtitlesFlyout(session);
        });
    }

    const fileInput = panel.querySelector('.tvz-sub-file-input');
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                const text = event.target.result;
                const vttText = srtToVtt(text);
                const blob = new Blob([vttText], { type: 'text/vtt;charset=utf-8' });
                const blobUrl = URL.createObjectURL(blob);
                const customTrack = {
                    id: `local_${Date.now()}`,
                    label: file.name.replace(/\.[^.]+$/, '') || 'Legenda Local',
                    lang: 'pt-BR',
                    url: blobUrl,
                    isNative: false,
                    isCustom: true
                };
                session.subtitles.unshift(customTrack);
                session.userToggledSubtitles = true;
                session.activeSubtitleUrl = blobUrl;
                patchArtplayerSubtitleEngine(session.art);
                session.art.subtitle.switch(blobUrl, { name: customTrack.label, type: 'vtt' });
                disableEmbeddedTextTracks(session.art);
                session.art.subtitle.show = true;
                updateSubtitlesControlActiveState(session);
                renderSubtitlesFlyout(session);
                refreshSubtitleMenu(session);
                showToast('Legenda personalizada carregada!');
            };
            reader.readAsText(file, 'utf-8');
        });
    }
}

export function patchArtplayerSubtitleEngine(art) {
    if (!art || !art.subtitle || art._tvzSubEnginePatched) return;
    art._tvzSubEnginePatched = true;

    try {
        Object.defineProperty(art.subtitle, 'textTrack', {
            get() {
                if (art.template && art.template.$track && art.template.$track.track) {
                    return art.template.$track.track;
                }
                return art.template?.$video?.textTracks?.[0] || null;
            },
            configurable: true
        });

        Object.defineProperty(art.subtitle, 'activeCue', {
            get() {
                const track = this.textTrack;
                return track && track.activeCues ? track.activeCues[0] : null;
            },
            configurable: true
        });
    } catch (e) {
        console.warn('[PlayerEngine] Subtitle engine patch notice:', e);
    }
}

export function disableEmbeddedTextTracks(art) {
    try {
        const video = art?.template?.$video;
        if (video && video.textTracks) {
            for (let i = 0; i < video.textTracks.length; i++) {
                const track = video.textTracks[i];
                if (art.template?.$track && track === art.template.$track.track) continue;
                track.mode = 'disabled';
            }
        }
    } catch (e) {}
}

function cleanSubStr(str) {
    if (!str) return '';
    return str
        .replace(/\\N/g, '<br>')
        .replace(/\{[^}]*\}/g, '')
        .replace(/&lt;(?!\/?(br)\b)[^&>]*&gt;/gi, '')
        .replace(/<(?!\/?(br)\b)[^>]+>/gi, '')
        .replace(/&lt;\/?(?:[a-zA-Z][^&>]*|i|b|u)&gt;/gi, '')
        .replace(/<\/?[a-zA-Z][^>]*>/gi, '')
        .trim();
}

function installSubtitleSanitizer(art) {
    patchArtplayerSubtitleEngine(art);
    if (!art || !art.template || !art.template.$subtitle || art._tvzSubSanitizer) return;
    art._tvzSubSanitizer = true;

    let isSanitizing = false;
    function sanitizeSubtitleDom(el) {
        if (!el || isSanitizing) return;
        isSanitizing = true;
        try {
            const nodes = el.querySelectorAll('p, span, .art-subtitle-line');
            if (nodes && nodes.length > 0) {
                nodes.forEach(node => {
                    const text = node.innerHTML || '';
                    if (text && (text.includes('{') || text.includes('\\N') || text.includes('<') || text.includes('&lt;'))) {
                        const cleaned = cleanSubStr(text);
                        if (cleaned !== text) node.innerHTML = cleaned;
                    }
                });
            } else if (el.innerHTML && (el.innerHTML.includes('{') || el.innerHTML.includes('\\N') || el.innerHTML.includes('<') || el.innerHTML.includes('&lt;'))) {
                const cleaned = cleanSubStr(el.innerHTML);
                if (cleaned !== el.innerHTML) el.innerHTML = cleaned;
            }
        } finally {
            isSanitizing = false;
        }
    }

    art.on('subtitleUpdate', () => {
        sanitizeSubtitleDom(art.template.$subtitle);
    });

    if (window.MutationObserver) {
        const observer = new MutationObserver(() => {
            sanitizeSubtitleDom(art.template.$subtitle);
        });
        observer.observe(art.template.$subtitle, { childList: true, subtree: true, characterData: true });
        art.on('destroy', () => observer.disconnect());
    }
}

function installSubtitleControl(session) {
    const art = session.art;
    if (!art || art.tvzSubtitlesInstalled) return;
    art.tvzSubtitlesInstalled = true;

    // Restore subtitle delay offset for this title
    const savedDelay = getStoredSubtitleDelay(session);
    if (savedDelay !== 0) {
        session.subDelay = savedDelay;
        art.subtitleOffset = savedDelay;
    }

    createSubtitlesFlyout(session);

    // Fallback if controls array was not created on instantiation
    if (art.controls && !art.template.$controls?.querySelector('.art-control-subtitle-btn')) {
        try {
            art.controls.add({
                name: 'tvz-subtitles-btn',
                position: 'right',
                index: 15,
                html: `<i class="art-icon art-control-subtitle-btn" role="button" aria-label="Legendas (C)" title="Legendas (C)">${NATIVE_ICONS.subtitle}</i>`,
                click: () => {
                    session.openedFromSettings = false;
                    toggleSubtitlesFlyout(session);
                }
            });
        } catch (e) {
            // Optional control
        }
    }

    refreshSubtitleMenu(session);
    updateSubtitlesControlActiveState(session);
}

/* ============================================================
   TVZINHA SETTINGS FLYOUT (Atlantic-inspired Frosted Glass UI)
   ============================================================ */

function getQualityDisplay(session) {
    if (session.autoMode) {
        const q = activeQuality(session);
        return q ? `Auto (${qualityText(q)})` : 'Auto';
    }
    return session.lockedQuality ? `${session.lockedQuality}p` : 'Auto';
}

function getAudioDisplay(session) {
    const hls = session.hls;
    if (hls && Array.isArray(hls.audioTracks) && hls.audioTracks.length > 1 && hls.audioTrack >= 0) {
        const trk = hls.audioTracks[hls.audioTrack];
        return trk ? (trk.name || trk.lang || `Áudio ${hls.audioTrack + 1}`) : 'Padrão';
    }
    const currentSrc = session.sources && session.sources[session.currentIndex];
    const hasDub = session.sources && session.sources.some(s => s.isDubbed && s.alive !== false);
    const hasSub = session.sources && session.sources.some(s => s.isSubbed && s.alive !== false);
    if (hasDub && hasSub && currentSrc) {
        if (currentSrc.isDubbed) return 'Dublado';
        if (currentSrc.isSubbed) return 'Original';
    }
    return 'Padrão';
}

function getSubtitlesDisplay(session) {
    const art = session.art;
    if (!art || !art.subtitle || !art.subtitle.show || !session.activeSubtitleUrl) {
        return 'Desativada';
    }
    const currentSub = session.subtitles && session.subtitles.find(s => (s.url || s.file) === session.activeSubtitleUrl);
    return currentSub ? (currentSub.release || currentSub.label || 'Ativada') : 'Ativada';
}

function getSpeedDisplay(session) {
    const rate = session.art?.playbackRate || 1;
    return rate === 1 ? 'Normal' : `${rate}x`;
}

function getFitDisplay(session) {
    return storedFit() === 'cover' ? 'Preencher' : 'Ajustar';
}

function createSettingsFlyout(session) {
    const art = session.art;
    const player = art && art.template && art.template.$player;
    if (!player) return;

    let backdrop = player.querySelector(`.tvz-settings-backdrop[data-session="${session.id}"]`);
    if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'tvz-settings-backdrop';
        backdrop.dataset.session = String(session.id);
        player.appendChild(backdrop);
    }

    let panel = player.querySelector(`.tvz-settings-panel[data-session="${session.id}"]`);
    if (!panel) {
        panel = document.createElement('div');
        panel.className = 'tvz-settings-panel';
        panel.dataset.session = String(session.id);
        player.appendChild(panel);
    }

    session.settingsBackdrop = backdrop;
    session.settingsFlyoutPanel = panel;
    session.settingsView = session.settingsView || 'main';

    ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click'].forEach(evt => {
        panel.addEventListener(evt, (e) => e.stopPropagation(), { passive: false });
    });

    const onBackdropDismiss = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSettingsFlyout(session, false);
    };
    ['pointerdown', 'touchstart', 'click'].forEach(evt => {
        backdrop.addEventListener(evt, onBackdropDismiss, { passive: false });
    });

    // Intercept clicks on the Artplayer gear control button
    art.template.$controls?.addEventListener('click', (e) => {
        const btn = e.target.closest('.art-control-setting');
        if (btn) {
            e.preventDefault();
            e.stopPropagation();
            toggleSettingsFlyout(session);
        }
    }, true);

    const onDocPointerDown = (e) => {
        if (!panel.classList.contains('is-open')) return;
        if (!panel.contains(e.target) && !e.target.closest('.art-control-setting')) {
            toggleSettingsFlyout(session, false);
        }
    };
    document.addEventListener('pointerdown', onDocPointerDown);

    art.on('destroy', () => {
        document.removeEventListener('pointerdown', onDocPointerDown);
        try { if (backdrop) backdrop.remove(); } catch (e) {}
        try { if (panel) panel.remove(); } catch (e) {}
    });

    renderSettingsFlyout(session);
}

function renderSettingsFlyout(session) {
    const panel = session.settingsFlyoutPanel;
    const art = session.art;
    if (!panel || !art) return;

    const currentView = session.settingsView || 'main';

    if (currentView === 'main') {
        const isSubtitlesActive = Boolean(art.subtitle && art.subtitle.show && session.activeSubtitleUrl);
        const isEndTimeActive = getPlayerPrefs().show_end_time !== false;
        panel.innerHTML = `
            <div class="tvz-settings-header">
                <div class="tvz-settings-header-left">
                    <button type="button" class="tvz-panel-back-btn tvz-settings-close-btn" title="Voltar" aria-label="Voltar">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                    <span class="tvz-settings-title-text">Configurações</span>
                </div>
            </div>
            <div class="tvz-settings-body">
                <div class="tvz-settings-grid">
                    <button type="button" class="tvz-setting-tile" data-action="view-quality">
                        <div class="tvz-setting-tile-top">
                            <span class="tvz-setting-tile-icon tvz-icon-hq">HQ</span>
                            <span class="tvz-setting-tile-label">QUALIDADE</span>
                        </div>
                        <div class="tvz-setting-tile-value">${escapeHtml(getQualityDisplay(session))}</div>
                    </button>

                    <button type="button" class="tvz-setting-tile" data-action="view-audio">
                        <div class="tvz-setting-tile-top">
                            ${NATIVE_ICONS.audio}
                            <span class="tvz-setting-tile-label">ÁUDIO</span>
                        </div>
                        <div class="tvz-setting-tile-value">${escapeHtml(getAudioDisplay(session))}</div>
                    </button>

                    <button type="button" class="tvz-setting-tile" data-action="watch-party">
                        <div class="tvz-setting-tile-top">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                            <span class="tvz-setting-tile-label">WATCH PARTY</span>
                        </div>
                        <div class="tvz-setting-tile-value tvz-val-muted">Em breve</div>
                    </button>

                    <button type="button" class="tvz-setting-tile" data-action="view-speed">
                        <div class="tvz-setting-tile-top">
                            ${NATIVE_ICONS.speed}
                            <span class="tvz-setting-tile-label">VELOCIDADE</span>
                        </div>
                        <div class="tvz-setting-tile-value">${escapeHtml(getSpeedDisplay(session))}</div>
                    </button>
                </div>

                <div class="tvz-settings-divider"></div>

                <div class="tvz-settings-list">
                    <div class="tvz-setting-row tvz-setting-toggle-row" data-action="open-subtitles-panel">
                        <div class="tvz-setting-row-left">
                            ${NATIVE_ICONS.subtitle}
                            <span>Ativar Legendas</span>
                        </div>
                        <div class="tvz-setting-row-right">
                            <label class="tvz-toggle-switch">
                                <input type="checkbox" class="tvz-subtitles-toggle-input" ${isSubtitlesActive ? 'checked' : ''}>
                                <span class="tvz-toggle-slider"></span>
                            </label>
                            <svg class="tvz-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                        </div>
                    </div>

                    <button type="button" class="tvz-setting-row" data-action="view-fit">
                        <div class="tvz-setting-row-left">
                            ${NATIVE_ICONS.fit}
                            <span>Ajuste de Tela</span>
                        </div>
                        <div class="tvz-setting-row-right">
                            <span class="tvz-setting-row-val">${escapeHtml(getFitDisplay(session))}</span>
                            <svg class="tvz-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                        </div>
                    </button>

                    <div class="tvz-setting-row tvz-setting-toggle-row" data-action="toggle-end-time">
                        <div class="tvz-setting-row-left">
                            ${NATIVE_ICONS.clock}
                            <span>Exibir horário de término</span>
                        </div>
                        <div class="tvz-setting-row-right">
                            <label class="tvz-toggle-switch">
                                <input type="checkbox" class="tvz-end-time-toggle-input" ${isEndTimeActive ? 'checked' : ''}>
                                <span class="tvz-toggle-slider"></span>
                            </label>
                        </div>
                    </div>

                    ${canCastToApp() ? `
                    <button type="button" class="tvz-setting-row" data-action="trigger-cast">
                        <div class="tvz-setting-row-left">
                            ${NATIVE_ICONS.cast}
                            <span>Transmissão (Cast)</span>
                        </div>
                        <div class="tvz-setting-row-right">
                            <span class="tvz-setting-row-val">Web Video Caster</span>
                            <svg class="tvz-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                        </div>
                    </button>` : ''}
                </div>
            </div>
        `;

        panel.querySelector('.tvz-settings-close-btn')?.addEventListener('click', () => toggleSettingsFlyout(session, false));

        panel.querySelector('[data-action="view-quality"]')?.addEventListener('click', () => {
            session.settingsView = 'quality';
            renderSettingsFlyout(session);
        });
        panel.querySelector('[data-action="view-audio"]')?.addEventListener('click', () => {
            session.settingsView = 'audio';
            renderSettingsFlyout(session);
        });
        panel.querySelector('[data-action="watch-party"]')?.addEventListener('click', () => {
            showToast('Watch Party em breve no Tvzinha!');
        });
        panel.querySelector('[data-action="view-speed"]')?.addEventListener('click', () => {
            session.settingsView = 'speed';
            renderSettingsFlyout(session);
        });
        panel.querySelector('[data-action="open-subtitles-panel"]')?.addEventListener('click', (e) => {
            if (e.target.closest('.tvz-toggle-switch')) return;
            session.openedFromSettings = true;
            toggleSettingsFlyout(session, false);
            toggleSubtitlesFlyout(session, true);
        });
        panel.querySelector('[data-action="view-fit"]')?.addEventListener('click', () => {
            session.settingsView = 'fit';
            renderSettingsFlyout(session);
        });
        panel.querySelector('[data-action="trigger-cast"]')?.addEventListener('click', () => {
            const source = session.sources && session.sources[session.currentIndex];
            if (source && isSessionLive(session)) {
                art.pause();
                window.location.href = castIntentUrl(source.url, session.title, isHlsSource(source));
            }
        });

        panel.querySelector('.tvz-end-time-toggle-input')?.addEventListener('change', (e) => {
            const enabled = e.target.checked;
            setPlayerPref('show_end_time', enabled);
            if (session) {
                session.timeDisplayMode = enabled ? 'end_time' : 'duration';
            }
            try {
                localStorage.setItem('tvz-mobile-time-mode', enabled ? 'end_time' : 'duration');
            } catch (_) {}
            updatePlayerEndTime(session);
        });

        const toggleInput = panel.querySelector('.tvz-subtitles-toggle-input');
        if (toggleInput) {
            toggleInput.addEventListener('change', (e) => {
                const checked = e.target.checked;
                session.userToggledSubtitles = true;
                if (!checked) {
                    art.subtitle.show = false;
                    session.activeSubtitleUrl = null;
                    setPlayerPref('subtitle', 'off');
                } else {
                    const bestIdx = defaultSubtitleIndex(session.subtitles || []);
                    if (bestIdx >= 0 && session.subtitles && session.subtitles[bestIdx]) {
                        const targetSub = session.subtitles[bestIdx];
                        session.activeSubtitleUrl = targetSub.url || targetSub.file;
                        patchArtplayerSubtitleEngine(art);
                        art.subtitle.switch(session.activeSubtitleUrl, { name: targetSub.release || targetSub.label, type: 'vtt' })
                            .then(() => {
                                art.subtitle.show = true;
                                disableEmbeddedTextTracks(art);
                                applySubtitleStyles(art);
                            })
                            .catch(() => {});
                        setPlayerPref('subtitle', targetSub.lang || 'pt');
                    } else {
                        art.subtitle.show = true;
                    }
                }
                updateSubtitlesControlActiveState(session);
                renderSettingsFlyout(session);
            });
        }
        return;
    }

    // Subviews rendering:
    let subTitle = '';
    let bodyHtml = '';

    if (currentView === 'quality') {
        subTitle = 'Qualidade';
        const entries = session.qualityEntries || buildQualityEntries(session);
        session.qualityEntries = entries;

        const isAuto = Boolean(session.autoMode);
        bodyHtml += `
            <button type="button" class="tvz-settings-option ${isAuto ? 'is-active' : ''}" data-val="auto">
                <span>${autoLabel(session)}</span>
                ${isAuto ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
            </button>
        `;

        for (const quality of entries.keys()) {
            const isActive = !session.autoMode && session.lockedQuality === quality;
            bodyHtml += `
                <button type="button" class="tvz-settings-option ${isActive ? 'is-active' : ''}" data-val="${quality}">
                    <span>${qualityLabel(quality)}</span>
                    ${isActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
            `;
        }

        if (qualitySearchCandidates(session, true).length) {
            bodyHtml += `
                <button type="button" class="tvz-settings-option" data-val="search">
                    <span>${session.qualitySearching ? 'Buscando qualidade melhor...' : 'Buscar qualidade melhor'}</span>
                </button>
            `;
        }
    } else if (currentView === 'audio') {
        subTitle = 'Áudio';
        const hls = session.hls;
        const currentSrc = session.sources && session.sources[session.currentIndex];
        const hasDub = session.sources && session.sources.some(s => s.isDubbed && s.alive !== false);
        const hasSub = session.sources && session.sources.some(s => s.isSubbed && s.alive !== false);

        if (hls && Array.isArray(hls.audioTracks) && hls.audioTracks.length > 1) {
            hls.audioTracks.forEach((trk, idx) => {
                const isActive = idx === hls.audioTrack;
                bodyHtml += `
                    <button type="button" class="tvz-settings-option ${isActive ? 'is-active' : ''}" data-track-index="${idx}">
                        <span>${escapeHtml(trk.name || trk.lang || `Áudio ${idx + 1}`)}</span>
                        ${isActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                    </button>
                `;
            });
        } else if (hasDub && hasSub && currentSrc) {
            const isDubActive = Boolean(currentSrc.isDubbed);
            const isSubActive = Boolean(currentSrc.isSubbed);
            bodyHtml += `
                <button type="button" class="tvz-settings-option ${isDubActive ? 'is-active' : ''}" data-audio-mode="dubbed">
                    <span>Dublado (Português)</span>
                    ${isDubActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
                <button type="button" class="tvz-settings-option ${isSubActive ? 'is-active' : ''}" data-audio-mode="subtitled">
                    <span>Áudio Original</span>
                    ${isSubActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
            `;
        } else {
            bodyHtml += `
                <button type="button" class="tvz-settings-option is-active" data-val="default">
                    <span>Padrão / Original</span>
                    <span class="tvz-option-check">${NATIVE_ICONS.check}</span>
                </button>
            `;
        }
    } else if (currentView === 'subtitles') {
        subTitle = 'Legendas';
        const subtitles = session.subtitles || [];
        const isOff = !art.subtitle?.show || !session.activeSubtitleUrl;

        bodyHtml += `
            <button type="button" class="tvz-settings-option ${isOff ? 'is-active' : ''}" data-sub-url="off">
                <span>Desativada</span>
                ${isOff ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
            </button>
        `;

        subtitles.forEach(sub => {
            const url = sub.url || sub.file;
            const isActive = !isOff && session.activeSubtitleUrl === url;
            const label = sub.release || sub.label || normLang(sub.lang);
            bodyHtml += `
                <button type="button" class="tvz-settings-option ${isActive ? 'is-active' : ''}" data-sub-url="${escapeHtml(url)}">
                    <span>${escapeHtml(label)}</span>
                    ${isActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
            `;
        });
    } else if (currentView === 'speed') {
        subTitle = 'Velocidade';
        const currentRate = art.playbackRate || 1;
        const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
        speeds.forEach(s => {
            const isActive = Math.abs(currentRate - s) < 0.05;
            const label = s === 1 ? 'Normal (1x)' : `${s}x`;
            bodyHtml += `
                <button type="button" class="tvz-settings-option ${isActive ? 'is-active' : ''}" data-speed="${s}">
                    <span>${label}</span>
                    ${isActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
            `;
        });
    } else if (currentView === 'fit') {
        subTitle = 'Ajuste de Tela';
        const currentFit = storedFit();
        const options = [
            { value: 'contain', label: 'Ajustar (Original)' },
            { value: 'cover', label: 'Preencher tela' }
        ];
        options.forEach(opt => {
            const isActive = currentFit === opt.value;
            bodyHtml += `
                <button type="button" class="tvz-settings-option ${isActive ? 'is-active' : ''}" data-fit="${opt.value}">
                    <span>${opt.label}</span>
                    ${isActive ? `<span class="tvz-option-check">${NATIVE_ICONS.check}</span>` : ''}
                </button>
            `;
        });
    } else if (currentView === 'subtitle_settings') {
        subTitle = 'Estilo da Legenda';
        const prefs = getPlayerPrefs();
        const curSize = prefs.subtitle_size || 100;
        const curColor = prefs.subtitle_color || '#ffffff';
        const curBg = prefs.subtitle_bg || 'shadow';

        bodyHtml += `
            <div class="tvz-sub-settings-group">
                <span class="tvz-sub-settings-label">Tamanho da Fonte</span>
                <div class="tvz-sub-settings-chips">
                    ${[80, 100, 125, 150].map(sz => `
                        <button type="button" class="tvz-sub-chip ${curSize === sz ? 'is-active' : ''}" data-sub-size="${sz}">${sz}%</button>
                    `).join('')}
                </div>
            </div>

            <div class="tvz-sub-settings-group">
                <span class="tvz-sub-settings-label">Cor da Fonte</span>
                <div class="tvz-sub-settings-chips">
                    <button type="button" class="tvz-sub-chip ${curColor === '#ffffff' ? 'is-active' : ''}" data-sub-color="#ffffff">Branco</button>
                    <button type="button" class="tvz-sub-chip ${curColor === '#facc15' ? 'is-active' : ''}" data-sub-color="#facc15">Amarelo</button>
                    <button type="button" class="tvz-sub-chip ${curColor === '#38bdf8' ? 'is-active' : ''}" data-sub-color="#38bdf8">Ciano</button>
                </div>
            </div>

            <div class="tvz-sub-settings-group">
                <span class="tvz-sub-settings-label">Estilo de Fundo</span>
                <div class="tvz-sub-settings-chips">
                    <button type="button" class="tvz-sub-chip ${curBg === 'shadow' ? 'is-active' : ''}" data-sub-bg="shadow">Sombra</button>
                    <button type="button" class="tvz-sub-chip ${curBg === 'box' ? 'is-active' : ''}" data-sub-bg="box">Caixa</button>
                </div>
            </div>
        `;
    }

    panel.innerHTML = `
        <div class="tvz-settings-sub-header">
            <div class="tvz-settings-header-left">
                <button type="button" class="tvz-panel-back-btn tvz-settings-back-btn" title="Voltar" aria-label="Voltar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                </button>
                <span class="tvz-settings-sub-title">${subTitle}</span>
            </div>
        </div>
        <div class="tvz-settings-body">
            ${bodyHtml}
        </div>
    `;

    panel.querySelector('.tvz-settings-back-btn')?.addEventListener('click', () => {
        session.settingsView = 'main';
        renderSettingsFlyout(session);
    });

    if (currentView === 'quality') {
        panel.querySelectorAll('.tvz-settings-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const val = btn.getAttribute('data-val');
                if (val === 'search') {
                    searchBetterQuality(session, true);
                    renderSettingsFlyout(session);
                    return;
                }
                setPlayerPref('quality', val === 'auto' ? 'auto' : Number(val));
                selectNativeQuality(session, val);
                renderSettingsFlyout(session);
            });
        });
    } else if (currentView === 'audio') {
        panel.querySelectorAll('.tvz-settings-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const idxStr = btn.getAttribute('data-track-index');
                if (idxStr != null && session.hls) {
                    session.userSelectedAudio = true;
                    session.hls.audioTrack = Number(idxStr);
                    renderSettingsFlyout(session);
                    return;
                }
                const audioMode = btn.getAttribute('data-audio-mode');
                if (audioMode && Array.isArray(session.sources)) {
                    const currentSrc = session.sources[session.currentIndex];
                    const isAlreadyActive = (audioMode === 'dubbed' && currentSrc?.isDubbed) ||
                                            (audioMode === 'subtitled' && currentSrc?.isSubbed);
                    if (isAlreadyActive) return;

                    const curQuality = currentSrc?.quality || 1080;
                    let targetIdx = -1;
                    const candidates = session.sources
                        .map((s, idx) => ({ s, idx }))
                        .filter(({ s, idx }) => {
                            if (s.alive === false || (session.failed && session.failed.has(idx))) return false;
                            return audioMode === 'dubbed' ? s.isDubbed : s.isSubbed;
                        });

                    if (candidates.length) {
                        const sameQ = candidates.find(c => c.s.quality === curQuality);
                        targetIdx = (sameQ || candidates[0]).idx;
                    }

                    if (targetIdx >= 0 && targetIdx !== session.currentIndex) {
                        session.userSelectedAudio = true;
                        session.qualityEntries = null;
                        setPlayerPref('audio_mode', audioMode);
                        window.dispatchEvent(new CustomEvent('tvzinha:audioChanged', {
                            detail: { audioMode }
                        }));
                        remountFromMenu(session, targetIdx);
                        renderSettingsFlyout(session);
                    }
                }
            });
        });
    } else if (currentView === 'subtitles') {
        panel.querySelectorAll('.tvz-settings-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const subUrl = btn.getAttribute('data-sub-url');
                session.userToggledSubtitles = true;
                if (subUrl === 'off') {
                    art.subtitle.show = false;
                    session.activeSubtitleUrl = null;
                    setPlayerPref('subtitle', 'off');
                } else {
                    const targetSub = (session.subtitles || []).find(s => (s.url || s.file) === subUrl);
                    if (targetSub) {
                        session.activeSubtitleUrl = subUrl;
                        patchArtplayerSubtitleEngine(art);
                        art.subtitle.switch(subUrl, { name: targetSub.release || targetSub.label, type: 'vtt' })
                            .then(() => {
                                art.subtitle.show = true;
                                disableEmbeddedTextTracks(art);
                                applySubtitleStyles(art);
                            })
                            .catch(() => {});
                        setPlayerPref('subtitle', targetSub.lang || 'pt');
                    }
                }
                updateSubtitlesControlActiveState(session);
                renderSettingsFlyout(session);
            });
        });
    } else if (currentView === 'speed') {
        panel.querySelectorAll('.tvz-settings-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const s = Number(btn.getAttribute('data-speed'));
                art.playbackRate = s;
                setPlayerPref('playbackRate', s);
                renderSettingsFlyout(session);
            });
        });
    } else if (currentView === 'fit') {
        panel.querySelectorAll('.tvz-settings-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const val = btn.getAttribute('data-fit');
                applyFit(art, val);
                setPlayerPref('fit', val);
                renderSettingsFlyout(session);
            });
        });
    } else if (currentView === 'subtitle_settings') {
        panel.querySelectorAll('[data-sub-size]').forEach(btn => {
            btn.addEventListener('click', () => {
                const sz = Number(btn.getAttribute('data-sub-size'));
                setPlayerPref('subtitle_size', sz);
                applySubtitleStyles(art);
                renderSettingsFlyout(session);
            });
        });
        panel.querySelectorAll('[data-sub-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                const col = btn.getAttribute('data-sub-color');
                setPlayerPref('subtitle_color', col);
                applySubtitleStyles(art);
                renderSettingsFlyout(session);
            });
        });
        panel.querySelectorAll('[data-sub-bg]').forEach(btn => {
            btn.addEventListener('click', () => {
                const bg = btn.getAttribute('data-sub-bg');
                setPlayerPref('subtitle_bg', bg);
                applySubtitleStyles(art);
                renderSettingsFlyout(session);
            });
        });
    }
}

function toggleSettingsFlyout(session, forceState) {
    let panel = session.settingsFlyoutPanel;
    let backdrop = session.settingsBackdrop;
    if (!panel && session.art) {
        createSettingsFlyout(session);
        panel = session.settingsFlyoutPanel;
        backdrop = session.settingsBackdrop;
    }
    if (!panel) return;

    const willOpen = typeof forceState === 'boolean' ? forceState : !panel.classList.contains('is-open');
    if (willOpen) {
        if (session.subtitlesFlyoutPanel && typeof toggleSubtitlesFlyout === 'function') {
            toggleSubtitlesFlyout(session, false);
        }
        session.settingsView = 'main';
        renderSettingsFlyout(session);
        panel.classList.add('is-open');
        if (backdrop) backdrop.classList.add('is-open');
    } else {
        panel.classList.remove('is-open');
        if (backdrop) backdrop.classList.remove('is-open');
    }
}
