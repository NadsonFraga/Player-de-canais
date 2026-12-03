/**
 * TVZINHA ONLINE - Application Entrypoint (ESM Bootstrap)
 * Coordinates core state, modular engines, navigation, and exposes TvzinhaActions
 */

import { store } from './core/state.js?v=20261203_0930';
import { showToast } from './core/toast.js?v=20261203_0930';
import { TMDB_CACHE_KEY, TMDB_SERIES_CACHE_KEY, TMDB_ANIMES_CACHE_KEY } from './core/constants.js?v=20261203_0930';
import { initChannelsCatalog, selectChannelByName, renderChannelGridCards, renderHomeView } from './modules/channels.js?v=20261203_0930';
import { renderMatchesSection, openTeamSelectModal, closeTeamSelectModal } from './modules/sports.js?v=20261203_0930';
import { runWhenHomeIdle } from './core/activity.js?v=20261203_0930';
import { initMoviesView, resetMoviesViewState } from './modules/movies.js?v=20261203_0930';
import { initSeriesView, initAnimesView, playSeriesEpisode, stopSeriesPlayer, renderHomeContinueWatching, resetSeriesViewState, resetAnimesViewState } from './modules/series.js?v=20261203_0930';
import { setupSpaNavigation, switchAppView, closeMobileMenu, registerViewHook } from './navigation/router.js?v=20261203_0930';
import { setupTvRemoteNavigation } from './navigation/remote.js?v=20261203_0930';
import { initHistoryManager, pushNavLayer, popNavLayer, handleBackButton } from './navigation/historyManager.js?v=20261203_0930';
import { initHomeView, refreshHomeContent } from './modules/home.js?v=20261203_0930';
import { preloadPlayerLibs } from './player/engine.js?v=20261203_0930';
import { setupSiteFooter } from './modules/footer.js?v=20261203_0930';
import { setupTitlePage, openTitle, titleBack, closeTitlePage, readTitleFromAddress } from './modules/titlePage.js?v=20261203_0930';
import { setupHeader, openSearch } from './modules/header.js?v=20261203_0930';
import { setupCollection, renderCollection, openCollection } from './modules/collection.js?v=20261203_0930';
import { setupAccountPage, openAccountPage } from './modules/accountPage.js?v=20261203_0930';
import { refreshAccount } from './core/account.js?v=20261203_0930';
import { setupProfilePage, checkProfileOnStart, openProfilePicker } from './modules/profilePage.js?v=20261203_0930';
import { setupSync, syncNow } from './core/sync.js?v=20261203_0930';
import { setupSettingsPage, openSettingsPage } from './modules/settingsPage.js?v=20261203_0930';
import { installImageFallbacks } from './core/imageFallback.js?v=20261203_0930';

// Setup Adblock & DNS Disclaimer Modal
const ADBLOCK_STORAGE_KEY = 'tvzinha_adblock_ack_timestamp';

export function openAdblockModal() {
    const modal = document.getElementById("adblock-modal");
    if (modal) {
        const wasHidden = modal.classList.contains("hidden") || modal.style.display === "none";
        modal.classList.remove("hidden");
        modal.style.display = "flex";
        document.body.style.overflow = "hidden";
        const btnAck = document.getElementById("btn-adblock-ack");
        if (btnAck) btnAck.focus();
        if (wasHidden) {
            pushNavLayer('modal-adblock');
        }
    }
}

export function closeAdblockModal() {
    const modal = document.getElementById("adblock-modal");
    if (modal) {
        const wasOpen = !modal.classList.contains("hidden") && modal.style.display !== "none";
        modal.classList.add("hidden");
        modal.style.display = "none";
        document.body.style.overflow = "";
        if (wasOpen) {
            popNavLayer();
        }
    }
    try {
        localStorage.setItem(ADBLOCK_STORAGE_KEY, Date.now().toString());
    } catch (e) {}
}

function setupAdblockModalHandlers() {
    const modal = document.getElementById("adblock-modal");
    const btnAck = document.getElementById("btn-adblock-ack");
    const btnClose = document.getElementById("btn-close-adblock-modal");
    const btnCopyDns = document.getElementById("btn-copy-dns");

    if (btnAck) btnAck.onclick = closeAdblockModal;
    if (btnClose) btnClose.onclick = closeAdblockModal;
    if (modal) {
        modal.onclick = (e) => {
            if (e.target === modal) closeAdblockModal();
        };
    }

    if (btnCopyDns) {
        btnCopyDns.onclick = () => {
            const textToCopy = "dns.adguard-dns.com";
            navigator.clipboard.writeText(textToCopy).then(() => {
                const label = document.getElementById("copy-dns-label");
                btnCopyDns.classList.add("copied");
                if (label) label.textContent = "Copiado!";
                setTimeout(() => {
                    btnCopyDns.classList.remove("copied");
                    if (label) label.textContent = "Copiar";
                }, 2200);
            }).catch(() => {});
        };
    }

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("#btn-sidebar-adblock, #btn-hero-adblock, #btn-footer-adblock");
        if (btn) {
            e.preventDefault();
            openAdblockModal();
        }
    });
}

function checkAdblockNoticeStatus() {
    setupAdblockModalHandlers();
}

// 1. Expose Frozen Global Actions Bus (window.TvzinhaActions)
Object.defineProperty(window, 'TvzinhaActions', {
    value: Object.freeze({
        selectChannel: selectChannelByName,
        // Title page: openTitle('movie' | 'tv' | 'anime', item, { play, episode }); openMovie kept for the test scripts
        openTitle: openTitle,
        titleBack: titleBack,
        closeTitle: closeTitlePage,
        openSearch: openSearch,
        openCollection: openCollection,
        openAccount: openAccountPage,
        openProfiles: openProfilePicker,
        syncNow: syncNow,
        openSettings: openSettingsPage,
        openMovie: (movie, play = false) => openTitle('movie', movie, { play }),
        closeMovie: closeTitlePage,
        playEpisode: playSeriesEpisode,
        stopSeries: stopSeriesPlayer,
        switchView: switchAppView,
        openTeamModal: openTeamSelectModal,
        closeTeamModal: closeTeamSelectModal,
        openAdblockModal: openAdblockModal,
        closeAdblockModal: closeAdblockModal,
        handleBack: handleBackButton,
        toast: showToast,
        store: store
    }),
    writable: false,
    configurable: false
});

/**
 * Main application bootstrap function
 */
async function bootstrapApp() {
    console.log("[Tvzinha] Bootstrapping modern ES module architecture...");

    // Broken posters and logos fall back to our own images (no inline handlers: the CSP forbids inline script)
    installImageFallbacks();

    // A title link (?filme=ID, ?serie=ID, ?anime=ID): read now, the first tab switch clears the address
    const linkedTitle = readTitleFromAddress();

    // Initialize tiered history & mobile hardware back button manager
    initHistoryManager({ switchAppView, closeMobileMenu });

    // Register router view hooks for lazy/on-demand section initialization
    registerViewHook('home', () => {
        renderHomeContinueWatching();
        refreshHomeContent();
    });
    registerViewHook('tvLeave', () => {
        renderHomeView();
    });
    registerViewHook('tv', () => {
        if (!store.activeChannel) {
            renderChannelGridCards();
            renderMatchesSection();
        }
    });
    registerViewHook('movies', () => {
        initMoviesView();
    });
    registerViewHook('series', () => {
        initSeriesView();
    });
    registerViewHook('animes', () => {
        initAnimesView();
    });
    registerViewHook('collection', () => renderCollection());
    // Leaving a catalog tab: back to its start page next time (the tab switch already handled the history entry)
    registerViewHook('moviesLeave', () => resetMoviesViewState({ keepHistory: true }));
    registerViewHook('seriesLeave', () => resetSeriesViewState({ keepHistory: true }));
    registerViewHook('animesLeave', () => resetAnimesViewState({ keepHistory: true }));

    // Initialize SPA navigation & Smart TV Remote D-Pad controls
    setupSpaNavigation();
    setupTvRemoteNavigation();

    // Initialize UI controllers and run the profile gate before any network await so Home never flashes first
    try {
        setupSiteFooter();
        setupTitlePage();
        setupHeader();
        setupCollection();
        setupAccountPage();
        setupProfilePage();
        setupSettingsPage({ openAdblock: openAdblockModal });
        initHomeView();
        renderHomeContinueWatching();
        switchAppView('home');
        if (linkedTitle) openTitle(linkedTitle.kind, { id: linkedTitle.id });
        // Signed in with no profile picked yet, or back after 3 hours: "Quem está assistindo?" over the start
        checkProfileOnStart();
    } finally {
        document.documentElement.classList.remove('profile-gate-pending');
    }

    // Only when this browser's copy says someone is signed in: guests never call the server
    refreshAccount();
    // Signed in with a profile: what changed on the other devices comes in, and changes here go up
    setupSync();

    // Load TV channels catalog
    await initChannelsCatalog();

    // Render matches once channels catalog is ready
    renderMatchesSection();

    // Check adblock onboarding notice
    checkAdblockNoticeStatus();

    // Preload TMDB catalogs for instantaneous navigation, but only when the browser is idle on the home screen:
    // opening a channel or a title first must not compete with its stream for bandwidth.
    // Each catalog still loads by itself when its tab is opened (view hooks above).
    const hasCachedCatalogs = Boolean(
        localStorage.getItem(TMDB_CACHE_KEY) &&
        localStorage.getItem(TMDB_SERIES_CACHE_KEY) &&
        localStorage.getItem(TMDB_ANIMES_CACHE_KEY)
    );
    // If cache is missing on cold start, kick off preload almost immediately (100ms) so Home tracks populate
    // with covers right away; if already cached, wait 1500ms so initial channel/title interactions get priority.
    const idleDelay = hasCachedCatalogs ? 1500 : 100;

    runWhenHomeIdle(async () => {
        // Sequential staggered preload avoids hitting browser 6-connection domain limit
        await initMoviesView().catch(e => console.warn("[Preload] Movies:", e));
        refreshHomeContent();
        await initSeriesView().catch(e => console.warn("[Preload] Series:", e));
        refreshHomeContent();
        await initAnimesView().catch(e => console.warn("[Preload] Animes:", e));
        refreshHomeContent();
    }, idleDelay);

    // hls.js and Artplayer no longer block the start: fetch them once the browser is idle, on any tab,
    // so the first player opens right away (a player opened before that loads them itself)
    preloadPlayerLibs();

    console.log("[Tvzinha] Application bootstrap complete.");
}

// 2. Safe DOM ready check (prevent missed event race condition with type="module")
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
    bootstrapApp();
}
