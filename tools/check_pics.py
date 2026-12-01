#!/usr/bin/env python3
"""Count the pictures behind every everyday-building type and transport vehicle.

    python3 tools/check_pics.py              # report on data/houses.json and data/transport.json
    python3 tools/check_pics.py --cats a b   # just look up Commons categories

The site reads pictures through the MediaWiki API in the browser. Cloud machines
are often rate-limited on that API, so this checker reads the ordinary HTML pages
instead: the Wikipedia article (lead image + pictures in the article) and each
Commons category page ("The following N files are in this category, out of M total").
Results are cached in tools/.cache/pages so re-runs are fast.
"""
import hashlib, html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", ".cache", "pages")
UA = "TimeTrainer/1.0 (personal study tool; picture checker)"
MIN_PICS = 20  # fewer usable pictures than this = too repetitive in a quiz


def fetch(url):
    os.makedirs(CACHE, exist_ok=True)
    cp = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".html")
    if os.path.exists(cp):
        return open(cp, encoding="utf-8").read() or None
    delay = 5
    for _ in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                text = r.read().decode("utf-8", "replace")
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                text = ""
                break
            if e.code != 429:
                raise
            time.sleep(delay)
            delay = min(delay * 2, 120)
    else:
        raise RuntimeError("rate limited: " + url)
    open(cp, "w", encoding="utf-8").write(text)
    time.sleep(1.2)
    return text or None


def num(s):
    return int(s.replace(",", "").replace(" ", ""))


def category(cat, depth=0):
    """(files, subcats) of a Commons category, or None if it doesn't exist."""
    t = fetch("https://commons.wikimedia.org/wiki/Category:" + urllib.parse.quote(cat.replace(" ", "_")))
    if not t or "noarticletext" in t:
        return None
    red = re.search(r'redirect[^<]{0,200}<a href="/wiki/Category:([^"]+)"', t, re.I)
    if red and "The following" not in t and depth < 2:  # soft category redirect: count the target instead
        return category(urllib.parse.unquote(red.group(1)).replace("_", " "), depth + 1)
    files = re.search(r"The following ([\d,]+) files? (?:are|is) in this category, out of ([\d,]+) total", t)
    subs = re.search(r"the following ([\d,]+) subcategor(?:y|ies)", t, re.I)
    one_sub = "This category has only the following subcategory" in t
    return (num(files.group(2)) if files else (1 if "This category contains only the following file" in t else 0),
            num(subs.group(1)) if subs else (1 if one_sub else 0))


SKIP = re.compile(r"flag|map|coat.of.arms|wappen|logo|icon|symbol|commons-|wiki|edit-|question|portal|padlock|ambox|crystal|nuvola|loudspeaker|locat|emblem|signature|disambig|text-x|stub|blank|arrow|\.svg", re.I)


def article(title):
    """(has lead photo, number of photos in the article) for an English Wikipedia article."""
    t = fetch("https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")))
    if not t:
        return None
    og = re.search(r'<meta property="og:image" content="([^"]+)"', t)
    lead = bool(og) and not SKIP.search(urllib.parse.unquote(og.group(1).split("?")[0]).rsplit("/", 1)[-1])
    body = t.split('id="mw-content-text"', 1)[-1].split('id="catlinks"', 1)[0]
    files = set()
    for m in re.finditer(r'<img [^>]*src="([^"]+)"[^>]*width="(\d+)"', body):
        src, w = m.group(1), int(m.group(2))
        name = urllib.parse.unquote(src.split("/")[-2] if "/thumb/" in src else src.split("/")[-1])
        if w >= 90 and re.search(r"\.(jpe?g|png)$", name, re.I) and not SKIP.search(name):
            files.add(name)
    return lead, len(files)


def search(q):
    """Commons category names matching q (from the normal search page)."""
    t = fetch("https://commons.wikimedia.org/w/index.php?" + urllib.parse.urlencode({"search": q, "ns14": 1, "fulltext": 1, "limit": 15}))
    NAV = {"CommonsRoot", "Nature", "Society", "Science", "Images", "Sound", "Video"}
    return [html.unescape(m) for m in re.findall(r'data-serp-pos="\d+"[^>]*title="Category:([^"]+)"', t or "")] or \
           [html.unescape(m) for m in re.findall(r'<a href="/wiki/Category:[^"]+" title="Category:([^"]+)"', (t or "").split('mw-search-results', 1)[-1])][:15]


def report(path, label, need_lead):
    d = json.load(open(os.path.join(ROOT, "data", path), encoding="utf-8"))
    thin = 0
    print(f"\n== {label} ==")
    for x in d["items"]:
        a = article(x["w"]) if x.get("w") else None
        cats = []
        for c in x.get("cats", []):
            r = category(c)
            cats.append((c, r))
        # The browser reads up to 50 files per category page plus 3 sampled subcategories.
        from_cats = sum(min(r[0], 50) + (min(r[1], 3) * 15 if r[1] else 0) for _, r in cats if r)
        # Vehicles use only the lead photo plus their model categories (an article gallery mixes in other models).
        pics = ((1 if a and a[0] else 0) if need_lead else (a[1] if a else 0)) + from_cats
        bad = [c for c, r in cats if r is None]
        flag = ""
        if a is None and x.get("w"):
            flag += " NO-ARTICLE"
        elif need_lead and a and not a[0]:
            flag += " NO-LEAD"
        if bad:
            flag += " MISSING-CAT:" + "|".join(bad)
        if pics < MIN_PICS:
            flag += " THIN"
            thin += 1
        print(f"{x.get('id', x['n'])[:22]:22} ~{pics:4} pics  article={a[1] if a else '-'}  cats=" +
              ", ".join(f"{c}:{r[0]}f/{r[1]}s" for c, r in cats if r) + flag)
    return thin


def coverage():
    """How many everyday building types were being built in each region and decade."""
    d = json.load(open(os.path.join(ROOT, "data", "houses.json"), encoding="utf-8"))
    decs = list(range(1900, 2030, 10))
    print("\n== Types being built, by region and decade ==")
    print(" " * 27 + "".join(f"{x % 100:02d}s " for x in decs))
    for g in d["regions"]:
        row = [sum(1 for h in d["items"] if h["g"] == g and h["f"] <= dec + 9 and h["t"] >= dec) for dec in decs]
        print(f"{g[:26]:26} " + "".join(f"{n:3} " if n else "  . " for n in row))


def main():
    if "--cats" in sys.argv:
        for c in sys.argv[sys.argv.index("--cats") + 1:]:
            print(c, category(c))
        return
    if "--search" in sys.argv:
        for q in (a.replace("_", " ") for a in sys.argv[sys.argv.index("--search") + 1:]):
            print(q, "->", " | ".join(c for c in search(q) if c not in ("CommonsRoot", "Nature", "Society", "Science", "Images", "Sound", "Video")))
        return
    if "--articles" in sys.argv:
        for a in sys.argv[sys.argv.index("--articles") + 1:]:
            print(a, article(a))
        return
    thin = report("houses.json", "Everyday buildings", False)
    coverage()
    for f, label in (("transport.json", "Public transport"), ("military.json", "Uniforms & helmets"), ("people.json", "People")):
        if os.path.exists(os.path.join(ROOT, "data", f)):
            thin += report(f, label, True)
    print(f"\n{thin} item(s) below {MIN_PICS} pictures")


if __name__ == "__main__":
    main()
