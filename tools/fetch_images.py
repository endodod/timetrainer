#!/usr/bin/env python3
"""Download every cheat-sheet picture (timeline + places) into img/sheets/ so the cheat sheets don't depend on
Wikipedia at view time.

    python3 tools/fetch_images.py            # fetch what is missing or changed, update the data files, write CREDITS.md
    python3 tools/fetch_images.py --sheet    # also write a contact sheet (tools/.cache/contact-*.jpg) to review the pictures

Each picture comes from the item's fixed Commons file ('file') or, if there is none, from the lead picture of its
Wikipedia article ('w'). The item then gets 'img' (local path) and 'file' (the source on Commons, shown as credit).
Then run tools/build_data.py.
"""
import hashlib, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA, OUT = os.path.join(ROOT, 'data'), os.path.join(ROOT, 'img', 'sheets')
CACHE = os.path.join(ROOT, 'tools', '.cache')
LEADS = os.path.join(CACHE, 'leads.json')
UA = {'User-Agent': 'TimeTrainer-images/1.0 (study tool; static site build)'}
MAXW, MAXH = 640, 900

os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
leads = json.load(open(LEADS)) if os.path.exists(LEADS) else {}
manifest_p = os.path.join(OUT, 'sources.json')
manifest = json.load(open(manifest_p)) if os.path.exists(manifest_p) else {}


def get(url, tries=6):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 400): raise
            time.sleep(5 + 8 * i)
        except Exception:
            time.sleep(5)
    raise RuntimeError('gave up: ' + url)


def raw_lead(title, hops=3):
    """The infobox picture (else the first picture) of an article, read from its wikitext."""
    try:
        text = get('https://en.wikipedia.org/w/index.php?action=raw&title=' + urllib.parse.quote(title.replace(' ', '_')), tries=4).decode('utf-8', 'replace')
    except urllib.error.HTTPError:
        return {'st': 'MISSING'}
    except RuntimeError:
        return {'st': 'ERR'}
    m = re.match(r'\s*#REDIRECT\s*\[\[([^\]|#]+)', text, re.I)
    if m and hops: return raw_lead(m.group(1).strip(), hops - 1)
    f = None
    m = re.search(r'^\s*\|\s*(?:image|image_name|photo|picture|img|image1)\s*=\s*(?:\[\[)?(?:File:|Image:)?([^\n|\]{}<]+?\.(?:jpe?g|png|gif|tiff?|webp|svg))', text, re.I | re.M)
    if m: f = m.group(1)
    else:
        m = re.search(r'\[\[(?:File|Image):([^|\]]+?\.(?:jpe?g|png|gif|tiff?|webp))', text, re.I)
        if m: f = m.group(1)
    if not f: return {'st': 'NOIMG', 'title': title}
    f = urllib.parse.unquote(f.strip()).replace('_', ' ')
    return {'st': 'OK', 'title': title, 'file': f, 'w': 0, 'src': file_url(f)}


def lead(title):
    """(file name, url of the original, width) of the article's lead picture."""
    r = leads.get(title)
    if not r or r.get('st') == 'ERR':
        r = raw_lead(title)
        leads[title] = r
        json.dump(leads, open(LEADS, 'w'), ensure_ascii=False, indent=0)
        time.sleep(1)
    if r.get('st') != 'OK': return None
    return r['file'], r['src'].split('?')[0], r.get('w') or 0


def file_url(name):
    fn = name.replace(' ', '_'); h = hashlib.md5(fn.encode()).hexdigest()
    return f'https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{urllib.parse.quote(fn)}'


def thumb_url(orig, width):
    """960px thumbnail of an upload.wikimedia.org original (a standard size the servers keep ready)."""
    if width and width <= 960 and not orig.lower().endswith(('.svg', '.tif', '.tiff', '.webp')): return orig
    m = re.match(r'(https://upload\.wikimedia\.org/wikipedia/[^/]+)/(\w)/(\w\w)/(.+)$', orig)
    if not m: return orig
    base, a, b, name = m.groups()
    t = f'{base}/thumb/{a}/{b}/{name}/960px-{name}'
    if name.lower().endswith('.svg'): t += '.png'
    if name.lower().endswith(('.tif', '.tiff')): t = f'{base}/thumb/{a}/{b}/{name}/lossy-page1-960px-{name}.jpg'
    return t


def save(raw, path):
    im = Image.open(io.BytesIO(raw))
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGB', im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[-1]); im = bg
    im = im.convert('RGB'); im.thumbnail((MAXW, MAXH), Image.LANCZOS)
    im.save(path, 'JPEG', quality=80, optimize=True, progressive=True)


def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def jobs():
    tl = json.load(open(os.path.join(DATA, 'timeline.json')))
    pl = json.load(open(os.path.join(DATA, 'places.json')))
    out = []
    for s in tl['strands']:
        for e in s['eras']:
            for i, x in enumerate(e.get('items') or []):
                out.append((f"tl-{s['id']}-{e['d']}-{i + 1}", x, None if x.get('w') else x.get('file'), x.get('w')))
    for g in pl['groups']:
        for c in g['cities']:
            out.append((f"pl-{slug(c['n'])}-now", c, None, c['w']))
            if c.get('old'): out.append((f"pl-{slug(c['n'])}-old", c['old'], c['old']['file'], None))
    return tl, pl, out


def main():
    tl, pl, todo = jobs()
    used, failed = set(), []
    for name, x, fixed, w in todo:
        if fixed:
            f = fixed.replace('File:', '').replace('_', ' '); src, width = file_url(f), 0
        else:
            r = lead(w) if w else None
            if not r: failed.append(f'{name}: no lead picture for "{w}"'); x.pop('img', None); continue
            f, src, width = r; f = f.replace('_', ' ')
        path = f'img/sheets/{name}.jpg'; used.add(name + '.jpg')
        if manifest.get(name) != f or not os.path.exists(os.path.join(ROOT, path)):
            try:
                save(get(thumb_url(src, width)), os.path.join(ROOT, path))
                manifest[name] = f; print('got', name, '←', f[:70], flush=True); time.sleep(0.7)
            except Exception as e:
                try:
                    try: raw = get(src, tries=3)
                    except urllib.error.HTTPError: raw = get(src.replace('/wikipedia/commons/', '/wikipedia/en/'), tries=3)
                    save(raw, os.path.join(ROOT, path)); manifest[name] = f; print('got (original)', name, flush=True)
                except Exception as e2:
                    failed.append(f'{name}: {f} ({e2})'); x.pop('img', None); continue
        x['img'] = path; x['file'] = 'File:' + f
        json.dump(manifest, open(manifest_p, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    for fn in os.listdir(OUT):  # pictures no longer used
        if fn.endswith('.jpg') and fn not in used:
            os.unlink(os.path.join(OUT, fn)); manifest.pop(fn[:-4], None)
    json.dump(manifest, open(manifest_p, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    for p, d in (('timeline.json', tl), ('places.json', pl)):
        open(os.path.join(DATA, p), 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    credits()
    if '--sheet' in sys.argv: contact(todo)
    print(f'{len(used)} pictures, {len(failed)} failed'); [print('  ✗', f) for f in failed]


def credits():
    """CREDITS.md: author and licence of every picture, from Commons."""
    meta_p = os.path.join(CACHE, 'credits.json')
    meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
    files = sorted(set(manifest.values()))
    need = [f for f in files if f not in meta]
    for i in range(0, len(need), 40):
        q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'extmetadata',
                                    'iiextmetadatafilter': 'Artist|LicenseShortName', 'titles': '|'.join('File:' + f for f in need[i:i + 40])})
        try:
            j = json.loads(get('https://commons.wikimedia.org/w/api.php?' + q, tries=3))
        except Exception:
            break
        norm = {n['to']: n['from'] for n in j['query'].get('normalized', [])}
        for p in j['query']['pages'].values():
            em = ((p.get('imageinfo') or [{}])[0]).get('extmetadata', {})
            strip = lambda s: re.sub(r'<[^>]+>', '', s or '').strip()
            t = norm.get(p['title'], p['title'])[5:]
            meta[t.replace('_', ' ')] = {'by': strip(em.get('Artist', {}).get('value')) or '?', 'lic': em.get('LicenseShortName', {}).get('value', '?')}
        json.dump(meta, open(meta_p, 'w'), ensure_ascii=False, indent=0)
        time.sleep(1)
    lines = ['# Picture credits', '', 'The cheat-sheet pictures in this folder are scaled-down copies of files from Wikimedia Commons / Wikipedia.',
             'Click a file name for the original, its full licence and author.', '', '| Picture | Source file | Author | Licence |', '|---|---|---|---|']
    for name, f in sorted(manifest.items()):
        m = meta.get(f, {'by': '?', 'lic': '?'})
        url = 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(f.replace(' ', '_'))
        cell = lambda s: s.replace('|', '/').replace('\n', ' ')[:120]
        lines.append(f'| {name}.jpg | [{cell(f)}]({url}) | {cell(m["by"])} | {cell(m["lic"])} |')
    open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


def contact(todo, per=40):
    """Numbered grids of all pictures to look through quickly."""
    tiles = [(n, os.path.join(OUT, n + '.jpg')) for n, *_ in todo if os.path.exists(os.path.join(OUT, n + '.jpg'))]
    for k in range(0, len(tiles), per):
        sheet = Image.new('RGB', (8 * 200, 5 * 230), (30, 30, 30)); d = ImageDraw.Draw(sheet)
        for i, (n, p) in enumerate(tiles[k:k + per]):
            im = Image.open(p); im.thumbnail((196, 200)); x, y = (i % 8) * 200, (i // 8) * 230
            sheet.paste(im, (x + 2, y + 2)); d.text((x + 3, y + 206), n[:32], fill=(255, 220, 120))
        sheet.save(os.path.join(CACHE, f'contact-{k // per + 1}.jpg'), quality=85)


if __name__ == '__main__':
    main()
