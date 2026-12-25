#!/usr/bin/env python3
"""Collect candidate pictures for the checked baseline (data/checked.json).

    python3 tools/collect_checked.py OUT_DIR [mode ...]            # candidates + numbered contact sheets
    python3 tools/collect_checked.py OUT_DIR --queries q.json --skip old1.json   # by Commons search: {mode: {item id: ["search", ...]}}
    python3 tools/collect_checked.py OUT_DIR --skip old1.json ...  # leave out pictures already looked at
    python3 tools/collect_checked.py OUT_DIR cars --cats       # category pictures instead of the articles' lead pictures

It asks the same sources as the game (Wikipedia lead pictures, Commons categories, Library of Congress,
Europeana). For every mode it writes OUT_DIR/<mode>.json and sheets OUT_DIR/<mode>_01.jpg … with six
pictures each. Look at the sheets, then hand the good numbers to tools/add_checked.py.
"""
import contextlib, fcntl, hashlib, io, json, os, random, re, sys, time

import requests
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WP, COMMONS = "https://en.wikipedia.org/w/api.php", "https://commons.wikimedia.org/w/api.php"
UA = "TimeTrainer/1.0 (https://github.com/endodod/timetrainer; picture checker)"
NOW = time.gmtime().tm_year
CATS = "--cats" in sys.argv
PER_ITEM = int(os.environ.get("PER_ITEM", 1))
PER_MODE = int(os.environ.get("PER_MODE", 84))
GAP = 5  # seconds between two MediaWiki queries: the cloud shares one small allowance, and hammering it only lengthens the wait
CACHE = os.path.join(ROOT, "tools", ".cache", "collect")
load = lambda n: json.load(open(os.path.join(ROOT, "data", n + ".json"), encoding="utf-8"))
S = requests.Session()
S.headers["User-Agent"] = UA
rnd = random.Random(1)
PHOTO = re.compile(r"\.(jpe?g|png)$", re.I)
YEAR = re.compile(r"(?<!\d)(19\d\d|20[0-2]\d)(?![\ds])")
BAD = re.compile(r"statue|monument\b|memorial|grave|tomb|signature|stamp|coin|banknote|medal|plaque|bust\b|mural|graffiti|painting|drawing|caricature|cartoon|poster|\bmap\b|diagram|logo|flag|coat.of.arms|interior|museum|\bseals?\b|protest|demonstrat|advert|brochure|engine|dashboard|badge|\bplan\b|sketch|sheet|cover", re.I)
EVENT_BAD = re.compile(r"statue|monument|memorial|denkmal|gedenk|grave|tomb|cemetery|signature|stamp|coin|banknote|medal|plaque|mural|painting|drawing|caricature|cartoon|map\b|diagram|logo|coat.of.arms|museum|exhibition|anniversary|re-?enact|commemorat|replica|model\b|newspaper|document", re.I)
ERA_BAD = re.compile(r"\bmap\b|maps|coat.of.arms|flag|logo|diagram|chart|stamp|coin|banknote|document|letter|newspaper|poster|painting|drawing|scan|signature|seal|sketch|\bplan\b|cover|\bpage\b|certificate|ticket|postcard", re.I)
LOC_BAD = re.compile(r"drawing|poster|cartoon|caricature|\bmaps?\b|lithograph|engraving|etching|woodcut|illustration|\bprints?\b|design|elevation|\bplans?\b|sketch|painting|advertis|label|sheet music|document|letter|manuscript|cover|title page|postcard|stereograph|broadside|chart|diagram|seal|stamp|certificate|currency|banknote|reproduction|copy of|photomechanical", re.I)
strip = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()[:220]
norm = lambda f: re.sub(r"^File:", "", f or "").replace("_", " ")


def get(url, params=None, gap=0.7):
    for k in range(60):
        try:
            r = S.get(url, params=params, timeout=45)
        except requests.RequestException:
            if k > 5: return None
            time.sleep(3 * (k + 1)); continue
        if r.status_code == 429 or r.status_code >= 500:
            if r.status_code != 429 and k > 5: return None
            time.sleep(min(60, int(r.headers.get("retry-after") or 3) + 5 * k)); continue
        time.sleep(gap)
        return r if r.ok else None
    return None


def api(base, **p):
    """One MediaWiki query, cached on disk. All running collectors share one slow queue: Wikimedia limits the rate."""
    p = dict(p, format="json", formatversion=2, action="query")
    os.makedirs(CACHE, exist_ok=True)
    cp = os.path.join(CACHE, hashlib.sha1((base + json.dumps(p, sort_keys=True)).encode()).hexdigest() + ".json")
    if not os.path.exists(cp):
        with open(os.path.join(CACHE, "queue"), "w") as q:
            fcntl.flock(q, fcntl.LOCK_EX)
            for k in range(6):  # a busy search answers with an error, or with nothing at all
                r = get(base, p, GAP)
                if not r: return {}
                j = r.json()
                if "error" not in j and ("query" in j or p.get("generator") != "search" or k > 1): break
                time.sleep(5 * (k + 1))
        if "error" in j: return {}
        with open(cp, "w", encoding="utf-8") as f: json.dump(j.get("query", {}), f)
    return json.load(open(cp, encoding="utf-8"))


def leads(titles):
    out, titles = {}, sorted(set(titles))
    for i in range(0, len(titles), 50):
        ch = titles[i:i + 50]
        q = api(WP, prop="pageimages", piprop="thumbnail|name", pithumbsize=960, redirects=1, titles="|".join(ch))
        m = {t: t for t in ch}
        for n in q.get("normalized", []) + q.get("redirects", []):
            for k, v in m.items():
                if v == n["from"]: m[k] = n["to"]
        by = {p["title"]: p for p in q.get("pages", [])}
        for t in ch:
            p = by.get(m[t], {})
            if p.get("thumbnail") and PHOTO.search(p.get("pageimage", "")):
                out[t] = {"src": p["thumbnail"]["source"], "file": p["pageimage"].replace("_", " "), "lead": True}
    return out


def files(q):
    out = []
    for p in q.get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        if not ii.get("thumburl") or "/thumb/" not in ii["thumburl"]: continue  # originals (small files) are often refused
        em = ii.get("extmetadata") or {}
        desc, date = strip(em.get("ImageDescription", {}).get("value")), strip(em.get("DateTimeOriginal", {}).get("value"))
        y = next((int(m.group(1)) for m in (YEAR.search(s) for s in (date, p["title"])) if m), None)
        im = {"src": ii["thumburl"], "file": p["title"], "desc": desc, "year": y}
        co = (p.get("coordinates") or [None])[0]
        if co: im.update(lat=co["lat"], lon=co["lon"])
        out.append(im)
    return out


II = dict(iiprop="url|extmetadata", iiurlwidth=960, iiextmetadatafilter="ImageDescription|DateTimeOriginal")
_cats = {}


def category(cat, sub=0, words=""):
    if (cat, sub) in _cats: return _cats[cat, sub]
    common = dict(prop="imageinfo|coordinates", colimit="max", **II)
    if sub:  # the category and everything below it in one query
        out = files(api(COMMONS, generator="search", gsrsearch=f'deepcat:"{cat}" filetype:bitmap {words}', gsrnamespace=6, gsrlimit=50, gsrsort="random", **common))
    else:
        out = files(api(COMMONS, generator="categorymembers", gcmtitle="Category:" + cat, gcmtype="file", gcmlimit=50, **common))
    _cats[cat, sub] = out = [x for x in out if PHOTO.search(x["file"])]
    return out


def galleries(titles):
    """{article: [picture, ...]} with few queries: file names for many articles at once, then the files in blocks of 50."""
    names, cont, m = {}, {}, {t: t for t in titles}
    for i in range(0, len(titles), 20):
        ch, cont = titles[i:i + 20], ""
        for _ in range(8):
            q = api(WP, prop="images", imlimit=500, redirects=1, titles="|".join(ch), **({"imcontinue": cont} if cont else {}))
            for n in q.get("redirects", []): m[n["from"]] = n["to"]
            got = 0
            for p in q.get("pages", []):
                l = [x["title"] for x in p.get("images", [])]; got += len(l); names.setdefault(p["title"], []).extend(l)
            if got < 500: break
            last = [p for p in q["pages"] if p.get("images")][-1]
            cont = f"{last['pageid']}|{last['images'][-1]['title'][5:].replace(' ', '_')}"
    return {t: names.get(m[t], []) for t in titles}


def lookup(names):
    names, out = sorted(set(names)), {}
    for i in range(0, len(names), 50):
        for f in files(api(WP, titles="|".join(names[i:i + 50]), prop="imageinfo", **II)): out[f["file"]] = f
    return out


def spread(items, n):
    """n items evenly over the list (all of them when it is shorter)."""
    return items if len(items) <= n else [items[int(i * len(items) / n)] for i in range(n)]


class Picker:
    def __init__(self, skip):
        self.seen, self.out = set(skip), {}

    def add(self, mode, key, expect, im, **extra):
        i = norm(im.get("file")) or im.get("link")
        if i in self.seen: return False
        self.seen.add(i)
        self.out.setdefault(mode, []).append(dict(key=key, expect=expect, im={k: v for k, v in im.items() if v not in (None, "", True)}, **extra))
        return True

    def first(self, mode, key, expect, ims, n=1, **extra):
        k = 0
        for im in ims:
            if k >= n: break
            k += self.add(mode, key, expect, im, **extra)
        return k


def shuf(l):
    l = list(l); rnd.shuffle(l); return l


def by_item(P, mode, items, key, expect, want=PER_MODE, bad=BAD, ok=lambda x, i: True, cats=None):
    """The article's lead picture (50 per query); --cats takes pictures from the item's Commons categories instead (a query each)."""
    if CATS:  # a second pass: only the items without a checked picture
        have = {x["id"] for l in load("checked").values() for x in l if "id" in x}
        items = [x for x in items if re.sub(r"^[bh]:", "", key(x)) not in have]
    ld = {} if CATS else leads([x["w"] for x in items if x.get("w") and not x.get("nolead")])
    for x in spread(items, want):
        l = ld.get(x.get("w")) if not x.get("nolead") else None
        l = l if l and not bad.search(l["file"]) else None
        pool = [l] if l else []
        if CATS:
            pool = shuf(i for c in (cats(x) if cats else x.get("cats") or [x["w"]]) for i in category(c, 3) if not bad.search(i["file"] + " " + i["desc"]) and ok(x, i))
        P.first(mode, key(x), expect(x), pool, PER_ITEM if CATS else 1)


def missing(mode, key):
    """With --cats: the items of a mode without a checked picture yet."""
    have = {x["id"] for x in load("checked").get(mode, [])} if CATS else set()
    return [x for x in load(mode)["items"] if x[key] not in have]


def c_cars(P):
    it = load("cars")["items"]
    by_item(P, "cars", it, lambda x: x["w"], lambda x: f"{x['n']} ({x['f']}-{x.get('t') or 'today'}): {x['tell']}")


def c_landmarks(P):
    by_item(P, "landmarks", load("landmarks")["items"], lambda x: x["w"], lambda x: f"{x['n']}, {x['city']}")


def c_people(P):
    by_item(P, "people", load("people")["items"], lambda x: x["w"], lambda x: f"{x['n']} ({x['k']}, {x['f']}-{x['t']}): {x['tell']}",
            ok=lambda x, i: i["year"] is not None and x["f"] - 1 <= i["year"] <= x["t"] + 1)


def c_articles(P, mode, items, expect, bad, key="n", ok=None):
    """--cats for things whose Commons category also holds photos taken WITH them: pictures from the article that carry its name."""
    word = lambda x: [w.lower() for w in re.findall(r"[A-Za-z0-9-]{3,}", x["n"]) if w.lower() not in ("the", "and", "first", "original", "phone", "camera")][:2]
    gal = {t: shuf(f for f in l if PHOTO.search(f) and not bad.search(f)) for t, l in galleries([x["w"] for x in items]).items()}
    pick = {x["n"]: [f for f in gal[x["w"]] if ok or any(w in f.lower() for w in word(x))][:3] for x in items}
    im = lookup([f for l in pick.values() for f in l])
    for x in items: P.first(mode, x[key], expect(x), [im[f] for f in pick[x["n"]] if f in im and (not ok or ok(x, im[f]))], 1)


def c_tech(P):
    it, expect = load("tech")["items"], lambda x: f"{x['n']} ({x['f']}): {x['tell']}"
    bad = re.compile(r"\.svg|logo|wordmark|flag[ _]of|emblem|icon|map[ _]|diagram|manual|advert|screenshot|schematic|circuit|patent|drawing", re.I)
    if CATS: c_articles(P, "tech", it, expect, bad)
    else: by_item(P, "tech", it, lambda x: x["n"], expect, bad=bad)


def c_events(P):
    it, expect = load("events")["items"], lambda x: f"{x['n']} ({x['f']}-{x['t']}, {x['place'][0]}): {x['tell']}"
    if CATS: c_articles(P, "events", it, expect, EVENT_BAD, "w", lambda x, i: i["year"] is not None and x["f"] <= i["year"] <= x["t"])
    else: by_item(P, "events", it, lambda x: x["w"], expect, bad=EVENT_BAD)


def c_hair(P):
    it = missing("hair", "n") if CATS else load("hair")["items"]
    def ok(x, i):
        y, t = i["year"], x.get("t") or NOW
        a = x.get("also")
        return y is not None and (x["f"] - 3 <= y <= t + 3 or bool(a) and a[0] - 3 <= y <= (a[1] or NOW) + 3)
    ld = leads([w for x in it for w, _ in x.get("leads", [])])
    for x in it:
        l = [dict(ld[w], year=y) for w, y in x.get("leads", []) if w in ld]
        pool = [i for c in x.get("cats") or [] for i in category(c, 4) if not BAD.search(i["file"] + " " + i["desc"]) and ok(x, i)]
        P.first("hair", x["n"], f"{x['n']} ({x['f']}-{x.get('t') or 'today'}): {x['tell']}", l + shuf(pool), int(os.environ.get("PER_ITEM", 3)))


def c_architecture(P):
    a = load("architecture")["items"]
    bad = re.compile(r"interior|plan\b|floor.?plan|drawing|sketch|diagram|elevation|section|model|detail|plaque|sign\b|map\b", re.I)
    by_item(P, "architecture", [b for b in a if b.get("lat") is not None], lambda x: "b:" + x["w"], lambda x: f"{x['n']}, {x['city']}: {x['tell']}", PER_MODE // 2, bad)
    hb = re.compile(r"painting|interior|kitchen|room\b|floor.?plan|\bplan\b|diagram|drawing|sketch|elevation|furniture|chair|table|lamp|portrait|advert|catalog|cover|book|stamp|map\b", re.I)
    by_item(P, "architecture", load("houses")["items"], lambda x: "h:" + x["id"], lambda x: f"EVERYDAY TYPE {x['n']}, region {x['g']}: {x['feat']}", PER_MODE // 2, hb,
            cats=lambda x: x.get("cats") or [])


def c_plates(P):
    items = missing("plates", "c")
    no = re.compile(r"flag|\bmap\b|coat.of.arms|logo|icon|arrow|police.?car|insignia", re.I)
    gal = {t: shuf(f for f in l if PHOTO.search(f) and not no.search(f))[:3] for t, l in galleries([x["w"] for x in items]).items()}
    im = lookup([f for l in gal.values() for f in l])
    for x in items:
        P.first("plates", x["c"], f"a licence plate of {x['c']} (now: {x['now']}). {x['tell']}", [im[f] for f in gal[x["w"]] if f in im], 2)


def c_traffic(P):
    special = {"South Africa": "Road signs in South Africa", "Switzerland": "Road signs in Switzerland"}
    bad = re.compile(r"flag.of|coat.of.arms|\bmap\b|locator|logo|symbol|wiki|emblem|stamp|street.?name|stra[sß]+enschild|diagram|\.svg", re.I)
    for x in missing("traffic", "c"):
        c = category(special.get(x["c"], x["w"]), 4, "sign")
        P.first("traffic", x["c"], f"a road sign, marking or traffic light in {x['c']}. {x['tell']}", shuf(i for i in c if not bad.search(i["file"])), 3)


def c_flags(P):
    old = load("flags")["items"]
    new = spread(load("countries")["items"], PER_MODE - len(old))
    todo = [("o:" + x["n"], f"old flag: {x['n']} ({x['f']}-{x['t']}): {x['tell']}", x["file"]) for x in old]
    todo += [("c:" + x["c"], f"flag of {x['c']}: {x.get('ftell')}", x["flag"]) for x in new]
    for k, e, f in todo:
        P.add("flags", k, e, {"src": "https://commons.wikimedia.org/wiki/Special:FilePath/" + requests.utils.quote(f.replace(" ", "_"), safe="") + "?width=640", "file": "File:" + f})


def c_outfits(P):
    """Dated pictures of the fashion-by-decade articles, spread over the years."""
    if CATS:  # YEARS=1950-1959,2000-2025: the "Fashion in <year>" categories
        for a, b in (map(int, p.split("-")) for p in os.environ["YEARS"].split(",")):
            for y in range(a, b + 1):
                c = [i for i in category(f"Fashion in {y}", 3) if not BAD.search(i["file"] + " " + i["desc"]) and i["year"] == y]
                P.first("outfits", str(y), f"clothes of {y} (a photo or fashion picture from {y})", shuf(c), PER_ITEM, y=y)
        return
    arts = load("outfits")["articles"]
    gal = galleries([a["w"] for a in arts])
    names = {f: a for a in arts for f in gal[a["w"]] if PHOTO.search(f) and not BAD.search(f)}
    dated = [(i["year"], i) for f, i in lookup(names).items() if f in names and i["year"] and names[f]["f"] <= i["year"] <= names[f]["t"] and i["year"] >= 1900]
    rnd.shuffle(dated)
    per = {}
    for y, i in dated: per.setdefault(y, []).append(i)
    for turn in range(3):  # one picture of every year first, then a second and a third
        for y in sorted(per):
            if len(P.out.get("outfits", [])) < PER_MODE and turn < len(per[y]):
                P.add("outfits", str(y), f"clothes of {y} (a photo or fashion picture from {y})", per[y][turn], y=y)


def loc(y, us=False):
    d = get("https://www.loc.gov/photos/", dict(dates=f"{y}/{y}", fa="online-format:image" + ("|location_country:united states" if us else ""), fo="json", c=50, sp=1, at="results"), 3)
    out = []
    for r in (d.json().get("results") or []) if d else []:
        if r.get("access_restricted") or not str(r.get("date") or "").startswith(str(y)): continue
        src = None
        for u in r.get("image_url") or []:
            m = re.search(r"#h=(\d+)&w=(\d+)", u)
            if m and 600 <= max(int(m[1]), int(m[2])) <= 1600: src = u.split("#")[0]
        kinds = " | ".join([r.get("title") or ""] + (r.get("subject") or []) + (r.get("original_format") or [])).replace("photo, print, drawing", "")
        if not src or LOC_BAD.search(kinds): continue
        st, ci = (r.get("location_state") or [""])[0], (r.get("location_city") or [""])[0]
        place = ", ".join(re.sub(r"\s*\(.*\)$", "", s).title() for s in (ci, st) if s) or (r.get("location") or [""])[0]
        out.append({"src": src, "link": r.get("url") or r["id"], "desc": strip(r.get("title")).strip("[]"), "year": y, "source": "Library of Congress", "place": place, "state": st, "city": ci})
    return out


EU = [("Fortepan", "Hungary"), ("National Archives of the Netherlands", "Netherlands"), ("Finnish Heritage Agency", "Finland"), ("Jamtli", "Sweden"),
      ("The Norwegian Museum of Cultural History", "Norway"), ("Deutsche Fotothek", "Germany"), ("National Library of Wales", "United Kingdom"), ("Tartu City Museum", "Estonia"),
      ("Vorarlberg State Library", "Austria"), ("National Library of Ireland", "Ireland"), ("Malmö Museum", "Sweden"), ("Photographic Archive of the Civic Museums of Turin", "Italy")]
EU_BAD = re.compile(r"theat|th[ée][âa]tre|affiche|poster|plakat|tekening|teckning|drawing|zeichnung|rajz|karta\b|kaart\b|\bmap\b|post ?card|postkarte|vykort|prentbriefkaart|képeslap|pocztówka|reprodu|painting|målning|flyfoto|luftbild|luchtfoto|ilmakuva|aerial|föremål|object", re.I)


def eu(y, start):
    for k in range(len(EU)):
        a, c = EU[(start + k) % len(EU)]
        r = get("https://api.europeana.eu/record/v2/search.json", [("wskey", "api2demo"), ("query", f'DATA_PROVIDER:"{a}"'), ("media", "true"), ("thumbnail", "true"), ("qf", "TYPE:IMAGE"),
                ("qf", f"YEAR:{y}"), ("rows", 50), ("profile", "minimal")] + ([] if a in ("Fortepan", "National Archives of the Netherlands", "National Library of Ireland", "Photographic Archive of the Civic Museums of Turin")
                else [("qf", 'proxy_dc_type:"http://data.europeana.eu/concept/48"')]))
        out = []
        for it in (r.json().get("items") or []) if r else []:
            if [str(v) for v in it.get("year") or []] != [str(y)] or not it.get("edmPreview") or EU_BAD.search(" ".join(it.get("title") or [])): continue
            pv = it["edmPreview"][0].replace("http:", "https:")
            im = {"src": pv + ("&" if "?" in pv else "?") + "size=w400", "link": re.sub(r"\?.*$", "", it.get("guid") or "") or "https://www.europeana.eu/item" + it["id"],
                  "desc": strip((it.get("title") or [""])[0]), "year": y, "source": "Europeana · " + a, "place": c, "country": c}
            u = (it.get("edmIsShownBy") or [""])[0]
            m = re.search(r"/(\d+)\.jpe?g$", u, re.I)
            if a == "Fortepan" and m: im["hi"] = f"https://fortepan.download/file/fortepan-eu/2560/fortepan_{m[1]}.jpg"
            elif re.match(r"https://pdms\.dimu\.org/image/[\w-]+", u): im["hi"] = re.sub(r"\?.*$", "", u) + "?dimension=1200x1200"
            out.append(im)
        if out: return out
    return []


COUNTRIES = ["the United Kingdom", "Japan", "France", "Brazil", "India", "Italy", "Egypt", "Australia", "Mexico", "Turkey", "Spain", "China", "Germany", "Argentina", "Poland", "South Africa", "Canada", "Indonesia"]


def dated(P, mode, shift):
    for n, y in enumerate(spread(list(range(1900 + shift, NOW)), PER_MODE)):
        done = 0
        for src in (["loc", "eu", "cat"][(n + shift) % 3], "eu", "loc") if mode == "round" else ("cat", "eu") if y >= 1990 else ("eu", "loc") if y >= 1950 else (["loc", "eu"][n % 2], "eu", "loc"):
            if src == "loc":
                l = [(i, None) for i in loc(y, mode == "round") if mode != "round" or i["state"]]
            elif src == "eu":
                l = [(i, i["country"]) for i in eu(y, n)]
            else:
                l = []
                for k in range(2):
                    c = COUNTRIES[(n + 5 * k + shift) % len(COUNTRIES)]
                    l = [(i, c.replace("the ", "")) for i in category(f"{y} in {c}", 1) if not ERA_BAD.search(i["file"] + " " + i["desc"]) and i["year"] == y]
                    if l: break
            for i, c in shuf(l):
                where = i.get("place") or c or ""
                if P.add(mode, str(y), f"everyday or news photo of {y}" + (f", taken in {where}" if mode == "round" else ""), i, y=y, **({"pl": c} if c and mode == "round" else {})):
                    done = 1; break
            if done: break


def c_era(P): dated(P, "era", 0)
def c_round(P): dated(P, "round", 1)


MODES = ["cars", "outfits", "plates", "landmarks", "architecture", "people", "events", "tech", "hair", "flags", "traffic", "round", "era"]


def scaled(src):
    """Files under 960 px come back as the original, which Wikimedia often refuses to serve: ask for the 500 px version."""
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/(commons|en)/(\w/\w\w)/([^/?]+)", src)
    return f"https://upload.wikimedia.org/wikipedia/{m[1]}/thumb/{m[2]}/{m[3]}/500px-{m[3]}" if m else src


def flickr(src):
    """Address of the same photo at Flickr, if the Wikimedia file name carries its Flickr number: "Some street (6350744524).jpg"."""
    m = re.search(r"%28(\d{8,11})%29\.jpe?g$", src, re.I)
    if not m: return None
    n, short, abc = int(m[1]), "", "123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
    while n: n, k = divmod(n, 58); short = abc[k] + short
    try:
        r = S.get("https://www.flickr.com/services/oembed/", params={"url": "https://flic.kr/p/" + short, "format": "json", "maxwidth": 800}, timeout=20)
        return r.json().get("url") if r.ok else None
    except (requests.RequestException, ValueError): return None


@contextlib.contextmanager
def turn(url):
    """Wikimedia's robot policy allows two image downloads at a time: all running collectors together take one."""
    if "upload.wikimedia.org" not in url: yield; return
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, "images"), "w") as f:
        fcntl.flock(f, fcntl.LOCK_EX); yield


_refused = 0  # when Wikimedia last refused a picture


def picture(src):
    global _refused
    r = None
    for u in dict.fromkeys(([v] if (v := flickr(src)) else []) + [src.replace("/960px-", "/500px-").replace("fortepan-eu/2560/", "fortepan-eu/480/"), src]):
        if "upload.wikimedia.org" in u and time.time() - _refused < 300: continue  # leave Wikimedia alone for five minutes
        for _ in range(2):  # wait as long as the server asks, unless it asks for minutes
            try:
                with turn(u): r = S.get(u, timeout=30)
            except requests.RequestException: break
            wait = int(r.headers.get("retry-after") or 0)
            time.sleep(0.3 if r.ok or wait > 20 else wait + 1)
            if r.ok or wait > 20 or r.status_code != 429: break
        if "upload.wikimedia.org" in u and r is not None and r.status_code == 429: _refused = time.time()
        if r is None: continue
        if r.ok: break  # a refused picture is left out
    try:
        im = Image.open(io.BytesIO(r.content)); im = im.convert("RGBA") if im.mode in ("P", "LA", "RGBA") else im.convert("RGB")
        if im.mode == "RGBA":
            bg = Image.new("RGB", im.size, "#ccc"); bg.paste(im, mask=im.split()[3]); im = bg
        return im
    except Exception:
        return None


def sheets(out, mode, rows):
    font = ImageFont.load_default(26)
    for old in os.listdir(out):
        if re.match(mode + r"_\d+\.jpg$", old): os.remove(os.path.join(out, old))
    good = []
    for r in rows:
        r["im"]["src"] = scaled(r["im"]["src"])
        im = picture(r["im"]["src"])
        if im is None or max(im.size) < 200: print(f"  {mode}: does not load: {r['im']['src']}", file=sys.stderr); continue
        good.append((r, im))
    for i, (r, _) in enumerate(good): r["n"] = i + 1
    for s in range(0, len(good), 6):
        sh = Image.new("RGB", (1500, 1000), "#222"); d = ImageDraw.Draw(sh)
        for k, (r, im) in enumerate(good[s:s + 6]):
            im.thumbnail((490, 460)); x, y = k % 3 * 500, k // 3 * 500
            sh.paste(im, (x + (500 - im.width) // 2, y + 36)); d.text((x + 8, y + 2), f"#{r['n']}", fill="#ff0", font=font)
        sh.save(os.path.join(out, f"{mode}_{s // 6 + 1:02d}.jpg"), quality=85)
    json.dump([r for r, _ in good], open(os.path.join(out, mode + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{mode}: {len(good)} candidates")


def by_search(P, path):
    """--queries FILE: {mode: {item id or year: ["Commons search" or "Category:Name", ...]}}, for items the articles and categories have no good picture of."""
    for m, qs in json.load(open(path, encoding="utf-8")).items():
        id_ = {"tech": "n", "hair": "n", "plates": "c", "traffic": "c", "houses": "id"}.get(m, "w")
        items = {x[id_]: x for x in load(m)["items"]} if m != "outfits" else {}
        for k, words in qs.items():
            x, mode, key, extra = items.get(k), m, k, {}
            if m == "outfits": expect, extra = f"clothes of {k} (a photo from {k})", dict(y=int(k))
            elif m == "houses": mode, key, expect = "architecture", "h:" + k, f"EVERYDAY TYPE {x['n']}, region {x['g']}: {x['feat']}"
            elif m in ("plates", "traffic"): expect = f"{'a licence plate' if m == 'plates' else 'a road sign, marking or traffic light'} of {k}: {x.get('now', '')} {x['tell']}"
            else: expect = f"{x['n']} ({x.get('f') or x.get('y')}-{x.get('t') or ''}{', ' + str((x.get('place') or [x.get('city')])[0]) if m not in ('cars', 'tech', 'hair') else ''}): {x['tell']}"
            if m == "architecture": key = "b:" + k
            for w in words:
                if w.startswith("Category:"): l = shuf(category(w[9:]))
                else: l = [i for i in files(api(COMMONS, generator="search", gsrsearch=w + " filetype:bitmap", gsrnamespace=6, gsrlimit=40, prop="imageinfo|coordinates", colimit="max", **II)) if PHOTO.search(i["file"])]
                P.first(mode, key, expect, [i for i in l if (m != "outfits" or i["year"] == int(k)) and (m not in ("events", "people") or i["year"] is None or x["f"] <= i["year"] <= x["t"])], PER_ITEM, **extra)


def main():
    a = [x for x in sys.argv[1:] if x != "--cats"]
    out = a.pop(0); os.makedirs(out, exist_ok=True)
    skip = []
    if "--skip" in a:
        for f in a[a.index("--skip") + 1:]: skip += [norm(r["im"].get("file")) or r["im"].get("link") for r in json.load(open(f, encoding="utf-8"))]
        a = a[:a.index("--skip")]
    skip += [norm(b["file"]) for b in load("blocked")["items"]]
    if "--queries" in a:
        P = Picker(skip)
        by_search(P, a[a.index("--queries") + 1])
        for m in P.out: sheets(out, m, P.out[m])
        return
    for m in a or MODES:
        P = Picker(skip)
        globals()["c_" + m](P)
        sheets(out, m, P.out.get(m, []))
        sys.stdout.flush()


if __name__ == "__main__":
    main()
