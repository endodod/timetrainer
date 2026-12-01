#!/usr/bin/env python3
"""Add map coordinates ("lat", "lon") to the landmarks and architecture items.

    python3 tools/add_coords.py

Reads each item's Wikipedia article ("w") coordinates from the MediaWiki API and
writes them into data/landmarks.json and data/architecture.json in place (one item
per line, as the files are laid out). Building *types* (items with "yt", e.g.
Khrushchyovka) have no single location and are skipped. Then run build_data.py.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
UA = "TimeTrainer/1.0 (personal study tool; python urllib)"
WP = "https://en.wikipedia.org/w/api.php"


def get(url, tries=8):
    delay = 5
    for _ in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            wait = int(e.headers.get("retry-after") or delay)
            print(f"  429, waiting {wait}s", file=sys.stderr)
            time.sleep(wait)
            delay = min(delay * 2, 120)
    raise RuntimeError("rate limited")


def coords(titles):
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        q = urllib.parse.urlencode({"action": "query", "prop": "coordinates", "redirects": 1, "titles": "|".join(chunk),
                                    "format": "json", "formatversion": "2", "colimit": "max"})
        d = get(WP + "?" + q)["query"]
        m = {t: t for t in chunk}
        for key in ("normalized", "redirects"):
            for n in d.get(key, []):
                for k, v in m.items():
                    if v == n["from"]:
                        m[k] = n["to"]
        by = {p["title"]: p for p in d.get("pages", [])}
        for t in chunk:
            cs = by.get(m[t], {}).get("coordinates") or []
            c = next((c for c in cs if c.get("primary")), cs[0] if cs else None)
            if c:
                out[t] = (round(c["lat"], 4), round(c["lon"], 4))
    return out


# Articles without a coordinates template.
MANUAL = {"Turning Torso": (55.6132, 12.9757), "Chilehaus": (53.5486, 10.0006),
          "Hoover Building": (51.5268, -0.3405), "Park Hill, Sheffield": (53.3786, -1.4573)}


def patch(name):
    path = os.path.join(DATA, name + ".json")
    items = json.load(open(path, encoding="utf-8"))["items"]
    want = [x["w"] for x in items if "yt" not in x]
    found = coords(want)
    found.update({t: c for t, c in MANUAL.items() if t in want and t not in found})
    for t in want:
        if t not in found:
            print(f"  {name}: no coordinates for {t}", file=sys.stderr)
    lines = open(path, encoding="utf-8").read().split("\n")
    for i, line in enumerate(lines):
        mm = re.search(r'"w": "((?:[^"\\]|\\.)*)"', line)
        if not mm or '"yt"' in line:
            continue
        w = json.loads('"' + mm.group(1) + '"')
        if w not in found:
            continue
        lat, lon = found[w]
        line = re.sub(r', "lat": [-\d.]+, "lon": [-\d.]+', "", line)
        lines[i] = re.sub(r'("w": "(?:[^"\\]|\\.)*")', rf'\1, "lat": {lat}, "lon": {lon}', line, count=1)
    text = "\n".join(lines)
    json.loads(text)  # still valid
    open(path, "w", encoding="utf-8").write(text)
    print(f"{name}: {len(found)}/{len(want)} with coordinates")


if __name__ == "__main__":
    patch("landmarks")
    patch("architecture")
