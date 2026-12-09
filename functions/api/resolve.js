/**
 * Tvzinha Online - Cloudflare Pages Function: /api/resolve
 * Unified Stream Resolver for Movies, Series, and Animes.
 * Extracts direct clean HLS (.m3u8) / MP4 streams from MGEB and ZokoAnime.
 */

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
// Read from the TMDB_API_KEY secret at each request (D3): no key in the code
let tmdbApiKey = "";

// MGEB pages can take ~15 s on some titles: one long attempt instead of two short ones
const MGEB_TIMEOUT_MS = 25000;
// After the first MGEB lookup with sources, wait this long to merge the other one
const MGEB_MERGE_WINDOW_MS = 1500;

/**
 * Fetches the canonical IMDb ID (tt...) from TMDB ("movie" or "serie").
 */
async function fetchImdbId(tmdbId, type = "movie") {
  try {
    const url = type === "movie"
      ? `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${tmdbApiKey}`
      : `https://api.themoviedb.org/3/tv/${tmdbId}/external_ids?api_key=${tmdbApiKey}`;
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.ok) {
      const data = await res.json();
      if (data.imdb_id && String(data.imdb_id).startsWith("tt")) {
        return String(data.imdb_id);
      }
    }
  } catch (e) {
    // Graceful fallback
  }
  return null;
}

/**
 * TMDB lists some shows as one long season (Jujutsu Kaisen: 59 episodes) while MGEB numbers
 * them by the real seasons (24 / 23 / 12). TMDB keeps the real split in an episode group of
 * type 6 ("Seasons"). Returns its regular groups as lists of [season, episode] in airing order,
 * or null when the show has more than one regular season or no usable group.
 */
const SEASON_GROUPS_TTL_MS = 24 * 60 * 60 * 1000;
const seasonGroupsCache = new Map();

/** Regular seasons of a TMDB episode group (specials, OVAs and empty groups skipped). */
function regularSeasonGroups(detail) {
  const groups = ((detail && detail.groups) || [])
    .filter(g => (g.episodes || []).length > 0
      && !/special|especia|ova|oad|extra/i.test(g.name || "")
      && g.episodes.every(ep => (ep.season_number || 0) >= 1))
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(g => g.episodes.slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map(ep => [ep.season_number, ep.episode_number]));
  return groups.length >= 2 ? groups : null;
}

/** Maps a TMDB season/episode to its position in the real seasons: { season, episode } or null. */
function mapMergedEpisode(groups, season, episode) {
  if (!groups) return null;
  for (let g = 0; g < groups.length; g++) {
    const pos = groups[g].findIndex(([s, e]) => s === Number(season) && e === Number(episode));
    if (pos >= 0) return { season: g + 1, episode: pos + 1 };
  }
  return null;
}

function scoreSeasonGroupCandidate(g) {
  let pts = 0;
  if (g.type === 6) pts += 50;
  else if (g.type === 4) pts += 40;
  else if (g.type === 1) pts += 20;
  const name = String(g.name || "").toLowerCase();
  if (/\bseasons?\b|\btemporadas?\b/i.test(name)) pts += 30;
  if (/\bparts?\b|\bpartes?\b/i.test(name)) pts += 25;
  if (name === "seasons" || name === "parts" || name === "original parts") pts += 15;
  return pts;
}

async function fetchSeasonGroups(tmdbId) {
  const cached = seasonGroupsCache.get(tmdbId);
  if (cached && Date.now() - cached.at < SEASON_GROUPS_TTL_MS) return cached.groups;
  let groups = null;
  try {
    const get = async (path) => {
      const res = await fetch(`https://api.themoviedb.org/3${path}?api_key=${tmdbApiKey}`, { headers: { "User-Agent": USER_AGENT } });
      return res.ok ? res.json() : null;
    };
    const show = await get(`/tv/${tmdbId}`);
    const regularSeasons = ((show && show.seasons) || []).filter(s => s.season_number >= 1 && s.episode_count > 0);
    const list = await get(`/tv/${tmdbId}/episode_groups`);
    const candidates = ((list && list.results) || [])
      .filter(g => [6, 4, 1].includes(g.type) && (g.group_count > 1 || !g.group_count))
      .sort((a, b) => scoreSeasonGroupCandidate(b) - scoreSeasonGroupCandidate(a));
    for (const candidate of candidates.slice(0, 3)) {
      const parsed = regularSeasonGroups(await get(`/tv/episode_group/${candidate.id}`));
      const candScore = scoreSeasonGroupCandidate(candidate);
      if (parsed && (regularSeasons.length === 1 || (candScore >= 65 && parsed.length > regularSeasons.length))) {
        groups = parsed;
        break;
      }
    }
  } catch (e) {
    groups = null;
  }
  seasonGroupsCache.set(tmdbId, { at: Date.now(), groups });
  return groups;
}

/** Same file served over http/https or :80 counts once. */
function mgebSourceKey(source) {
  return String(source.file || "").trim().replace(/^https?:\/\//i, "").replace(/:80\//, "/").split("?")[0];
}

/**
 * MGEB titles name the episode they serve ("Show - T1E1 - Name"). For an episode it does not
 * have, MGEB answers with the T1E1 page, so a title naming another episode is refused.
 * Titles without the pattern are kept.
 */
function mgebEpisodeMatches(title, season, episode) {
  const m = /\bT(\d+)E(\d+)\b/i.exec(title || "");
  if (!m) return true;
  return Number(m[1]) === Number(season) && Number(m[2]) === Number(episode);
}

/**
 * Resolves with the first non-null lookup, then waits up to `windowMs` for the
 * others and merges their sources (first lookup's order first, duplicates dropped).
 */
function firstThenMerge(lookups, windowMs) {
  return new Promise(resolve => {
    const results = [];
    let pending = lookups.length;
    let timer = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!results.length) return resolve(null);
      const seen = new Set();
      const sources = [];
      for (const r of results) {
        for (const s of r.sources) {
          const key = mgebSourceKey(s);
          if (!seen.has(key)) { seen.add(key); sources.push(s); }
        }
      }
      resolve({ title: results[0].title, sources });
    };
    if (!pending) return finish();
    for (const lookup of lookups) {
      Promise.resolve(lookup).catch(() => null).then(r => {
        pending -= 1;
        if (r && r.sources && r.sources.length) {
          results.push(r);
          if (!timer) timer = setTimeout(finish, windowMs);
        }
        if (pending === 0) finish();
      });
    }
  });
}

import { streamSigningKey, proxiedStreamUrl } from "./stream.js";
import { resolveFenixFlix } from "./providers.js";

// Calls per minute from one IP to /api/resolve and /api/tmdb, counted in this isolate's memory (free, approximate):
// many title pages and catalog rows fit; a script hammering the routes does not
export const API_IP_LIMIT = { max: 300, windowMs: 60 * 1000 };
const apiIpWindows = new Map();

/** Seconds to wait when this IP used up its calls of the minute, else 0. */
export function apiIpBlockedFor(ip, now = Date.now()) {
  const key = ip || "unknown";
  let entry = apiIpWindows.get(key);
  if (!entry || now - entry.start > API_IP_LIMIT.windowMs) {
    entry = { start: now, count: 0 };
    apiIpWindows.set(key, entry);
  }
  entry.count++;
  if (apiIpWindows.size > 5000) {
    for (const [k, v] of apiIpWindows) if (now - v.start > API_IP_LIMIT.windowMs) apiIpWindows.delete(k);
  }
  return entry.count > API_IP_LIMIT.max ? Math.ceil((entry.start + API_IP_LIMIT.windowMs - now) / 1000) : 0;
}

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    const scheme = url.protocol.toLowerCase();
    if (scheme !== "http:" && scheme !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    // Our site and its previews only (any other *.pages.dev site is someone else's)
    if (host === "tvzinhaonline.pages.dev" || host.endsWith(".tvzinhaonline.pages.dev")) return true;
    return false;
  } catch (e) {
    return false;
  }
}

export async function onRequestOptions(context) {
  const origin = context && context.request ? context.request.headers.get("Origin") : null;
  if (!isAllowedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin || "*",
      "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type, Accept, User-Agent, Referer, Origin",
      "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    },
  });
}

export async function onRequestHead(context) {
  return onRequestGet(context);
}

/**
 * XOR decryption for ZokoAnime payload
 */
function xorDecrypt(base64Str, key = "otaku-embed-v1") {
  const binaryStr = atob(base64Str);
  const keyBytes = new TextEncoder().encode(key);
  const resultBytes = new Uint8Array(binaryStr.length);

  for (let i = 0; i < binaryStr.length; i++) {
    resultBytes[i] = binaryStr.charCodeAt(i) ^ keyBytes[i % keyBytes.length];
  }

  // Decode latin1 and unquote URI
  let latin1 = "";
  for (let i = 0; i < resultBytes.length; i++) {
    latin1 += String.fromCharCode(resultBytes[i]);
  }
  return decodeURIComponent(latin1);
}

/**
 * Resolves MGEB streams for Movies, Series, and Dubbed Anime
 */
async function resolveMgeb(type, id, season = 1, episode = 1) {
  const hosts = ["mgeb.lat", "mgeb.space"];
  const path = type === "movie" 
    ? `embed/${id}` 
    : `embed/serie/${id}/${season}/${episode}`;

  for (const host of hosts) {
    const embedUrl = `https://${host}/${path}`;
    const headers = {
      "User-Agent": USER_AGENT,
      "Referer": `https://${host}/`,
      "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8",
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(embedUrl, {
        headers,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const html = await res.text();

      const sourcesMatch = html.match(/var\s+sources\s*=\s*(\[.*?\]);/s);
      if (!sourcesMatch) continue;

      const rawSources = JSON.parse(sourcesMatch[1]);
      const titleMatch = html.match(/var\s+title\s*=\s*"(.*?)";/);
      const title = titleMatch ? titleMatch[1].replace(/\\\//g, "/") : "";

      if (Array.isArray(rawSources) && rawSources.length > 0) {
        return {
          title,
          sources: rawSources,
        };
      }
    } catch (e) {
      // Try next host
    } finally {
      clearTimeout(timeoutId);
    }
  }
  return null;
}

/**
 * Resolves ZokoAnime stream for Subtitled Animes (1080p FHD HLS + Subtitles)
 */
async function resolveZoko(malId, episode = 1, debugOut = null) {
  const url = `https://zokoanime.video/stream/mal/${malId}/${episode}/sub`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Referer": "https://tvzinhaonline.pages.dev/",
      },
    });

    if (debugOut) {
      debugOut.endpoint = url;
      debugOut.status = res.status;
    }
    if (!res.ok) return null;
    const html = await res.text();

    const pMatch = html.match(/window\.__P\s*=\s*["']([^"']+)["']/);
    if (!pMatch) {
      if (debugOut) debugOut.error = "missing_payload";
      return null;
    }

    const jsonStr = xorDecrypt(pMatch[1]);
    const payload = JSON.parse(jsonStr);
    return payload;
  } catch (e) {
    if (debugOut) {
      debugOut.endpoint = url;
      debugOut.error = e.message || String(e);
    }
    return null;
  }
}

/**
 * Resolves dynamic live HLS stream for TV Channels via rdembed.online first,
 * falling back to the ebtv.lat direct HTTPS+CORS cluster.
 */
async function resolveLiveChannel(slug) {
  if (!slug) return null;

  const rdEndpoints = [
    `https://rdembed.online/${slug}`,
    `https://v1.rdembed.online/${slug}`,
    `https://w1.rdembed.online/${slug}`
  ];

  for (const embedUrl of rdEndpoints) {
    try {
      const c1 = new AbortController();
      const t1 = setTimeout(() => c1.abort(), 4000);
      const res1 = await fetch(embedUrl, {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        },
        signal: c1.signal
      });
      clearTimeout(t1);
      if (!res1.ok) continue;
      const html1 = await res1.text();
      const m1 = html1.match(/src="(https:\/\/[^/]+\/__play\/[^"]+)"/);
      if (!m1) continue;
      const iframeSrc = m1[1].replaceAll("&amp;", "&");

      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 4000);
      const res2 = await fetch(iframeSrc, {
        headers: { "User-Agent": USER_AGENT, "Referer": embedUrl },
        signal: c2.signal
      });
      clearTimeout(t2);
      if (!res2.ok) continue;
      const html2 = await res2.text();
      const m2 = html2.match(/src="(https:\/\/[^/]+\/[^"]+)"/);
      if (!m2) continue;
      const playerUrl = m2[1].replaceAll("&amp;", "&");

      const mHost = playerUrl.match(/^(https:\/\/[^/]+)/);
      const playerBase = mHost ? mHost[1] : "https://penterosa.lat";

      const c3 = new AbortController();
      const t3 = setTimeout(() => c3.abort(), 4000);
      const res3 = await fetch(playerUrl, {
        headers: { "User-Agent": USER_AGENT, "Referer": embedUrl },
        signal: c3.signal
      });
      clearTimeout(t3);
      if (!res3.ok) continue;
      const html3 = await res3.text();
      const mRef = html3.match(/"ref":"([^"]+)"/);
      if (!mRef) continue;
      const refPath = mRef[1].replace(/\\\//g, "/");
      const refUrl = `${playerBase}${refPath}`;

      const c4 = new AbortController();
      const t4 = setTimeout(() => c4.abort(), 4000);
      const res4 = await fetch(refUrl, {
        method: "POST",
        headers: {
          "User-Agent": USER_AGENT,
          "Referer": playerUrl,
          "Origin": playerBase,
          "Accept": "application/json"
        },
        signal: c4.signal
      });
      clearTimeout(t4);
      if (!res4.ok) continue;
      const refData = await res4.json();
      if (refData && refData.src) {
        return {
          slug,
          stream_url: refData.src,
          type: "m3u8",
          needsProxy: true,
          referer: `${playerBase}/`,
          origin: playerBase
        };
      }
    } catch (e) {
      // Try next rdembed endpoint
    }
  }

  const ebtvEndpoints = [
    `https://w1.ebtv.lat/${slug}`,
    `https://w3.ebtv.lat/${slug}`,
    `https://w5.ebtv.lat/${slug}`
  ];

  for (const embedUrl of ebtvEndpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(embedUrl, {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Referer": "https://canais.free.nf/"
        },
        signal: controller.signal
      });
      if (!res.ok) continue;
      const html = await res.text();
      const match = html.match(/const\s+src\s*=\s*"([^"]+)"/);
      if (match && match[1] && match[1].startsWith("https://")) {
        return {
          slug,
          stream_url: match[1].trim(),
          type: "m3u8",
          needsProxy: false,
          referer: "",
          origin: ""
        };
      }
    } catch (e) {
      // Try next endpoint
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/* ============================================================
 * QUALITY PROBING
 * Discovers the real resolution of each source so the player can rank
 * them by quality and offer a unified "Qualidade" menu.
 * ============================================================ */

const PROBE_TIMEOUT_MS = 3500;
const PROBE_MAX_SOURCES = 6;
// Probing stops after this budget; sources not measured in time keep host order
const PROBE_BUDGET_MS = 3500;
const KIND_RANK = { "hls-multi": 0, "mp4-range": 1, "hls-single": 2, "mp4": 3, "unknown": 4 };

/**
 * Maps a frame size to a standard quality class (2160, 1440, 1080, 720, 480, 360, 240).
 * Width is considered too, so a 1920x800 cinemascope frame is still 1080p.
 */
function qualityClass(width, height) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  const byW = w >= 3800 ? 2160 : w >= 2500 ? 1440 : w >= 1900 ? 1080 : w >= 1260 ? 720 : w >= 840 ? 480 : w >= 620 ? 360 : w > 0 ? 240 : 0;
  const byH = h >= 2000 ? 2160 : h >= 1400 ? 1440 : h >= 1000 ? 1080 : h >= 700 ? 720 : h >= 460 ? 480 : h >= 340 ? 360 : h > 0 ? 240 : 0;
  return Math.max(byW, byH) || null;
}

async function probeFetch(url, referer, range, maxBytes = 2 * 1024 * 1024) {
  const headers = { "User-Agent": USER_AGENT };
  if (referer) headers["Referer"] = referer;
  if (referer && referer.includes("zokoanime")) headers["Origin"] = "https://zokoanime.video";
  if (range) headers["Range"] = range;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    // Read at most maxBytes: some hosts ignore Range and send the whole file
    const chunks = [];
    let size = 0;
    if (res.body && maxBytes > 0) {
      const reader = res.body.getReader();
      while (size < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      reader.cancel().catch(() => {});
    } else if (res.body) {
      res.body.cancel().catch(() => {});
    }
    const buf = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) { buf.set(c, o); o += c.length; }
    return { status: res.status, contentRange: res.headers.get("Content-Range") || "", buf };
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Reads an H.264 SPS NAL unit (header byte excluded) and returns its frame size. */
function parseH264Sps(nal) {
  const bytes = [];
  for (let i = 0; i < nal.length; i++) {
    // Strip emulation prevention bytes (00 00 03)
    if (i >= 2 && nal[i] === 3 && nal[i - 1] === 0 && nal[i - 2] === 0) continue;
    bytes.push(nal[i]);
  }
  let pos = 0;
  const u = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const byte = bytes[pos >> 3];
      if (byte === undefined) throw new Error("SPS overflow");
      v = (v << 1) | ((byte >> (7 - (pos & 7))) & 1);
      pos++;
    }
    return v;
  };
  const ue = () => {
    let zeros = 0;
    while (u(1) === 0) {
      if (++zeros > 31) throw new Error("SPS ue overflow");
    }
    return zeros ? ((1 << zeros) - 1) + u(zeros) : 0;
  };
  const se = () => {
    const k = ue();
    return k & 1 ? (k + 1) / 2 : -(k / 2);
  };

  const profile = u(8);
  u(16);
  ue();
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135].includes(profile)) {
    const chroma = ue();
    if (chroma === 3) u(1);
    ue();
    ue();
    u(1);
    if (u(1)) {
      for (let i = 0; i < (chroma !== 3 ? 8 : 12); i++) {
        if (!u(1)) continue;
        const size = i < 6 ? 16 : 64;
        let last = 8, next = 8;
        for (let j = 0; j < size; j++) {
          if (next !== 0) next = (last + se() + 256) % 256;
          last = next === 0 ? last : next;
        }
      }
    }
  }
  ue();
  const pocType = ue();
  if (pocType === 0) {
    ue();
  } else if (pocType === 1) {
    u(1);
    se();
    se();
    const n = ue();
    for (let i = 0; i < n; i++) se();
  }
  ue();
  u(1);
  const widthMbs = ue() + 1;
  const heightMapUnits = ue() + 1;
  const frameMbsOnly = u(1);
  if (!frameMbsOnly) u(1);
  u(1);
  let cropL = 0, cropR = 0, cropT = 0, cropB = 0;
  if (u(1)) {
    cropL = ue(); cropR = ue(); cropT = ue(); cropB = ue();
  }
  return {
    width: widthMbs * 16 - (cropL + cropR) * 2,
    height: (2 - frameMbsOnly) * heightMapUnits * 16 - (cropT + cropB) * 2 * (2 - frameMbsOnly),
  };
}

/** Extracts the video frame size from the first bytes of an MPEG-TS segment. */
function parseTsResolution(buf) {
  let start = -1;
  for (let i = 0; i + 376 < buf.length && i < 8192; i++) {
    if (buf[i] === 0x47 && buf[i + 188] === 0x47 && buf[i + 376] === 0x47) { start = i; break; }
  }
  if (start < 0) return null;

  let pmtPid = -1, videoPid = -1, videoType = 0;
  const chunks = [];
  for (let p = start; p + 188 <= buf.length; p += 188) {
    if (buf[p] !== 0x47) break;
    const pusi = (buf[p + 1] & 0x40) !== 0;
    const pid = ((buf[p + 1] & 0x1f) << 8) | buf[p + 2];
    const afc = (buf[p + 3] >> 4) & 3;
    if (afc === 0 || afc === 2) continue;
    let off = p + 4;
    if (afc === 3) off += 1 + buf[off];
    if (off >= p + 188) continue;

    if (pid === 0 && pmtPid < 0) {
      if (pusi) off += 1 + buf[off];
      const secLen = ((buf[off + 1] & 0x0f) << 8) | buf[off + 2];
      const end = Math.min(off + 3 + secLen - 4, p + 188);
      for (let e = off + 8; e + 4 <= end; e += 4) {
        const program = (buf[e] << 8) | buf[e + 1];
        if (program !== 0) { pmtPid = ((buf[e + 2] & 0x1f) << 8) | buf[e + 3]; break; }
      }
    } else if (pid === pmtPid && videoPid < 0) {
      if (pusi) off += 1 + buf[off];
      const secLen = ((buf[off + 1] & 0x0f) << 8) | buf[off + 2];
      const end = Math.min(off + 3 + secLen - 4, p + 188);
      const progInfoLen = ((buf[off + 10] & 0x0f) << 8) | buf[off + 11];
      for (let e = off + 12 + progInfoLen; e + 5 <= end;) {
        const streamType = buf[e];
        const esPid = ((buf[e + 1] & 0x1f) << 8) | buf[e + 2];
        const esInfoLen = ((buf[e + 3] & 0x0f) << 8) | buf[e + 4];
        if (streamType === 0x1b || streamType === 0x24) { videoPid = esPid; videoType = streamType; break; }
        e += 5 + esInfoLen;
      }
    } else if (pid === videoPid) {
      if (pusi && buf[off] === 0 && buf[off + 1] === 0 && buf[off + 2] === 1) off += 9 + buf[off + 8];
      if (off < p + 188) chunks.push(buf.subarray(off, p + 188));
    }
  }
  // HEVC SPS parsing is not supported: resolution stays unknown
  if (videoType !== 0x1b || chunks.length === 0) return null;

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const es = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { es.set(c, o); o += c.length; }

  for (let i = 0; i + 4 < es.length; i++) {
    if (es[i] === 0 && es[i + 1] === 0 && es[i + 2] === 1 && (es[i + 3] & 0x1f) === 7) {
      let end = es.length;
      for (let j = i + 4; j + 2 < es.length; j++) {
        if (es[j] === 0 && es[j + 1] === 0 && (es[j + 2] === 1 || es[j + 2] === 0)) { end = j; break; }
      }
      try {
        return parseH264Sps(es.subarray(i + 4, end));
      } catch (e) {
        return null;
      }
    }
  }
  return null;
}

function readBoxHeader(buf, off) {
  if (off + 8 > buf.length) return null;
  let size = ((buf[off] << 24) >>> 0) + (buf[off + 1] << 16) + (buf[off + 2] << 8) + buf[off + 3];
  const type = String.fromCharCode(buf[off + 4], buf[off + 5], buf[off + 6], buf[off + 7]);
  let header = 8;
  if (size === 1) {
    if (off + 16 > buf.length) return null;
    size = 0;
    for (let i = 0; i < 8; i++) size = size * 256 + buf[off + 8 + i];
    header = 16;
  }
  return { size, type, header };
}

/** Finds the largest track size declared in tkhd boxes inside a moov buffer. */
function parseMoovResolution(buf, moovStart) {
  let best = null;
  const walk = (start, end, depth) => {
    let off = start;
    while (off + 8 <= end) {
      const box = readBoxHeader(buf, off);
      if (!box || box.size < 8) return;
      const boxEnd = Math.min(off + box.size, end);
      if (box.type === "trak" && depth === 0) {
        walk(off + box.header, boxEnd, 1);
      } else if (box.type === "tkhd" && depth === 1) {
        const version = buf[off + 8];
        const wOff = off + (version === 1 ? 96 : 84);
        if (wOff + 8 <= buf.length) {
          const width = (((buf[wOff] << 24) >>> 0) + (buf[wOff + 1] << 16) + (buf[wOff + 2] << 8) + buf[wOff + 3]) / 65536;
          const height = (((buf[wOff + 4] << 24) >>> 0) + (buf[wOff + 5] << 16) + (buf[wOff + 6] << 8) + buf[wOff + 7]) / 65536;
          if (width > 0 && height > 0 && (!best || width * height > best.width * best.height)) {
            best = { width: Math.round(width), height: Math.round(height) };
          }
        }
      }
      off += box.size;
    }
  };
  const moov = readBoxHeader(buf, moovStart);
  if (!moov) return null;
  walk(moovStart + moov.header, Math.min(moovStart + moov.size, buf.length), 0);
  return best;
}

/** Reads the movie length (seconds) from the mvhd box of a moov buffer. */
function parseMoovDuration(buf, moovStart) {
  const moov = readBoxHeader(buf, moovStart);
  if (!moov) return null;
  const u32 = (o) => ((buf[o] << 24) >>> 0) + (buf[o + 1] << 16) + (buf[o + 2] << 8) + buf[o + 3];
  const end = Math.min(moovStart + moov.size, buf.length);
  let off = moovStart + moov.header;
  while (off + 8 <= end) {
    const box = readBoxHeader(buf, off);
    if (!box || box.size < 8) return null;
    if (box.type === "mvhd") {
      const v1 = buf[off + 8] === 1;
      if (off + (v1 ? 40 : 28) > buf.length) return null;
      const timescale = u32(off + (v1 ? 28 : 20));
      const duration = v1 ? u32(off + 32) * 4294967296 + u32(off + 36) : u32(off + 24);
      // All bits set means "unknown"
      if (!timescale || (!v1 && duration === 0xFFFFFFFF)) return null;
      return Math.round((duration / timescale) * 10) / 10 || null;
    }
    off += box.size;
  }
  return null;
}

/**
 * Sums the #EXTINF of a media playlist. The length (seconds) is only given for a finished
 * playlist (#EXT-X-ENDLIST): a live or partial one has no meaningful total.
 */
function hlsPlaylistDuration(text) {
  let segments = 0;
  let seconds = 0;
  for (const m of text.matchAll(/#EXTINF:\s*([\d.]+)/g)) {
    segments += 1;
    seconds += parseFloat(m[1]) || 0;
  }
  return { segments, seconds: text.includes("#EXT-X-ENDLIST") ? Math.round(seconds * 10) / 10 : null };
}

/** Reads the MP4 box layout with Range requests and returns { res, ranged, duration }. */
async function probeMp4(url, referer) {
  const first = await probeFetch(url, referer, "bytes=0-131071", 131072);
  if (first.status >= 400) return { dead: true };
  const ranged = first.status === 206;
  let buf = first.buf;
  let base = 0;
  for (let hop = 0; hop < 4; hop++) {
    let off = 0;
    let moovAt = -1;
    let nextAbs = -1;
    while (off + 8 <= buf.length) {
      const box = readBoxHeader(buf, off);
      if (!box || box.size < 8) break;
      if (box.type === "moov") { moovAt = off; break; }
      if (off + box.size > buf.length) { nextAbs = base + off + box.size; break; }
      off += box.size;
    }
    if (moovAt >= 0) {
      return { res: parseMoovResolution(buf, moovAt), ranged, duration: parseMoovDuration(buf, moovAt) };
    }
    if (nextAbs < 0 || !ranged) break;
    const next = await probeFetch(url, referer, `bytes=${nextAbs}-${nextAbs + 131071}`, 131072);
    if (next.status !== 206) break;
    buf = next.buf;
    base = nextAbs;
  }
  return { res: null, ranged };
}

/**
 * A segment is broken when a request for its start is answered with bytes from
 * the middle of the file (seen on some CDNs): players never get past it.
 */
function segmentStartsMidFile(resp) {
  if (resp.status !== 206) return false;
  const m = /bytes\s+(\d+)-/i.exec(resp.contentRange);
  return Boolean(m && Number(m[1]) !== 0);
}

/** Checks the first TS segment of a media playlist and reads its frame size when asked. */
async function probeFirstSegment(playlistUrl, text, referer, readResolution) {
  if (text.includes("#EXT-X-MAP")) return { broken: false, res: null };
  const segLine = text.split(/\r?\n/).find(l => l.trim() && !l.startsWith("#"));
  if (!segLine) return { broken: false, res: null };
  const segUrl = new URL(segLine.trim(), playlistUrl).toString();
  const seg = readResolution
    ? await probeFetch(segUrl, referer, "bytes=0-131071", 131072)
    : await probeFetch(segUrl, referer, "bytes=0-1023", 0);
  if (seg.status >= 400) return { broken: true, res: null };
  return {
    broken: segmentStartsMidFile(seg),
    res: readResolution ? parseTsResolution(seg.buf) : null,
  };
}

/**
 * Detects whether an audio tag declares Portuguese audio (pt, pt-BR, etc).
 */
function isPortugueseAudioTag(line) {
  const langMatch = line.match(/LANGUAGE=["']?([^"',\s]+)["']?/i);
  const nameMatch = line.match(/NAME=["']?([^"']+)["']?/i);
  const lang = (langMatch ? langMatch[1] : "").toLowerCase();
  const name = (nameMatch ? nameMatch[1] : "").toLowerCase();
  return /(?:^|[^a-z])(pt|pt-br|pt_br|por)(?:[^a-z]|$)/i.test(lang) ||
         /portugu[eê]s|dublado|brasil|brazil/i.test(name);
}

/**
 * Checks audio tracks declared in an HLS master playlist (#EXT-X-MEDIA:TYPE=AUDIO).
 * Returns { audioMismatch, hasPtAudio }:
 * - If no explicit audio tracks: audioMismatch = false, hasPtAudio = false.
 * - If explicit tracks exist and at least one is Portuguese: audioMismatch = false, hasPtAudio = true.
 * - If explicit tracks exist and NONE is Portuguese: audioMismatch = true, hasPtAudio = false.
 */
function checkHlsAudioTracks(lines) {
  const audioLines = lines.filter(l => l.startsWith("#EXT-X-MEDIA:TYPE=AUDIO") || (l.startsWith("#EXT-X-MEDIA:") && /TYPE=AUDIO/i.test(l)));
  if (audioLines.length > 0) {
    const hasPtAudio = audioLines.some(isPortugueseAudioTag);
    return { audioMismatch: !hasPtAudio, hasPtAudio, noAudio: false };
  }

  // Check if variants explicitly declare CODECS without any audio codec
  const streamInfLines = lines.filter(l => l.startsWith("#EXT-X-STREAM-INF"));
  if (streamInfLines.length > 0) {
    const variantsWithCodecs = streamInfLines
      .map(l => l.match(/CODECS=["']([^"']+)["']/i))
      .filter(Boolean)
      .map(m => m[1].split(",").map(c => c.trim().toLowerCase()));

    if (variantsWithCodecs.length > 0) {
      const hasAnyAudioCodec = variantsWithCodecs.some(codecs =>
        codecs.some(c => /^(mp4a|ac-3|ec-3|opus|vorbis|flac|dts)/i.test(c))
      );
      if (!hasAnyAudioCodec) {
        return { audioMismatch: true, hasPtAudio: false, noAudio: true };
      }
    }
  }

  return { audioMismatch: false, hasPtAudio: false, noAudio: false };
}

/**
 * Probes an HLS playlist: variants of a master (plus a sanity check of the first
 * segment), or the first TS segment of a media playlist for its frame size.
 */
async function probeHls(url, referer) {
  const first = await probeFetch(url, referer);
  if (first.status >= 400) return { dead: true };
  const text = new TextDecoder().decode(first.buf);
  if (!text.trimStart().startsWith("#EXTM3U")) return { qualities: [] };

  if (text.includes("#EXT-X-STREAM-INF")) {
    const lines = text.split(/\r?\n/);
    const variants = [];
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].startsWith("#EXT-X-STREAM-INF")) continue;
      const uri = lines.slice(i + 1).find(l => l.trim() && !l.startsWith("#"));
      const res = lines[i].match(/RESOLUTION=(\d+)x(\d+)/i);
      const bw = lines[i].match(/[^-]BANDWIDTH=(\d+)/i) || lines[i].match(/^#EXT-X-STREAM-INF:BANDWIDTH=(\d+)/i);
      variants.push({ uri, quality: res ? qualityClass(res[1], res[2]) : null, bandwidth: bw ? Number(bw[1]) : 0 });
    }
    let qualities = [...new Set(variants.map(v => v.quality).filter(Boolean))];
    // Re-hosting players ("FirePlayer") publish a fixed 360p/720p ladder whatever the real picture is
    const bandwidths = variants.map(v => v.bandwidth).sort((a, b) => a - b).join(",");
    const synthetic = /FirePlayer/i.test(text) || bandwidths === "276000,2048000";

    const audioCheck = checkHlsAudioTracks(lines);
    const audioMismatch = audioCheck.audioMismatch;
    const hasPtAudio = audioCheck.hasPtAudio;
    const noAudio = Boolean(audioCheck.noAudio);

    // Check the top variant: its first segment must start at byte 0, and its real
    // frame size replaces a declared resolution that is not there
    let broken = false;
    let duration = null;
    let empty = false;
    try {
      const top = variants.filter(v => v.uri).sort((a, b) => (b.quality || 0) - (a.quality || 0) || b.bandwidth - a.bandwidth)[0];
      if (top) {
        const variantUrl = new URL(top.uri.trim(), url).toString();
        const media = await probeFetch(variantUrl, referer);
        if (media.status < 400) {
          const mediaText = new TextDecoder().decode(media.buf);
          const length = hlsPlaylistDuration(mediaText);
          duration = length.seconds;
          empty = mediaText.trimStart().startsWith("#EXTM3U") && length.segments === 0;
          const seg = await probeFirstSegment(variantUrl, mediaText, referer, true);
          broken = seg.broken;
          const measured = seg.res ? qualityClass(seg.res.width, seg.res.height) : null;
          if (measured) {
            if (!top.quality) {
              qualities = [...new Set([measured, ...qualities])];
            } else if (measured < top.quality) {
              // Real frame size is lower than advertised in playlist: downgrade fake resolution
              qualities = [...new Set([measured, ...qualities.filter(q => q < measured)])];
            }
            // When measured >= top.quality, keep the playlist's declared ladder so Hls.js levels match 1:1
          }
        }
      }
    } catch (e) {
      // The variant check is best effort
    }
    return { qualities, multi: variants.length > 1, broken, synthetic, duration, empty, audioMismatch, hasPtAudio, noAudio };
  }

  // Media playlist: read the frame size from the first segment (fMP4 segments are skipped)
  const length = hlsPlaylistDuration(text);
  const seg = await probeFirstSegment(url, text, referer, true);
  let q = seg.res ? qualityClass(seg.res.width, seg.res.height) : null;
  const isExplicitSd = url.includes("-sd.") || url.includes("/sd/") || url.includes("-sd-") || url.includes("_480p");
  const isExplicitLd = url.includes("-ld.") || url.includes("/ld/") || url.includes("-ld-") || url.includes("_360p");
  if (q && q > 480 && isExplicitSd) q = 480;
  if (q && q > 360 && isExplicitLd) q = 360;
  return { qualities: q ? [q] : [], broken: seg.broken, duration: length.seconds, empty: length.segments === 0, audioMismatch: false, hasPtAudio: false };
}

function isBrazilianCdn(url) {
  const raw = (url || "").toLowerCase();
  return raw.includes("fontedecanais") || raw.includes("57lgoe65efxo71.com") || raw.includes("77zzhf54vdll71.com");
}

/** Detects direct MP4 streams hosted on known video CDNs. */
function isDirectMp4Source(src) {
  const raw = (src.raw_url || "").toLowerCase();
  return raw.includes(".mp4") && (isBrazilianCdn(raw) || raw.includes("/movies/"));
}

/**
 * Adds quality metadata to a source: quality (top class), qualities (desc),
 * kind (hls-multi | hls-single | mp4-range | mp4 | unknown) and alive.
 */
async function probeSource(src) {
  const rawUrl = src.raw_url || "";
  const isHls = src.type === "hls" || rawUrl.includes(".m3u8");
  const isDirectMp4 = isDirectMp4Source(src);
  const referer = src.headers ? src.headers.Referer : "";
  const isProxied = (src.stream_url || "").includes("/api/stream");
  let qualities = [];
  let kind = isDirectMp4 ? "mp4-range" : "unknown";
  let alive = true;
  let synthetic = false;
  let duration = null;
  let audioMismatch = false;
  let hasPtAudio = false;
  try {
    if (isHls) {
      const r = await probeHls(rawUrl, referer);
      if (r.dead) {
        alive = !isProxied;
      } else {
        qualities = r.qualities;
        kind = r.multi ? "hls-multi" : "hls-single";
        synthetic = Boolean(r.synthetic);
        duration = r.duration || null;
        audioMismatch = Boolean(r.audioMismatch);
        hasPtAudio = Boolean(r.hasPtAudio);
        // A broken first segment stalls playback, and a playlist without segments plays
        // nothing: keep them only as a last resort
        if (r.broken || r.empty || r.noAudio) alive = false;
      }
    } else {
      const r = await probeMp4(rawUrl, referer);
      if (r.dead) {
        alive = !isProxied;
      } else {
        const q = r.res ? qualityClass(r.res.width, r.res.height) : null;
        qualities = q ? [q] : [];
        kind = r.ranged || isDirectMp4 ? "mp4-range" : "mp4";
        duration = r.duration || null;
      }
    }
  } catch (e) {
    qualities = [];
  }
  qualities.sort((a, b) => b - a);
  if (isBrazilianCdn(rawUrl)) {
    hasPtAudio = true;
  }
  return { ...src, quality: qualities[0] || src.quality || 1080, qualities, kind, alive, synthetic, duration, duration_mismatch: false, audio_mismatch: audioMismatch, has_pt_audio: hasPtAudio, probed: true };
}

// Copies of the same video differ by 1-2 % (trimmed intros); a different video measured 7-8 % off
const DURATION_TOLERANCE = 0.05;
const DURATION_MIN_GAP_S = 45;

function durationsAgree(seconds, reference) {
  return Math.abs(seconds - reference) <= Math.max(DURATION_TOLERANCE * reference, DURATION_MIN_GAP_S);
}

/**
 * Hosts sometimes list another video under the same episode (another show, another cut).
 * With 3 or more measured lengths, a source far from the median is flagged; it is ranked
 * after the others but kept as a fallback. With fewer there is no majority to trust.
 */
function markDurationOutliers(sources) {
  const measured = sources.filter(s => s.alive && s.duration > 0);
  if (measured.length < 3) return sources;
  const values = measured.map(s => s.duration).sort((a, b) => a - b);
  const mid = values.length >> 1;
  const median = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  for (const s of measured) s.duration_mismatch = !durationsAgree(s.duration, median);
  return sources;
}

const MIN_MOVIE_DURATION_S = 1200; // 20 minutes

/**
 * For movies, samples or trailers (e.g. 10s dummy streams) masquerade as full-length features.
 * When at least one measured source is full-length (>= 20 min), shorter ones are flagged.
 */
function markMovieDurationOutliers(sources) {
  const measured = sources.filter(s => s.alive && s.duration > 0);
  const hasFullLength = measured.some(s => s.duration >= MIN_MOVIE_DURATION_S);
  if (hasFullLength) {
    for (const s of measured) {
      if (s.duration < MIN_MOVIE_DURATION_S) {
        s.duration_mismatch = true;
      }
    }
  }
  return sources;
}

/**
 * Ranking may stop early on a trusted 1080p HLS, but only once another measured source
 * confirms its length: the first trusted source may itself be the wrong video.
 */
function canStopProbing(results) {
  return results.some(t => isTrustedTopSource(t) && t.duration > 0 && results.some(o => (
    o !== t && o.probed && o.alive && o.duration > 0 && durationsAgree(o.duration, t.duration)
  )));
}

/**
 * Re-hosting mirrors (playercdn/workers.dev/powestream) serve a synthetic "FirePlayer"
 * master that always announces 360p + 720p whatever the real picture is (CAM copies
 * included), so at equal declared quality they lose to every other source.
 */
function isMirrorSource(src) {
  const u = (src.raw_url || "").toLowerCase();
  return u.includes("playercdn") || u.includes("workers.dev") || u.includes("powestream");
}

/** Low trust: synthetic master, or a known re-hosting mirror. */
function isLowTrustSource(src) {
  return false;
}

/** Detects CAM / TeleSync / Cinema recording markers in stream labels, titles and URLs. */
function isCamSource(src) {
  const text = `${src.label || ""} ${src.title || ""} ${src.raw_url || ""}`;
  const clean = text.replace(/\.ts(?:[?#]|$)/gi, " ");
  return /\b(cam|camrip|telesync|telecine|hdts|hdtc|hdcam|cinema|gravado)\b/i.test(clean) ||
         /(?:[_\W]|^)(?:ts-?rip|hd-?ts)(?:[_\W]|$)/i.test(clean);
}

/** A measured, healthy 1080p+ HLS from a trusted host: no need to wait for the others. */
function isTrustedTopSource(src) {
  return src.probed && src.alive && !src.audio_mismatch && (src.quality || 0) >= 1080 && src.kind.startsWith("hls") && !isLowTrustSource(src) && !isCamSource(src);
}

/** Detects an adaptive HLS multi-bitrate stream with HD quality (720p+). */
function isHdAbr(src) {
  return src.kind === "hls-multi" && (src.quality || 0) >= 720;
}

/**
 * Probes sources in parallel within PROBE_BUDGET_MS and sorts them best-first.
 * Returns early when a trusted 1080p HLS is measured; sources not measured in time stay
 * "unknown" and fall back to kind/host order.
 * With `checkLengths` (episodes, which all have one length; movies have legitimate cuts of
 * different lengths), the early return also needs another source confirming the length, and
 * a source whose length disagrees with the others goes after every agreeing live source.
 */
async function rankSourcesByQuality(sources, tieBreaker = () => 0, checkLengths = false, isDubbed = true, qualityMode = "balanced") {
  const results = sources.map(s => {
    if (s.probed) return { ...s };
    const isDirect = isDirectMp4Source(s);
    return {
      ...s,
      quality: null,
      qualities: [],
      kind: isDirect ? "mp4-range" : "unknown",
      alive: true,
      synthetic: false,
      duration: null,
      duration_mismatch: false,
      audio_mismatch: false,
      has_pt_audio: false,
      probed: false,
    };
  });
  const unprobedIndices = sources.slice(0, PROBE_MAX_SOURCES)
    .map((s, i) => (s.probed ? -1 : i))
    .filter(i => i >= 0);
  if (unprobedIndices.length > 0) {
    await new Promise(resolve => {
      let pending = unprobedIndices.length;
      const timer = setTimeout(resolve, PROBE_BUDGET_MS);
      const done = () => { clearTimeout(timer); resolve(); };
      for (const i of unprobedIndices) {
        probeSource(sources[i]).then(r => {
          results[i] = r;
          pending -= 1;
          if (pending === 0 || (checkLengths ? canStopProbing(results) : isTrustedTopSource(r))) done();
        });
      }
    });
  }
  if (checkLengths) {
    markDurationOutliers(results);
  } else {
    markMovieDurationOutliers(results);
  }

  let candidates = results;
  if (isDubbed) {
    const validAudioSources = results.filter(s => s.alive && !s.audio_mismatch);
    if (validAudioSources.length > 0) {
      candidates = results.filter(s => !s.audio_mismatch);
    }
  }

  const isHd = (s) => (s.quality || 0) >= 720;

  return candidates.slice()
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (
      (Number(b.s.alive) - Number(a.s.alive)) ||
      (Number(a.s.audio_mismatch) - Number(b.s.audio_mismatch)) ||
      (Number(isCamSource(a.s)) - Number(isCamSource(b.s))) ||
      (Number(a.s.duration_mismatch) - Number(b.s.duration_mismatch)) ||
      (isDubbed ? (Number(b.s.has_pt_audio) - Number(a.s.has_pt_audio)) : 0) ||
      (Number(isHd(b.s)) - Number(isHd(a.s))) ||
      (qualityMode === "highest" ? 0 : (Number(isHdAbr(b.s)) - Number(isHdAbr(a.s)))) ||
      ((b.s.quality || 0) - (a.s.quality || 0)) ||
      (Number(isLowTrustSource(a.s)) - Number(isLowTrustSource(b.s))) ||
      ((KIND_RANK[a.s.kind] ?? 99) - (KIND_RANK[b.s.kind] ?? 99)) ||
      (tieBreaker(b.s) - tieBreaker(a.s)) ||
      (a.i - b.i)
    ))
    .map(x => x.s);
}

// Every MyAnimeList request gets this long; a slow or blocking answer must not hold the resolve
const MAL_SEARCH_TIMEOUT_MS = 2000;

/**
 * MyAnimeList prefix search (fast, no auth). Returns the anime items, or [] on any failure.
 */
async function searchMalPrefix(keyword) {
  try {
    const searchUrl = `https://myanimelist.net/search/prefix.json?type=anime&keyword=${encodeURIComponent(keyword.trim())}`;
    const res = await fetch(searchUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(MAL_SEARCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.categories || []).flatMap(c => c.type === 'anime' ? (c.items || []) : []);
  } catch (e) {
    return [];
  }
}

// Only entries tied with the best MAL match are tried as fallbacks: a lower-ranked entry is a different
// show, and playing it silently would be worse than reporting that nothing was found
const MAL_RUNNER_UP_MARGIN = 0;

// Text without Latin letters (e.g. the Japanese TMDB original_name) cannot take "Season N" suffixes
function isLatinText(text) {
  return !/[ɐ-￿]/.test(text);
}

/**
 * Ranks MyAnimeList entries for a TMDB anime title with season and arc awareness.
 * The pt-BR TMDB name is often a translation MAL does not know ("Frieren e a Jornada para o Além"),
 * so the TMDB original name (Japanese) is searched too. Returns up to 3 ids, best first.
 */
async function lookupMalCandidates(title, originalTitle = "", season = 1, seasonName = "", year = 0) {
  const stripNotes = t => (t || "").replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const cleanTitle = stripNotes(title);
  const cleanOriginal = stripNotes(originalTitle);

  let cleanSname = "";
  if (seasonName) {
    const snameCand = seasonName.replace(/^(Temporada|Season)\s*\d+[:\-]?\s*/i, '').trim();
    if (!["especiais", "specials", "temporada", "season", ""].includes(snameCand.toLowerCase()) && snameCand.length > 2) {
      cleanSname = snameCand;
    }
  }

  const variants = [cleanTitle];
  if (cleanOriginal && cleanOriginal.toLowerCase() !== cleanTitle.toLowerCase()) variants.push(cleanOriginal);

  const queries = [];
  const queued = new Set();
  const addQuery = (q, priority) => {
    const key = q.trim().toLowerCase();
    if (!key || queued.has(key)) return;
    queued.add(key);
    queries.push({ q, priority });
  };

  for (const base of variants) {
    if (isLatinText(base)) {
      if (cleanSname) {
        addQuery(`${base} ${cleanSname}`, 50);
        addQuery(cleanSname, 40);
      }
      if (season > 1) {
        addQuery(`${base} Season ${season}`, 35);
        addQuery(`${base} Part ${season}`, 35);
        const suffix = season === 2 ? "nd" : season === 3 ? "rd" : "th";
        addQuery(`${base} ${season}${suffix} Season`, 30);
      }
    }
    addQuery(base, 10);
  }

  // All searches run in parallel; results are merged in query order so ranking stays deterministic
  const results = await Promise.all(queries.map(({ q }) => searchMalPrefix(q)));

  const candidates = [];
  const seen = new Set();
  results.forEach((items, qi) => {
    for (let idx = 0; idx < Math.min(items.length, 6); idx++) {
      const it = items[idx];
      if (it.id && !seen.has(it.id)) {
        seen.add(it.id);
        const rankBonus = Math.max(0, 15 - idx * 3);
        candidates.push({ item: it, baseScore: queries[qi].priority + rankBonus });
      }
    }
  });

  if (candidates.length === 0) {
    // Fallback to Public Jikan API
    try {
      const jikanQuery = `${cleanTitle} ${cleanSname}`.trim();
      const searchUrl = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(jikanQuery)}&limit=1`;
      const res = await fetch(searchUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(MAL_SEARCH_TIMEOUT_MS),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data && data.data.length > 0) {
          return [data.data[0].mal_id];
        }
      }
    } catch (e) {}
    return [];
  }

  const titleKeys = variants.filter(isLatinText).map(v => v.toLowerCase());
  const scored = candidates.map(c => ({ id: c.item.id, score: calculateItemScore(c.item, c.baseScore, cleanSname, season, titleKeys, year) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.filter(s => s.score >= scored[0].score - MAL_RUNNER_UP_MARGIN).slice(0, 3).map(s => s.id);
}

function calculateItemScore(cand, baseScore, cleanSname, season, titleKeys = [], year = 0) {
  const cName = (cand.name || "").toLowerCase();
  const payload = cand.payload || {};
  const mtype = String(payload.media_type || "").toUpperCase();
  let pts = baseScore;

  if (["TV", "ONA"].includes(mtype)) {
    pts += 40;
  } else if (["SPECIAL", "TV SPECIAL", "OVA", "MOVIE"].includes(mtype)) {
    // Specials, OVAs and movies are never the episodic series (e.g. "Episode of East Blue" for One Piece)
    pts -= 100;
  }

  // Heavy penalty for recaps, summaries, PVs, pilots
  if (["pilot", "kanketsu-hen", "recap", "summary", "preview", "remix", "music", "special"].some(bad => cName.includes(bad))) {
    pts -= 60;
  }

  // Spin-offs mention the title without starting with it ("Boruto: Naruto Next Generations")
  if (titleKeys.some(key => key.length > 2 && cName.includes(key) && !cName.startsWith(key))) {
    pts -= 50;
  }

  if (cleanSname) {
    const sWords = cleanSname.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
    const matches = sWords.filter(w => cName.includes(w)).length;
    if (matches > 0) {
      pts += (matches * 25);
    }

    // Check Part mismatch: if cleanSname explicitly specifies a part ("Part 1")
    // and candidate title specifies a different part ("Part 2"), heavy mismatch penalty (-80 pts)
    const reqPart = cleanSname.match(/\bpart\s*(\d+)\b/i);
    const candPart = cName.match(/\bpart\s*(\d+)\b/i);
    if (reqPart && candPart) {
      if (parseInt(reqPart[1], 10) !== parseInt(candPart[1], 10)) {
        pts -= 80;
      }
    } else if (reqPart && !candPart && parseInt(reqPart[1], 10) === 1) {
      pts += 20;
    } else if (!reqPart && candPart && parseInt(candPart[1], 10) > 1) {
      pts -= 40;
    }
  }

  // Remakes share one title ("Hunter x Hunter" 1999 vs 2011): the show's first air year picks the right
  // entry. Only season 1 is compared, later seasons start years after the show's first air date.
  const startYear = parseInt(payload.start_year, 10);
  if (year && season === 1 && startYear) {
    const gap = Math.abs(startYear - year);
    if (gap <= 1) pts += 30;
    else if (gap >= 3) pts -= 30;
  }

  // An explicit season marker for another season ("2nd Season" when asking for season 1) is a mismatch
  const marker = cName.match(/(\d+)(?:st|nd|rd|th)\s*season|season\s*(\d+)|part\s*(\d+)/);
  if (marker && parseInt(marker[1] || marker[2] || marker[3], 10) !== season) {
    pts -= 30;
  }

  const seasonPatterns = [
    new RegExp(`\\bpart\\s*${season}\\b`, 'i'),
    new RegExp(`\\bseason\\s*${season}\\b`, 'i'),
    new RegExp(`\\b${season}(?:st|nd|rd|th)\\s*season\\b`, 'i'),
    new RegExp(`\\b${season}\\b`, 'i'),
  ];
  for (const pat of seasonPatterns) {
    if (pat.test(cName)) {
      pts += 25;
      break;
    }
  }

  return pts;
}

/* ============================================================
 * MAL LOOKUP CACHE
 * Hits live a week, misses only minutes (a rate limit or captcha from MyAnimeList must not stick).
 * Memory cache per isolate plus the Cloudflare Cache API when it is available.
 * ============================================================ */

const MAL_CACHE_HIT_TTL_S = 7 * 24 * 3600;
const MAL_CACHE_MISS_TTL_S = 5 * 60;
const malMemoryCache = new Map();

function edgeCacheRequest(key) {
  return new Request(`https://mal-cache.tvzinha.invalid/${encodeURIComponent(key)}`);
}

async function readEdgeCache(key) {
  try {
    if (typeof caches === "undefined" || !caches.default) return null;
    const hit = await caches.default.match(edgeCacheRequest(key));
    if (!hit) return null;
    const data = await hit.json();
    return Array.isArray(data.ids) ? data.ids : null;
  } catch (e) {
    return null;
  }
}

async function writeEdgeCache(key, ids) {
  try {
    if (typeof caches === "undefined" || !caches.default) return;
    await caches.default.put(edgeCacheRequest(key), new Response(JSON.stringify({ ids }), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=${ids.length ? MAL_CACHE_HIT_TTL_S : MAL_CACHE_MISS_TTL_S}`,
      },
    }));
  } catch (e) {}
}

/**
 * Cached front for lookupMalCandidates. Concurrent calls for the same title share one lookup
 * (the next-episode prefetch and the episode itself ask at the same time).
 */
function getMalCandidates(title, originalTitle = "", season = 1, seasonName = "", year = 0) {
  const key = [title, originalTitle, season, seasonName, year].map(v => String(v ?? "").trim().toLowerCase()).join("|");
  const cached = malMemoryCache.get(key);
  if (cached && Date.now() - cached.at < cached.ttlMs) return cached.promise;

  const promise = (async () => {
    const fromEdge = await readEdgeCache(key);
    if (fromEdge) return fromEdge;
    const ids = await lookupMalCandidates(title, originalTitle, season, seasonName, year);
    writeEdgeCache(key, ids);
    return ids;
  })();

  const entry = { at: Date.now(), ttlMs: MAL_CACHE_MISS_TTL_S * 1000, promise };
  malMemoryCache.set(key, entry);
  promise.then(ids => {
    entry.at = Date.now();
    entry.ttlMs = (ids.length ? MAL_CACHE_HIT_TTL_S : MAL_CACHE_MISS_TTL_S) * 1000;
  }).catch(() => malMemoryCache.delete(key));
  return promise;
}

/* ============================================================
 * EPISODE NUMBERING
 * The anime host numbers episodes inside each MyAnimeList entry and answers 404 right after the last one.
 * Some entries cover the whole show (Dragon Ball Z, One Piece), others a single season (Jujutsu Kaisen),
 * so a season's episode must be sent as the absolute number for the first kind and the relative for the second.
 * ============================================================ */

// An entry that still has this share of the show's episodes covers the whole show
const WHOLE_SHOW_RATIO = 0.9;
const entrySpanCache = new Map();

async function pickEpisodeNumber(malId, { season, relative, absolute, total }) {
  if (!absolute || absolute === relative || season <= 1) return relative;
  if (!total) return absolute;

  const key = `${malId}:${total}`;
  let coversWholeShow = entrySpanCache.get(key);
  if (coversWholeShow === undefined) {
    const data = await resolveZoko(malId, Math.ceil(total * WHOLE_SHOW_RATIO));
    coversWholeShow = Boolean(data && data.src);
    entrySpanCache.set(key, coversWholeShow);
  }
  return coversWholeShow ? absolute : relative;
}

/* ============================================================
 * SUBTITLE TRACKS
 * The host lists every language alphabetically and marks them all with the same lang code, so the
 * language comes from the label. Only Portuguese (Brazilian when known) and English are kept.
 * ============================================================ */

function subtitleLanguage(track) {
  const label = String(track.label || track.name || "").trim().toLowerCase();
  const lang = String(track.lang || "").trim().toLowerCase();
  if (/portugu/.test(label)) return /brazil|brasil/.test(label) ? "pt-BR" : "pt";
  if (/^english\b|^ingl[eê]s\b/.test(label)) return "en";
  if (/^pt[-_]?br$/.test(lang)) return "pt-BR";
  if (/^pt/.test(lang)) return "pt";
  if (!label && /^en/.test(lang)) return "en";
  return "other";
}

function normalizeSubtitles(tracks) {
  const byLanguage = {};
  for (const track of tracks) {
    const language = subtitleLanguage(track);
    if (language !== "other" && !byLanguage[language]) byLanguage[language] = track;
  }
  const portuguese = byLanguage["pt-BR"] ? { track: byLanguage["pt-BR"], lang: "pt-BR", label: "Português (Brasil)" }
    : byLanguage["pt"] ? { track: byLanguage["pt"], lang: "pt", label: "Português" } : null;
  const english = byLanguage["en"] ? { track: byLanguage["en"], lang: "en", label: "Inglês" } : null;
  return [portuguese, english].filter(Boolean).map((entry, index) => ({
    lang: entry.lang,
    label: entry.label,
    default: index === 0,
    url: entry.track.url,
  }));
}

export async function onRequestPost(context) {
  const { request } = context;
  const origin = request.headers.get("Origin");
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ success: false, error: "CORS origin forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin || "*",
    "Vary": "Origin",
  };
  const urlObj = new URL(request.url);
  const action = urlObj.searchParams.get("action");
  if (action === "sign" || action === "sign_batch") {
    try {
      const body = await request.json();
      const items = Array.isArray(body) ? body : (Array.isArray(body && body.items) ? body.items : [body]);
      const proxyBase = `${urlObj.origin}/api/stream`;
      const streamKey = await streamSigningKey(context.env);
      const signed = await Promise.all(items.map(async item => {
        if (!item || !item.url) return null;
        const signedUrl = await proxiedStreamUrl(proxyBase, streamKey, item.url, item.referer || "", { origin: item.origin || "" });
        return { ...item, signed_url: signedUrl };
      }));
      return new Response(JSON.stringify({ success: true, items: signed.filter(Boolean) }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
      });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: "Invalid JSON payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
      });
    }
  }
  return new Response(JSON.stringify({ success: false, error: "Not supported" }), {
    status: 405,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
  });
}

export async function onRequestGet(context) {
  const { request } = context;
  tmdbApiKey = (context.env && context.env.TMDB_API_KEY) || "";
  const origin = request.headers.get("Origin");
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ success: false, error: "CORS origin forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin || "*",
    "Vary": "Origin",
  };
  const ipWait = apiIpBlockedFor(request.headers.get("CF-Connecting-IP"));
  if (ipWait) {
    return new Response(JSON.stringify({ success: false, error: "too_many_requests" }), {
      status: 429,
      headers: { "Content-Type": "application/json; charset=utf-8", "Retry-After": String(ipWait), ...corsHeaders },
    });
  }

  const urlObj = new URL(request.url);
  const action = urlObj.searchParams.get("action");

  if (action === "sign") {
    const targetUrl = urlObj.searchParams.get("url");
    const referer = urlObj.searchParams.get("referer") || "";
    const customOrigin = urlObj.searchParams.get("target_origin") || "";
    if (!targetUrl) {
      return new Response(JSON.stringify({ success: false, error: "Missing url parameter" }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
      });
    }
    const proxyBase = `${urlObj.origin}/api/stream`;
    const streamKey = await streamSigningKey(context.env);
    const signedUrl = await proxiedStreamUrl(proxyBase, streamKey, targetUrl, referer, { origin: customOrigin });
    return new Response(JSON.stringify({ success: true, signed_url: signedUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
    });
  }

  const id = urlObj.searchParams.get("id");
  const type = urlObj.searchParams.get("type") || "movie"; // 'movie' | 'serie' | 'anime' | 'channel'

  if (type === "channel" || type === "live") {
    const slug = id;
    if (!slug) {
      return new Response(JSON.stringify({ success: false, error: "Missing channel id/slug" }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
      });
    }
    const liveData = await resolveLiveChannel(slug);
    if (liveData && liveData.stream_url) {
      const proxyBase = `${urlObj.origin}/api/stream`;
      const streamKey = await streamSigningKey(context.env);
      const proxiedUrl = await proxiedStreamUrl(
        proxyBase,
        streamKey,
        liveData.stream_url,
        liveData.referer || "",
        { origin: liveData.origin || "" }
      );
      const directUrl = liveData.needsProxy ? null : liveData.stream_url;
      return new Response(JSON.stringify({
        success: true,
        category: "channel",
        slug,
        primary_source: {
          label: "Servidor 1 (Ao Vivo)",
          type: "hls",
          stream_url: liveData.needsProxy ? proxiedUrl : liveData.stream_url,
          direct_url: directUrl,
          proxied_url: proxiedUrl,
          quality: 1080,
          alive: true
        }
      }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
      });
    }
    return new Response(JSON.stringify({ success: false, error: "channel_stream_unavailable" }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
    });
  }
  const season = parseInt(urlObj.searchParams.get("season") || "1", 10);
  const episode = parseInt(urlObj.searchParams.get("episode") || "1", 10);
  const lang = urlObj.searchParams.get("lang") || (type === "anime" ? "sub" : "dub");
  const titleParam = urlObj.searchParams.get("title") || "";
  const seasonNameParam = urlObj.searchParams.get("season_name") || "";
  // TMDB original_name (e.g. Japanese): MyAnimeList knows it even when the pt-BR title is a translation
  const originalTitleParam = urlObj.searchParams.get("original_title") || "";
  const yearParam = parseInt(urlObj.searchParams.get("year") || "0", 10) || 0;
  // The client sends both numberings; the server picks the one the chosen MAL entry uses
  const absoluteEpisodeParam = parseInt(urlObj.searchParams.get("absolute_episode") || "0", 10) || 0;
  const totalEpisodesParam = parseInt(urlObj.searchParams.get("total_episodes") || "0", 10) || 0;
  let malId = urlObj.searchParams.get("mal_id");
  const qualityMode = urlObj.searchParams.get("quality_mode") || "balanced";
  // aniskip_only=1: only the MyAnimeList entry and its episode number (skip times for anime played from another host)
  const aniskipOnly = urlObj.searchParams.get("aniskip_only") === "1";

  // Identifiers go into other sites' addresses: digits only (IMDb: "tt" + digits)
  const imdbParam = urlObj.searchParams.get("imdb_id");
  if ((id && !/^\d{1,9}$/.test(id)) || (malId && !/^\d{1,9}$/.test(malId)) || (imdbParam && !/^tt\d{1,10}$/.test(imdbParam))) {
    return new Response(JSON.stringify({ success: false, error: "Invalid media identifier" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  if (!id && !malId && !titleParam) {
    return new Response(JSON.stringify({ success: false, error: "Missing required media identifier (id, mal_id, or title)" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  const proxyBase = `${urlObj.origin}/api/stream`;
  // Proxy addresses are signed: the proxy takes no address it did not get from here
  const streamKey = await streamSigningKey(context.env);
  const proxied = (url, referer, options = {}) => proxiedStreamUrl(proxyBase, streamKey, url, referer, options);
  let result = null;

  // Per-step durations exposed as a Server-Timing header (ms)
  const startedAt = Date.now();
  const timings = {};
  const timed = async (name, promise) => {
    const t0 = Date.now();
    try {
      return await promise;
    } finally {
      timings[name] = (timings[name] || 0) + (Date.now() - t0);
    }
  };

  // Determine requested provider (mgeb, fenixflix, anime_native)
  const requestedSource = urlObj.searchParams.get("source") || (type === "anime" && lang === "sub" ? "anime_native" : "mgeb");
  const imdbId = urlObj.searchParams.get("imdb_id");

  let providerDebug = null;

  // ROTA 1: Anime Legendado (ZokoAnime)
  if (requestedSource === "anime_native") {
    let malIds = [];
    if (!malId && titleParam) {
      malIds = await timed("mal", getMalCandidates(titleParam, originalTitleParam, season, seasonNameParam, yearParam));
    } else if (malId) {
      malIds = [malId];
    } else if (id) {
      // If numeric ID is passed for anime, test as MAL ID or title
      malIds = [id];
    }

    // Entries tied for best are all tried before giving up (the first one may be missing on the stream host)
    let zokoData = null;
    let effectiveEpisode = episode;
    const zokoDebug = {};
    for (const candidateId of malIds) {
      const candidateEpisode = await timed("span", pickEpisodeNumber(candidateId, {
        season, relative: episode, absolute: absoluteEpisodeParam, total: totalEpisodesParam,
      }));
      const data = await timed("zoko", resolveZoko(candidateId, candidateEpisode, zokoDebug));
      if (data && data.src) {
        zokoData = data;
        malId = candidateId;
        effectiveEpisode = candidateEpisode;
        break;
      }
    }
    if (!zokoData && (zokoDebug.endpoint || malIds.length === 0)) {
      providerDebug = malIds.length === 0 ? { error: "no_mal_candidates" } : zokoDebug;
    }

    if (zokoData && aniskipOnly) {
      result = { success: true, aniskip: { mal_id: parseInt(malId, 10), episode: effectiveEpisode, ready: true } };
    } else if (zokoData) {
      const streamUrl = await proxied(zokoData.src, "https://zokoanime.video/");
    
      // Build subtitles list with proxy URLs, keeping only Portuguese and English
      const subtitles = normalizeSubtitles(await Promise.all((zokoData.subtitles || []).map(async s => ({
        lang: s.lang || "",
        label: s.label || "",
        url: await proxied(s.src, "https://zokoanime.video/"),
      }))));

      const zokoSource = await timed("probe", probeSource({
        label: "ZokoAnime",
        type: "hls",
        stream_url: streamUrl,
        raw_url: zokoData.src,
        headers: {
          "Referer": "https://zokoanime.video/",
          "Origin": "https://zokoanime.video",
        },
      }));
      if (zokoSource.quality) zokoSource.label = `ZokoAnime [${zokoSource.quality}p HLS]`;

      result = {
        success: true,
        title: titleParam || `Anime Ep ${episode}`,
        category: "anime",
        audio: "subtitled",
        provider: "anime_native",
        primary_source: zokoSource,
        fallback_sources: [],
        subtitles,
        aniskip: {
          mal_id: parseInt(malId, 10),
          episode: effectiveEpisode,
          ready: true,
        },
      };
    }
  }

  // ROTA 2: FenixFlix (PT-BR Dublado)
  if (!result && requestedSource === "fenixflix" && (id || imdbId)) {
    let activeImdbId = imdbId;
    let imdbPromise = null;
    if (!activeImdbId && id && tmdbApiKey) {
      imdbPromise = timed("imdb", fetchImdbId(id, type === "movie" ? "movie" : "serie"));
    }
    const requestedAudio = urlObj.searchParams.get("audio") || (lang === "sub" ? "subtitled" : "dubbed");
    const fenixData = await timed("fenixflix", resolveFenixFlix({
      id,
      imdbId: activeImdbId || imdbPromise,
      type,
      season,
      episode,
      audio: requestedAudio
    }));
    providerDebug = fenixData?.debug || null;
    if (fenixData && fenixData.sources && fenixData.sources.length > 0) {
      const parsedSources = await Promise.all(fenixData.sources.map(async (s, idx) => {
        const rawFile = (s.file || "").trim();
        // FenixHub and Fenixbot streams redirect to upstream CDNs with self-signed SSL certs (e.g. dbonline.tech-cdn.top).
        // They MUST be proxied via /api/stream to guarantee valid HTTPS, HTTP 206 Range, and open CORS without browser ERR_CERT_AUTHORITY_INVALID.
        const isDirectMp4 = (rawFile.includes(".mp4") || rawFile.includes("/stream/")) && (
          isBrazilianCdn(rawFile) ||
          rawFile.includes("/movies/") ||
          rawFile.includes("/series/")
        ) && !rawFile.includes("fenixhub") && !rawFile.includes("fenixflix") && !rawFile.includes("fenixbot") && !rawFile.includes("tech-cdn");
        const directCleanUrl = isDirectMp4 ? rawFile.replace(/^http:\/\//i, "https://").replace(/:80\//, "/") : rawFile;
        const rawLower = rawFile.toLowerCase();
        let referer = s.referer;
        let origin = "";
        if (rawLower.includes("fenixhub") || rawLower.includes("fenixflix")) {
          // FenixHub rejects requests that carry fenixflix/fenixhub origin/referer with HTTP 403 ("Origem bloqueada").
          // Upstream streams require empty referer and origin to allow direct CDN streaming.
          referer = "";
          origin = "";
        } else if (rawLower.includes("zunderflix") || rawLower.includes("zunder")) {
          referer = "https://zunderflix.lat/";
          origin = "https://zunderflix.lat";
        } else if (rawLower.includes("hollymovies")) {
          referer = "https://hollymovies.org/";
          origin = "https://hollymovies.org";
        } else if (!referer) {
          referer = "https://embedplayer2.xyz/";
          origin = "https://embedplayer2.xyz";
        }
        const finalStreamUrl = isDirectMp4 ? directCleanUrl : await proxied(rawFile, referer, { origin });
        const sourceType = s.type || (rawFile.includes(".m3u8") ? "hls" : "mp4");
        const directUrl = !isDirectMp4 && sourceType === "hls" && /^https:\/\//i.test(rawFile) ? rawFile : null;
        return {
          label: s.label || `FenixFlix ${s.quality}p`,
          type: sourceType,
          stream_url: finalStreamUrl,
          direct_url: directUrl,
          raw_url: directCleanUrl,
          headers: { "Referer": referer, ...(origin ? { "Origin": origin } : {}) },
          quality: s.quality || 1080,
          providerTier: s.providerTier || 3,
          isDubbed: Boolean(s.isDubbed),
          isSubbed: Boolean(s.isSubbed),
          audio: s.isDubbed ? "dubbed" : (s.isSubbed ? "subtitled" : "original")
        };
      }));
      const rankedSources = await timed("probe", rankSourcesByQuality(
        parsedSources,
        (s) => (s.providerTier || 0) * 100,
        type === "serie",
        lang !== "sub",
        qualityMode
      ));
      result = {
        success: true,
        title: fenixData.title || titleParam || (type === "movie" ? "Filme" : `Série T${season}E${episode}`),
        category: type,
        audio: requestedAudio === "subtitled" ? "subtitled" : "dubbed",
        provider: "fenixflix",
        primary_source: rankedSources[0],
        fallback_sources: rankedSources.slice(1),
        subtitles: [],
        aniskip: { mal_id: malId ? parseInt(malId, 10) : null, episode, ready: Boolean(malId) }
      };
    }
  }





  // ROTA 6: MGEB (Player Principal Atual)
  let mgebEpisodeMismatch = false;
  if (!result && requestedSource === "mgeb" && (id || imdbId)) {
    const mgebType = type === "anime" ? "serie" : type;
    const givenImdb = imdbId && imdbId.startsWith("tt") ? imdbId : null;
    const tmdbId = id && /^\d+$/.test(id) ? id : null;

    // MGEB answers by IMDb id and by TMDB id with different (rotating) source lists:
    // ask both in parallel, take the first with sources and merge the other if it arrives soon.
    // A numeric movie id may collide with a TV series (e.g. 1422 -> The Middle vs The Departed).
    const isTvCollision = (data) => type === "movie" && /[-–]\s*T\d+E\d+|S\d+E\d+|Epis[oó]dio|\bPiloto\b/i.test(data.title || "");
    const imdbLookupId = givenImdb
      ? Promise.resolve(givenImdb)
      : (tmdbId ? timed("tmdb", fetchImdbId(tmdbId, mgebType)) : Promise.resolve(null));
    const lookupMgeb = (s, e) => {
      const checkEpisode = (data) => {
        if (data && mgebType === "serie" && !mgebEpisodeMatches(data.title, s, e)) {
          mgebEpisodeMismatch = true;
          return null;
        }
        return data;
      };
      const lookups = [imdbLookupId.then(tt => (tt ? resolveMgeb(mgebType, tt, s, e) : null)).then(checkEpisode)];
      if (tmdbId || (!givenImdb && id)) {
        lookups.push(resolveMgeb(mgebType, tmdbId || id, s, e).then(data => (data && !isTvCollision(data) ? checkEpisode(data) : null)));
      }
      return firstThenMerge(lookups, MGEB_MERGE_WINDOW_MS);
    };

    let mgebData = await timed("mgeb", lookupMgeb(season, episode));
    let mgebEpisode = { season, episode };
    const hasSources = (d) => Boolean(
      d && d.sources && d.sources.length > 0 &&
      d.sources.some(s => {
        const f = (s.file || "").toLowerCase();
        return !f.includes("streamtape") && !f.includes("tapecontent");
      })
    );
    // MGEB answered for another episode, has zero sources, or only dead Streamtape: the show may be split into parts on MGEB
    if ((!hasSources(mgebData) || mgebEpisodeMismatch) && tmdbId && mgebType === "serie") {
      const mapped = mapMergedEpisode(await timed("groups", fetchSeasonGroups(tmdbId)), season, episode);
      if (mapped && (mapped.season !== season || mapped.episode !== episode)) {
        const mgebData2 = await timed("mgeb2", lookupMgeb(mapped.season, mapped.episode));
        if (hasSources(mgebData2)) {
          mgebData = mgebData2;
          mgebEpisode = mapped;
        }
      }
    }
    const displaySeason = parseInt(urlObj.searchParams.get("display_season"), 10);
    const displayEpisode = parseInt(urlObj.searchParams.get("display_episode"), 10);
    if ((!hasSources(mgebData) || mgebEpisodeMismatch) && displaySeason && displayEpisode && (displaySeason !== season || displayEpisode !== episode) && mgebType === "serie") {
      const mgebData3 = await timed("mgeb_display", lookupMgeb(displaySeason, displayEpisode));
      if (hasSources(mgebData3)) {
        mgebData = mgebData3;
        mgebEpisode = { season: displaySeason, episode: displayEpisode };
      }
    }

    if (mgebData && mgebData.sources && mgebData.sources.length > 0) {
      const parsedSources = await Promise.all(mgebData.sources.map(async (s, idx) => {
        let rawFile = (s.file || "").trim();
        // Normalize any relative path artifacts from MGEB embed
        rawFile = rawFile.replace(/mgeb\.(lat|top|site|space)\/\.\.\/?/g, "mgeb.$1/");

        const isDirectMp4 = rawFile.includes(".mp4") && isBrazilianCdn(rawFile);
        let directCleanUrl = rawFile;
        if (isDirectMp4) {
          // Explicitly convert to secure HTTPS and strip port :80 to prevent SSL handshake errors
          directCleanUrl = rawFile.replace(/^http:\/\//i, "https://").replace(/:80\//, "/");
        }

        let referer = "https://embedplayer2.xyz/";
        if (rawFile.includes("peliculaplay.com") || rawFile.includes("cache/hls") || rawFile.includes("mgeb.lat") || rawFile.includes("mgeb.top") || rawFile.includes("mgeb.space")) {
          referer = "https://mgeb.space/";
        }
        
        // Direct MP4 streams bypass datacenter proxy to eliminate Cloudflare WAF 403 blocks and enable native HTTP 206 byte-ranges
        const finalStreamUrl = isDirectMp4
          ? directCleanUrl
          : await proxied(rawFile, referer);
        const sourceType = s.type || (rawFile.includes(".m3u8") ? "hls" : "mp4");
        // Every HLS segment through the proxy is one function call (~450 an hour of video). The player tries the
        // host first and falls back to the proxy, so hosts that need their Referer still play.
        // CDNs that lock tokens to the resolving IP (like playercdn/workers.dev) MUST NOT use direct_url in browser.
        const isIpLockedCdn = rawFile.includes("playercdn") || rawFile.includes("workers.dev");
        const directUrl = !isDirectMp4 && !isIpLockedCdn && sourceType === "hls" && /^https:\/\//i.test(rawFile) ? rawFile : null;

        return {
          label: s.label || `Servidor ${idx + 1}`,
          type: sourceType,
          stream_url: finalStreamUrl,
          direct_url: directUrl,
          raw_url: directCleanUrl,
          headers: {
            "Referer": referer,
          },
        };
      }));

      function scoreSource(src) {
        const u = (src.raw_url || "").toLowerCase();
        // Tier 1: Proven robust datacenter-safe HLS CDNs & Direct sanitized HTTPS MP4 (Score 95)
        if (u.includes("playercdn") || u.includes("workers.dev") || u.includes("peliculaplay.com") || u.includes("playspelis.com") || u.includes("flixlat.com") || u.includes("97bf1.com") || isBrazilianCdn(u)) {
          return 95;
        }
        // Tier 2: Standard generic HLS streams (Score 80)
        if (u.includes(".m3u8")) {
          return 80;
        }
        // Tier 3: Low-bitrate cached SD mirrors (Score 60 - Preserved as safety net)
        if (u.includes("cache/hls") || u.includes("powestream")) {
          return 60;
        }
        // Tier 4: Other MP4 streams (Score 50)
        if (u.includes(".mp4")) {
          return 50;
        }
        return 10;
      }

      // Best quality first; the host score only breaks ties between equal qualities
      const rankedSources = await timed("probe", rankSourcesByQuality(parsedSources, scoreSource, mgebType === "serie", lang !== "sub", qualityMode));
      if (rankedSources && rankedSources.length > 0) {
        const primary = rankedSources[0];
        const fallbacks = rankedSources.slice(1);

        result = {
          success: true,
          title: mgebData.title || titleParam || (type === "movie" ? "Filme" : `Série T${season}E${episode}`),
          category: type,
          audio: lang === "sub" ? "subtitled" : "dubbed",
          primary_source: primary,
          fallback_sources: fallbacks,
          mgeb_episode: mgebType === "serie" ? `T${mgebEpisode.season}E${mgebEpisode.episode}` : null,
          subtitles: [],
          aniskip: {
            mal_id: malId ? parseInt(malId, 10) : null,
            episode,
            ready: Boolean(malId),
          },
        };
      }
    }
  }

  timings.total = Date.now() - startedAt;
  const serverTiming = Object.entries(timings).map(([k, v]) => `${k};dur=${v}`).join(", ");

  if (result) {
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...corsHeaders,
        "Cache-Control": "public, max-age=60, s-maxage=120",
        "Server-Timing": serverTiming,
      },
    });
  }

  return new Response(JSON.stringify({
    success: false,
    error: `No direct streams resolved on ${requestedSource} for the requested title.`,
    provider: requestedSource,
    debug: providerDebug,
    reason: type === "anime" && lang === "sub" ? "anime_not_found" : (mgebEpisodeMismatch ? "episode_mismatch" : "no_sources"),
    fallback_recommended: true,
  }), {
    status: 404,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
      "Server-Timing": serverTiming,
    },
  });
}
