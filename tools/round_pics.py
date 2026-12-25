#!/usr/bin/env python3
"""Grow the checked photos of the Full round quickly.

    python3 tools/round_pics.py status                 # how many checked photos per region and decade
    python3 tools/round_pics.py collect 120            # new batch: candidates for the emptiest spots + contact sheets
    python3 tools/round_pics.py collect 60 --region Asia --from 1950 --to 1989
    python3 tools/round_pics.py keep b003 2,5,9-12     # keep these numbers, remember the rest as rejected
    python3 tools/round_pics.py drop PastVu            # take out every photo of a source

1. "collect" searches for street, market, traffic and shop scenes in about 130 cities, starting where the collection is
   thinnest. A photo only becomes a candidate with one certain year, a known place, at least 1000 px and a title
   that doesn't point to a drawing, an interior, a portrait and so on. Photos looked at before never come back.
2. Look at the sheets in tools/.cache/round/<batch>/ (20 photos each, answer under every photo). Keep a photo only if
   it has a visible clue for the YEAR (cars, clothes, shop fronts, street furniture, tech) and one for the PLACE
   (signs, plates, architecture, landmark, landscape with people), is sharp, and doesn't print the answer.
3. "keep" writes data/checked.json, notes the rejected ones in tools/round_seen.txt and rebuilds the bundle.

A new photo source is one more function in SOURCES: it gets (city, first year, last year) and returns records like commons() does.
"""
import argparse, collections, concurrent.futures as cf, json, os, random, re, shutil, subprocess, sys, textwrap, threading, time
from urllib.parse import unquote

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import collect_checked as cc
from add_checked import PATH, ROOT
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(ROOT, "tools", ".cache", "round")
SEEN = os.path.join(ROOT, "tools", "round_seen.txt")
CITIES = os.path.join(ROOT, "tools", "round_cities.json")
PERIODS = [(1900, 1909), (1910, 1919), (1920, 1929), (1930, 1939), (1940, 1949), (1950, 1959), (1960, 1969), (1970, 1979), (1980, 1989), (1990, 2000), (2001, 2009), (2010, 2019), (2020, cc.NOW - 1)]
DEJAVU = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"  # has Cyrillic, Greek…
BAD = re.compile(r"statue|monument\b|memorial|grave|tomb|cemetery|signature|stamp|coin|banknote|medal|plaque|\bbust\b|mural|graffiti|painting|drawing|caricature|cartoon|poster|\bmaps?\b|diagram|logo|\bflag\b|coat.of.arms|interior|museum|portrait|\bplan\b|sketch|postcard|engraving|lithograph|newspaper|document|aerial|satellite|panorama|\bfood\b|\bdish\b|plant\b|flower|insect|bird\b|specimen|screenshot|render|crop|logo|locomotive|aircraft|airport|\bship\b|stadium|concert|conference|sculpture|sunset|night|view from|skyline|unidentified|scan of|book|magazine|church|cathedral|certificate|embassy|summit|close.?up|\bdoor\b|\bsign\b|house number", re.I)
VAGUE = re.compile(r"circa|\bca?\.|between|before|after|unknown|early|late|\d0s|\?|century|/19|/20", re.I)
FREE = re.compile(r"public domain|\bPD\b|CC|no restrictions|attribution|GFDL|FAL|OGL|GODL", re.I)
# Titles that promise a street scene: looked at first.
GOOD = re.compile(r"street|\bst\b|avenue|\bave\b|road|square|market|boulevard|corner|traffic|\bbus|tram|taxi|shop|store|crowd|parade|people|station|rue\b|place\b|marché|stra(ss|ß)e|platz|markt|straat|gade|gata|vej|\bplein|calle|avenida|plaza|mercado|\brua\b|praça|via\b|piazza|corso|ulic|utca|улиц|площад|проспект|рынок|трамва|автобус|троллейбус|такси|перекр|базар|люди|магазин", re.I)
ident = lambda im: cc.norm(im.get("file")) or im.get("link")



def commons(city, a, b):
    """50 random hits per lookup from the city's categories for streets, markets and road traffic. Wikimedia only allows
    about 10 lookups a minute from a cloud machine, so every lookup has to bring in several photos."""
    year = f" {random.randint(a, b)}" if random.random() < .8 else ""  # ask for one year: without it, most hits fall outside the wanted ones
    kinds = ["Streets", "Streets", "Streets", "Markets", "Road transport"] + (["Demonstrations and protests", "Shops", "Buses", "Pedestrian zones"] if a >= 2001 else [])
    if a >= 2020: kinds += ["COVID-19 pandemic"] * 4  # masks, distance signs and closed shops give the year away
    kind = random.choice(kinds)
    where = 'deepcat:"%s in %s"' % (kind, city.get("cat", city["q"])) + (year if "COVID" not in kind else "")
    if b <= 2000:  # old photos sit in other categories: by decade, or as historical pictures of the city
        name = city.get("cat", city["q"]); dec = random.randint(a, b) // 10 * 10
        where = random.choice([f'deepcat:"{name} in the {dec}s"'] * 3 + [f'deepcat:"Historical images of {name}" {random.randint(a, b)}', f'deepcat:"Black and white photographs of {name}"', where])
    yield from hits(where, city)


def hits(where, city=None):
    """Usable photos of one Wikimedia search; with a city, only photos of that city."""
    q = cc.api(cc.COMMONS, generator="search", gsrnamespace=6, gsrlimit=50, gsrsort="random", gsrsearch="filetype:bitmap filew:>999 " + where,
               prop="imageinfo|coordinates", colimit="max", iiprop="url|size|extmetadata", iiurlwidth=960, iiextmetadatafilter="ImageDescription|DateTimeOriginal|LicenseShortName|Artist")
    for p in q.get("pages", []) if isinstance(q, dict) else []:
        ii = (p.get("imageinfo") or [{}])[0]; em = ii.get("extmetadata") or {}
        val = lambda k: cc.strip((em.get(k) or {}).get("value"))
        title, date, desc = p["title"], val("DateTimeOriginal"), val("ImageDescription")
        if not ii.get("thumburl") or not cc.PHOTO.search(title) or min(ii["width"], ii["height"]) < 700 or not .5 < ii["width"] / ii["height"] < 2.4: continue
        if BAD.search(title + " " + desc) or VAGUE.search(date) or not FREE.search(val("LicenseShortName")): continue
        years = {int(m) for m in cc.YEAR.findall(date)}
        told = {int(m) for m in cc.YEAR.findall(title + " " + desc)}
        # One year only; a year named in the title or description must agree (otherwise the date is often the scan or upload).
        if len(years) != 1 or told and not told & years: continue
        y = years.pop()
        if y < 1990 and not told and re.search(r"\d\d:\d\d", date): continue
        im = {"src": ii["thumburl"].split("?")[0], "file": title, "desc": desc, "year": y, "source": "Wikimedia Commons"}
        co = (p.get("coordinates") or [None])[0]
        if co:
            if city and km(co["lat"], co["lon"], city["lat"], city["lon"]) > 60: continue
            im.update(lat=co["lat"], lon=co["lon"])
        elif city and city["q"].lower() not in (title + " " + desc).lower(): continue
        if y >= 2010 and "COVID" not in where and not GOOD.search(title + " " + desc): continue  # plenty of recent files: take only likely street scenes
        yield im


QLEVER = "https://qlever.dev/api/wikimedia-commons"
FLICKR_UP = [(80e6, 2005), (340e6, 2006), (2.15e9, 2007), (3.15e9, 2008), (4.23e9, 2009)]  # Flickr numbers its photos in order: roughly the last number of each year
FLICKR_NAME = re.compile(r"\((\d{8,11})\)\.jpe?g$", re.I)
KNOWN = {}  # (city, first year, last year) -> all photos found there
_ask = threading.Lock()


def commons_map(city, a, b):
    """Every Wikimedia photo with coordinates near the city and a date in these years. Asks QLever, a public copy of the photo data
    (University of Freiburg), so it doesn't use up Wikimedia's few lookups. Falls back to commons() when QLever doesn't answer."""
    key = (city["n"], a, b)
    with _ask:  # one question at a time
        if key not in KNOWN:
            where = f'''?f wdt:P571 ?d; wdt:P1259 ?c; schema:contentUrl ?u; schema:width ?w; schema:height ?h . OPTIONAL {{ ?f rdfs:label ?l FILTER(LANG(?l) = "en") }}
                FILTER(YEAR(?d) >= {a} && YEAR(?d) <= {b} && ?w >= 1000 && ?h >= 700) FILTER(geof:distance(?c, "POINT({city["lon"]} {city["lat"]})"^^geo:wktLiteral) <= 15)'''
            r = cc.get(QLEVER, {"query": """PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX schema: <http://schema.org/> PREFIX geo: <http://www.opengis.net/ont/geosparql#>
                PREFIX geof: <http://www.opengis.net/def/function/geosparql/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> SELECT ?d ?c ?u ?w ?h ?l WHERE { """ + where + " } LIMIT 40000"}, 0.5)
            KNOWN[key] = [{k: v["value"] for k, v in x.items()} for x in r.json()["results"]["bindings"]] if r else None
    if KNOWN[key] is None: yield from commons(city, a, b); return
    rows = KNOWN[key]; random.shuffle(rows)
    rows.sort(key=lambda x: not re.search(r"%28\d{8,11}%29\.jpe?g", x["u"], re.I))  # photos that are also on Flickr first: cc.picture() loads them there
    n = 0
    for x in rows:
        path = x["u"].split("?")[0].split("/commons/")[-1]; name = unquote(path.split("/")[-1]).replace("_", " ")
        desc = cc.strip(x.get("l")) or name.rsplit(".", 1)[0]
        text = name + " " + desc
        if not re.search(r"\.jpe?g$", name, re.I) or not .5 < int(x["w"]) / int(x["h"]) < 2.4 or BAD.search(text) or not GOOD.search(text): continue
        y, told = int(x["d"][:4]), {int(m) for m in cc.YEAR.findall(text)}
        if told and y not in told: continue
        fl = FLICKR_NAME.search(name)
        if fl and any(int(fl[1]) < n and y > up for n, up in FLICKR_UP): continue  # dated later than it was put on Flickr
        lon, lat = map(float, re.findall(r"-?[\d.]+", x["c"])[:2])
        yield {"src": f"https://upload.wikimedia.org/wikipedia/commons/thumb/{path}/960px-{path.split('/')[-1]}", "file": "File:" + name, "desc": desc, "year": y, "source": "Wikimedia Commons", "lat": lat, "lon": lon}
        n += 1
        if n >= 60: return


OLD_NAMES = {"Istanbul": "Constantinople", "Beijing": "Peking", "Mumbai": "Bombay", "Kolkata": "Calcutta", "Chennai": "Madras", "Ho Chi Minh City": "Saigon", "Jakarta": "Batavia",
             "Oslo": "Christiania", "Saint Petersburg": "Petrograd", "Seoul": "Keijo", "Yangon": "Rangoon", "Izmir": "Smyrna", "Guangzhou": "Canton"}
_loc = {"lock": threading.Lock(), "next": 0}


def loc(city, a, b):
    """Library of Congress photos of the city with one exact year, mostly 1900 to 1920. At most 20 searches a minute, as the library asks."""
    for name in filter(None, (city["q"], OLD_NAMES.get(city["q"]))):
        pages = ("loc pages", name, a, b); key = ("loc", name, a, b, random.randint(1, KNOWN.get(pages, 1)))
        with _loc["lock"]:
            for _ in range(4):  # the library often breaks off its answer
                if key in KNOWN: break
                time.sleep(max(0, _loc["next"] - time.time())); _loc["next"] = time.time() + 3.2
                try:
                    r = cc.S.get("https://www.loc.gov/photos/", timeout=30, params={"q": name, "dates": f"{a}/{b}", "fo": "json", "c": 40, "sp": key[-1],
                                                                                  "at": "results,pagination", "fa": "online-format:image"})
                    if r.status_code == 429: _loc["next"] = time.time() + 60
                    if r.ok: d = r.json(); KNOWN[key] = d["results"]; KNOWN[pages] = min(10, 1 + (d["pagination"].get("of") or 0) // 40)
                except (cc.requests.RequestException, ValueError): pass
        for x in KNOWN.get(key) or []:
            it = x.get("item") or {}; title = cc.strip(x.get("title")); kind = str(it.get("medium"))
            m = re.fullmatch(r"\[?c?((?:19|20)\d\d)\]?\.?|((?:19|20)\d\d) [A-Z][a-z]+\.?( \d+)?\.?", str(it.get("date") or ""))
            if not m or x.get("access_restricted") or BAD.search(title) or re.search(r"stereo|postcard|drawing|lithograph|poster|photomechanical", kind, re.I): continue
            # The name alone isn't enough: there is a Canton in Ohio and a Santiago in Cuba. The record must name the country too.
            land = city["n"].split(", ")[-1].lower(); spot = " | ".join([title, *(x.get("location") or [])]).lower()
            if not re.search(rf"\b{name.lower()}\b(?! de cuba)", spot) or f"san {name.lower()}" in spot or land not in spot: continue
            pics = [(int(w[1]), u.split("#")[0]) for u in x.get("image_url") or [] if (w := re.search(r"[#&]w=(\d+)", u)) and ".jpg" in u]
            if not pics or max(pics)[0] < 700: continue
            if (w := re.search(r"#h=(\d+)&w=(\d+)", str(x["image_url"][-1]))) and int(w[2]) > 2 * int(w[1]): continue  # panorama
            yield {"src": max(pics)[1], "file": "", "desc": title, "year": int(m[1] or m[2]), "source": "Library of Congress", "link": x.get("url") or x["id"], "lat": city["lat"], "lon": city["lon"]}


def flickr_archives(city, a, b):
    """Old photos that archives put on Flickr and that Wikimedia copied, found by the city in their title."""
    key = ("archives", a, b)
    with _ask:
        if key not in KNOWN:
            r = cc.get(QLEVER, {"query": f'''PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX schema: <http://schema.org/> SELECT ?u ?d WHERE {{ ?f wdt:P571 ?d; schema:contentUrl ?u; schema:width ?w
                FILTER(YEAR(?d) >= {a} && YEAR(?d) <= {b} && ?w >= 900) FILTER(REGEX(STR(?u), "%28[0-9]{{8,11}}%29")) FILTER(!REGEX(STR(?u), "%28[0-9]{{4}}(-[0-9.]+)?%29_%28[0-9]+%29")) }} LIMIT 200000'''}, 0.5)
            KNOWN[key] = [(x["u"]["value"].split("?")[0], int(x["d"]["value"][:4])) for x in r.json()["results"]["bindings"]] if r else []
    for u, y in KNOWN[key]:
        path = u.split("/commons/")[-1]; name = unquote(path.split("/")[-1]).replace("_", " "); told = {int(m) for m in cc.YEAR.findall(name)}
        if not FLICKR_NAME.search(name) or not re.search(rf"\b{re.escape(city['q'])}\b", name) or BAD.search(name) or re.search(r"\(GRI\)|stereo|panoram|n\.d\.|postcard|yacht|sailing|book|history|journal|circa|\bc(a?\.|(?=\d{4}))|\d0s", name, re.I) or told and y not in told: continue
        yield {"src": f"https://upload.wikimedia.org/wikipedia/commons/thumb/{path}/960px-{path.split('/')[-1]}", "file": "File:" + name, "desc": name.rsplit(".", 1)[0], "year": y, "source": "Wikimedia Commons", "lat": city["lat"], "lon": city["lon"]}


PV_BAD = re.compile(r"аэрофото|с воздуха|с самол|панорам|вид с|портрет|интерьер|памятник|открытк|рисун|карта\b|план\b|музе|самол|пароход|корабл|кладбищ|церков|собор|храм|мечет|дворец|театр|вокзал внутри|завод|manor|church|cathedral|temple|mosque|palace|castle|model of|inside|staff|class of|team\b", re.I)


def pastvu(city, a, b):
    """PastVu: photos up to 2000 with exact coordinates. Its photos have no open licence: the site only links to them (never copy
    one into the repo), keeps the watermark (the /d/ size) and credits every photo with a link to its PastVu page."""
    def call(method, **params):
        r = cc.get("https://api.pastvu.com/api2", {"method": method, "params": json.dumps(params)}, 0.4)
        return (r.json().get("result") or {}) if r else {}
    b = min(b, 2000)
    if a > b: return
    spot = [city["lat"] + random.uniform(-.03, .03), city["lon"] + random.uniform(-.04, .04)]
    rows = call("photo.giveNearestPhotos", geo=spot, distance=15000, year=a, year2=b, limit=30).get("photos", [])
    rows = [r for r in rows if r.get("dir") != "aero" and not BAD.search(r.get("title", "")) and not PV_BAD.search(r.get("title", ""))]
    random.shuffle(rows)
    for r in sorted(rows, key=lambda r: not GOOD.search(r.get("title", "")))[:14 if b < 1950 else 9]:  # few old photos have an exact year
        p = call("photo.giveForPage", cid=r["cid"]).get("photo") or {}
        # An exact year, a real photo, and big enough.
        if p.get("type") != 1 or p.get("year") != p.get("year2") or not p.get("geo") or max(p.get("w", 0), p.get("h", 0)) < 1000: continue
        yield {"src": "https://img.pastvu.com/d/" + p["file"], "link": f"https://pastvu.com/p/{p['cid']}", "desc": cc.strip(p.get("title")), "year": p["year"],
               "source": "PastVu" + (f" · {cc.strip(p['author'])[:60]}" if p.get("author") and not re.search("неизвест|unknown", p["author"], re.I) else ""), "lat": p["geo"][0], "lon": p["geo"][1]}


FP_GOOD = ["street view", "automobile", "bus", "tram", "trolley bus", "traffic", "crosswalk", "pedestrian", "market", "store", "Show window", "department store", "bicycle", "neon sign", "number plate", "Cyrillic alphabet", "Horse-drawn carriage", "cop", "standing in line", "taxi", "motorcycle", "double-decker", "train station", "sign-board", "Arabic script", "Volkswagen Beetle", "ad pillar", "bridge", "demonstration", "marketplace", "vendor"]
FP_BAD = ["bird's eye view", "museum", "portrait", "painting", "picture", "night", "stereophoto", "exhibition", "interior", "airplane", "sculpture", "relief", "celebrity", "stadium", "plan view", "airport", "wedding", "restaurant", "office", "theater"]


def fortepan(city, a, b):
    """Fortepan (fortepan.hu): private photos from all over the world, up to about 1990, one year each. Free licence (CC BY-SA 3.0),
    credit "FORTEPAN / donor". The site only links to the pictures (the 2560 px files are smaller than the 1600 px ones)."""
    if a > 2000: return  # newer years come from Wikimedia
    place = {"bool": {"should": [{"term": {"varos_en": city["q"]}}, {"prefix": {"varos_en": city["q"] + " "}}] if city["q"] == "Budapest" else [{"term": {"varos_en": city["q"]}}]}}
    r = cc.S.post("https://fortepan.hu/api/elastic/media/_search", timeout=30, json={"size": 12, "query": {"function_score": {"random_score": {}, "query": {"bool": {
        "filter": [{"range": {"year": {"gte": a, "lte": min(b, 2000)}}}, place, {"terms": {"cimke_en": FP_GOOD}}], "must_not": [{"terms": {"cimke_en": FP_BAD}}]}}}}})
    time.sleep(0.5)
    for h in r.json()["hits"]["hits"] if r.ok else []:
        x = h["_source"]; one = lambda k: (x.get(k) or [""])[0]
        spot = ", ".join(t for t in (one("helyszin_en") or one("helyszin_name"), cc.strip(one("description"))) if t) or ", ".join((x.get("cimke_en") or [])[:3])
        yield {"src": f"https://fortepan.download/file/fortepan-eu/2560/fortepan_{one('mid')}.jpg", "link": f"https://fortepan.hu/en/photos/?id={one('mid')}", "desc": spot[:160], "year": one("year"),
               "source": f"FORTEPAN / {one('adomanyozo_name') or 'unknown donor'} (CC BY-SA 3.0)"}


# (function, first year, last year): PastVu has the better street scenes up to 2000, Wikimedia Commons covers the years after it.
SOURCES = [(pastvu, 1900, 2000), (commons_map, 2001, 9999)]
FREE_SOURCES = [(loc, 1900, 1930), (flickr_archives, 1900, 1930), (fortepan, 1900, 2000), (commons_map, 2001, 9999)]


def km(a, b, c, d):
    from math import radians as r, sin, cos, asin, sqrt
    return 12742 * asin(sqrt(sin(r(c - a) / 2) ** 2 + cos(r(a)) * cos(r(c)) * sin(r(d - b) / 2) ** 2))


def checked():
    return json.load(open(PATH, encoding="utf-8"))


def seen():
    s = {ident(x["img"]) for x in checked().get("round", [])} | {cc.norm(b["file"]) for b in cc.load("blocked")["items"]}
    if os.path.exists(SEEN): s |= set(open(SEEN, encoding="utf-8").read().split("\n"))
    for d in os.listdir(OUT) if os.path.isdir(OUT) else []:  # batches still waiting to be looked at
        f = os.path.join(OUT, d, "batch.json")
        if os.path.exists(f): s |= {ident(r["img"]) for r in json.load(open(f, encoding="utf-8"))}
    return s


period = lambda y: next((p for p in PERIODS if p[0] <= y <= p[1]), PERIODS[-1])


def table():
    n = collections.Counter((x["pl"]["g"], period(x["y"])) for x in checked().get("round", []))
    return n


def status():
    n, regions = table(), sorted({c["g"] for c in json.load(open(CITIES, encoding="utf-8"))})
    print(" " * 21 + "".join(f"{p[0]:>6}" for p in PERIODS) + "   all")
    for g in regions: print(f"{g:21}" + "".join(f"{n[g, p] or '.':>6}" for p in PERIODS) + f"{sum(n[g, p] for p in PERIODS):>6}")
    print(f"{'all':21}" + "".join(f"{sum(n[g, p] for g in regions):>6}" for p in PERIODS) + f"{sum(n.values()):>6}")


def collect(want, region, a, b, seconds, free=False):
    cities = [c for c in json.load(open(CITIES, encoding="utf-8")) if not region or c["g"] == region]
    n, old, got, tries, end = table(), seen(), [], 0, time.time() + seconds
    spots = [(g, p) for g in sorted({c["g"] for c in cities}) for p in PERIODS if p[1] >= a and p[0] <= b]
    share = {"Europe": 3, "North America": 2, "Asia": 2}  # the real game leans towards these
    misses = collections.Counter()

    def look(spot):
        """Candidates of one random city for one thin spot, pictures included."""
        g, p = spot
        c, lo, hi = random.choice([c for c in cities if c["g"] == g]), max(a, p[0]), min(b, p[1])
        # Wikimedia hits of any year after 2000 are welcome: its search can't be narrowed to a decade reliably.
        found = [im for src, f, t in (FREE_SOURCES if free else SOURCES) if lo <= t and hi >= f for im in src(c, max(lo, f), min(hi, t))]
        found = [im for im in found if ident(im) not in old and a <= im["year"] <= b]
        random.shuffle(found)
        found.sort(key=lambda im: not GOOD.search((im.get("file") or "") + " " + im["desc"]))
        return g, c, [(c, im, pic) for im in found[:16 if free else 7 if lo < 2001 else 12] for pic in [cc.picture(im["src"])] if pic]

    with cf.ThreadPoolExecutor(4) as ex:
        while len(got) < want and time.time() < end:
            todo = sorted(spots, key=lambda s: (n[s] + misses[s] + random.random()) / share.get(s[0], 1))[:4]
            for spot, (g, c, found) in zip(todo, ex.map(look, todo)):
                label, stems, k = c["n"], set(), 0
                for c, im, pic in found:
                    stem = re.sub(r"[\d\W_]+", "", im.get("file") or im["desc"])[:25]  # at most one photo of a series
                    if stem in stems or ident(im) in old or k >= (12 if free else 5 if im["year"] < 2001 else 8): continue
                    stems.add(stem); old.add(ident(im)); k += 1
                    n[c["g"], period(im["year"])] += 1
                    got.append(({"y": im["year"], "pl": {"n": c["n"], "lat": c["lat"], "lon": c["lon"], "r": c["r"], "g": c["g"]}, "img": im}, pic))
                tries += 1; misses[spot] += 0 if k else 1
                print(f"  {g}, {spot[1][0]}-{spot[1][1]}, {label}: {k} new, {len(got)} so far", file=sys.stderr)
    got = got[:want]
    os.makedirs(OUT, exist_ok=True)
    nr = 1
    while True:  # two collectors may finish at the same time
        name = f"b{nr:03d}"; d = os.path.join(OUT, name)
        try: os.mkdir(d); break
        except FileExistsError: nr += 1
    json.dump([r for r, _ in got], open(os.path.join(d, "batch.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    big, small = ImageFont.load_default(18), ImageFont.truetype(DEJAVU, 13) if os.path.exists(DEJAVU) else ImageFont.load_default(15)
    for s in range(0, len(got), 20):
        sh = Image.new("RGB", (1560, 1240), "#222"); dr = ImageDraw.Draw(sh)
        for k, (r, pic) in enumerate(got[s:s + 20]):
            pic.thumbnail((308, 262)); x, y = k % 5 * 312, k // 5 * 310
            sh.paste(pic, (x + (312 - pic.width) // 2, y + 24))
            dr.text((x + 4, y + 1), f"#{s + k + 1} {r['y']} {r['pl']['n']}"[:30], fill="#ff0", font=big)
            dr.text((x + 4, y + 288), (cc.norm(r["img"].get("file")) or r["img"]["desc"])[:44], fill="#bbb", font=small)
        sh.save(os.path.join(d, f"sheet_{s // 20 + 1:02d}.jpg"), quality=82)
    print(f"{name}: {len(got)} candidates from {tries} lookups, sheets in {os.path.relpath(d, ROOT)}/")


def save(D):
    with open(PATH, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f'"{m}": [\n' + ",\n".join(json.dumps(x, ensure_ascii=False) for x in l) + "\n]" for m, l in D.items()) + "\n}\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True, stdout=subprocess.DEVNULL)


def drop(source):
    """Take out every photo of one source, in every mode."""
    D = checked(); n = sum(map(len, D.values()))
    D = {m: [x for x in l if not x["img"].get("source", "").lower().startswith(source.lower())] for m, l in D.items()}
    save(D); print(f"removed {n - sum(map(len, D.values()))} photos; Full round now has {len(D.get('round', []))}")


def keep(name, spec):
    rows, want = json.load(open(os.path.join(OUT, name, "batch.json"), encoding="utf-8")), set()
    for p in spec.split(",") if spec != "none" else []:
        a, _, b = p.partition("-"); want |= set(range(int(a), int(b or a) + 1))
    if want - set(range(1, len(rows) + 1)): sys.exit(f"{name} only has numbers 1 to {len(rows)}")
    D = checked(); have = D.setdefault("round", []); known = {ident(x["img"]) for x in have}
    have += [r for i, r in enumerate(rows, 1) if i in want and ident(r["img"]) not in known]
    done = set(open(SEEN, encoding="utf-8").read().split("\n")) if os.path.exists(SEEN) else set()
    done |= {ident(r["img"]) for i, r in enumerate(rows, 1) if i not in want}
    open(SEEN, "w", encoding="utf-8").write("\n".join(sorted(done - {""})) + "\n")
    shutil.rmtree(os.path.join(OUT, name))  # the sheets were only for looking: no copies stay behind
    save(D)
    print(f"kept {len(want)} of {len(rows)}; Full round now has {len(have)} checked photos")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("status")
    c = sp.add_parser("collect"); c.add_argument("n", type=int); c.add_argument("--region"); c.add_argument("--from", dest="a", type=int, default=1900); c.add_argument("--to", dest="b", type=int, default=cc.NOW - 1); c.add_argument("--seconds", type=int, default=90, help="stop looking after this time"); c.add_argument("--free", action="store_true", help="only freely licensed photos (Fortepan, Wikimedia), also for the years up to 2000")
    k = sp.add_parser("keep"); k.add_argument("batch"); k.add_argument("numbers", help="2,5,9-12 or none")
    r = sp.add_parser("drop"); r.add_argument("source", help="for example PastVu")
    v = ap.parse_args()
    random.seed()
    if v.cmd == "status": status()
    elif v.cmd == "collect": collect(v.n, v.region, v.a, v.b, v.seconds, v.free)
    elif v.cmd == "drop": drop(v.source)
    else: keep(v.batch, v.numbers)
