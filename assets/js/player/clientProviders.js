/**
 * Tvzinha Online - Client-Side Stream Extractors (FenixFlix)
 * 
 * Executes directly in the user's browser to bypass Cloudflare-to-Cloudflare WAF / CF-Worker blocks,
 * utilizing the user's residential/mobile IP with open CORS (Access-Control-Allow-Origin: *).
 * Signs final proxy URLs through /api/resolve?action=sign for streams requiring custom Referer headers.
 */

import { STREAM_ENGINE_API_BASE } from '../core/constants.js?v=20261209_1726';
import { fetchTmdb } from '../core/tmdb.js?v=20261209_1726';

/* ============================================================
 * 0. STREAM SIGNING HELPER
 * ============================================================ */

function getApiBase() {
  if (STREAM_ENGINE_API_BASE) return STREAM_ENGINE_API_BASE;
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:8787';
}

/**
 * Signs an upstream stream URL through /api/resolve?action=sign to generate a valid /api/stream proxy URL.
 */
export async function signStreamUrl(url, referer = '', targetOrigin = '') {
  if (!url) return '';
  try {
    const params = new URLSearchParams({
      action: 'sign',
      url,
      referer,
      target_origin: targetOrigin
    });
    const res = await fetch(`${getApiBase()}/api/resolve?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.signed_url) {
        return data.signed_url;
      }
    }
  } catch (e) {
    console.warn('[ClientProviders] Erro ao assinar URL individual:', e);
  }
  return url;
}

/**
 * Signs multiple stream URLs in a single batch request via /api/resolve?action=sign_batch.
 */
export async function signStreamUrlsBatch(items) {
  if (!items || !items.length) return [];
  try {
    const res = await fetch(`${getApiBase()}/api/resolve?action=sign_batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        return data.items;
      }
    }
  } catch (e) {
    console.warn('[ClientProviders] Erro no batch sign, recorrendo a URLs individuais:', e);
  }
  // Fallback: sign individually
  return Promise.all(items.map(async (it) => {
    const signed = await signStreamUrl(it.url, it.referer || '', it.origin || '');
    return { ...it, signed_url: signed };
  }));
}


function getStreamHeaders(rawUrl) {
  const defaultHeaders = { referer: 'https://embedplayer2.xyz/', origin: 'https://embedplayer2.xyz' };
  if (!rawUrl) return defaultHeaders;
  try {
    const lower = rawUrl.toLowerCase();
    if (lower.includes('duckdns') || lower.includes('megafonte') || lower.includes('koyeb')) {
      return { referer: 'https://tvzinhaonline.pages.dev/', origin: '' };
    }
    if (lower.includes('zunderflix') || lower.includes('zunder')) {
      return { referer: 'https://zunderflix.lat/', origin: 'https://zunderflix.lat' };
    }
    if (lower.includes('hollymovies')) {
      return { referer: 'https://hollymovies.org/', origin: 'https://hollymovies.org' };
    }
    if (lower.includes('fenixhub') || lower.includes('fenixflix')) {
      return { referer: '', origin: '' };
    }
    if (lower.includes('embedplayer2') || lower.includes('playercdn')) {
      return { referer: 'https://embedplayer2.xyz/', origin: 'https://embedplayer2.xyz' };
    }
    const u = new URL(rawUrl);
    return { referer: `${u.origin}/`, origin: u.origin };
  } catch (e) {
    return defaultHeaders;
  }
}

export const STREMIO_FENIX_ENDPOINTS = [
  'https://fenixflix.fenixhub.online'
];

function cleanEmojis(text) {
  return String(text || '')
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{1FA70}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractClusterName(title) {
  const clean = cleanEmojis(title);
  const m = clean.match(/\b(Zeus|Badger|Hypex|Figgs|Hydra|Apollo|Ares|Thor|Odin|Atlas|Crown|Claudinha|Black|Farah|Zunder|Hollymovies)\b/i);
  if (m) return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
  const lines = String(title || '').split('\n').map(l => cleanEmojis(l)).filter(Boolean);
  const last = lines.length >= 3 ? lines[lines.length - 1] : '';
  return last && last.length <= 24 ? last : '';
}

function fenixQualityRank(q) {
  // Prioritize 1080p/720p web-compatible AAC streams ahead of 4K (often HEVC/MKV/E-AC-3 that fail in browsers)
  if (q === 1080) return 5;
  if (q === 1440) return 4;
  if (q === 720) return 3;
  if (q === 2160) return 2.5;
  if (q === 480) return 2;
  if (q === 360) return 1;
  return 0;
}

/* ============================================================
 * 1. FENIXFLIX (PT-BR Dublado Native Stream Aggregator)
 * ============================================================ */

export async function resolveFenixFlixClient(options = {}) {
  const { id, type = 'movie', season = 1, episode = 1, title = '' } = options;
  const audio = options.audio || (options.lang === 'sub' ? 'subtitled' : 'dubbed');
  let imdbId = options.imdbId || options.imdb_id;
  const isSeries = type === 'series' || type === 'serie' || type === 'tv' || type === 'anime';

  // 1. Resolve IMDb ID from TMDB if not provided
  if (!imdbId && id && /^\d+$/.test(String(id))) {
    try {
      const tmdbPath = isSeries ? `tv/${id}/external_ids` : `movie/${id}`;
      const tmdbData = await fetchTmdb(tmdbPath);
      if (tmdbData && tmdbData.imdb_id && String(tmdbData.imdb_id).startsWith('tt')) {
        imdbId = String(tmdbData.imdb_id);
      }
    } catch (e) {
      console.warn('[ClientProviders] Erro ao buscar IMDb ID no TMDB para FenixFlix:', e);
    }
  }

  // 2. Build candidate query IDs (prioritize IMDb tt..., fallback to tmdb:...)
  const queryCandidates = [];
  if (imdbId && imdbId.startsWith('tt')) {
    queryCandidates.push(imdbId);
  }
  if (id) {
    queryCandidates.push(String(id).startsWith('tmdb:') ? id : `tmdb:${id}`);
  }

  let data = null;
  let rawStreams = [];
  let rateLimited = false;

  const isRateLimitEntry = (s) => {
    const label = `${s?.name || ''} ${s?.title || ''}`.toLowerCase();
    return /muitas\s+requisi|rate\s*limit|too\s+many\s+requests/i.test(label);
  };

  if (queryCandidates.length > 0) {
    const fetchCandidate = async (baseUrl, qId) => {
      const endpoint = isSeries
        ? `${baseUrl}/stream/series/${qId}:${season}:${episode}.json`
        : `${baseUrl}/stream/movie/${qId}.json`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetch(endpoint, {
          headers: { 'Accept': 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timer);
        if (res.status === 429) return { rateLimited: true };
        if (res.ok) {
          const j = await res.json();
          if (Array.isArray(j.streams) && j.streams.length > 0) {
            return { data: j };
          }
        }
      } catch (_) {
        clearTimeout(timer);
      }
      return null;
    };

    const seenUrls = new Set();
    // Query sequentially (IMDb first, tmdb: only if empty) to avoid triggering FenixFlix's per-IP rate limit
    for (const q of queryCandidates) {
      for (const base of STREMIO_FENIX_ENDPOINTS) {
        const outcome = await fetchCandidate(base, q);
        if (!outcome) continue;
        if (outcome.rateLimited) {
          rateLimited = true;
          break;
        }
        const j = outcome.data;
        if (!data) data = j;
        for (const s of (j.streams || [])) {
          if (isRateLimitEntry(s)) {
            rateLimited = true;
            continue;
          }
          if (s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url) && !seenUrls.has(s.url)) {
            seenUrls.add(s.url);
            rawStreams.push(s);
          }
        }
      }
      if (rawStreams.length > 0 || rateLimited) break;
    }
  }

  try {
    if (!rawStreams.length) {
      if (rateLimited) {
        return { success: false, error: 'FenixFlix atingiu o limite de requisições. Aguarde alguns segundos e tente novamente.', provider: 'fenixflix', reason: 'rate_limited' };
      }
      return { success: false, error: 'FenixFlix sem fontes para este título', provider: 'fenixflix', reason: 'no_sources' };
    }

    const seenClusters = new Set();
    const parsed = [];
    for (const s of rawStreams) {
      if (!s || !s.url || typeof s.url !== 'string') continue;

      const rawTitle = s.title || '';
      const rawName = s.name || '';
      const text = `${rawName} ${rawTitle}`.toLowerCase();
      const isCam = /\b(cam|hdcam|ts|telesync|hdts|camrip|cinema\s+gravado)\b/i.test(text);
      let quality = isCam ? 240 : 1080;
      if (!isCam) {
        if (text.includes('4k') || text.includes('2160p')) quality = 2160;
        else if (text.includes('1440p') || text.includes('2k')) quality = 1440;
        else if (text.includes('1080p') || text.includes('fhd') || text.includes('full hd') || text.includes('fullhd')) quality = 1080;
        else if (text.includes('720p') || text.includes('hd')) quality = 720;
        else if (text.includes('480p') || text.includes('sd')) quality = 480;
        else if (text.includes('360p')) quality = 360;
      }

      const isSubbed = text.includes('legendado') || text.includes('subbed');
      const isDubbed = text.includes('dublado') ||
                       text.includes('nacional') ||
                       text.includes('dual') ||
                       text.includes('multi') ||
                       text.includes('tri áudio') ||
                       text.includes('tri audio') ||
                       text.includes('pt-br') ||
                       text.includes('ptbr') ||
                       (rawTitle.includes('🇧🇷') && !isSubbed);
      const isHls = s.url.includes('.m3u8') || s.url.includes('hls-proxy') || s.url.includes('/hls') || (s.type === 'hls');

      // Provider trust, audio compatibility & speed tiers:
      // 4: Dedicated high-speed official web VOD masters (fenixhub.online / Zeus / Badger) -> guaranteed AAC web audio, 0ms startup
      // 3: Verified mirrors & direct CDNs (zunder, zunderflix)
      // 2: Third-party web scrapers & adaptive HLS (hollymovies / embedplayer2) -> AAC web audio
      // 1: Un-transcoded bot torrent streams (squareweb.app, koyeb.app, fenixbot, /stream/) -> raw MKVs with E-AC-3 audio (unsupported by HTML5 video / silent in browsers), sleep-prone containers
      const rawUrl = (s.url || '').toLowerCase();
      let providerTier = 3;
      const isBotStream = rawUrl.includes('/stream/') || rawUrl.includes('squareweb.app') || rawUrl.includes('fenixbot') || rawUrl.includes('koyeb.app');
      if (rawUrl.includes('fenixhub.online')) {
        providerTier = 4;
      } else if (text.includes('zunder') || rawUrl.includes('zunderflix')) {
        providerTier = 3;
      } else if (text.includes('hollymovies') || rawUrl.includes('embedplayer2')) {
        providerTier = 2;
      } else if (isBotStream) {
        providerTier = 1;
      }

      const cluster = extractClusterName(rawTitle);
      const dedupKey = `${quality}_${isCam ? 'cam' : 'std'}_${cluster}_${isDubbed ? 'dub' : 'sub'}`;
      if (seenClusters.has(dedupKey)) continue;
      seenClusters.add(dedupKey);

      const tag = isDubbed ? (text.includes('dual') ? 'Dual Áudio' : 'Dublado') : (isSubbed ? 'Legendado' : 'Original');
      const labelParts = [isCam ? 'Fenix CAM' : `Fenix ${quality}p`];
      if (cluster) labelParts.push(`· ${cluster}`);
      labelParts.push(`[${tag}]`);
      const cleanLabel = labelParts.join(' ');

      parsed.push({
        label: cleanLabel,
        cluster,
        file: s.url,
        quality,
        isCam,
        providerTier,
        type: isHls ? 'hls' : 'mp4',
        isDubbed,
        isSubbed
      });
    }

    // Drop CAM/telesync copies when clean HD/FHD sources exist for the same audio track
    const hasCleanDub = parsed.some(p => p.isDubbed && !p.isCam);
    const hasCleanSub = parsed.some(p => p.isSubbed && !p.isCam);
    const filtered = parsed.filter(p => {
      if (!p.isCam) return true;
      if (p.isDubbed && hasCleanDub) return false;
      if (p.isSubbed && hasCleanSub) return false;
      return true;
    });
    parsed.length = 0;
    parsed.push(...filtered);

    // Sort order:
    // 1. Audio preference: Dubbed first (if audio === 'dubbed'), else Subbed first
    // 2. Non-CAM strictly before CAM
    // 3. Official library master vs untrusted scraper (FenixHub > Zunder > Hollymovies)
    // 4. Web-safe resolution order (1080p > 1440p > 720p > 4K > 480p > CAM)
    // 5. FenixHub /r/hf_* tokens ahead of non-hf tokens
    // 6. Prefer adaptive HLS within identical tier & resolution
    parsed.sort((a, b) => {
      if (audio === 'dubbed') {
        if (a.isDubbed && !b.isDubbed) return -1;
        if (!a.isDubbed && b.isDubbed) return 1;
      } else if (audio === 'subtitled') {
        if (a.isSubbed && !b.isSubbed) return -1;
        if (!a.isSubbed && b.isSubbed) return 1;
      }
      if (a.isCam !== b.isCam) return a.isCam ? 1 : -1;
      if (b.providerTier !== a.providerTier) return b.providerTier - a.providerTier;
      const qDiff = fenixQualityRank(b.quality) - fenixQualityRank(a.quality);
      if (qDiff !== 0) return qDiff;
      const aIsHf = /\/r\/hf_/i.test(a.file || '');
      const bIsHf = /\/r\/hf_/i.test(b.file || '');
      if (aIsHf !== bIsHf) return aIsHf ? -1 : 1;
      if (a.type === 'hls' && b.type !== 'hls') return -1;
      if (b.type === 'hls' && a.type !== 'hls') return 1;
      return 0;
    });

    if (!parsed.length) {
      return { success: false, error: 'FenixFlix sem fontes correspondentes ao áudio selecionado', provider: 'fenixflix', reason: 'no_sources' };
    }

    // FenixHub blocks Cloudflare /api/stream with HTTP 403, but /r/... over HTTPS returns 302 + ACAO:* directly in the browser.
    // Other third-party scrapers (zunderflix, hollymovies, embedplayer2) still need /api/stream with custom Referer headers.
    const itemsToSign = [];
    const directMap = new Map();

    parsed.forEach((s, idx) => {
      const rawFile = (s.file || '').trim();
      const rawLower = rawFile.toLowerCase();
      const isFenixHub = rawLower.includes('fenixhub.online') || rawLower.includes('fenixflix');
      const isDirectMp4 = (rawFile.includes('.mp4') || rawFile.includes('/stream/')) && (
        rawFile.includes('fontedecanais') ||
        rawFile.includes('57lgoe65efxo71.com') ||
        rawFile.includes('77zzhf54vdll71.com') ||
        rawFile.includes('/movies/') ||
        rawFile.includes('/series/')
      ) && !isFenixHub && !rawFile.includes('fenixbot') && !rawFile.includes('tech-cdn');

      if (isFenixHub || isDirectMp4) {
        const httpsUrl = rawFile.replace(/^http:\/\//i, 'https://').replace(/:80\//, '/');
        directMap.set(idx, { url: httpsUrl, referer: '', origin: '' });
      } else {
        const { referer, origin } = getStreamHeaders(rawFile);
        itemsToSign.push({ idx, url: rawFile, referer, origin });
      }
    });

    const signedBatch = itemsToSign.length ? await signStreamUrlsBatch(itemsToSign) : [];
    const signedByIdx = new Map();
    signedBatch.forEach((item, i) => {
      const origIdx = itemsToSign[i]?.idx;
      if (origIdx !== undefined) signedByIdx.set(origIdx, item);
    });

    const sources = parsed.map((s, idx) => {
      const directItem = directMap.get(idx);
      if (directItem) {
        return {
          label: s.label,
          type: s.type,
          stream_url: directItem.url,
          direct_url: directItem.url,
          raw_url: s.file,
          headers: {},
          quality: s.quality || 1080,
          isDubbed: Boolean(s.isDubbed),
          isSubbed: Boolean(s.isSubbed),
          audio: s.isDubbed ? 'dubbed' : (s.isSubbed ? 'subtitled' : 'original')
        };
      }
      const signed = signedByIdx.get(idx) || {};
      const finalStreamUrl = signed.signed_url || s.file;
      const isDirectHls = s.type === 'hls' && /^https:\/\//i.test(s.file);
      return {
        label: s.label,
        type: s.type,
        stream_url: finalStreamUrl,
        direct_url: isDirectHls ? s.file : null,
        raw_url: s.file,
        headers: { 'Referer': signed.referer || '', 'Origin': signed.origin || '' },
        quality: s.quality || 1080,
        isDubbed: Boolean(s.isDubbed),
        isSubbed: Boolean(s.isSubbed),
        audio: s.isDubbed ? 'dubbed' : (s.isSubbed ? 'subtitled' : 'original')
      };
    });

    return {
      success: true,
      title: data.title || title || (type === 'movie' ? 'Filme' : `Série T${season}E${episode}`),
      category: type,
      audio: audio === 'subtitled' ? 'subtitled' : 'dubbed',
      provider: 'fenixflix',
      primary_source: sources[0],
      fallback_sources: sources.slice(1),
      subtitles: [],
      aniskip: { mal_id: null, episode, ready: false }
    };
  } catch (err) {
    console.error('[ClientProviders] Erro FenixFlix:', err);
    return { success: false, error: err.message || 'Erro ao carregar FenixFlix', provider: 'fenixflix', reason: 'error' };
  }
}







/* ============================================================
 * 2. MGEB (Client-Side Direct Stream Resolver)
 * Resolves directly in the user's browser to bind upstream CDN
 * tokens to the user's residential IP instead of Cloudflare Datacenter IPs.
 * ============================================================ */

function mgebEpisodeMatches(resolvedTitle, season, episode) {
  const m = /\bT(\d+)E(\d+)\b/i.exec(resolvedTitle || '');
  if (!m) return true;
  return Number(m[1]) === Number(season) && Number(m[2]) === Number(episode);
}

function mgebSourceKey(file) {
  return String(file || '').trim().replace(/^https?:\/\//i, '').replace(/:80\//, '/').split('?')[0];
}

export async function resolveMgebClient(options = {}) {
  const { id, type = 'movie', season = 1, episode = 1, title = '' } = options;
  let imdbId = options.imdbId || options.imdb_id || null;
  if (!id && !imdbId) return null;
  const isSeries = type === 'series' || type === 'serie' || type === 'tv' || type === 'anime';

  // Fetch IMDb ID from TMDB if not provided so we can merge IMDb + TMDB sources (MGEB serves different hosts per ID)
  if (!imdbId && id && /^\d+$/.test(String(id))) {
    try {
      const tmdbPath = isSeries ? `tv/${id}/external_ids` : `movie/${id}`;
      const tmdbData = await fetchTmdb(tmdbPath);
      if (tmdbData && tmdbData.imdb_id && String(tmdbData.imdb_id).startsWith('tt')) {
        imdbId = String(tmdbData.imdb_id);
      }
    } catch {}
  }

  const targetIds = [];
  if (imdbId) targetIds.push(imdbId);
  if (id && String(id) !== String(imdbId)) targetIds.push(String(id));

  const hosts = ['https://mgeb.lat', 'https://mgeb.space'];
  const isTvCollision = (t) => type === 'movie' && /[-–]\s*T\d+E\d+|S\d+E\d+|Epis[oó]dio|\bPiloto\b/i.test(t || '');

  const fetchOne = async (mediaId) => {
    const path = isSeries
      ? `embed/serie/${mediaId}/${season}/${episode}`
      : `embed/${mediaId}`;

    for (const host of hosts) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(`${host}/${path}`, {
          headers: { 'Accept': 'text/html' },
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) continue;

        const html = await res.text();
        const sourcesMatch = html.match(/var\s+sources\s*=\s*(\[.*?\]);/s);
        if (!sourcesMatch) continue;

        const rawSources = JSON.parse(sourcesMatch[1]);
        if (!Array.isArray(rawSources) || rawSources.length === 0) continue;

        const titleMatch = html.match(/var\s+title\s*=\s*"(.*?)";/);
        const resolvedTitle = titleMatch ? titleMatch[1].replace(/\\\//g, '/') : '';
        if (isTvCollision(resolvedTitle)) continue;
        if (isSeries && !mgebEpisodeMatches(resolvedTitle, season, episode)) continue;

        const validSources = rawSources.filter(s => {
          const f = (s.file || '').toLowerCase();
          return f && !f.includes('streamtape') && !f.includes('tapecontent');
        });
        if (!validSources.length) continue;

        return { title: resolvedTitle, host, sources: validSources };
      } catch (e) {
        console.warn(`[ClientProviders] MgebClient falhou no host ${host}:`, e);
      }
    }
    return null;
  };

  const results = (await Promise.all(targetIds.map(fetchOne))).filter(Boolean);
  if (!results.length) return null;

  const resolvedTitle = results[0].title || title || (isSeries ? `Série T${season}E${episode}` : 'Filme');
  const seenKeys = new Set();
  const merged = [];
  for (const r of results) {
    for (const s of r.sources) {
      const key = mgebSourceKey(s.file);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        merged.push({ ...s, _host: r.host });
      }
    }
  }

  const parsed = merged.map((s, idx) => {
    const rawFile = (s.file || '').trim();
    const label = s.label || `Opção ${idx + 1}`;
    const isHls = rawFile.includes('.m3u8') || rawFile.includes('/hls') || rawFile.includes('master.txt') || (s.type === 'hls');
    let quality = 1080;
    if (label.includes('4K') || label.includes('2160')) quality = 2160;
    else if (label.includes('1080')) quality = 1080;
    else if (label.includes('720')) quality = 720;
    else if (label.includes('480') || rawFile.includes('480p') || rawFile.includes('-sd.')) quality = 480;
    else if (rawFile.includes('cache/hls')) quality = 480;

    // FirePlayer /includes/hls.php proxies often return corrupt HTML-wrapped manifests
    const isHlsPhp = /\/includes\/hls\.php/i.test(rawFile);

    return {
      label,
      type: isHls ? 'hls' : 'mp4',
      rawFile,
      host: s._host,
      quality,
      isHlsPhp
    };
  });

  // Highest quality first, demoting fragile /includes/hls.php wrappers at equal quality
  parsed.sort((a, b) => {
    if (b.quality !== a.quality) return b.quality - a.quality;
    if (a.isHlsPhp !== b.isHlsPhp) return a.isHlsPhp ? 1 : -1;
    return 0;
  });

  // Sign /api/stream proxy URLs so CORS-restricted CDNs (e.g. g38wwnp87213s.sbs) seamlessly fall back to the proxy
  const signItems = parsed.map(s => ({
    url: s.rawFile,
    referer: `${s.host}/`,
    origin: s.host
  }));
  const signed = await signStreamUrlsBatch(signItems);

  const sources = parsed.map((s, idx) => {
    const proxiedUrl = signed[idx]?.signed_url || s.rawFile;
    const directUrl = /^https:\/\//i.test(s.rawFile) ? s.rawFile : null;
    return {
      label: s.label,
      type: s.type,
      stream_url: proxiedUrl,
      direct_url: directUrl,
      raw_url: s.rawFile,
      headers: { 'Referer': `${s.host}/`, 'Origin': s.host },
      quality: s.quality,
      alive: true
    };
  });

  return {
    success: true,
    provider: 'mgeb',
    title: resolvedTitle,
    category: type,
    primary_source: sources[0],
    fallback_sources: sources.slice(1),
    subtitles: [],
    aniskip: { mal_id: null, episode, ready: false }
  };
}

/* ============================================================
 * 5. UNIFIED DISPATCHER
 * ============================================================ */

export const CLIENT_PROVIDERS = ['fenixflix', 'mgeb'];

export async function resolveClientProvider(source, options) {
  switch (source) {
    case 'fenixflix':
      return resolveFenixFlixClient(options);
    case 'mgeb':
      return resolveMgebClient(options);
    default:
      return null;
  }
}
