#!/usr/bin/env python3
"""Put looked-at pictures into data/checked.json and rebuild the bundle.

    python3 tools/add_checked.py OUT_DIR <mode> 1,4,7-12     # numbers on the sheets of tools/collect_checked.py

Only add a picture after looking at it: it must load, show its item (and the right version of it) and give the
player something to answer the mode's question with.
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "data", "checked.json")


def places():
    """ROUND_PLACES, US_CITIES and US_STATES as js/app.js has them."""
    js = open(os.path.join(ROOT, "js", "app.js"), encoding="utf-8").read()
    pl = {}
    for m in re.finditer(r"\['([^']+)', '([^']+)', ([-\d.]+), ([-\d.]+), (\d+), '([^']+)', \d", js.split("const ROUND_PLACES")[1].split("].map(")[0]):
        pl[m[1].replace("the ", "")] = dict(n=m[2], lat=float(m[3]), lon=float(m[4]), r=int(m[5]), g=m[6])
    spot = r"'?([a-z][^':\[]*?)'?: \[([-\d.]+), ([-\d.]+), (\d+)\]"
    part = lambda a, b: {m[1]: (float(m[2]), float(m[3]), int(m[4])) for m in re.finditer(spot, js.split(a)[1].split(b)[0])}
    return pl, part("const US_CITIES", "const US_STATES"), part("const US_STATES", "const titleCase")


def place_of(r, tables):
    pl, cities, states = tables
    im = r["im"]
    if not im.get("state"):
        return pl[r["pl"].replace("the ", "")]
    us, title = pl["United States"], lambda s: re.sub(r"\s*\(state\)$", "", s).replace("(d.c.)", "D.C.").title().replace("D.C.", "D.C.")
    name, s = (im["city"], cities.get(im["city"] + "|" + im["state"])) if im.get("city") else ("", None)
    if not s: name, s = im["state"], states[im["state"]]
    return dict(us, n=f"{title(name)}, United States", lat=s[0], lon=s[1], r=s[2])


def main():
    out, mode, nums = sys.argv[1:4]
    want = set()
    for p in nums.split(","):
        a, _, b = p.partition("-"); want |= set(range(int(a), int(b or a) + 1))
    D = json.load(open(PATH, encoding="utf-8"))
    rows = {r["n"]: r for r in json.load(open(os.path.join(out, mode + ".json"), encoding="utf-8"))}
    tables = places() if mode == "round" else None
    for n in sorted(want):
        r = rows[n]; m, im = mode, r["im"]
        if "utm_source" in im["src"]: im["src"] = im["src"].split("?")[0]
        if mode == "round": e = {"y": r["y"], "pl": place_of(r, tables), "img": im}
        elif mode == "era": e = {"y": r["y"], "img": im}
        elif mode == "outfits": e = {"f": r["y"], "t": r["y"], "source": im.get("source", "Wikimedia Commons"), "img": im}
        else:
            key = r["key"]
            if mode == "architecture": m, key = ("houses", key[2:]) if key[:2] == "h:" else ("architecture", key.removeprefix("b:"))
            e = {"id": key, "img": im}
        have = D.setdefault(m, [])
        if all(x["img"]["src"] != im["src"] for x in have): have.append(e)
    # One picture per line keeps the diffs readable.
    with open(PATH, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f'"{m}": [\n' + ",\n".join(json.dumps(x, ensure_ascii=False) for x in l) + "\n]" for m, l in D.items()) + "\n}\n")
    print({m: len(l) for m, l in D.items()})
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True)


if __name__ == "__main__":
    main()
