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
import argparse, collections, concurrent.futures as cf, json, os, random, re, shutil, subprocess, sys, textwrap, time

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


# Big freely licensed archives on Wikimedia with dated street photos up to 2000: Fortepan (Hungarian private photos from all over the
# world), Willem van de Poll's travel photos in the Dutch National Archives (the rest of that archive is mostly portraits and sport) and
# the German Federal Archives. They are searched as a whole: lookups are scarce, and the city is found in the title afterwards.
THEMES = {"Fortepan": ["street", "square", "tram", "bus", "car", "market", "shop", "bridge", "traffic"], "Bestanddeelnr": ["straatbeeld", "straat", "plein", "markt", "tram", "winkels", "verkeer", "voetgangers", "auto"],
          "Bundesarchiv": ["Straße", "Platz", "Markt", "Straßenbahn", "Verkehr", "Passanten", "Geschäft"]}
ELSEWHERE = re.compile(r"schiphol|voetbal|elftal|wedstrijd|aankomst|vertrek|minister|prins|koningin|interview|naar\b.*vertrokken|terug uit|porträt|fußball|besuch|tagung", re.I)
DUTCH = {"London": "Londen", "Paris": "Parijs", "Berlin": "Berlijn", "Copenhagen": "Kopenhagen", "Warsaw": "Warschau", "Prague": "Praag", "Moscow": "Moskou", "Vienna": "Wenen",
         "Lisbon": "Lissabon", "Brussels": "Brussel", "Antwerp": "Antwerpen", "Athens": "Athene", "Milan": "Milaan", "Venice": "Venetië", "Cologne": "Keulen", "Budapest": "Boedapest",
         "Belgrade": "Belgrado", "Bucharest": "Boekarest", "Jerusalem": "Jeruzalem", "Damascus": "Damascus", "Beirut": "Beiroet", "Havana": "Havanna", "Tehran": "Teheran", "Baghdad": "Bagdad"}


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


GERMAN = {"Cologne": "Köln", "Munich": "München", "Vienna": "Wien", "Prague": "Prag", "Warsaw": "Warschau", "Rome": "Rom", "Moscow": "Moskau", "Kyiv": "Kiew", "Belgrade": "Belgrad", "Athens": "Athen", "Bucharest": "Bukarest", "Kraków": "Krakau"}


def names(c):
    return [c["q"], GERMAN.get(c["q"], c["q"]), c.get("cat", c["q"]), c["n"].split(",")[0], DUTCH.get(c["q"], c["q"])]


def archives(cities, a, b):
    """50 random photos of one archive, of whichever of our cities they show. Yields (city, photo)."""
    arc = random.choice(["Fortepan", "Fortepan", "Bestanddeelnr", "Bestanddeelnr", "Bundesarchiv"])
    where = arc + " " + random.choice(THEMES[arc]) + {"Fortepan": ' -Budapest -Magyarország', "Bestanddeelnr": ' "van de Poll" -Amsterdam'}.get(arc, "")
    if random.random() < .5: where += f" {random.randint(a, b)}"
    find = [(c, re.compile(r"\b(" + "|".join(re.escape(n) for n in names(c)) + r")\b", re.I)) for c in cities]
    for im in hits(where):
        if ELSEWHERE.search(im["file"]): continue
        c = next((c for c, rx in find if rx.search(im["file"])), None)
        if c: yield c, im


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


# (function, first year, last year): PastVu has the better street scenes up to 2000, Wikimedia Commons covers the years after it.
SOURCES = [(pastvu, 1900, 2000), (commons, 2001, 9999)]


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
        if free and a <= 2000 and random.random() < .7:
            found = [(c, im) for c, im in archives(cities, a, b) if ident(im) not in old and a <= im["year"] <= b]
            return g, {"n": "archives"}, [(c, im, pic) for c, im in found for pic in [cc.picture(im["src"])] if pic]
        c, lo, hi = random.choice([c for c in cities if c["g"] == g]), max(a, p[0]), min(b, p[1])
        # Wikimedia hits of any year after 2000 are welcome: its search can't be narrowed to a decade reliably.
        found = [im for src, f, t in ([(commons, 1900, 9999)] if free else SOURCES) if lo <= t and hi >= f for im in src(c, max(lo, f), min(hi, t))]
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
    c = sp.add_parser("collect"); c.add_argument("n", type=int); c.add_argument("--region"); c.add_argument("--from", dest="a", type=int, default=1900); c.add_argument("--to", dest="b", type=int, default=cc.NOW - 1); c.add_argument("--seconds", type=int, default=90, help="stop looking after this time"); c.add_argument("--free", action="store_true", help="only freely licensed photos (Wikimedia), also for the years up to 2000")
    k = sp.add_parser("keep"); k.add_argument("batch"); k.add_argument("numbers", help="2,5,9-12 or none")
    r = sp.add_parser("drop"); r.add_argument("source", help="for example PastVu")
    v = ap.parse_args()
    random.seed()
    if v.cmd == "status": status()
    elif v.cmd == "collect": collect(v.n, v.region, v.a, v.b, v.seconds, v.free)
    elif v.cmd == "drop": drop(v.source)
    else: keep(v.batch, v.numbers)
