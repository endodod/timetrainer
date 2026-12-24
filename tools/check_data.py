#!/usr/bin/env python3
"""Check TimeTrainer's data before it reaches players.

    python3 tools/check_data.py            # offline: structure, years, places, links between files, bundle up to date
    python3 tools/check_data.py --online   # also: every Wikipedia article, Commons category, flag file
                                           # and cover picture still exists, and the photo archives answer

Exit code 1 when something is broken (an error), 0 otherwise. Warnings are printed but don't fail.
The offline check runs on every push (.github/workflows/check.yml) and before every deploy; the
online check runs once a week, because articles get renamed and files get deleted on Wikimedia.

The online check asks the MediaWiki API 50 titles at a time, the way the site does in the browser, so it
sees the same redirects, disambiguation pages and lead pictures as players (about 35 requests in all).
Anything it could not check because of rate limits is a warning, not an error.
"""
import concurrent.futures, datetime, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_data  # noqa: E402

NOW = datetime.date.today().year
UA = "TimeTrainer-check/1.0 (fan training site data checker; python urllib)"

errors, warnings = [], []


def err(where, msg):
    errors.append(f"{where}: {msg}")


def warn(where, msg):
    warnings.append(f"{where}: {msg}")


# ------------------------------------------------------------------ offline checks
def load_all():
    data = {}
    for m in build_data.MODES:
        p = os.path.join(DATA, m + ".json")
        try:
            with open(p, encoding="utf-8") as f:
                data[m] = json.load(f)
        except FileNotFoundError:
            err(m + ".json", "file is missing")
        except json.JSONDecodeError as e:
            err(m + ".json", f"is not valid JSON ({e})")
    known = set(build_data.MODES) | {"images"}
    for name in sorted(os.listdir(DATA)):
        if name.endswith(".json") and name[:-5] not in known:
            warn(name, "is not listed in MODES in tools/build_data.py, so the site never sees it")
    return data


def label(x):
    return x.get("n") or x.get("c") or x.get("id") or x.get("w") or "?"


def need(where, x, fields, kind=str):
    for k in fields:
        v = x.get(k)
        if not isinstance(v, kind) or (kind is str and not v.strip()):
            err(where, f"'{k}' is missing or empty")


def year(where, v, lo=1800, hi=None, none_ok=False, name="year"):
    hi = hi or NOW + 1
    if v is None and none_ok:
        return
    if not isinstance(v, int) or isinstance(v, bool):
        err(where, f"{name} {v!r} is not a whole number")
    elif not lo <= v <= hi:
        err(where, f"{name} {v} is outside {lo}–{hi}")


def span(where, x, f="f", t="t", t_none_ok=True, lo=1800, t_hi=None):
    year(where, x.get(f), lo=lo, name=f"'{f}'")
    year(where, x.get(t), lo=lo, hi=t_hi, none_ok=t_none_ok, name=f"'{t}'")
    if isinstance(x.get(f), int) and isinstance(x.get(t), int) and x[t] < x[f]:
        err(where, f"ends ({x[t]}) before it starts ({x[f]})")


def latlon(where, lat, lon):
    ok = isinstance(lat, (int, float)) and isinstance(lon, (int, float)) and -90 <= lat <= 90 and -180 <= lon <= 180
    if not ok:
        err(where, f"bad coordinates {lat!r}, {lon!r}")
    elif lat == 0 and lon == 0:
        err(where, "coordinates are 0, 0 (unset?)")


def place(where, p):
    if not (isinstance(p, list) and len(p) == 3 and isinstance(p[0], str) and p[0]):
        err(where, f"place {p!r} should be [name, lat, lon]")
        return
    latlon(where, p[1], p[2])


def unique(file, items, key, what):
    seen = {}
    for x in items:
        k = key(x)
        if k in seen:
            err(file, f"two entries share the {what} {k!r}: answers and weak spots would mix them up")
        seen[k] = x


def member(where, value, allowed, what):
    if value not in allowed:
        err(where, f"{what} {value!r} is not one of {sorted(allowed)}")


def cats_ok(where, x, required=False):
    cats = x.get("cats")
    if cats is None:
        if required:
            err(where, "'cats' (Commons categories) is missing")
        return
    if not isinstance(cats, list) or not all(isinstance(c, str) and c.strip() for c in cats):
        err(where, "'cats' should be a list of Commons category names")
    elif any(c.startswith("Category:") for c in cats):
        err(where, "write Commons categories without the 'Category:' prefix")
    elif len(set(cats)) != len(cats):
        warn(where, "the same Commons category is listed twice")


def enough_choices(file, items, group, what, minimum=4):
    """4-choice questions pick wrong answers from the same group: a group needs at least 4 entries."""
    counts = {}
    for x in items:
        for g in (group(x) if callable(group) else [x.get(group)]):
            counts[g] = counts.get(g, 0) + 1
    for g, n in counts.items():
        if n < minimum:
            warn(file, f"{what} {g!r} has only {n} entries, so its 4-choice questions borrow answers from other groups")


def check_offline(D):
    # Clue texts come in both languages: a field and its German twin (tell / tell_de).
    for m in ("cars", "landmarks", "architecture", "houses", "people", "events", "tech", "hair", "plates", "traffic", "flags", "countries", "languages"):
        for x in D.get(m, {}).get("items", []) + D.get(m, {}).get("styles", []):
            for k in ("tell", "feat", "ex", "vs", "now", "ftell", "dtell", "uniq"):
                if x.get(k) and not x.get(k + "_de"):
                    err(f"{m}.json · {x.get('n') or x.get('c')}", f"'{k}' has no German version ('{k}_de')")
    # ---- cars
    if "cars" in D:
        items = D["cars"]["items"]
        unique("cars.json", items, lambda x: x["w"], "article")
        for x in items:
            w = f"cars.json · {label(x)}"
            need(w, x, ["n", "w", "r", "tell"])
            span(w, x)
            cats_ok(w, x)
            if x.get("nolead") and not x.get("cats"):
                err(w, "'nolead' without 'cats' leaves no pictures")
        for r in D["cars"].get("sheet", []):
            if not (isinstance(r, list) and len(r) == 3):
                err("cars.json · sheet", f"row {r!r} should have 3 columns")
    # ---- outfits
    if "outfits" in D:
        for a in D["outfits"]["articles"]:
            w = f"outfits.json · {a.get('w')}"
            need(w, a, ["w"])
            span(w, a, t_none_ok=False)
    # ---- languages
    if "languages" in D:
        L = D["languages"]
        groups = set(L["groups"])
        unique("languages.json", L["items"], lambda x: x["id"], "id")
        unique("languages.json", L["items"], lambda x: x["n"].lower(), "name")
        for x in L["items"]:
            w = f"languages.json · {label(x)}"
            need(w, x, ["id", "n", "script", "uniq", "words", "vs"])
            if not x.get("g"):
                err(w, "no language group ('g')")
            for g in x.get("g", []):
                member(w, g, groups, "group")
            s = x.get("s") or []
            if len(s) < 3:
                err(w, f"only {len(s)} sign texts; a round shows 3")
        enough_choices("languages.json", L["items"], lambda x: x["g"], "group")
    # ---- plates
    countries = {c["c"] for c in D.get("countries", {}).get("items", [])}
    if "plates" in D:
        items = D["plates"]["items"]
        unique("plates.json", items, lambda x: x["c"], "country")
        alias = {"Czech Republic": "Czechia"}  # PLATE_ALIAS in js/app.js
        for x in items:
            w = f"plates.json · {label(x)}"
            need(w, x, ["c", "w", "g", "now", "tell"])
            if countries and alias.get(x["c"], x["c"]) not in countries:
                warn(w, "no matching country in countries.json, so it never comes up as a map question")
        enough_choices("plates.json", items, "g", "region")
    # ---- landmarks
    if "landmarks" in D:
        L = D["landmarks"]
        unique("landmarks.json", L["items"], lambda x: x["w"], "article")
        for x in L["items"]:
            w = f"landmarks.json · {label(x)}"
            need(w, x, ["n", "w", "city", "tell"])
            member(w, x.get("g"), set(L["regions"]), "region")
            year(w, x.get("y"), name="'y'")
            if x.get("gone") is not None:
                year(w, x["gone"], name="'gone'")
            latlon(w, x.get("lat"), x.get("lon"))
            cats_ok(w, x)
    # ---- architecture
    if "architecture" in D:
        A = D["architecture"]
        sids = {s["id"] for s in A["styles"]}
        unique("architecture.json", A["styles"], lambda x: x["id"], "style id")
        unique("architecture.json", A["items"], lambda x: x["w"], "article")
        for s in A["styles"]:
            w = f"architecture.json · style {s.get('id')}"
            need(w, s, ["id", "n", "feat", "ex", "vs"])
            span(w, s, t_none_ok=False, t_hi=9999)
            cats_ok(w, s, required=True)
        for e in A["eras"]:
            span(f"architecture.json · era {e.get('id')}", e, t_none_ok=False, t_hi=9999)
        for x in A["items"]:
            w = f"architecture.json · {label(x)}"
            need(w, x, ["n", "w", "city", "tell"])
            member(w, x.get("s"), sids, "style")
            year(w, x.get("y"), name="'y'")
            if x.get("yt") is not None:
                year(w, x["yt"], name="'yt'")
            if x.get("lat") is not None or x.get("lon") is not None:
                latlon(w, x.get("lat"), x.get("lon"))
    # ---- houses (everyday buildings)
    if "houses" in D:
        H = D["houses"]
        unique("houses.json", H["items"], lambda x: x["id"], "id")
        for x in H["items"]:
            w = f"houses.json · {x.get('id')}"
            need(w, x, ["id", "n", "feat", "ex", "vs"])
            member(w, x.get("k"), {"House", "Apartments", "Street"}, "kind")  # KIND_ICON in js/app.js
            member(w, x.get("g"), set(H["regions"]), "region")
            span(w, x, t_none_ok=False, t_hi=9999)
            cats_ok(w, x)
            if not x.get("w") and not x.get("cats"):
                err(w, "neither an article ('w') nor Commons categories: no pictures")
    # ---- transport
    if "transport" in D:
        T = D["transport"]
        unique("transport.json", T["items"], lambda x: x["w"], "article")
        for x in T["items"]:
            w = f"transport.json · {label(x)}"
            need(w, x, ["n", "w", "tell"])
            member(w, x.get("k"), set(T["kinds"]) & {"Tram", "Bus", "Trolleybus", "Metro", "Train", "Taxi"}, "kind")
            member(w, x.get("g"), set(T["regions"]), "region")
            span(w, x)
            cats_ok(w, x)
            if not x.get("places"):
                err(w, "no places, so the map question has no answer")
            for p in x.get("places", []):
                place(w, p)
            if not isinstance(x.get("r"), int) or x["r"] <= 0:
                err(w, "'r' (radius in km) should be a positive number")
    # ---- uniforms
    if "military" in D:
        M = D["military"]
        unique("military.json", M["items"], lambda x: x.get("w") or x["n"], "article/name")
        for x in M["items"]:
            w = f"military.json · {label(x)}"
            need(w, x, ["n", "army", "tell"])
            member(w, x.get("k"), set(M["kinds"]), "kind")
            span(w, x)
            cats_ok(w, x)
            if not x.get("w") and not x.get("cats"):
                err(w, "neither an article ('w') nor Commons categories: no pictures")
            if not x.get("places"):
                err(w, "no places, so the map question has no answer")
            for p in x.get("places", []):
                place(w, p)
    # ---- people
    if "people" in D:
        P = D["people"]
        unique("people.json", P["items"], lambda x: x["w"], "article")
        unique("people.json", P["items"], lambda x: x["n"], "name")
        for x in P["items"]:
            w = f"people.json · {label(x)}"
            need(w, x, ["n", "w", "tell"])
            member(w, x.get("k"), set(P["kinds"]), "kind")
            member(w, x.get("g"), set(P["regions"]), "region")
            span(w, x, t_none_ok=False, t_hi=9999)
            place(w, x.get("place"))
            for p in x.get("places", []):
                place(w, p)
            if x.get("also"):
                a = x["also"]
                if not (isinstance(a, list) and len(a) == 2):
                    err(w, "'also' should be [from, to]")
            cats_ok(w, x)
    # ---- events
    if "events" in D:
        E = D["events"]
        unique("events.json", E["items"], lambda x: x["w"], "article")
        unique("events.json", E["items"], lambda x: x["n"], "name")
        for x in E["items"]:
            w = f"events.json · {label(x)}"
            need(w, x, ["n", "w", "tell"])
            member(w, x.get("k"), set(E["kinds"]), "kind")
            member(w, x.get("g"), set(E["regions"]), "region")
            span(w, x, t_none_ok=False, lo=1900)
            place(w, x.get("place"))
            for p in x.get("places", []):
                place(w, p)
            cats_ok(w, x, required=True)
    # ---- tech
    if "tech" in D:
        T = D["tech"]
        unique("tech.json", T["items"], lambda x: x["n"], "name")
        for x in T["items"]:
            w = f"tech.json · {label(x)}"
            need(w, x, ["n", "w", "tell"])
            member(w, x.get("k"), set(T["kinds"]), "kind")
            year(w, x.get("f"), name="'f'")
        enough_choices("tech.json", T["items"], "k", "kind")
    # ---- haircuts
    if "hair" in D:
        Hh = D["hair"]
        unique("hair.json", Hh["items"], lambda x: x["n"], "name")
        for x in Hh["items"]:
            w = f"hair.json · {label(x)}"
            need(w, x, ["n", "tell"])
            member(w, x.get("k"), set(Hh["kinds"]), "kind")
            span(w, x)
            cats_ok(w, x, required=True)
            for lead in x.get("leads", []):
                if not (isinstance(lead, list) and len(lead) == 2 and isinstance(lead[0], str)):
                    err(w, f"lead {lead!r} should be [article, year or null]")
        enough_choices("hair.json", Hh["items"], "k", "kind")
    # ---- countries (domain endings, today's flags)
    if "countries" in D:
        C = D["countries"]
        unique("countries.json", C["items"], lambda x: x["c"], "country")
        unique("countries.json", C["items"], lambda x: x["flag"], "flag file")
        for x in C["items"]:
            w = f"countries.json · {label(x)}"
            need(w, x, ["c", "flag", "ftell"])
            member(w, x.get("g"), set(C["regions"]), "region")
            # Only a country left out of the Domain endings mode may have none (Kosovo has no country domain).
            if not isinstance(x.get("tld"), list) or not (x["tld"] or x.get("nodom")) or not all(isinstance(t, str) and t.startswith(".") for t in x["tld"]):
                err(w, f"domain endings {x.get('tld')!r} should be a list like ['.de']")
            place(w, x.get("cap"))
            if not isinstance(x.get("r"), int) or x["r"] <= 0:
                err(w, "'r' (radius in km) should be a positive number")
            if not re.search(r"\.(svg|png)$", x.get("flag", ""), re.I):
                err(w, f"flag file {x.get('flag')!r} should be a .svg or .png on Commons")
            if "twin" in x and next((y.get("twin") for y in C["items"] if y["c"] == x["twin"]), None) != x["c"]:
                err(w, f"twin {x['twin']!r} should be a country that names this one as its twin")
        tlds = {}
        for x in C["items"]:
            if x["tld"]:
                tlds.setdefault(x["tld"][0], []).append(x["c"])
        for t, cs in tlds.items():
            if len(cs) > 1:
                err("countries.json", f"{t} is the main ending of {', '.join(cs)}")
    # ---- old flags
    if "flags" in D:
        F = D["flags"]
        unique("flags.json", F["items"], lambda x: x["n"], "name")
        for x in F["items"]:
            w = f"flags.json · {label(x)}"
            need(w, x, ["n", "file", "tell"])
            span(w, x, t_none_ok=False, lo=1700)
            if isinstance(x.get("t"), int) and x["t"] < 1900:
                err(w, "flag went out of use before 1900, so it can't date a TimeGuessr photo")
            place(w, x.get("place"))
    # ---- other flags: states, regions, cities, organisations, football clubs (both languages)
    if "otherflags" in D:
        O = D["otherflags"]
        unique("otherflags.json", O["items"], lambda x: x["n"], "name")
        unique("otherflags.json", [x for x in O["items"] if x.get("file")], lambda x: x["file"], "flag file")
        for x in O["items"]:
            w = f"otherflags.json · {label(x)}"
            need(w, x, ["n", "en", "de"])
            member(w, x.get("g"), {g["id"] for g in O["groups"]}, "group")
            if x.get("c"):
                member(w, x["c"], {c["c"] for c in D["countries"]["items"]}, "country")
            if x.get("g") == "club":
                need(w, x, ["flag", "shirt", "sleeves", "look"])
                for k in ("flag", "shirt"):
                    if not re.fullmatch(r"[vhpbcs]:#[0-9a-f]{6}(,#[0-9a-f]{6})*", x.get(k, "")):
                        err(w, f"{k!r} should be a pattern letter and its colours, like 'v:#ff0000,#ffffff'")
            elif not re.search(r"\.(svg|png)$", x.get("file", ""), re.I):
                err(w, f"flag file {x.get('file')!r} should be a .svg or .png on Commons")
            if "y" in x and not (isinstance(x["y"], int) and 1800 <= x["y"] <= NOW):
                err(w, f"year {x['y']!r} should be between 1800 and now")
            if x.get("place"):
                place(w, x["place"])
                if not isinstance(x.get("r"), int) or x["r"] <= 0:
                    err(w, "'r' (radius in km) should be a positive number")
            elif x.get("g") != "org":
                err(w, "needs a place for the map question")
        for g in O["groups"]:
            for x in [x for x in O["items"] if x["g"] == g["id"]]:
                if len([y for y in O["items"] if y["g"] == g["id"] and y is not x and not (x.get("look") and y.get("look") == x["look"])]) < 3:
                    err("otherflags.json", f"{label(x)} has fewer than 3 other flags to choose from")
    # ---- decade explanations and cheat sheets: one entry per decade from 1900 to now
    want = list(range(1900, NOW // 10 * 10 + 1, 10))
    if "eras" in D:
        got = [e.get("d") for e in D["eras"]["decades"]]
        if got != want:
            err("eras.json", f"decades should be {want[0]}…{want[-1]} in order, got {got}")
        for e in D["eras"]["decades"]:
            need(f"eras.json · {e.get('d')}s", e, ["photo", "people", "street", "cars", "tech", "build", "events"])
    # ---- Zeitstrahl (timeline cheat sheet): every strand has one card per decade, in both languages
    if "timeline" in D:
        TL = D["timeline"]
        for k in ("en", "de"):
            if not TL.get("about", {}).get(k):
                err("timeline.json", f"about text in '{k}' is missing")
        for st in TL.get("strands", []):
            w = f"timeline.json · {st.get('id')}"
            if not (st.get("title", {}).get("en") and st.get("title", {}).get("de")):
                err(w, "needs a title in en and de")
            got = [e.get("d") for e in st.get("eras", [])]
            if got != want:
                err(w, f"decades should be {want[0]}…{want[-1]} in order, got {got}")
            for e in st.get("eras", []):
                we = f"{w} · {e.get('d')}s"
                need(we, e, ["y", "en", "de"])
                pics = e.get("items") or [e]
                if not pics:
                    err(we, "no pictures")
                for x in pics:
                    need(we, x, ["n"])
                    if not (x.get("w") or x.get("file")):
                        err(f"{we} · {x.get('n')}", "needs an article ('w') or a Commons file ('file')")
                    if x.get("k") and x["k"] not in ("helmet", "uniform", "rifle", "truck", "women", "men", "beard", "wclothes", "mclothes", "wacc", "macc"):
                        err(f"{we} · {x.get('n')}", f"unknown kind '{x['k']}'")
            for l in st.get("lag", []):
                need(f"{w} · delay", l, ["v", "en", "de"])
                if not (l.get("r", {}).get("en") and l.get("r", {}).get("de")):
                    err(f"{w} · delay", "region needs en and de")
    # ---- Orte (places cheat sheet): every city has a picture and tells in both languages
    if "places" in D:
        for g in D["places"].get("groups", []):
            w = f"places.json · {g.get('id')}"
            for k in ("title", "lead"):
                if not (g.get(k, {}).get("en") and g.get(k, {}).get("de")):
                    err(w, f"{k} needs en and de")
            unique(w, g.get("cities", []), lambda x: x.get("n"), "city")
            for c in g.get("cities", []):
                need(f"{w} · {c.get('n')}", c, ["n", "w", "c", "en", "de"])
                o = c.get("old")
                if o is not None and not (isinstance(o, dict) and str(o.get("file", "")).startswith("File:") and o.get("y")):
                    err(f"{w} · {c.get('n')}", "old picture needs file ('File:…') and y")
    # ---- Kleidung, Autos and Technik (clothes, cars and technology cheat sheets): every decade in detail, in both languages
    for sid, s in D.get("sheets", {}).items():
        w = f"sheets.json · {sid}"
        if sid not in [st["id"] for st in D["timeline"]["strands"]]:  # then the sheet brings its own pictures and delays
            for e in s["eras"]:
                if len(e.get("items", [])) < 3:
                    err(f"{w} · {e['d']}s", "needs 3 or more pictures (items), as there is no timeline strand of the same id")
                for x in e.get("items", []):
                    need(f"{w} · {e['d']}s", x, ["n", "file"])
                    if x.get("id") and x["id"] not in {y["n"] for y in D[sid]["items"]}:
                        err(f"{w} · {e['d']}s", f"unknown item '{x['id']}'")
            for l in s.get("lag", []) or [{}]:
                need(f"{w} · delay", l, ["v", "en", "de"])
                if not (l.get("r", {}).get("en") and l.get("r", {}).get("de")):
                    err(f"{w} · delay", "region needs en and de")
        texts = [("title", s["title"]), ("about", s["about"]), ("clues", s["clues"]["title"]), ("clues", s["clues"]["lead"])]
        texts += [(f"part {k}", v) for k, v in s["parts"].items()] + [(f"column {k}", v) for k, v in s["table"].items()] + [(x["n"], x) for x in s["clues"]["items"]]
        for e in s["eras"]:
            texts += [(f"{e['d']}s", e)] + [(f"{e['d']}s · {p['k']}", p) for p in e["parts"]]
            texts += [(f"{e['d']}s · table {k}", v) for k, v in e.get("short", {}).items()]
            if list(e.get("short", {})) != list(s["table"]):
                err(f"{w} · {e['d']}s", f"short should have the table's columns: {', '.join(s['table'])}")
            for p in e["parts"]:
                if p["k"] not in s["parts"]:
                    err(f"{w} · {e['d']}s", f"unknown part '{p['k']}'")
        for where, x in texts:
            need(f"{w} · {where}", x, ["en", "de"])
        if [e["d"] for e in s["eras"]] != want:
            err(w, f"decades should be {want[0]}…{want[-1]} in order")
    if "countries" in D:
        for x in D["countries"]["items"]:
            if not (isinstance(x.get("langs"), list) and x["langs"] and all(isinstance(l, str) and l for l in x["langs"])):
                err(f"countries.json · {x.get('c')}", "langs should be a non-empty list of language names (main language first)")

    # ---- checked pictures (tools/collect_checked.py): every one belongs to an item that still exists
    if "checked" in D:
        ids = {m: {x[k] for x in D[m]["items"]} for m, k in
               {"cars": "w", "landmarks": "w", "architecture": "w", "people": "w", "events": "w", "plates": "c",
                "traffic": "c", "tech": "n", "hair": "n", "houses": "id"}.items() if m in D}
        for m, items in D["checked"].items():
            if m not in ids and m not in ("round", "era", "outfits"):
                err("checked.json", f"unknown mode {m!r}")
                continue
            unique(f"checked.json · {m}", items, lambda x: x.get("img", {}).get("src"), "picture")
            for x in items:
                w = f"checked.json · {m} · {x.get('id') or x.get('y') or x.get('f')}"
                if not str(x.get("img", {}).get("src", "")).startswith("https://"):
                    err(w, "the picture needs an https address in img.src")
                if m in ids:
                    member(w, x.get("id"), ids[m], "item")
                elif m == "outfits":
                    span(w, x, t_none_ok=False, lo=1900)
                else:
                    year(w, x.get("y"), lo=1900)
                if m == "round":
                    pl = x.get("pl") or {}
                    need(w, pl, ["n", "g"])
                    latlon(w, pl.get("lat"), pl.get("lon"))
        # ---- why this year and place: one description per checked picture (data/why/<mode>.json)
        for m in build_data.why_modes():
            with open(os.path.join(DATA, "why", m + ".json"), encoding="utf-8") as f:
                notes = json.load(f)
            keys = {i.get("link") or i.get("file") or i.get("src") for i in (x.get("img", {}) for x in D["checked"].get(m, []))}
            for k, v in notes.items():
                if not (isinstance(v, list) and len(v) == 2 and all(isinstance(t, str) and t.strip() for t in v)):
                    err(f"why/{m}.json · {k}", "needs [English text, German text]")
                if k not in keys:
                    warn(f"why/{m}.json · {k}", "describes a picture that is not in checked.json")
            js = os.path.join(DATA, "why", m + ".js")
            if not os.path.exists(js) or open(js, encoding="utf-8").read() != build_data.render_why(m):
                err(f"data/why/{m}.js", "is out of date: run python3 tools/build_data.py")
    # ---- reported pictures that are never shown
    if "blocked" in D:
        unique("blocked.json", D["blocked"].get("items", []), lambda x: str(x.get("file")).replace("_", " "), "file")
        for x in D["blocked"].get("items", []):
            need(f"blocked.json · {x.get('file')}", x, ["file", "why"])
            if not re.match(r"File:|https://", str(x.get("file"))):
                err(f"blocked.json · {x.get('file')}", "file should be 'File:…' or the photo's https:// link")

    # ---- local copies of the fixed pictures (tools/fetch_images.py): every file the site is told about exists
    try:
        with open(os.path.join(DATA, "local.js"), encoding="utf-8") as f:
            local = json.loads(f.read().split("window.TT_LOCAL = ", 1)[1].rstrip().rstrip(";"))
        for n, p in local["files"].items():
            if not os.path.exists(os.path.join(ROOT, p)):
                err("data/local.js", f"{p} ({n}) is missing: run python3 tools/fetch_images.py")
        for kind in ("leads", "cats"):
            for t, n in local[kind].items():
                if n not in local["files"]:
                    err("data/local.js", f"{t!r} points to {n!r}, which has no local copy")
    except (FileNotFoundError, IndexError, ValueError, KeyError) as e:
        err("data/local.js", f"cannot be read ({e!r}): run python3 tools/fetch_images.py")

    # ---- the bundle the site actually loads
    try:
        with open(os.path.join(DATA, "bundle.js"), encoding="utf-8") as f:
            current = f.read()
        if not errors and current != build_data.render():
            err("data/bundle.js", "is out of date: run python3 tools/build_data.py")
    except FileNotFoundError:
        err("data/bundle.js", "is missing: run python3 tools/build_data.py")


# ------------------------------------------------------------------ online checks
def get(url, method="GET", tries=6):
    """(status, text) for url; retries when rate-limited."""
    delay = 3
    for _ in range(tries):
        req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.status, (r.read().decode("utf-8", "replace") if method == "GET" else "")
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(int(e.headers.get("retry-after") or delay))
                delay = min(delay * 2, 60)
                continue
            return e.code, ""
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(delay)
            delay = min(delay * 2, 60)
    return None, ""


WP_API = "https://en.wikipedia.org/w/api.php"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"


def api(base, params):
    """One MediaWiki API answer (dict), or None when it could not be had (rate limits, network)."""
    q = dict(params, action="query", format="json", formatversion="2", redirects="1")
    st, text = get(base + "?" + urllib.parse.urlencode(q), tries=8)
    if st != 200:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


def batched(base, titles, params, prefix=""):
    """Look up titles 50 at a time, the way the site does in the browser. Returns {title: page or None}.
    None means the batch could not be checked; follows redirects, so a page is the one the site ends up on."""
    out = {}
    titles = sorted(titles)
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        d = api(base, dict(params, titles="|".join(prefix + t for t in chunk)))
        if d is None:
            out.update({t: None for t in chunk})
            continue
        q = d.get("query", {})
        name = {prefix + t: prefix + t for t in chunk}
        for step in ("normalized", "redirects"):
            for n in q.get(step, []):
                for k, v in name.items():
                    if v == n["from"]:
                        name[k] = n["to"]
        pages = {pg["title"]: pg for pg in q.get("pages", [])}
        for t in chunk:
            out[t] = pages.get(name[prefix + t], {"missing": True})
        print(f"  {base.split('/')[2]}: {min(i + 50, len(titles))}/{len(titles)}", file=sys.stderr)
        time.sleep(0.5)
    return out


def articles_status(titles):
    """'ok', 'nolead', 'disambiguation', 'missing' or 'unchecked' per Wikipedia article (lead picture as the site sees it)."""
    pages = batched(WP_API, titles, {"prop": "pageimages|pageprops", "piprop": "name", "ppprop": "disambiguation"})
    res = {}
    for t, pg in pages.items():
        if pg is None:
            res[t] = "unchecked"
        elif pg.get("missing") or pg.get("invalid"):
            res[t] = "missing"
        elif "disambiguation" in (pg.get("pageprops") or {}):
            res[t] = "disambiguation"
        else:
            res[t] = "ok" if pg.get("pageimage") else "nolead"
    return res


def categories_status(cats):
    """'ok', 'empty', 'redirect', 'missing' or 'unchecked' per Commons category."""
    pages = batched(COMMONS_API, cats, {"prop": "categoryinfo|templates", "tltemplates": "Template:Category redirect"}, prefix="Category:")
    res = {}
    for c, pg in pages.items():
        if pg is None:
            res[c] = "unchecked"
        elif pg.get("missing") and not pg.get("categoryinfo"):
            res[c] = "missing"
        elif pg.get("templates"):
            res[c] = "redirect"
        else:
            info = pg.get("categoryinfo") or {}
            res[c] = "ok" if info.get("files") or info.get("subcats") else "empty"
    return res


def files_status(files):
    """'ok', 'missing' or 'unchecked' per Commons file."""
    pages = batched(COMMONS_API, files, {"prop": "info"}, prefix="File:")
    return {f: "unchecked" if pg is None else "missing" if pg.get("missing") and not pg.get("known") else "ok" for f, pg in pages.items()}


def url_ok(u):
    st, _ = get(u, method="HEAD")
    return "ok" if st == 200 else f"HTTP {st}"


def run(fn, jobs, workers=4):
    out = {}
    with concurrent.futures.ThreadPoolExecutor(workers) as ex:
        futs = {ex.submit(fn, j): j for j in jobs}
        for i, f in enumerate(concurrent.futures.as_completed(futs), 1):
            out[futs[f]] = f.result()
            if i % 100 == 0:
                print(f"  {fn.__name__}: {i}/{len(jobs)}", file=sys.stderr)
    return out


def check_online(D):
    leads, articles, cats, users = set(), set(), set(), {}

    def use(kind, name, where):
        (leads if kind == "lead" else articles if kind == "article" else cats).add(name)
        users.setdefault((kind, name), []).append(where)

    for file, key in (("cars", "items"), ("landmarks", "items"), ("architecture", "items"), ("transport", "items"),
                      ("people", "items"), ("events", "items"), ("tech", "items"), ("military", "items")):
        for x in D.get(file, {}).get(key, []):
            if x.get("w"):
                use("article" if x.get("nolead") else "lead", x["w"], f"{file}.json · {label(x)}")
            for c in x.get("cats") or []:
                use("cat", c, f"{file}.json · {label(x)}")
    for x in D.get("houses", {}).get("items", []):
        if x.get("w"):
            use("article", x["w"], f"houses.json · {x['id']}")
        for c in x.get("cats") or []:
            use("cat", c, f"houses.json · {x['id']}")
    for s in D.get("architecture", {}).get("styles", []):
        for c in s.get("cats") or []:
            use("cat", c, f"architecture.json · style {s['id']}")
    for x in D.get("hair", {}).get("items", []):
        for c in x.get("cats") or []:
            use("cat", c, f"hair.json · {label(x)}")
        for w, _ in x.get("leads", []):
            use("lead", w, f"hair.json · {label(x)}")
    for st in D.get("timeline", {}).get("strands", []):
        for e in st.get("eras", []):
            for x in [x for x in e.get("items") or [e] if x.get("w")]:
                use("lead", x["w"], f"timeline.json · {st['id']} · {e['d']}s")
    for g in D.get("places", {}).get("groups", []):
        for c in g.get("cities", []):
            use("lead", c["w"], f"places.json · {c['n']}")
    for a in D.get("outfits", {}).get("articles", []):
        use("article", a["w"], f"outfits.json · {a['w']}")
    for p in D.get("plates", {}).get("items", []):
        use("article", p["w"], f"plates.json · {p['c']}")
    # Cover pictures: direct thumbnails in js/app.js, and articles whose lead picture is the cover.
    app = open(os.path.join(ROOT, "js", "app.js"), encoding="utf-8").read()
    covers = re.search(r"const COVER_SRC = \{(.*?)\n  \};", app, re.S)
    cover_urls = dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', covers.group(1))) if covers else {}
    for t in re.findall(r"cover: '([^']+)'", app):
        if t not in cover_urls:
            use("lead", t, "js/app.js · cover")

    print(f"Checking {len(leads | articles)} Wikipedia articles, {len(cats)} Commons categories, "
          f"{len(D.get('countries', {}).get('items', [])) + len(D.get('flags', {}).get('items', []))} flag files, "
          f"{len(cover_urls)} cover pictures…", file=sys.stderr)
    for t, r in articles_status(leads | articles).items():
        where = ", ".join(users.get(("lead", t), []) + users.get(("article", t), []))
        if r in ("missing", "disambiguation"):
            err(where, f"Wikipedia article {t!r} is {'missing' if r == 'missing' else 'a disambiguation page'}")
        elif r == "nolead" and t in leads:
            warn(where, f"Wikipedia article {t!r} has no lead picture (the quiz falls back to its Commons categories)")
        elif r == "unchecked":
            warn(where, f"Wikipedia article {t!r} could not be checked (Wikipedia busy or rate-limiting)")
    for c, r in categories_status(cats).items():
        where = ", ".join(users[("cat", c)])
        if r in ("missing", "redirect"):
            err(where, f"Commons category {c!r} is {'missing' if r == 'missing' else 'a redirect (use its new name)'}")
        elif r == "empty":
            warn(where, f"Commons category {c!r} is empty")
        elif r == "unchecked":
            warn(where, f"Commons category {c!r} could not be checked (Commons busy or rate-limiting)")
    flags = {x["flag"]: f"countries.json · {x['c']}" for x in D.get("countries", {}).get("items", [])}
    flags.update({x["file"]: f"flags.json · {x['n']}" for x in D.get("flags", {}).get("items", [])})
    flags.update({f: f"otherflags.json · {x['n']}" for x in D.get("otherflags", {}).get("items", []) for f in (x.get("file"), x.get("crest")) if f})
    for f, r in files_status(flags).items():
        if r == "missing":
            err(flags[f], f"flag file {f!r} is missing on Commons")
        elif r == "unchecked":
            warn(flags[f], f"flag file {f!r} could not be checked")
    for t, r in run(url_ok, sorted(cover_urls.values())).items():
        if r in ("HTTP 404", "HTTP 410"):
            err("js/app.js · COVER_SRC", f"{t} → {r}")
        elif r != "ok":
            warn("js/app.js · COVER_SRC", f"{t} could not be checked ({r})")
    # The photo archives behind Full round and Era mix: one small request each.
    st, t = get("https://www.loc.gov/photos/?dates=1955/1955&fa=online-format:image&fo=json&c=5&at=results")
    if st != 200 or '"results"' not in t:
        warn("Library of Congress", f"the photo search did not answer as expected (HTTP {st})")
    st, t = get("https://api.europeana.eu/record/v2/search.json?wskey=api2demo&query=Fortepan&rows=1&qf=YEAR:1955")
    if st != 200 or '"items"' not in t:
        warn("Europeana", f"the search API did not answer as expected (HTTP {st}); is the demo key still working?")


def main():
    D = load_all()
    check_offline(D)
    if "--online" in sys.argv:
        check_online(D)
    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"\n{len(errors)} error(s), {len(warnings)} warning(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
