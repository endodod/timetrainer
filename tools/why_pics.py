#!/usr/bin/env python3
"""Write the "How to tell" texts for checked pictures (data/why/<mode>.json).

    python3 tools/why_pics.py sheets round 60    # pictures without a text, 60 per batch: tools/.cache/why/<mode>-NN/
    python3 tools/why_pics.py add round-01       # check the batch's out.json, take it over, delete the batch
    python3 tools/why_pics.py recheck round 60   # the same sheets for texts nobody has compared with their picture a second time
    python3 tools/why_pics.py fix round-check-01 # take over fixes.json (only the texts that change), note the batch as compared

Every batch folder holds sheets of four numbered pictures and list.json (number, year, place, title). The texts go into out.json:
{"1": ["English", "German"], ...}, or {"1": "BAD: reason"} for a picture that has no usable clue or a doubtful date.
A recheck batch has the texts in list.json; tools/why_checked.txt remembers which pictures went through one.
The sheets are only for looking and are deleted with the batch, so no copies of the pictures stay behind.
"""
import concurrent.futures as cf, glob, json, os, shutil, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import collect_checked as cc
from add_checked import PATH, ROOT
from PIL import Image, ImageDraw, ImageFont

OUT, WHY = os.path.join(ROOT, "tools", ".cache", "why"), os.path.join(ROOT, "data", "why")
CHECKED = os.path.join(ROOT, "tools", "why_checked.txt")
key = lambda im: im.get("link") or im.get("file") or im["src"]


def load(p, empty):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else empty


def compared():
    return set(open(CHECKED, encoding="utf-8").read().split("\n")) - {""} if os.path.exists(CHECKED) else set()


def sheets(mode, size, again=False):
    texts, open_ = load(os.path.join(WHY, mode + ".json"), {}), set()
    done = compared() | {key(x["img"]) for x in load(PATH, {})[mode] if key(x["img"]) not in texts} if again else set(texts)
    name = mode + "-check" if again else mode
    old = [d for d in glob.glob(os.path.join(OUT, name + "-*")) if d.rsplit("-", 1)[0] == os.path.join(OUT, name)]
    for d in old: open_ |= {r["key"] for r in load(os.path.join(d, "list.json"), [])}
    todo = [x for x in load(PATH, {})[mode] if key(x["img"]) not in done | open_]
    font, nr = ImageFont.load_default(30), max([int(d.rsplit("-", 1)[1]) for d in old] or [0])
    for s in range(0, len(todo), size):
        nr += 1; d = os.path.join(OUT, f"{name}-{nr:02d}"); os.makedirs(d)
        part = todo[s:s + size]
        with cf.ThreadPoolExecutor(4) as ex: pics = list(ex.map(lambda x: cc.picture(x["img"]["src"]), part))
        rows = []
        for i, (x, pic) in enumerate(zip(part, pics), 1):
            if not pic: print("  picture doesn't load:", key(x["img"])); continue
            im = x["img"]
            rows.append({"nr": i, "key": key(im), "year": x.get("y") or im.get("year") or f"{x.get('f')}-{x.get('t')}", "place": (x.get("pl") or {}).get("n") or im.get("place") or x.get("id"),
                         "title": (cc.norm(im.get("file")) or "") + " | " + (im.get("desc") or "")[:200], "pic": pic, **({"text": texts[key(im)]} if again else {})})
        for k in range(0, len(rows), 4):
            sh = Image.new("RGB", (1568, 1300), "#222"); dr = ImageDraw.Draw(sh)
            for j, r in enumerate(rows[k:k + 4]):
                r["pic"].thumbnail((780, 610)); x, y = j % 2 * 788, j // 2 * 650
                sh.paste(r["pic"], (x, y + 38)); dr.text((x + 4, y + 2), f"#{r['nr']}  {r['year']}  {r['place']}"[:46], fill="#ff0", font=font)
            sh.save(os.path.join(d, f"sheet_{k // 4 + 1:02d}.jpg"), quality=85)
        for r in rows: r.pop("pic")
        json.dump(rows, open(os.path.join(d, "list.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        print(f"{os.path.relpath(d, ROOT)}: {len(rows)} pictures")


def fix(batch):
    d, mode = os.path.join(OUT, batch), batch.rsplit("-check-", 1)[0]
    rows, out, p = load(os.path.join(d, "list.json"), []), load(os.path.join(d, "fixes.json"), None), os.path.join(WHY, mode + ".json")
    if out is None: sys.exit("no fixes.json: write {} if every text holds up")
    notes, n = load(p, {}), 0
    for r in rows:
        v = out.get(str(r["nr"]))
        if isinstance(v, list) and len(v) == 2 and all(isinstance(t, str) and 40 < len(t) < 700 for t in v): notes[r["key"]] = v; n += 1
        elif isinstance(v, str) and v.startswith("BAD"): print(f"  {r['nr']} {r['year']} {r['place']} {r['key']}: {v}")
        elif v is not None: sys.exit(f"malformed: {r['nr']}")
    write(p, notes, mode)
    seen = compared() | {r["key"] for r in rows}  # read before the file is opened for writing
    open(CHECKED, "w", encoding="utf-8").write("\n".join(sorted(seen)) + "\n")
    shutil.rmtree(d)
    print(f"{batch}: {n} texts changed, {len(compared())} compared so far")


def write(p, notes, mode):
    live = {key(x["img"]) for x in load(PATH, {})[mode]}
    with open(p, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for k, v in notes.items() if k in live) + "\n}\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_data.py")], check=True, stdout=subprocess.DEVNULL)
    return live


def add(batch):
    d, mode = os.path.join(OUT, batch), batch.rsplit("-", 1)[0]
    rows, out, p = load(os.path.join(d, "list.json"), []), load(os.path.join(d, "out.json"), {}), os.path.join(WHY, mode + ".json")
    notes, wrong = load(p, {}), []
    for r in rows:
        v = out.get(str(r["nr"]))
        if isinstance(v, list) and len(v) == 2 and all(isinstance(t, str) and 40 < len(t) < 700 for t in v): notes[r["key"]] = v
        elif isinstance(v, str) and v.startswith("BAD"): print(f"  {r['nr']} {r['year']} {r['place']} {r['key']}: {v}")
        else: wrong.append(r["nr"])
    if wrong: sys.exit(f"missing or malformed: {wrong}")
    live = write(p, notes, mode)
    shutil.rmtree(d)
    print(f"{mode}: {len(notes)} of {len(live)} pictures have a text")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "sheets": sheets(sys.argv[2], int(sys.argv[3]))
    elif len(sys.argv) == 4 and sys.argv[1] == "recheck": sheets(sys.argv[2], int(sys.argv[3]), again=True)
    elif len(sys.argv) == 3 and sys.argv[1] == "fix": fix(sys.argv[2])
    elif len(sys.argv) == 3 and sys.argv[1] == "add": add(sys.argv[2])
    else: sys.exit(__doc__)
