"""
Channel Stream Extractor and Multi-CDN Token Refresher for TVzinha Online.
Scrapes active EmbedTV cluster endpoints (w1/w3/w5.ebtv.lat) to extract
HTTPS+CORS direct HLS streams and synchronizes data/canais.json and
assets/js/core/fallbackChannels.js.

Usage:
    python tools/extract_channel_stream.py --slug sportv
    python tools/extract_channel_stream.py --all
    python tools/extract_channel_stream.py --check
"""

import os
import sys
import re
import json
import argparse
import urllib.request
import urllib.parse
import ssl
from concurrent.futures import ThreadPoolExecutor

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0.0.0 Safari/537.36"
)

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANAIS_JSON_PATH = os.path.join(ROOT_DIR, "data", "canais.json")
FALLBACK_JS_PATH = os.path.join(ROOT_DIR, "assets", "js", "core", "fallbackChannels.js")

RDEMBED_ENDPOINTS = [
    "https://rdembed.online/{slug}",
    "https://v1.rdembed.online/{slug}",
    "https://w1.rdembed.online/{slug}",
]

EMBED_ENDPOINTS = [
    "https://w1.ebtv.lat/{slug}",
    "https://w3.ebtv.lat/{slug}",
    "https://w5.ebtv.lat/{slug}",
]

CDN_PREFIXES = [
    "83bd6be8efcaa9e14801e99e469801a4",
    "5eae58763dcbe2a0584afac0ef91415a",
    "52d080a3e172c33fd6886a37e7",
]


def fetch_url(url, timeout=8, referer="https://canais.free.nf/", method="GET", origin=None, accept=None):
    ctx = ssl._create_unverified_context()
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": accept or "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
    }
    if referer:
        headers["Referer"] = referer
    if origin:
        headers["Origin"] = origin
    data = b"" if method == "POST" else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            return resp.read().decode("utf-8", errors="ignore")
    except Exception:
        return None


def _extract_from_rdembed(slug):
    """Extracts proxied HLS stream URL via rdembed.online -> __play -> penterosa ref POST."""
    for endpoint in RDEMBED_ENDPOINTS:
        embed_url = endpoint.format(slug=slug)
        html1 = fetch_url(embed_url, timeout=4, referer=None)
        if not html1:
            continue
        m1 = re.search(r'src="(https://[^/]+/__play/[^"]+)"', html1)
        if not m1:
            continue
        iframe_src = m1.group(1).replace("&amp;", "&")

        html2 = fetch_url(iframe_src, timeout=4, referer=embed_url)
        if not html2:
            continue
        m2 = re.search(r'src="(https://[^/]+/[^"]+)"', html2)
        if not m2:
            continue
        player_url = m2.group(1).replace("&amp;", "&")

        m_host = re.match(r"^(https://[^/]+)", player_url)
        player_base = m_host.group(1) if m_host else "https://penterosa.lat"

        html3 = fetch_url(player_url, timeout=4, referer=embed_url)
        if not html3:
            continue
        m_ref = re.search(r'"ref":"([^"]+)"', html3)
        if not m_ref:
            continue
        ref_path = m_ref.group(1).replace("\\/", "/")
        ref_url = f"{player_base}{ref_path}"

        ref_body = fetch_url(
            ref_url,
            timeout=4,
            referer=player_url,
            method="POST",
            origin=player_base,
            accept="application/json",
        )
        if not ref_body:
            continue
        try:
            ref_data = json.loads(ref_body)
        except Exception:
            continue
        src = (ref_data or {}).get("src")
        if src:
            return {
                "slug": slug,
                "raw_src": src,
                "primary_url": src,
                "backup_url": src,
                "reserve_url": src,
                "player_host": urllib.parse.urlsplit(player_base).netloc,
                "needs_proxy": True,
                "referer": f"{player_base}/",
                "origin": player_base,
            }
    return None


def check_stream_health(url, timeout=5):
    """Verifies whether an HLS stream URL is reachable and returns a valid playlist."""
    if not url:
        return False
    ctx = ssl._create_unverified_context()
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            if resp.status == 200:
                head = resp.read(256).decode("utf-8", errors="ignore")
                return "#EXTM3U" in head
    except Exception:
        pass
    return False


def build_cdn_urls(raw_src):
    """Builds multi-CDN direct stream URLs from an extracted EmbedTV stream URL."""
    m = re.match(r"^https://[^.]+\.([^/]+)/stream/([^/]+)/(.+)$", raw_src)
    if not m:
        return [raw_src]
    domain_suffix, token, tail = m.group(1), m.group(2), m.group(3)
    urls = [f"https://{prefix}.{domain_suffix}/stream/{token}/{tail}" for prefix in CDN_PREFIXES]
    if raw_src not in urls:
        urls.insert(0, raw_src)
    return urls


def extract_stream_from_embed(slug):
    """Extracts live HLS stream URLs via rdembed.online first, falling back to ebtv.lat."""
    if not slug:
        return None, "Missing channel slug"

    rd_data = _extract_from_rdembed(slug)
    if rd_data:
        return rd_data, None

    for endpoint in EMBED_ENDPOINTS:
        embed_url = endpoint.format(slug=slug)
        html = fetch_url(embed_url, timeout=7)
        if not html:
            continue

        m = re.search(r'const\s+src\s*=\s*"([^"]+)"', html)
        if not m:
            continue

        raw_src = m.group(1).strip()
        if not raw_src.startswith("https://"):
            continue

        cdn_urls = build_cdn_urls(raw_src)
        return {
            "slug": slug,
            "raw_src": raw_src,
            "primary_url": cdn_urls[0],
            "backup_url": cdn_urls[1] if len(cdn_urls) > 1 else cdn_urls[0],
            "reserve_url": cdn_urls[2] if len(cdn_urls) > 2 else cdn_urls[-1],
            "player_host": urllib.parse.urlsplit(embed_url).netloc,
            "needs_proxy": False,
            "referer": "",
            "origin": "",
        }, None

    return None, f"Could not extract stream for slug '{slug}'"


def save_data_files(data, fallback_obj):
    """Saves data/canais.json and assets/js/core/fallbackChannels.js."""
    with open(CANAIS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"[OK] Saved {CANAIS_JSON_PATH}")

    if fallback_obj and os.path.exists(FALLBACK_JS_PATH):
        new_js = (
            "/**\n"
            " * TVZINHA ONLINE - Static Fallback Channels Catalog\n"
            " * Auto-synchronized dataset for offline resilience.\n"
            " */\n\n"
            "export const FALLBACK_CHANNELS = "
            + json.dumps(fallback_obj, indent=2, ensure_ascii=False)
            + ";\n"
        )
        with open(FALLBACK_JS_PATH, "w", encoding="utf-8") as f:
            f.write(new_js)
        print(f"[OK] Saved {FALLBACK_JS_PATH}")


def update_all_channels():
    """Refreshes active EmbedTV-backed channels in data/canais.json and syncs fallbackChannels.js."""
    if not os.path.exists(CANAIS_JSON_PATH):
        print(f"[Error] {CANAIS_JSON_PATH} not found.")
        return False

    with open(CANAIS_JSON_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Collect unique slugs that rely on ebtv/sv-nl-05
    slug_targets = []
    for cat_name, chs in data.items():
        if not isinstance(chs, dict):
            continue
        for ch_name, ch_data in chs.items():
            sources = ch_data.get("sources", [])
            ebtv_slug = next(
                (s.get("slug") for s in sources if s.get("slug") and "cloudfront-net.lat" in s.get("url", "")),
                None,
            )
            if ebtv_slug:
                slug_targets.append((cat_name, ch_name, ebtv_slug))

    unique_slugs = sorted({t[2] for t in slug_targets})
    print(f"[*] Refreshing {len(unique_slugs)} active EmbedTV slugs...")

    extracted = {}
    with ThreadPoolExecutor(max_workers=4) as ex:
        for slug, result in zip(unique_slugs, ex.map(extract_stream_from_embed, unique_slugs)):
            res, _ = result
            if res and check_stream_health(res["primary_url"]):
                extracted[slug] = res

    updated = 0
    for cat_name, ch_name, slug in slug_targets:
        res = extracted.get(slug)
        if not res:
            continue
        ch_data = data[cat_name][ch_name]
        existing_non_cf = [
            s for s in ch_data.get("sources", [])
            if "cloudfront-net.lat" not in s.get("url", "")
        ]
        new_sources = [
            {"name": "Servidor 1 (Principal)", "url": res["primary_url"], "slug": slug, "cdn": "CDN 1"},
            {"name": "Servidor 2 (Backup)", "url": res["backup_url"], "slug": slug, "cdn": "CDN 2"},
            {"name": "Servidor 3 (Reserva)", "url": res["reserve_url"], "slug": slug, "cdn": "CDN 3"},
        ] + existing_non_cf
        ch_data["sources"] = new_sources
        updated += 1

    save_data_files(data, data)
    print(f"[SUCCESS] Refreshed {updated} channels ({len(extracted)}/{len(unique_slugs)} slugs healthy).")
    return True


def run_channels_health_check():
    """Runs a complete status check across all channels in the catalog."""
    if not os.path.exists(CANAIS_JSON_PATH):
        print(f"[Error] {CANAIS_JSON_PATH} not found.")
        return False

    with open(CANAIS_JSON_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    targets = []
    for cat_name, chs in data.items():
        if isinstance(chs, dict):
            for ch_name, ch_data in chs.items():
                sources = ch_data.get("sources", [])
                if sources:
                    targets.append((cat_name, ch_name, sources[0].get("url")))

    with ThreadPoolExecutor(max_workers=8) as ex:
        statuses = list(ex.map(lambda t: check_stream_health(t[2]), targets))

    passed = sum(1 for ok in statuses if ok)
    total_tested = len(targets)

    print("=== LIVE CHANNELS HEALTH AUDIT ===")
    for (cat_name, ch_name, _), ok in zip(targets, statuses):
        print(f"[{'OK (200)' if ok else 'FAIL'}] {cat_name} -> {ch_name}")

    pct = (passed / total_tested * 100) if total_tested > 0 else 0
    print(f"\n[SUMMARY] {passed}/{total_tested} channels online ({pct:.1f}% health)")
    return passed == total_tested


def main():
    parser = argparse.ArgumentParser(description="Extract and refresh live HLS streams.")
    parser.add_argument("--slug", default=None, help="Channel slug")
    parser.add_argument("--all", action="store_true", help="Batch extract and update all channels")
    parser.add_argument("--check", action="store_true", help="Run health check on all channels")
    args = parser.parse_args()

    if args.slug:
        res, err = extract_stream_from_embed(args.slug)
        if res:
            healthy = check_stream_health(res["primary_url"])
            print(json.dumps({**res, "healthy": healthy}, indent=2, ensure_ascii=False))
            sys.exit(0 if healthy else 1)
        print(f"[Error] {err}", file=sys.stderr)
        sys.exit(1)

    if args.check:
        ok = run_channels_health_check()
        sys.exit(0 if ok else 1)

    if args.all:
        ok = update_all_channels()
        sys.exit(0 if ok else 1)

    print("Use --slug <slug>, --all, or --check.")


if __name__ == "__main__":
    main()
