#!/usr/bin/env python3
"""Build data/world.js: the outlines of the countries in data/countries.json, for the Map cheat sheet.

    python3 tools/make_world.py

Source: Natural Earth 1:50m admin-0 countries (public domain), downloaded once into tools/.cache.
Outlines are simplified (Ramer-Douglas-Peucker, ~2 km) and rounded to 0.01 degrees to keep the file small;
the page loads it only when the map is opened.
"""
import hashlib, json, os, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_50m_admin_0_countries.geojson"
CACHE = os.path.join(ROOT, "tools", ".cache", "ne_50m_admin_0_countries.geojson")
TOL = 0.02  # degrees


def source():
    if not os.path.exists(CACHE):
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        req = urllib.request.Request(URL, headers={"User-Agent": "TimeTrainer/1.0 (study tool)"})
        with urllib.request.urlopen(req, timeout=120) as r, open(CACHE, "wb") as f:
            f.write(r.read())
    with open(CACHE, encoding="utf-8") as f:
        return json.load(f)


def rdp(pts, tol):
    """Ramer-Douglas-Peucker, iterative."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        n = (dx * dx + dy * dy) ** 0.5
        best, idx = -1.0, -1
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / n if n else ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
            if d > best:
                best, idx = d, i
        if best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def ring(r):
    out = []
    for x, y in rdp(r, TOL):
        p = [round(x, 2), round(y, 2)]
        if not out or out[-1] != p:
            out.append(p)
    return out if len(out) >= 4 else None


def geom(g):
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    res = []
    for poly in polys:
        rings = [ring(r) for r in poly]
        if rings[0]:
            res.append([r for r in rings if r])
    return res


def main():
    with open(os.path.join(ROOT, "data", "countries.json"), encoding="utf-8") as f:
        items = json.load(f)["items"]
    names = {x["c"] for x in items}
    # Direct paths of the flag files on upload.wikimedia.org (the original SVGs: sharp at any zoom, and no
    # redirect through Special:FilePath, which gets throttled when ~100 flags load at once).
    flags = {}
    for x in items:
        n = x["flag"].replace(" ", "_")
        h = hashlib.md5(n.encode("utf-8")).hexdigest()
        flags[x["c"]] = f"{h[0]}/{h[:2]}/{urllib.parse.quote(n)}"
    world = {}
    for ft in source()["features"]:
        q = ft["properties"]
        name = next((q[k] for k in ("ADMIN", "NAME", "NAME_LONG", "NAME_EN") if q.get(k) in names), None)
        if name and name not in world:
            world[name] = geom(ft["geometry"])
    # Every other country/territory too, with its languages from tools/world_langs.json (for the language colours).
    extra_langs = json.load(open(os.path.join(ROOT, "tools", "world_langs.json"), encoding="utf-8"))
    extra = {}
    for ft in source()["features"]:
        n = ft["properties"]["ADMIN"]
        if n in extra_langs and n not in world and n not in extra:
            world[n] = geom(ft["geometry"]); extra[n] = extra_langs[n]
    no_langs = sorted(ft["properties"]["ADMIN"] for ft in source()["features"]
                      if ft["properties"]["ADMIN"] not in extra and not any(ft["properties"].get(k) in names for k in ("ADMIN", "NAME", "NAME_LONG", "NAME_EN")))
    print("left out (no languages listed):", ", ".join(no_langs))
    missing = sorted(names - set(world))
    if missing:
        print("no outline for:", ", ".join(missing))
    body = json.dumps(world, separators=(",", ":"))
    with open(os.path.join(ROOT, "data", "world.js"), "w", encoding="utf-8") as f:
        f.write("/* Country outlines for the Map cheat sheet: Natural Earth 1:50m admin-0 countries (public domain,\n"
                " * naturalearthdata.com), simplified. Built by tools/make_world.py: do not edit by hand. */\n")
        f.write("window.TT_WORLD = " + body + ";\n")
        f.write("window.TT_EXTRA = " + json.dumps(extra, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.TT_FLAGS = " + json.dumps(flags, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"data/world.js: {len(world)} countries, {len(body) // 1024} KB")


if __name__ == "__main__":
    main()
