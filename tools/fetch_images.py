#!/usr/bin/env python3
"""Download every picture the site always shows (mode covers, cheat sheets, flags, learn-gallery cards) into
img/fixed/, so those pages don't have to wait for Wikimedia.

    python3 tools/fetch_images.py              # fetch what is missing, drop what is no longer used
    python3 tools/fetch_images.py --refresh    # also look up again which picture leads each Wikipedia article
    python3 tools/fetch_images.py --sheet      # also write contact sheets (tools/.cache/contact-*.jpg) to look through

What to fetch comes from data/*.json, data/world.js and the covers in js/app.js. It writes:
    img/fixed/*.webp          the pictures, scaled down
    img/fixed/sources.json    where each one comes from: Commons file, page, author, licence
    img/fixed/CREDITS.md      the same as a readable table
    data/local.js             the lookup table the site uses

Where an article's lead picture is wrong for its card (a map, a chart, the wrong decade), tools/fixed_picks.json names the
picture to use instead: {article: Commons file}, {"Category:…": Commons file} or, for a haircut, {"hair:name": Commons file}.

Pictures are looked up by their Commons file name or Wikipedia article. After you change a picture in the data, the site
loads the new one live until this script has run again, so it never shows an outdated copy. Files that are not on
Commons (non-free pictures hosted on Wikipedia itself) are never copied; those stay live too.
Needs Pillow and access to wikipedia.org and wikimedia.org.
"""
import hashlib, html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA, OUT = os.path.join(ROOT, 'data'), os.path.join(ROOT, 'img', 'fixed')
CACHE = os.path.join(ROOT, 'tools', '.cache')
MANIFEST = os.path.join(OUT, 'sources.json')
WP, COMMONS = 'https://en.wikipedia.org/w/api.php', 'https://commons.wikimedia.org/w/api.php'
UA = {'User-Agent': 'TimeTrainer/1.0 (https://github.com/endodod/timetrainer) python-urllib'}  # Wikimedia answers faster when it knows which project asks
FETCH_W = 960              # a thumbnail width Wikimedia keeps ready
MAX_W, MAX_H = 640, 900    # size of the local copies
PICKS = json.load(open(os.path.join(ROOT, 'tools', 'fixed_picks.json'), encoding='utf-8'))
# The same filters as js/wiki.js, so the local picture is the one the site would pick.
LOGO_LEAD = re.compile(r'\.svg$|logo|wordmark|icon|coat.of.arms|flag.of|seal.of|map', re.I)
SKIP = re.compile(r'flag|map|coat.of.arms|wappen|logo|icon|symbol|commons-|wiki|edit-|question|portal|padlock|ambox|crystal|nuvola|loudspeaker|locat|emblem|signature|disambig|text-x|stub|blank|arrow', re.I)


def norm(name):
    """Commons file name without 'File:', with spaces: 'File:a_b.jpg' -> 'A b.jpg'."""
    n = re.sub(r'^(File|Image):', '', name).replace('_', ' ').strip()
    return n[:1].upper() + n[1:]


def get(url, tries=60):
    """Wikimedia often answers 429 from shared addresses: wait as long as it asks, then try again."""
    delay = 4
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or i == tries - 1: raise
            wait = e.headers.get('retry-after') or ''
            if wait.isdigit() and int(wait) > 60: raise  # an original over its limit: the caller tries a thumbnail, or the next run gets it
            time.sleep(min(int(wait) + 0.2 if wait.isdigit() else delay, 30))
            if e.code != 429 and i >= 5: raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if i >= 5: raise
            time.sleep(delay)
        delay = min(delay * 2, 60)


def api(base, **params):
    """One API query. Answers are kept in tools/.cache for a day, so an interrupted run picks up where it stopped."""
    q = urllib.parse.urlencode(dict(params, action='query', format='json', formatversion='2'))
    path = os.path.join(CACHE, 'api-' + hashlib.md5((base + q).encode()).hexdigest() + '.json')
    if '--refresh' not in sys.argv and os.path.exists(path) and time.time() - os.path.getmtime(path) < 86400:
        return json.load(open(path, encoding='utf-8'))
    d = json.loads(get(base + '?' + q))
    if 'error' in d: raise RuntimeError(f"{base}: {d['error']}")
    os.makedirs(CACHE, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f: json.dump(d.get('query', {}), f)
    time.sleep(0.5)
    return d.get('query', {})


def by_title(base, titles, **params):
    """{title: page} for any number of titles, following renames and redirects."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        q = api(base, titles='|'.join(chunk), redirects=1, **params)
        name = {t: t for t in chunk}
        for step in ('normalized', 'redirects'):
            for n in q.get(step, []):
                for k, v in name.items():
                    if v == n['from']: name[k] = n['to']
        pages = {p['title']: p for p in q.get('pages', [])}
        for t in chunk: out[t] = pages.get(name[t], {})
    return out


def blocked():
    """Reported pictures (data/blocked.json): never copied."""
    return {norm(x['file']) for x in json.load(open(os.path.join(DATA, 'blocked.json'), encoding='utf-8'))['items']}


# ---------------------------------------------------------------- what the site always shows
def wanted():
    """(files, cards): fixed Commons files, and cards that show an article's lead picture as (article, fallback category)."""
    load = lambda n: json.load(open(os.path.join(DATA, n + '.json'), encoding='utf-8'))
    files, cards = [], []

    def show(x):
        if x.get('file'): files.append(x['file'])
        elif x.get('w') or x.get('cat'): cards.append((x.get('w'), x.get('cat')))

    app = open(os.path.join(ROOT, 'js', 'app.js'), encoding='utf-8').read()
    urls = dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', re.search(r'const COVER_SRC = \{(.*?)\n  \};', app, re.S).group(1)))
    film = re.search(r'class="film">\$\{\[(.*?)\]', app).group(1)  # the strip of photos at the top of the home page
    for t in re.findall(r"cover: '([^']+)'", app) + re.findall(r"'([^']+)'", film):
        if t in urls:  # …/thumb/a/ab/NAME/500px-NAME or …/Special:FilePath/NAME?width=500
            m = re.search(r'/thumb/\w/\w\w/([^/]+)/|Special:FilePath/([^?]+)', urls[t])
            files.append(urllib.parse.unquote(m.group(1) or m.group(2)))
        else: cards.append((t, None))
    for s in load('timeline')['strands']:
        for e in s['eras']:
            for x in e.get('items') or [e]: show(x)
    for g in load('places')['groups']:
        for c in g['cities']:
            cards.append((c['w'], None))
            if c.get('old'): show(c['old'])
    for s in load('facts')['sections']:
        for x in s['items']:
            if x.get('pics'): files += [f for f, _ in x['pics'] if not f.startswith('@')]
            else: show(x)
    for s in load('sheets').values():
        for x in s['clues']['items'] + [x for e in s['eras'] for x in e.get('items', [])]: show(x)
    files += [c['flag'] for c in load('countries')['items']] + [x['file'] for x in load('flags')['items']]
    files += [f for x in load('otherflags')['items'] for f in (x.get('file'), x.get('crest')) if f]
    extra = re.search(r'TT_EXTRA\s*=\s*(\{.*?\})\s*;', open(os.path.join(DATA, 'world.js'), encoding='utf-8').read(), re.S)
    odd = dict(re.findall(r"'([^']+)': '([^']+)'", re.search(r'const EXTRA_FLAGS = \{(.*?)\};', app).group(1)))
    files += [odd.get(name, f'Flag of {name}.svg') for name in json.loads(extra.group(1))]
    for mode in ('cars', 'landmarks', 'people', 'events', 'tech', 'architecture'):
        for x in load(mode)['items']:
            cats = x.get('cats') or ([x['w']] if x.get('w') else [])
            cat = cats[0] if cats and mode in ('cars', 'events', 'tech') else None
            cards.append((None, cat) if x.get('nolead') else (x['w'], cat if mode == 'events' else None))
    for x in load('hair')['items']:
        if 'hair:' + x['n'] in PICKS: cards.append(('hair:' + x['n'], None))
        elif x.get('leads'): cards.append((x['leads'][-1][0], None))
    return sorted({norm(f) for f in files}), sorted(set(cards), key=str)


def find_leads(titles):
    """{article: Commons file of its lead picture}; for articles led by a logo, their first real photo."""
    out = {}
    for t, p in by_title(WP, titles, prop='pageimages', piprop='name', pilimit=50).items():
        f = p.get('pageimage')
        if f and LOGO_LEAD.search(f):
            pics = api(WP, titles=p['title'], prop='images', imlimit=500).get('pages', [{}])[0].get('images', [])
            f = next((i['title'] for i in sorted(pics, key=lambda i: i['title'].lower())
                      if re.search(r'\.(jpe?g|png)$', i['title'], re.I) and not SKIP.search(i['title']) and not LOGO_LEAD.search(i['title'])), None)
        if f: out[t] = norm(f)
    return out


def find_cat(cat, bad=()):
    """The first photo in a Commons category."""
    q = api(COMMONS, list='categorymembers', cmtitle='Category:' + cat, cmtype='file', cmlimit=50)
    return next((norm(m['title']) for m in q.get('categorymembers', []) if re.search(r'\.(jpe?g|png)$', m['title'], re.I) and norm(m['title']) not in bad), None)


# ---------------------------------------------------------------- download
def save(raw, path, flag):
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw)))
    icc = im.info.get('icc_profile') if im.mode == 'RGB' else None
    im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
    if im.mode == 'RGBA' and not flag:  # signs and drawings on a clear background: the site is dark, so put them on white
        bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.getchannel('A')); im = bg
    im.thumbnail((MAX_W, MAX_H), Image.LANCZOS)
    im.save(path, 'WEBP', quality=80, method=6, **({'icc_profile': icc} if icc else {}))


def text(em, key):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', (em.get(key) or {}).get('value') or ''))).strip()


def urls(ii):
    """Addresses to try for one file, best first. Originals (files narrower than FETCH_W) are strictly limited, thumbnails are not."""
    first = ii.get('thumburl') or ii['url']
    m = re.match(r'https://upload\.wikimedia\.org/wikipedia/commons/(\w/\w\w)/([^/?]+)', first)
    if not m or '/thumb/' in first: return [first]
    small = [f'https://thumb.wikimedia.org/wikipedia/commons/thumb/{m[1]}/{m[2]}/{w}px-{m[2]}' for w in (500, 330, 250) if w < ii.get('width', 0)][:1]
    return small + [first] if ii.get('width', 0) > 500 else [first] + small


def file_info(names):
    """{name: {urls, page, by, lic, licurl}} for the names that exist on Commons."""
    out = {}
    pages = by_title(COMMONS, ['File:' + n for n in names], prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=FETCH_W,
                     iiextmetadatafilter='Artist|Credit|LicenseShortName|LicenseUrl')
    for n in names:
        ii = (pages['File:' + n].get('imageinfo') or [None])[0]
        if not ii: continue
        em = ii.get('extmetadata') or {}
        out[n] = {'urls': urls(ii), 'page': ii['descriptionurl'], 'by': (text(em, 'Artist') or text(em, 'Credit') or 'unknown')[:200],
                  'lic': text(em, 'LicenseShortName') or 'see source page', 'licurl': text(em, 'LicenseUrl')}
    return out


def copy(item):
    """Download one picture and set its 'img'; returns the error, if any."""
    n, r = item
    stem = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(n)[0].lower()).strip('-')[:50]
    r['img'] = f"img/fixed/{stem}-{hashlib.md5(n.encode()).hexdigest()[:6]}.webp".replace('/-', '/')
    links = r.pop('urls'); error = None
    for i, u in enumerate(links):
        try:
            save(get(u, tries=25 if i == len(links) - 1 else 6), os.path.join(ROOT, r['img']), 'flag' in n.lower() and n.lower().endswith('.svg'))
            return None
        except Exception as e: error = e
        finally: time.sleep(0.3)
    return error


def dump(path, obj):
    with open(path, 'w', encoding='utf-8') as f: f.write(json.dumps(obj, ensure_ascii=False, indent=1, sort_keys=True) + '\n')


def write_tables(man):
    dump(MANIFEST, man)
    table = {'files': {n: r['img'] for n, r in man['files'].items()}, 'leads': man['leads'], 'cats': man['cats']}
    with open(os.path.join(DATA, 'local.js'), 'w', encoding='utf-8') as f:
        f.write('// Generated by tools/fetch_images.py: pictures with a copy in img/fixed/ (sources in img/fixed/sources.json).\n'
                'window.TT_LOCAL = ' + json.dumps(table, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + ';\n')
    cell = lambda s: re.sub(r'([|\[\]<>*_`])', r'\\\1', s)
    lines = ['# Picture credits', '', 'The pictures in this folder are scaled-down copies of files from Wikimedia Commons.',
             'Click a source file for the original, its author and its full licence.', '', '| Picture | Source file | Author | Licence |', '|---|---|---|---|']
    for n, r in sorted(man['files'].items()):
        lic = f"[{cell(r['lic'])}]({r['licurl']})" if r['licurl'].startswith('http') else cell(r['lic'])
        lines.append(f"| {os.path.basename(r['img'])} | [{cell(n)}]({r['page'].replace('(', '%28').replace(')', '%29')}) | {cell(r['by'])} | {lic} |")
    with open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8') as f: f.write('\n'.join(lines) + '\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    man = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else {'files': {}, 'leads': {}, 'cats': {}}
    files, cards = wanted(); bad = blocked()
    files = [f for f in files if f not in bad]
    known = {} if '--refresh' in sys.argv else man['leads']
    titles = sorted({w for w, _ in cards if w})
    leads = {t: norm(PICKS[t]) if t in PICKS else known[t] for t in titles if t in PICKS or t in known}
    leads.update(find_leads([t for t in titles if t not in leads]))
    leads = {t: f for t, f in leads.items() if f not in bad}
    cats, problems = {}, []
    for w, c in cards:
        if w in leads: continue
        f = PICKS.get(f'Category:{c}') or man['cats'].get(c)
        if (not f or f in bad) and c: f = find_cat(c, bad)
        if f: cats[c] = f
        else: problems.append(f'{w or c}: no lead picture')
    need = sorted(set(files) | set(leads.values()) | set(cats.values()))
    have = {n: r for n, r in man['files'].items() if n in need and os.path.exists(os.path.join(ROOT, r['img']))}
    todo = [n for n in need if n not in have]
    print(f'{len(need)} pictures, {len(todo)} to fetch', flush=True)
    # In batches, each written down when done, so an interrupted run keeps what it has.
    for i in range(0, len(todo), 50):
        info = file_info(todo[i:i + 50])
        problems += [f'{n}: not on Commons, stays live' for n in todo[i:i + 50] if n not in info]
        with ThreadPoolExecutor(3) as pool:
            for (n, r), err in zip(info.items(), pool.map(copy, info.items())):
                if err: problems.append(f'{n}: {err}')
                else: have[n] = r
        dump(MANIFEST, {'files': {**man['files'], **have}, 'leads': leads, 'cats': cats})
        print(f'  {min(i + 50, len(todo))}/{len(todo)}', flush=True)
    keep = lambda d: {k: f for k, f in d.items() if f in have}
    write_tables({'files': have, 'leads': keep(leads), 'cats': keep(cats)})
    used = {os.path.basename(r['img']) for r in have.values()}
    for fn in os.listdir(OUT):  # pictures no longer used
        if fn.endswith('.webp') and fn not in used: os.unlink(os.path.join(OUT, fn))
    if '--sheet' in sys.argv: contact(have)
    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in used)
    print(f'{len(have)} pictures in img/fixed ({size / 1e6:.1f} MB), {len(problems)} not copied')
    for p in problems: print('  ✗', p)


def contact(have, per=60):
    """Labelled grids of all pictures to look through quickly."""
    os.makedirs(CACHE, exist_ok=True)
    rows = sorted(have.items())
    for k in range(0, len(rows), per):
        sheet = Image.new('RGB', (10 * 160, 6 * 180), (30, 30, 30)); d = ImageDraw.Draw(sheet)
        for i, (n, r) in enumerate(rows[k:k + per]):
            im = Image.open(os.path.join(ROOT, r['img'])).convert('RGB'); im.thumbnail((156, 156)); x, y = (i % 10) * 160, (i // 10) * 180
            sheet.paste(im, (x + 2, y + 2)); d.text((x + 3, y + 162), n[:25].encode('latin-1', 'replace').decode('latin-1'), fill=(255, 220, 120))
        sheet.save(os.path.join(CACHE, f'contact-{k // per + 1}.jpg'), quality=85)


if __name__ == '__main__':
    main()
