/* TimeTrainer: picture-based drills for TimeGuessr. Vanilla JS, no build step. */
(function () {
  'use strict';
  const D = window.TT_DATA;
  const I = window.I18N, t = I.t, LANG = I.lang;
  // German clue texts: a data item keeps the German version of a field next to it (tell / tell_de), so every view can go on reading the plain field.
  if (LANG === 'de') {
    const CLUES = ['tell', 'feat', 'ex', 'vs', 'now', 'ftell', 'dtell', 'uniq'];
    Object.values(D).forEach(d => { if (d && d.about_de) d.about = d.about_de; });
    D.eras.decades.forEach(e => Object.assign(e, e.de));
    Object.values(D).forEach(d => [].concat((d && d.items) || [], (d && d.styles) || []).forEach(x => CLUES.forEach(k => { if (x[k + '_de']) x[k] = x[k + '_de']; })));
  }
  // Names in the page's language: countries, languages, places ("Rome, Italy"), items with a German name of their own (n_de), decades.
  const CN = I.countryName, LN = I.langName, PN = I.place, nm = x => LANG === 'de' && x.n_de ? x.n_de : x.n, decS = d => t('{d}s', { d });
  const app = document.getElementById('app');
  const NOW = new Date().getFullYear();
  const MIN_YEAR = 1900;
  // The play screen is sized to the window minus the sticky header, so it needs the header's real height.
  const topEl = document.querySelector('.top');
  const setTopH = () => document.documentElement.style.setProperty('--toph', topEl.offsetHeight + 'px');
  setTopH(); if (window.ResizeObserver) new ResizeObserver(setTopH).observe(topEl); else addEventListener('resize', setTopH);

  /* ------------------------------------------------------------ utils */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  };
  function hashStr(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
  function rngFrom(seed) { // mulberry32
    let a = hashStr(String(seed));
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  function shuffle(rng, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function weightedPick(rng, arr, weight) {
    const ws = arr.map(weight); const tot = ws.reduce((a, b) => a + b, 0);
    let r = rng() * tot; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; } return arr[arr.length - 1];
  }
  const decade = y => Math.floor(y / 10) * 10;
  function groupBy(arr, key) { const m = new Map(); arr.forEach(x => { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m]; }
  const range = (f, to) => to == null ? `${f}–${t('today')}` : (f === to ? `${f}` : `${f}–${to}`);
  // also: an optional second [from, to] range that also scores full (a leader with two separate terms).
  function yearScore(guess, f, t, also) {
    const off = (a, b) => { const hi = b == null ? NOW : b; return guess < a ? a - guess : guess > hi ? guess - hi : 0; };
    const d = also ? Math.min(off(f, t), off(also[0], also[1])) : off(f, t);
    return { pts: Math.round(1000 * Math.exp(-d / 7)), off: d };
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  }
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast(t('Copied to clipboard')); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(t('Copied')); }
  }
  function download(name, text, type = 'text/plain') {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csvCell = v => { const s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

  /* ------------------------------------------------------------ stats */
  const STATS = 'tt_stats_v1';
  function stats() { return store.get(STATS, { modes: {}, games: [] }); }
  function recordRound(mode, key, label, pts) {
    const s = stats(); const m = s.modes[mode] = s.modes[mode] || { rounds: 0, pts: 0, perfect: 0, miss: {}, labels: {} };
    m.rounds++; m.pts += pts; if (pts >= 900) m.perfect++;
    if (key) { // timeline rounds have no single item to retry
      m.labels[key] = label;
      if (pts < 500) m.miss[key] = (m.miss[key] || 0) + 1;
      else if (m.miss[key]) { m.miss[key] = Math.max(0, m.miss[key] - 1); if (!m.miss[key]) delete m.miss[key]; }
    }
    store.set(STATS, s);
  }
  function recordGame(g) { const s = stats(); s.games.unshift(g); s.games = s.games.slice(0, 50); store.set(STATS, s); }
  const NO_WEIGHT = () => 1; // challenge links: same rounds for both players, so no personal weighting
  function missWeight(mode) { const m = (stats().modes[mode] || {}).miss || {}; return key => 1 + 2 * (m[key] || 0); }

  /* ------------------------------------------------------------ media helpers */
  // Wikimedia thumbnail at a smaller standard width (330 / 500 / 960): galleries don't need full-size pictures.
  const thumb = (src, w) => String(src || '').replace(/\/(\d+)px-([^/]+)$/, (m, cur, rest) => +cur > w ? `/${w}px-${rest}` : m);
  function figure(img, alt) {
    if (!img) return `<div class="media empty">Image could not be loaded</div>`;
    // --img feeds the blurred backdrop that fills the letterbox around the picture.
    return `<figure class="media" style="--img:url(&quot;${esc(img.src)}&quot;)"><img src="${esc(img.src)}"${img.hi ? ` data-hi="${esc(img.hi)}"` : ''} alt="${esc(alt || 'quiz image')}" loading="eager" decoding="async" fetchpriority="high"></figure>`;
  }
  /* Zoom into a round's photo: mouse wheel or pinch to zoom, drag to move, double-click (or ⟲) to reset. */
  function zoomable(fig) {
    const im = fig && $('img', fig); if (!im) return;
    let z = 1, x = 0, y = 0; const pts = new Map(); let pinch = null, drag = null;
    const apply = () => { im.style.transform = z === 1 ? '' : `translate(${x}px, ${y}px) scale(${z})`; fig.classList.toggle('zoomed', z > 1); };
    const zoomAt = (nz, cx, cy) => {
      nz = Math.max(1, Math.min(8, nz));
      const r = fig.getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2;
      x = px - (px - x) * nz / z; y = py - (py - y) * nz / z; z = nz;
      if (z === 1) { x = 0; y = 0; }
      clampPan(); apply();
    };
    const clampPan = () => { const r = fig.getBoundingClientRect(), mx = r.width * (z - 1) / 2, my = r.height * (z - 1) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
    im.style.transformOrigin = 'center center'; im.draggable = false;
    fig.classList.add('zoomable');
    fig.insertAdjacentHTML('beforeend', `<div class="zoomctl"><button type="button" data-z="1.6" aria-label="Zoom in">+</button><button type="button" data-z="0.625" aria-label="Zoom out">−</button><button type="button" data-z="0" aria-label="Reset zoom">⟲</button></div>`);
    $$('.zoomctl button', fig).forEach(b => b.onclick = e => { e.stopPropagation(); const r = fig.getBoundingClientRect(), f = +b.dataset.z; zoomAt(f ? z * f : 1, r.left + r.width / 2, r.top + r.height / 2); });
    fig.addEventListener('wheel', e => { e.preventDefault(); zoomAt(z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)), e.clientX, e.clientY); }, { passive: false });
    fig.addEventListener('dblclick', e => zoomAt(z > 1 ? 1 : 2.5, e.clientX, e.clientY));
    fig.addEventListener('pointerdown', e => {
      if (e.target.closest('.zoomctl')) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]); fig.setPointerCapture(e.pointerId);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z }; drag = null; }
      else if (pts.size === 1) drag = { sx: e.clientX - x, sy: e.clientY - y };
    });
    fig.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomAt(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      else if (drag && z > 1) { x = e.clientX - drag.sx; y = e.clientY - drag.sy; clampPan(); apply(); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    fig.addEventListener('pointerup', up); fig.addEventListener('pointercancel', up);
  }
  // Archive photos show their small, fast thumbnail at once and swap to the sharper version (data-hi) once that has downloaded.
  document.addEventListener('load', e => {
    const im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.dataset.hi) return;
    const hi = im.dataset.hi; im.removeAttribute('data-hi');
    const pre = new Image();
    pre.onload = () => { if (im.isConnected && pre.naturalWidth > im.naturalWidth) im.src = hi; };
    pre.src = hi;
  }, true);

  /* ------------------------------------------------------------ map guessing (Leaflet) */
  const hasMap = () => !!window.L;
  const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
  // English labels everywhere (Esri street map) instead of each country's own language and script (OpenStreetMap).
  const TILES_EN = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
  const TILE_ATTR_EN = 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';
  function newMap(el, o = {}) {
    const map = L.map(el, Object.assign({ worldCopyJump: true, minZoom: 1, maxZoom: 17, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90 }, o));
    if (o.plain) return map; // brings its own picture (js/printmap.js)
    let en = store.get('tt_map_en', false), layer = null;
    const setTiles = () => {
      if (layer) map.removeLayer(layer);
      layer = (en ? L.tileLayer(TILES_EN, { maxZoom: 19, attribution: TILE_ATTR_EN }) : L.tileLayer(TILES, { maxZoom: 19, attribution: TILE_ATTR })).addTo(map);
      layer.bringToBack();
    };
    setTiles();
    const Tog = L.Control.extend({ options: { position: 'topright' }, onAdd() {
      const b = L.DomUtil.create('button', 'maplang'); b.type = 'button';
      const label = () => { b.textContent = en ? '🌐 EN' : '🌐 Local'; b.title = t(en ? 'Names in English. Click for local names' : 'Local names. Click for English names'); };
      label(); L.DomEvent.disableClickPropagation(b);
      b.onclick = () => { en = !en; store.set('tt_map_en', en); setTiles(); label(); };
      return b;
    } });
    new Tog().addTo(map);
    map.setView([28, 12], el.clientWidth < 520 ? 1 : 2);
    return map;
  }
  const pinIcon = cls => L.divIcon({ className: 'pin ' + cls, html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] });
  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // Full marks within r km (25 = same city), then ~620 at 500 km further, ~140 at 2,000 km further.
  const geoScore = (d, r = 25) => d <= r ? 1000 : Math.round(1000 * Math.exp(-(d - r) / 1000));
  /* Full rounds score like TimeGuessr: up to 5,000 for the year and 5,000 for the place. TimeGuessr doesn't
   * publish its formulas; these are the curves a fan project fitted to in-game results (rules since Oct 2026,
   * github.com/sjlarimer/TimeGuessr), so treat them as close, not exact. */
  const tgYear = off => Math.round(5000 / (1 + (off / 12) ** 2));
  const tgGeo = dkm => { const d = Math.max(dkm - 0.05, 0); return Math.round(5000 * Math.exp(-((d / 6000) ** 0.62) - (d / 3000) ** 1.5)); };
  const fmtKm = d => d < 1 ? t('under 1 km') : `${Math.round(d).toLocaleString(I.locale)} km`;
  // Leaflet finishes a running zoom animation a moment after it started, even on a map that is gone by then, and trips over it.
  function dropMap(g) { if (g && g.map) { try { g.map.remove(); } catch (e) { } g.map._animatingZoom = false; g.map = null; g.pinM = null; } }
  function credit(img) {
    if (img && !img.file && img.link) return `<a class="credit" href="${esc(img.link)}" target="_blank" rel="noopener">${esc(img.desc || 'Photo')} · ${esc(img.source || 'source')}</a>`;
    if (!img || !img.file) return '';
    return `<a class="credit" href="${esc(Wiki.fileUrl(img.file))}" target="_blank" rel="noopener">${esc(img.file.replace(/^File:/, ''))} · Wikimedia Commons</a>`;
  }
  const SIGN_STYLES = ['sign-street', 'sign-shop', 'sign-green', 'sign-plaque', 'sign-neon', 'sign-red'];
  function signs(texts, rng) {
    return `<div class="signs">${texts.map((t, i) => `<div class="sign ${SIGN_STYLES[Math.floor(rng() * SIGN_STYLES.length)]}" dir="auto">${esc(t)}</div>`).join('')}</div>`;
  }

  /* ------------------------------------------------------------ modes */
  const cars = D.cars.items;
  const langs = D.languages.items;
  const sampleOwners = {};
  langs.forEach(l => new Set(l.s.map(t => t.toLowerCase())).forEach(t => sampleOwners[t] = (sampleOwners[t] || 0) + 1));
  const plates = D.plates.items;
  // One language round: the language and 3 sign texts, preferring texts no other language uses ('Аптека' is Russian AND Ukrainian AND Bulgarian).
  function langPick(rng, s, weight, kp) {
    const pool = s.filter && s.filter !== 'all' ? langs.filter(l => l.g.includes(s.filter)) : langs;
    const l = weightedPick(rng, pool, x => weight(kp + x.id));
    const uniqueS = l.s.filter(t => !sampleOwners[t.toLowerCase()] || sampleOwners[t.toLowerCase()] === 1);
    return { l, texts: shuffle(rng, uniqueS.length >= 3 ? uniqueS : l.s).slice(0, 3) };
  }
  const langReveal = l => `<b>${esc(LN(l.n))}</b> · ${esc(t(l.script))}<br><span class="tell">${t('Unique:')} ${esc(l.uniq)}<br>${t('Giveaways:')} ${esc(l.words)}<br>${t('vs. others:')} ${esc(l.vs)}</span>`;
  /* ---------- typed language answers ---------- */
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const LANG_EXTRA = { 'es-ES': ['castilian', 'european spanish', 'spain spanish'], 'es-LA': ['latin american spanish', 'mexican spanish', 'latam spanish', 'south american spanish'],
    'pt-PT': ['european portuguese', 'portugal portuguese'], 'pt-BR': ['brazilian portuguese', 'brazilian'], no: ['bokmal', 'nynorsk'], bn: ['bangla'], si: ['sinhalese'],
    sl: ['slovene'], my: ['myanmar'], km: ['cambodian'], lo: ['laotian'], be: ['belarussian', 'byelorussian'], ms: ['malaysian', 'bahasa malaysia', 'bahasa melayu'],
    id: ['bahasa indonesia', 'bahasa'], tl: ['pilipino'], fa: ['iranian'], kk: ['kazak'] };
  const LANG_EXTRA_DE = { 'es-LA': ['mexikanisch'], 'pt-BR': ['brasilianisch'], be: ['weißrussisch'], fa: ['farsi'], lo: ['laotisch'], my: ['burmesisch'], km: ['kambodschanisch'], ms: ['malaysisch'] };
  const SCRIPT_WORDS = /^(cyrillic|latin|simplified|traditional|kyrillisch|lateinisch|vereinfacht|traditionell)$/i;
  // full: names that count as exactly right; base: the bare names shared by regional variants ('spanish'), worth 700.
  // On the German page the German names count as well as the English ones.
  const langNames = (() => {
    const bare = n => n.replace(/\s*\(.*\)$/, ''), names = l => [...new Set([l.n, LN(l.n)])];
    const shared = l => langs.filter(x => bare(x.n) === bare(l.n)).length > 1;
    const out = {};
    langs.forEach(l => {
      const full = [...(LANG_EXTRA[l.id] || []), ...(LANG === 'de' && LANG_EXTRA_DE[l.id] || [])];
      names(l).forEach(n => {
        const b = bare(n), par = (/\((.+)\)$/.exec(n) || [])[1];
        full.push(n, `${b} ${par || ''}`, par ? `${par} ${b}` : '');
        if (!shared(l)) { full.push(b); if (par && !SCRIPT_WORDS.test(par)) full.push(par); }
      });
      out[l.id] = { full: [...new Set(full.map(norm).filter(Boolean))], base: shared(l) ? names(l).map(n => norm(bare(n))) : [] };
    });
    return out;
  })();
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return d[b.length];
  }
  const close = (t, n) => t === n || (n.length >= 5 && lev(t, n) <= (n.length >= 8 ? 2 : 1));
  // Score a typed answer: 1000 right, 700 right language but not the variant, 250 same family, 0 otherwise.
  function judgeLang(typed, l) {
    const a = norm(typed); if (!a) return { pts: 0, msg: t('No answer') };
    const me = langNames[l.id], hit = (list, same) => list.some(n => same ? n === a : close(a, n));
    // Typos are forgiven, but a name that is spelled exactly like another language is that language ("Slowakisch" / "Slowenisch").
    const exact = !hit(me.full, true) && !hit(me.base, true) && langs.find(x => x !== l && (hit(langNames[x.id].full, true) || hit(langNames[x.id].base, true)));
    if (!exact && hit(me.full)) return { pts: 1000, msg: t('Correct!') };
    if (!exact && hit(me.base) || (l.id.startsWith('zh') && /^(mandarin|chinese|chinesisch)$/.test(a))) return { pts: 700, msg: t("Right language, but which variant? It's <b>{l}</b>", { l: esc(LN(l.n)) }) };
    const other = exact || langs.find(x => x !== l && (hit(langNames[x.id].full) || hit(langNames[x.id].base)));
    const said = other && esc(hit(langNames[other.id].full) ? LN(other.n) : LN(other.n).replace(/\s*\(.*\)$/, ''));
    if (other && other.g.some(g => l.g.includes(g))) return { pts: 250, msg: t('Close: {l} is in the same family', { l: said }) };
    return { pts: 0, msg: other ? t('Not {l}', { l: said }) : t('"{l}" isn\'t it', { l: esc(typed) }) };
  }
  const outfitArts = D.outfits.articles;
  const plateGroups = [...new Set(plates.map(p => p.g))];
  const marks = D.landmarks.items;
  const markRange = l => l.gone ? `${l.y}–${l.gone}` : `${l.y}+`;

  const mil = D.military.items;
  const PE = D.people, people = PE.items;
  // "Must know" focus: the faces and events that come up again and again.
  const MUST_PEOPLE = ['Joseph Stalin', 'Winston Churchill', 'John F. Kennedy', 'Adolf Hitler', 'Franklin D. Roosevelt', 'Mao Zedong', 'Mahatma Gandhi', 'Vladimir Lenin',
    'Elizabeth II', 'Benito Mussolini', 'Fidel Castro', 'Che Guevara', 'Martin Luther King Jr.', 'Mikhail Gorbachev', 'Richard Nixon', 'Ronald Reagan', 'Barack Obama',
    'Margaret Thatcher', 'Charles de Gaulle', 'Nelson Mandela', 'Elvis Presley', 'Marilyn Monroe', 'The Beatles', 'Charlie Chaplin', 'Vladimir Putin', 'Donald Trump'];
  const MUST_EVENTS = ['Titanic sets sail', 'Russian Revolution', 'Wall Street Crash', 'Hindenburg disaster', 'The Blitz', 'Attack on Pearl Harbor', 'D-Day landings',
    'Hiroshima and Nagasaki', 'Victory celebrations (V-E and V-J Day)', 'Coronation of Elizabeth II', 'Building the Berlin Wall', 'Kennedy assassination', 'March on Washington',
    'Apollo 11', 'Woodstock', 'Chernobyl disaster', 'Fall of the Berlin Wall', 'Tiananmen Square protests', 'September 11 attacks', 'Hurricane Katrina', 'COVID-19 lockdowns'];
  const isUSPresident = x => x.k === 'Leader' && x.place && x.place[0] === 'United States';
  /* ---------- public transport ---------- */
  const TR = D.transport, trans = TR.items;
  const KIND_EMOJI = { Tram: '🚋', Bus: '🚌', Trolleybus: '🚎', Metro: '🚇', Train: '🚆', Taxi: '🚕' };
  const plural = k => k + (/s$/.test(k) ? 'es' : 's');
  const transRange = x => x.t ? `${x.f}–${x.t}` : `${x.f}+`;
  const transPlaces = x => x.places.map(p => p[0]).join(', ');
  function transFor(filter) {
    if (!filter || filter === 'all') return trans;
    if (filter.startsWith('k:')) return trans.filter(x => x.k === filter.slice(2));
    if (filter.startsWith('g:')) return trans.filter(x => x.g === filter.slice(2));
    return trans;
  }
  // Pictures of one item: its Wikipedia lead photo first, then its Commons categories (and up to 3 subcategories each).
  const ITEM_BAD = /statue|monument|memorial|grave|tomb|signature|stamp|coin|banknote|medal|plaque|bust\b|mural|graffiti|painting|drawing|caricature|cartoon|poster|map\b|diagram|logo|flag|coat.of.arms|interior|museum/i;
  // A person's categories (and their subcategories) also hold protests against them and their seals.
  const PERSON_BAD = new RegExp(ITEM_BAD.source + "|\\bseals?\\b|protest|demonstrators|women[’']?s.march", 'i');
  // Commons categories to draw extra pictures from: the item's own list, else the category named like its article
  // (Commons mostly uses the same names: "Ford Model T", "Berlin Wall", "Commodore 64"…).
  // A person's years in power, with a second term when there was one ("2017–2021 and 2025–today").
  const personSpan = x => range(x.f, x.t >= NOW ? null : x.t) + (x.also ? `${t(' and ')}${range(x.also[0], x.also[1])}` : '');
  const catsOf = x => x.cats && x.cats.length ? x.cats : x.w ? [x.w] : [];
  async function itemPics(x, bad = HOUSE_BAD) {
    const [lead, ...cats] = await Promise.all([x.w && !x.nolead ? Wiki.lead(x.w) : null, ...catsOf(x).map(c => Wiki.category(c, { pages: 1, sub: 3 }))]);
    const seen = new Set(); const list = [].concat(...cats).filter(i => /\.(jpe?g|png)$/i.test(i.file) && !bad.test(i.file + ' ' + (i.desc || '')) && !seen.has(normFile(i.file)) && seen.add(normFile(i.file)));
    if (lead && !seen.has(normFile(lead.file))) list.unshift(lead);
    return list;
  }
  async function itemPic(rng, x, share, bad = HOUSE_BAD) {
    const other = rng() < share; // decided before any network call, so challenge links stay identical
    if (!other && x.w && !x.nolead) { const lead = await Wiki.lead(x.w); if (lead && !bad.test(lead.file)) { catsOf(x).forEach(c => Wiki.category(c, { pages: 1, sub: 3 })); return lead; } }
    const pics = await itemPics(x, bad);
    return pics.length ? (other && pics.length > 1 ? pick(rng, pics.slice(1)) : pics[0]) : null;
  }
  function transExplain(x, img) {
    return `<b>${KIND_EMOJI[x.k] || ''} ${esc(x.n)}</b> · ${esc(x.k)} · introduced ${x.f}${x.t ? `, in regular service until ${x.t}` : ', still running'}
      <br><span class="tell">${esc(x.tell)}</span>${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}
      <p class="sub">Runs in: ${esc(transPlaces(x))}. In a street photo it means ${x.f} or later${x.t ? ` (and usually before ${x.t + 1})` : ''}, and it points to these cities.</p>
      ${why(x.f, x.f, ['street', 'cars'], { closed: true, sum: t('When it was introduced:') })}`;
  }

  /* ---------- decade explanations ("Why this date?") ---------- */
  const eras = D.eras.decades;
  const eraOf = y => eras.find(e => e.d === decade(Math.max(1900, Math.min(y, eras[eras.length - 1].d)))) || eras[0];
  const EX = { photo: '📷 Photo', people: '🧍 People & clothes', street: '🛣️ Street', cars: '🚗 Cars', tech: '📱 Tech', build: '🏛️ Buildings', events: '📜 History' };
  /* A learning block for any dated picture: what this picture shows, what the decade looks like
   * in the fields that matter for this mode, and how the neighbouring decades differ. */
  function why(f, to, fields, o = {}) {
    const hi = to == null ? NOW : to, e = eraOf(Math.round((f + hi) / 2));
    const rows = fields.filter(k => e[k]).map(k => `<li><b>${t(EX[k])}:</b> ${esc(e[k])}</li>`).join('');
    // Neighbouring decades, compared on the round's own topic (its first field): clothes for outfits,
    // car shapes for cars, buildings for architecture, photo look for photo rounds…
    const main = fields[0];
    const nb = d => (eras.find(x => x.d === d) || {})[main] || '';
    const prev = nb(e.d - 10), next = e.d + 10 <= decade(NOW) ? nb(e.d + 10) : '';
    const vs = [prev && `<li><b>⬅ ${t('{d}s instead?', { d: e.d - 10 })}</b> ${esc(prev)}</li>`, next && `<li><b>➡ ${t('{d}s instead?', { d: e.d + 10 })}</b> ${esc(next)}</li>`].filter(Boolean).join('');
    return `<details class="why"${o.closed ? '' : ' open'}><summary>💡 ${o.sum ? esc(o.sum) : t('Why {y}?', { y: f === hi ? f : `${f}–${to == null ? t('today') : hi}` })} ${t('Learn the {d}s', { d: e.d })}</summary>
      ${o.pic ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(o.pic)}</p>` : ''}${o.lead || ''}
      ${rows ? `<ul class="whylist">${rows}</ul>` : ''}${vs ? `<p class="vshead">${t('Telling it apart from the neighbours')}</p><ul class="whylist vs">${vs}</ul>` : ''}</details>`;
  }
  const picDesc = img => img && img.desc && img.desc.length > 8 && !/^(own work|unknown|photo|image)\.?$/i.test(img.desc) ? img.desc : '';

  // "This picture (1986): description", or only the year when the archive has no description.
  const datedPic = img => { const d = picDesc(img); return !d && !img.year ? '' : `<p class="thispic"><b>${t('This picture:')}</b> ${esc([img.year, d].filter(Boolean).join(' · '))}</p>`; };

  /* ---------- per-year pictures from Commons (thousands of exactly dated images) ---------- */
  const DEC_FILTERS = [{ id: 'all', label: 'All decades' }].concat(eras.map(e => ({ id: 'd' + e.d, label: `Focus: ${e.d}s` })));
  // Era focus, as in Cars: a few broad periods instead of single decades.
  const ERAS = { pre45: [MIN_YEAR, 1944], '45-80': [1945, 1979], '80-00': [1980, 1999], post00: [2000, NOW] };
  const ERA_FILTERS = [{ id: 'all', label: 'All eras' }, { id: 'pre45', label: '1900–1945' }, { id: '45-80', label: '1945–1980' }, { id: '80-00', label: '1980–2000' }, { id: 'post00', label: '2000–today' }];
  function yearSpan(filter) {
    if (ERAS[filter]) { const [a, b] = ERAS[filter], t = Math.min(b, NOW - 1); return Array.from({ length: t - a + 1 }, (_, i) => a + i); }
    const d = filter && /^d\d{4}$/.test(filter) ? +filter.slice(1) : null;
    const f = d || MIN_YEAR, t = Math.min(d ? d + 9 : NOW, NOW - 1);
    return Array.from({ length: t - f + 1 }, (_, i) => f + i);
  }
  // Narrow the slider when training one decade, so you practise the exact year, not the decade.
  function sliderFor(filter) { if (ERAS[filter]) return { min: Math.max(MIN_YEAR, ERAS[filter][0] - 10), max: Math.min(NOW, ERAS[filter][1] + 10) }; const d = filter && /^d\d{4}$/.test(filter) ? +filter.slice(1) : null; return d ? { min: Math.max(MIN_YEAR, d - 10), max: Math.min(NOW, d + 19) } : {}; }
  const YEAR_CATS = {
    outfits: y => [`Fashion in ${y}`]
  };
  async function yearPicture(mode, rng, filter, weight) {
    const ys = yearSpan(filter);
    for (let i = 0; i < 4; i++) {
      const y = pick(rng, ys);
      for (const cat of shuffle(rng, YEAR_CATS[mode](y))) {
        const list = await Wiki.category(cat, { pages: 2, sub: 3 });
        if (list.length >= 3) return { img: weightedPick(rng, list, x => weight(mode + ':' + x.file)), y, cat };
      }
    }
    return null;
  }

  /* ---------- architecture ---------- */
  const A = D.architecture;
  const styles = A.styles, builds = A.items;
  const styleById = Object.fromEntries(styles.map(s => [s.id, s]));
  const styleRange = st => range(st.f, st.t > NOW ? null : st.t);
  function stylesFor(filter) {
    if (!filter || filter === 'all') return styles;
    if (filter.startsWith('s:')) return styles.filter(s => s.id === filter.slice(2));
    const e = A.eras.find(x => x.id === filter);
    return e ? styles.filter(s => s.f >= e.f && s.f < e.t) : styles;
  }
  async function styleImages(st) {
    const lists = await Promise.all(st.cats.map(c => Wiki.category(c, { pages: 1, sub: 3 })));
    const seen = new Set(); return [].concat(...lists).filter(x => !seen.has(x.file) && seen.add(x.file));
  }
  function styleBlock(st, open = true) {
    return `<details class="why"${open ? ' open' : ''}><summary>🏛️ ${esc(t(st.n))} · ${styleRange(st)}</summary>
      <ul class="whylist"><li><b>${t('Look for:')}</b> ${esc(st.feat)}</li><li><b>${t('Why it dates:')}</b> ${esc(st.ex)}</li><li><b>${t('Don\'t confuse:')}</b> ${esc(st.vs)}</li></ul></details>`;
  }
  const buildRange = b => b.yt ? `${b.y}–${b.yt}` : `${b.y}`;
  function buildExplain(b) {
    const st = styleById[b.s];
    return `<b>${esc(b.n)}</b>, ${esc(PN(b.city))} · ${t('built')} ${buildRange(b)} · ${esc(t(st.n))}<br><span class="tell">${esc(b.tell)}</span>
      <p class="sub">${t("A photo showing it can't be older than {y}.", { y: b.y })}${b.yt ? ' ' + t('This type was built {r}.', { r: buildRange(b) }) : ''}</p>${styleBlock(st)}`;
  }
  /* ---------- houses & streets ---------- */
  const H = D.houses;
  const houses = H.items;
  const houseRange = h => range(h.f, h.t >= NOW ? null : h.t);
  // Region filters (r:...) narrow the everyday buildings, era filters narrow both halves of the mode.
  function housesFor(filter) {
    if (!filter || filter === 'all' || filter.startsWith('s:')) return houses;
    if (filter.startsWith('r:')) return houses.filter(h => h.g === filter.slice(2));
    const e = A.eras.find(x => x.id === filter);
    return e ? houses.filter(h => h.f < e.t && Math.min(h.t, NOW) >= e.f) : houses;
  }
  const KIND_ICON = { House: '🏠', Apartments: '🏢', Street: '🛣️' };
  const HOUSE_BAD = /painting|gemälde|interior|kitchen|living.?room|bedroom|bathroom|floor.?plan|\bplan\b|diagram|drawing|sketch|elevation|furniture|chair|table|lamp|portrait|advert|catalog|cover|book|stamp/i;
  const idOf = img => img.link || img.file || img.src; // archive photos (PastVu, Fortepan…) have a link and no Commons file name
  const normFile = f => (f || '').replace(/^File:/, '').replace(/_/g, ' ');
  /* Checked pictures (data/checked.json): each one was looked at and confirmed to show its item and fit its mode.
   * Items that have some come up more often and only use those; everything else is still looked up live. */
  const checked = D.checked || {};
  const withChecked = (own, more) => { const seen = new Set(own.map(im => normFile(im.file) || im.src)); return own.concat(more.filter(im => !seen.has(normFile(im.file) || im.src))); };
  const checkedFor = (mode, id) => (checked[mode] || []).filter(x => x.id === id && !Wiki.blocked(x.img)).map(x => x.img);
  // While Wikipedia doesn't answer, practically only the items with a checked picture are asked.
  // A challenge link asks only those too: live lookups differ from one browser to the next, checked pictures don't.
  const inChallenge = () => !!(game && game.seed);
  const checkedBoost = (mode, id) => checkedFor(mode, id).length ? 4 : inChallenge() || Wiki.health.fails >= 2 ? 1e-6 : 1;
  /* Why this year and place: a description of each checked picture, [English, German], keyed like roundKey (data/why/<mode>.json).
   * Loaded when a game of the mode starts, as a script so that it also works from a local file. */
  const whyReq = {};
  const loadWhy = mode => whyReq[mode] || (whyReq[mode] = !(D.why || []).includes(mode) ? Promise.resolve({}) : new Promise(res => {
    const s = document.createElement('script'); s.src = `data/why/${mode}.js`;
    s.onload = () => res((window.TT_WHY || {})[mode] || {}); s.onerror = () => { delete whyReq[mode]; res({}); };
    document.head.append(s);
  }));
  // Some modes also play the checked pictures of another list.
  const WHY_ALSO = { architecture: ['houses'], era: ['round'], review: ['era', 'round'] };
  const loadWhyFor = mode => Promise.all([mode, ...(WHY_ALSO[mode] || [])].map(loadWhy));
  async function showWhy(q, mode, el) {
    const notes = Object.assign({}, ...await loadWhyFor(mode)), imgs = q.imgs || [q.img];
    const texts = imgs.map(im => im && notes[im.link || im.file || im.src]).filter(Boolean);
    if (texts.length && el.isConnected) el.innerHTML = `<p class="thispic whypic"><b>${t('How to tell:')}</b> ${texts.map(x => esc(x[I.lang === 'de' ? 1 : 0])).join('<br>')}</p>`;
  }
  const whyMode = (q, g) => (q.photo && q.photo.m) || q.sub || g.id;
  const checkedOr = (rng, mode, id, live) => { const list = checkedFor(mode, id); return list.length ? pick(rng, list) : live(); };
  // Modes without items (Era mix, Outfits): a checked picture for most rounds, when one matches the focus.
  function checkedRound(rng, mode, ok) {
    const list = (checked[mode] || []).filter(x => ok(x) && !Wiki.blocked(x.img));
    return list.length && (inChallenge() || rng() < 0.7 || Wiki.health.fails >= 2) ? pick(rng, list) : null;
  }
  // Era mix plays from its own checked pictures and those of the Full round: n pictures of one year, null when no year in the focus has that many.
  function checkedEra(rng, n, ys, weight) {
    const list = [...(checked.era || []), ...(checked.round || [])].filter(x => x.y >= ys[0] && x.y <= ys[ys.length - 1] && !Wiki.blocked(x.img));
    const years = groupBy(list, x => x.y).filter(([, l]) => l.length >= n);
    if (!years.length) return null;
    const [y, l] = weightedPick(rng, years, ([yy]) => weight('era:' + yy));
    return { y, imgs: shuffle(rng, l).slice(0, n).map(x => x.img) };
  }
  // Pictures of one everyday building type: its Wikipedia article plus its Commons categories (and a few of their subcategories).
  async function housePics(h) {
    const [lead, gal, ...cats] = await Promise.all([h.nolead || !h.w ? null : Wiki.lead(h.w), h.w ? Wiki.gallery(h.w) : [],
      ...(h.cats || []).map(c => Wiki.category(c, { pages: 1, sub: 2 }))]);
    const seen = new Set();
    const list = gal.concat(...cats).filter(x => /\.(jpe?g|png)$/i.test(x.file) && !HOUSE_BAD.test(x.file + ' ' + (x.desc || ''))
      && !seen.has(normFile(x.file)) && seen.add(normFile(x.file)));
    if (lead && /\.(jpe?g|png)$/i.test(lead.file) && !seen.has(normFile(lead.file))) list.unshift(lead);
    return list;
  }
  function houseBlock(h, open = true) {
    return `<details class="why"${open ? ' open' : ''}><summary>${KIND_ICON[h.k] || '🏠'} ${esc(nm(h))} · ${houseRange(h)}</summary>
      <ul class="whylist"><li><b>${t('Look for:')}</b> ${esc(h.feat)}</li><li><b>${t('Why it dates:')}</b> ${esc(h.ex)}</li><li><b>${t('Don\'t confuse:')}</b> ${esc(h.vs)}</li></ul></details>`;
  }
  function houseExplain(h, img) {
    const mid = Math.round((h.f + Math.min(h.t, NOW)) / 2);
    return `<b>${esc(nm(h))}</b> · ${esc(t(h.g))} · ${t('mainly built')} ${houseRange(h)}${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}
      ${houseBlock(h)}<p class="sub">${t('In a street photo these buildings mean {y} or later; they stand for a century, so check cars and people for the real year.', { y: h.f })}</p>
      ${why(mid, mid, ['build', 'street', 'cars'], { closed: true, sum: t('Peak of this building type:') })}`;
  }
  const carRow = y => D.cars.sheet.find(r => r[0].startsWith(decade(Math.max(y, 1900)) + 's') || (y < 1920 && r[0].startsWith('1900s'))) || null;

  async function outfitPool(arts = outfitArts) {
    const lists = await Promise.all(arts.map(a => Wiki.gallery(a.w)));
    const pool = [];
    lists.forEach((list, i) => {
      const a = arts[i];
      list.forEach(img => {
        const exact = img.year && img.year >= a.f && img.year <= a.t;
        pool.push({ img, f: exact ? img.year : a.f, t: exact ? img.year : a.t, art: a });
      });
    });
    return pool;
  }
  const outfitRow = y => D.outfits.sheet.find(r => r[0] === decade(y) + 's') || [];
  // What the decade's clothes and cars look like. The German text is that of the cheat sheets' tables (data/sheets.json).
  const cellList = rows => rows.length ? `<ul class="whylist">${rows.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join('')}</ul>` : '';
  const sheetCells = (S, y) => { const e = S.eras.find(x => x.d === decade(Math.max(y, 1900))); return e ? Object.keys(S.table).map(k => [I.pick(S.table[k]), I.pick(e.short[k])]) : []; };
  const outfitLead = y => { const row = outfitRow(y); return cellList(LANG === 'de' ? sheetCells(D.sheets.clothes, y) : row.length ? [['👗 Women', row[1]], ['🎩 Men', row[2]], ['⚡ Quick tell', row[3]]] : []); };
  const carLead = y => {
    if (LANG === 'de') return cellList(sheetCells(D.sheets.cars, y));
    const row = carRow(y); return row ? `<p class="thispic"><b>${esc(row[0])} car shapes:</b> ${esc(row[1])} <small>(e.g. ${esc(row[2])})</small></p>` : '';
  };

  // Events (data/events.json): famous, much-photographed moments. Only pictures whose own date falls in the
  // event's years (or the year after, for aftermath photos) are used, so memorials, anniversaries and
  // museum shots never teach the wrong year. The article's lead picture is usually a photo from the day.
  const EV = D.events, events = EV.items;
  const evSpan = x => x.f === x.t ? `${x.f}` : `${x.f}–${x.t}`;
  const evWhere = x => (x.places || [x.place]).map(pl => PN(pl[0])).join(t(' or '));
  const EVENT_BAD = /statue|monument|memorial|denkmal|gedenk|grave|tomb|cemetery|signature|stamp|coin|banknote|medal|plaque|mural|graffiti\b(?!.*wall)|painting|drawing|caricature|cartoon|map\b|diagram|logo|coat.of.arms|museum|exhibition|anniversary|reenact|re-enact|commemorat|replica|model\b/i;
  async function eventPics(x) {
    const [lead, ...lists] = await Promise.all([Wiki.lead(x.w), ...x.cats.map(c => Wiki.category(c, { pages: 2, sub: 4 }))]);
    const seen = new Set();
    const list = [].concat(...lists).filter(i => /\.(jpe?g|png)$/i.test(i.file) && !EVENT_BAD.test(i.file + ' ' + (i.desc || '')) &&
      i.year != null && i.year >= x.f && i.year <= x.t + 1 && !seen.has(normFile(i.file)) && seen.add(normFile(i.file)));
    if (lead && /\.(jpe?g|png)$/i.test(lead.file) && !EVENT_BAD.test(lead.file) && !seen.has(normFile(lead.file))) list.unshift(Object.assign({ year: null }, lead));
    return list;
  }
  function eventReveal(x, img) {
    const y = img && img.year ? img.year : x.f;
    return `<b>${esc(nm(x))}</b> · ${evSpan(x)} · ${esc(evWhere(x))} · ${esc(t(x.k))}<br><span class="tell">${esc(x.tell)}</span>
      ${img ? datedPic(img) : ''}
      <p class="sub">${t('Recognise the event and you have the year and the city in one go. Crowds, uniforms, cars and banners around it confirm the date.')}</p>
      ${why(y, y, ['events', 'photo'], { closed: true, sum: t('The world in {y}:', { y }) })}`;
  }
  // Tech & gadgets
  const TE = D.tech, techs = TE.items;
  // Haircuts: many Commons photos of retro styles (victory rolls, pompadours, beehives) are recent shots of
  // vintage fans, which would teach the wrong decade. So only photos whose own date falls in (or near) the
  // style's era count, plus checked period photos: lead pictures of the style's article or of famous wearers (x.leads).
  const HA = D.hair, hairs = HA.items;
  const hairSpan = x => range(x.f, x.t) + (x.also ? `${t(' and again ')}${range(x.also[0], x.also[1])}` : '');
  const inEra = (x, y) => y != null && ((y >= x.f - 3 && y <= (x.t == null ? NOW : x.t) + 3) || (!!x.also && y >= x.also[0] - 3 && y <= (x.also[1] == null ? NOW : x.also[1]) + 3));
  async function hairPics(x) {
    const lists = await Promise.all((x.cats || []).map(c => Wiki.category(c, { pages: 2, sub: 4 })));
    const seen = new Set();
    const list = [].concat(...lists).filter(i => /\.(jpe?g|png)$/i.test(i.file) && !ITEM_BAD.test(i.file + ' ' + (i.desc || '')) && inEra(x, i.year) && !seen.has(normFile(i.file)) && seen.add(normFile(i.file)));
    const leads = await Promise.all((x.leads || []).map(([w]) => Wiki.lead(w)));
    leads.forEach((l, i) => { if (l && !seen.has(normFile(l.file))) { seen.add(normFile(l.file)); list.unshift(Object.assign({}, l, { year: x.leads[i][1] || null })); } });
    return list;
  }
  // An article's lead image, unless it is a logo, wordmark or flag (it would give the answer away): then a photo from the article.
  const NOT_PHOTO = /\.svg|logo|wordmark|flag[ _]of|coat[ _]of[ _]arms|emblem|icon|map[ _]|diagram|manual|advert|screenshot|schematic|circuit|patent|drawing/i;
  const BUILD_BAD = /interior|plan\b|floor.?plan|drawing|sketch|diagram|elevation|section|model|detail|plaque|sign\b|map\b/i;
  // share 0 for gadgets: a phone's or camera's Commons category mostly holds photos taken WITH it (butterflies, town halls).
  async function photoOf(rng, x, share) {
    const img = await itemPic(rng, x, share, NOT_PHOTO);
    if (img && !NOT_PHOTO.test(img.file + ' ' + img.src)) return img;
    const pics = (await Wiki.gallery(x.w)).filter(i => /\.(jpe?g|png)$/i.test(i.file) && !NOT_PHOTO.test(i.file));
    return pics.length ? pick(rng, pics) : img;
  }
  // Domain endings & flags (data/countries.json, data/flags.json)
  const CO = D.countries, countries = CO.items, oldFlags = D.flags.items;
  // The Flags mode has every country; the ones marked "nodom" are left out of the Domain endings mode and its cheat sheet.
  const domainCountries = countries.filter(x => !x.nodom);
  // A plate's country on the map (capital and "anywhere in the country" radius from data/countries.json).
  const PLATE_ALIAS = { 'Czech Republic': 'Czechia' };
  // Traffic: road signs, markings and lights by country (data/traffic.json); flags, maps and logos in the articles are skipped.
  const traffic = (D.traffic || { items: [] }).items.map(x => Object.assign({ co: countries.find(c => c.c === x.c) || null }, x));
  const TRAFFIC_BAD = /Flag_of|Flag of|Coat_of_arms|Coat of arms|map|Map|locator|Locator|Commons-logo|Question_book|Symbol_|Wiki|Ambox|Edit-clear|Emblem/;
  const trafficCat = x => ({ 'South Africa': 'Road signs in South Africa', Switzerland: 'Road signs in Switzerland' })[x.c] || x.w;
  const plateCountry = p => countries.find(x => x.c === (PLATE_ALIAS[p.c] || p.c)) || null;
  // Flags come from img/fixed/, or else as PNG renders of the Commons SVG files: no API call needed.
  const flagImg = (file, w = 640) => Wiki.localFile(file) || ({ src: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${w}`, file: 'File:' + file });
  const flagMedia = img => `<figure class="media flagmedia"><img src="${esc(img.src)}" alt="a flag" loading="eager" decoding="async"></figure>`;
  const BUSINESSES = ['Hotel Central', 'Pizzeria Roma', 'Studio Nova', 'Auto Service', 'City Dental', 'Bike Rental', 'Sushi Bar', 'Garden Café', 'Fit Gym', 'Photo Lab', 'Pet Shop', 'Tattoo Studio', 'Music Store', 'Book Corner', 'Kebab House', 'Flower Shop', 'Bakery 24', 'Taxi Express', 'Sun Travel', 'Smile Clinic', 'Green Market', 'Blue Hostel', 'Golden Wok', 'Moto Parts'];
  const SIGN_KINDS = ['shop', 'van', 'poster', 'banner'];
  const slug = s => s.toLowerCase().replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function domainSign(rng, tld) {
    const name = pick(rng, BUSINESSES), kind = pick(rng, SIGN_KINDS);
    const host = (rng() < 0.6 ? 'www.' : '') + (rng() < 0.5 ? slug(name) : slug(name).replace(/-/g, '')) + tld;
    return `<div class="media domcard dom-${kind}"><div class="dsign"><b>${esc(name)}</b><span class="url">${esc(host)}</span></div></div>`;
  }
  const tldList = x => x.tld.map(d => `<code>${esc(d)}</code>`).join(' ');
  const countryReveal = x => `<b>${esc(CN(x.c))}</b> · ${tldList(x)}<br>${x.dtell ? `<span class="tell">${esc(x.dtell)}</span><br>` : ''}<span class="sub">${t('Flag')}: ${esc(x.ftell || '')}</span>`;
  const flagReveal = x => `<b>${esc(CN(x.c))}</b><br><span class="tell">${esc(x.ftell || '')}</span>${x.tld.length ? `<p class="sub">${t('Domain ending')}: ${tldList(x)}</p>` : ''}`;
  const oldFlagReveal = x => `<b>${esc(nm(x))}</b> · ${t('flag in use')} ${x.f}–${x.t}<br><span class="tell">${esc(x.tell)}</span>
    <p class="sub">${t('In a photo this flag means {r}.', { r: x.f < MIN_YEAR ? t('{y} or earlier', { y: x.t }) : `${x.f}–${x.t}` })}</p>${why(Math.max(x.f, MIN_YEAR), x.t, ['events', 'photo'], { closed: true, sum: t('Its time:') })}`;
  // Three other countries for a 4-choice question: same region first, never one that shares the shown ending.
  function otherCountries(rng, x, list, ok = () => true) {
    let others = list.filter(o => o !== x && o.g === x.g && ok(o));
    if (others.length < 3) others = list.filter(o => o !== x && ok(o));
    return shuffle(rng, others).slice(0, 3);
  }
  // Era mix: everyday photos of one year from several free archives (Library of Congress, Europeana photo
  // archives, Commons fashion and "<year> in <country>" categories).
  const ERA_COUNTRIES = ['Germany', 'France', 'the United Kingdom', 'Italy', 'Japan', 'the Netherlands', 'Spain', 'Sweden', 'Poland', 'Brazil', 'India', 'Australia', 'Canada', 'Mexico', 'Turkey', 'China', 'Egypt', 'Argentina', 'the United States', 'the Soviet Union'];
  const ERA_BAD = /\bmap\b|maps|coat.of.arms|flag|logo|diagram|chart|stamp|coin|banknote|document|letter|newspaper|poster|painting|drawing|scan|signature|seal|sketch|\bplan\b|cover|\bpage\b|certificate|ticket|postcard|\.svg|\.tif/i;
  const eraOk = y => im => /\.(jpe?g|png)$/i.test(im.file) && !ERA_BAD.test(im.file + ' ' + (im.desc || '')) && (!im.year || im.year === y);
  /* Places of Full round photos (regions for the focus menu; tools/add_checked.py reads all three tables). Each place: Commons name, label, centre where
   * most photos are taken, km radius of "anywhere in the country" (used when the photo has no coordinates),
   * region, weight (how often TimeGuessr-like photo pools show it), years the name applies. */
  const ROUND_PLACES = [
    ['the United Kingdom', 'United Kingdom', 52.8, -1.6, 300, 'Europe', 2], ['Ireland', 'Ireland', 53.2, -7.6, 150, 'Europe', 1],
    ['France', 'France', 47.0, 2.4, 400, 'Europe', 2], ['Germany', 'Germany', 51.0, 9.8, 350, 'Europe', 2],
    ['the Netherlands', 'Netherlands', 52.2, 5.3, 100, 'Europe', 1], ['Belgium', 'Belgium', 50.7, 4.5, 90, 'Europe', 1],
    ['Switzerland', 'Switzerland', 46.9, 8.2, 120, 'Europe', 1], ['Austria', 'Austria', 47.6, 14.1, 180, 'Europe', 1],
    ['Italy', 'Italy', 42.8, 12.5, 450, 'Europe', 2], ['Spain', 'Spain', 40.3, -3.7, 400, 'Europe', 1], ['Portugal', 'Portugal', 39.6, -8.2, 200, 'Europe', 1],
    ['Denmark', 'Denmark', 55.9, 10.0, 120, 'Europe', 1], ['Norway', 'Norway', 60.5, 9.5, 350, 'Europe', 1], ['Sweden', 'Sweden', 59.5, 15.5, 400, 'Europe', 1],
    ['Finland', 'Finland', 61.5, 25.0, 300, 'Europe', 1], ['Poland', 'Poland', 52.0, 19.4, 280, 'Europe', 1],
    ['Czechoslovakia', 'Czechoslovakia', 49.4, 17.0, 320, 'Europe', 1, 1918, 1992], ['Czechia', 'Czechia', 49.8, 15.5, 180, 'Europe', 1, 1993],
    ['Estonia', 'Estonia', 58.7, 25.5, 130, 'Europe', 1], ['Latvia', 'Latvia', 56.9, 24.6, 150, 'Europe', 1], ['Lithuania', 'Lithuania', 55.3, 23.9, 150, 'Europe', 1],
    ['Hungary', 'Hungary', 47.2, 19.4, 170, 'Europe', 1], ['Romania', 'Romania', 45.9, 25.0, 300, 'Europe', 1], ['Bulgaria', 'Bulgaria', 42.7, 25.3, 220, 'Europe', 1],
    ['Yugoslavia', 'Yugoslavia', 44.0, 19.0, 400, 'Europe', 1, 1918, 1991], ['Greece', 'Greece', 38.8, 22.6, 300, 'Europe', 1],
    ['the Russian Empire', 'Russian Empire', 55.0, 37.0, 1000, 'Europe', 1, 1900, 1916], ['the Soviet Union', 'Soviet Union', 55.0, 40.0, 1300, 'Europe', 1, 1922, 1991],
    ['Russia', 'Russia', 56.0, 42.0, 1300, 'Europe', 1, 1992], ['Ukraine', 'Ukraine', 49.0, 31.3, 500, 'Europe', 1],
    ['the United States', 'United States', 38.5, -92.0, 1500, 'North America', 3], ['Canada', 'Canada', 46.5, -77.0, 1000, 'North America', 1],
    ['Mexico', 'Mexico', 21.0, -100.0, 600, 'Latin America', 1], ['Cuba', 'Cuba', 22.0, -79.5, 400, 'Latin America', 1],
    ['Brazil', 'Brazil', -20.0, -46.0, 1000, 'Latin America', 1], ['Argentina', 'Argentina', -34.0, -62.0, 700, 'Latin America', 1],
    ['Chile', 'Chile', -33.5, -70.7, 500, 'Latin America', 1], ['Peru', 'Peru', -10.0, -76.0, 500, 'Latin America', 1], ['Colombia', 'Colombia', 5.0, -74.5, 450, 'Latin America', 1],
    ['Japan', 'Japan', 35.5, 137.5, 600, 'Asia', 1], ['China', 'China', 32.0, 113.0, 1100, 'Asia', 1],
    ['Korea', 'Korea', 37.5, 127.5, 350, 'Asia', 1, 1900, 1947], ['South Korea', 'South Korea', 36.5, 127.8, 200, 'Asia', 1, 1948],
    ['India', 'India', 22.5, 79.0, 1100, 'Asia', 1], ['Indonesia', 'Indonesia', -6.5, 110.0, 900, 'Asia', 1], ['the Philippines', 'Philippines', 13.0, 122.0, 600, 'Asia', 1],
    ['Thailand', 'Thailand', 14.5, 101.0, 450, 'Asia', 1], ['Vietnam', 'Vietnam', 16.0, 106.5, 700, 'Asia', 1],
    ['Turkey', 'Turkey', 39.5, 32.0, 600, 'Middle East & Africa', 1], ['Israel', 'Israel', 31.8, 34.9, 120, 'Middle East & Africa', 1, 1948],
    ['Iran', 'Iran', 33.0, 53.0, 800, 'Middle East & Africa', 1], ['Egypt', 'Egypt', 29.5, 31.2, 500, 'Middle East & Africa', 1],
    ['Morocco', 'Morocco', 32.5, -6.5, 450, 'Middle East & Africa', 1], ['South Africa', 'South Africa', -28.5, 26.0, 800, 'Middle East & Africa', 1],
    ['Kenya', 'Kenya', -0.5, 37.0, 400, 'Middle East & Africa', 1], ['Nigeria', 'Nigeria', 8.5, 7.5, 500, 'Middle East & Africa', 1],
    ['Ethiopia', 'Ethiopia', 9.0, 39.0, 500, 'Middle East & Africa', 1],
    ['Australia', 'Australia', -31.0, 147.0, 1500, 'Oceania', 1], ['New Zealand', 'New Zealand', -40.0, 174.5, 500, 'Oceania', 1],
  ].map(([cat, n, lat, lon, r, g, w, from = MIN_YEAR, to = 9999]) => ({ cat, n, lat, lon, r, g, w, from, to }));
  const ROUND_REGIONS = [...new Set(ROUND_PLACES.map(x => x.g))];
  /* US photos from the Library of Congress carry their state and city: the pin is scored against the city
   * (big cities) or the state, not "anywhere in the United States". [lat, lon, km radius] */
  const US_CITIES = {
    'new york|new york (state)': [40.73, -73.99, 25], 'washington (d.c.)|district of columbia': [38.9, -77.03, 15], 'chicago|illinois': [41.85, -87.68, 25],
    'los angeles|california': [34.05, -118.25, 40], 'san francisco|california': [37.77, -122.42, 15], 'oakland|california': [37.8, -122.27, 15],
    'philadelphia|pennsylvania': [39.95, -75.16, 20], 'pittsburgh|pennsylvania': [40.44, -80.0, 20], 'boston|massachusetts': [42.36, -71.06, 20],
    'detroit|michigan': [42.33, -83.05, 25], 'baltimore|maryland': [39.29, -76.61, 15], 'new orleans|louisiana': [29.95, -90.07, 20],
    'cleveland|ohio': [41.5, -81.69, 20], 'cincinnati|ohio': [39.1, -84.51, 20], 'st. louis|missouri': [38.63, -90.2, 20], 'saint louis|missouri': [38.63, -90.2, 20],
    'seattle|washington (state)': [47.61, -122.33, 20], 'miami|florida': [25.77, -80.19, 25], 'atlanta|georgia': [33.75, -84.39, 25],
    'houston|texas': [29.76, -95.37, 30], 'dallas|texas': [32.78, -96.8, 30], 'honolulu|hawaii': [21.31, -157.86, 15], 'buffalo|new york (state)': [42.89, -78.88, 15],
    'minneapolis|minnesota': [44.98, -93.27, 20], 'milwaukee|wisconsin': [43.04, -87.91, 20], 'denver|colorado': [39.74, -104.99, 20],
    'kansas city|missouri': [39.1, -94.58, 20], 'richmond|virginia': [37.54, -77.44, 15], 'newark|new jersey': [40.74, -74.17, 12], 'savannah|georgia': [32.08, -81.09, 12],
  };
  const US_STATES = {
    alabama: [32.8, -86.8, 200], alaska: [61.4, -150.0, 700], arizona: [33.9, -111.9, 280], arkansas: [34.9, -92.4, 200], california: [36.4, -119.6, 420],
    colorado: [39.2, -105.4, 250], connecticut: [41.6, -72.7, 60], delaware: [39.2, -75.5, 50], 'district of columbia': [38.9, -77.03, 15], florida: [28.2, -81.9, 300],
    georgia: [33.0, -83.6, 220], hawaii: [21.1, -157.5, 250], idaho: [44.0, -115.5, 280], illinois: [41.0, -88.8, 230], indiana: [39.9, -86.3, 170],
    iowa: [42.0, -93.4, 200], kansas: [38.5, -97.5, 240], kentucky: [37.8, -85.3, 200], louisiana: [30.6, -91.6, 200], maine: [44.6, -69.6, 170],
    maryland: [39.2, -76.8, 100], massachusetts: [42.3, -71.5, 90], michigan: [43.0, -84.6, 280], minnesota: [45.6, -93.9, 280], mississippi: [32.6, -89.7, 190],
    missouri: [38.5, -92.3, 230], montana: [46.9, -110.4, 350], nebraska: [41.2, -97.8, 250], nevada: [38.5, -117.4, 300], 'new hampshire': [43.4, -71.5, 90],
    'new jersey': [40.4, -74.5, 90], 'new mexico': [34.8, -106.4, 280], 'new york (state)': [41.9, -74.9, 230], 'north carolina': [35.6, -79.4, 230], 'north dakota': [47.4, -99.8, 220],
    ohio: [40.3, -82.8, 180], oklahoma: [35.6, -97.3, 230], oregon: [44.5, -122.2, 270], pennsylvania: [40.6, -76.9, 200], 'rhode island': [41.7, -71.5, 30],
    'south carolina': [33.9, -80.9, 160], 'south dakota': [44.2, -99.7, 230], tennessee: [35.9, -86.4, 200], texas: [31.0, -97.5, 450], utah: [40.2, -111.8, 250],
    vermont: [44.2, -72.7, 90], virginia: [37.8, -77.9, 200], 'washington (state)': [47.4, -121.6, 250], 'west virginia': [38.6, -80.6, 140], wisconsin: [43.9, -89.4, 220], wyoming: [42.9, -107.5, 270],
  };
  const wikiDown = () => Wiki.health.fails >= 2;
  async function eraPics(rng, y, n) {
    const out = [], seen = new Set();
    const take = (list, k) => {
      for (const im of shuffle(rng, list)) {
        if (out.length >= n || k <= 0) return;
        const id = im.link || im.file; if (seen.has(id)) continue;
        seen.add(id); out.push(im); k--;
      }
    };
    const per = n === 1 ? 1 : 2; // a set of four mixes at least two archives
    for (const src of shuffle(rng, ['loc', 'loc', 'eu', 'eu', 'eu', 'fashion', 'country'])) {
      if (out.length >= n) break;
      const rr = [rng(), rng(), rng(), rng()];
      if (src === 'eu') {
        const im = await Sources.euPick(rr, y);
        if (im) take([im], 1);
        if (per > 1) { const im2 = await Sources.euPick([rr[3], rr[2], rr[1], rr[0]], y); if (im2) take([im2], 1); }
      } else if (src === 'loc') {
        const page = 1 + Math.floor(rng() * 8);
        let r = await Sources.locYear(y, page);
        if (!r.list.length && page > 1) r = await Sources.locYear(y, 1);
        take(r.list, per);
      } else if (src === 'fashion') { if (!wikiDown()) take((await Wiki.category(`Fashion in ${y}`, { pages: 2 })).filter(eraOk(y)), per); }
      else if (!wikiDown()) take((await Wiki.category(`${y} in ${pick(rng, ERA_COUNTRIES)}`, { pages: 1, sub: 3 })).filter(eraOk(y)), per);
    }
    return out;
  }
  // Full rounds only play checked photos (data/checked.json, grown with tools/round_pics.py). A focus shows up once it fills a game.
  const roundKey = img => 'round:' + idOf(img);
  const ROUND_FILTERS = DEC_FILTERS.concat(ROUND_REGIONS.map(g => ({ id: 'g:' + g, label: `Whole century: ${g} only` }))).filter(({ id }) => {
    const ys = yearSpan(id);
    return id === 'all' || (checked.round || []).filter(x => id.startsWith('g:') ? x.pl.g === id.slice(2) : x.y >= ys[0] && x.y <= ys[ys.length - 1]).length >= 5;
  });
  /* A Full round question for one photo. Also used to rebuild a photo from the missed-photos pile, so it
   * needs nothing but the year, the photo and its place. */
  function roundQ(y, img, pl, filter) {
    const exact = img.lat != null;
    const truth = exact ? { lat: img.lat, lon: img.lon, r: 0 } : { lat: pl.lat, lon: pl.lon, r: pl.r };
    const reveal = `<b>${y}</b> · ${esc(PN(pl.n))} <small>(${exact ? t('📍 where the photo was taken') : t('no exact spot on file: a pin within {n} km of the centre counts as spot on', { n: pl.r.toLocaleString(I.locale) })})</small>
      ${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}
      <p class="sub">${t('Scored like TimeGuessr: the year is worth 5,000 (about 4,500 at 4 years off, 2,500 at 12, 1,000 at 24) and the place 5,000 (about 4,600 at 100 km, 3,000 at 1,000 km, 1,750 at 2,000 km).')}</p>
      ${why(y, y, ['photo', 'people', 'street', 'cars', 'tech', 'build'])}`;
    return Object.assign({ key: roundKey(img), label: `${y} · ${PN(pl.n)}`, media: figure(img, 'a photo'), img, prompt: 'When and where was this photo taken?', kind: 'full',
      f: y, t: y, place: pl.n, lat: truth.lat, lon: truth.lon, r: truth.r, reveal,
      photo: { m: 'round', y, pl: { n: pl.n, lat: pl.lat, lon: pl.lon, r: pl.r, g: pl.g }, img } }, sliderFor(filter));
  }
  // An Era mix question: one picture, or four from the same year.
  function eraQ(y, imgs, filter) {
    const n = imgs.length;
    const media = n === 1 ? figure(imgs[0], 'a photo')
      : `<div class="media quad">${imgs.map((im, i) => `<button class="qcell" type="button" data-q="${i}" style="--img:url(&quot;${esc(im.src)}&quot;)" aria-label="Open picture ${i + 1}"><img src="${esc(im.src)}" alt="" decoding="async"></button>`).join('')}</div>`;
    const list = imgs.map(im => `<li>${esc(picDesc(im) || im.desc || 'Untitled photo')}${im.place ? ` <small>(${esc(im.place)})</small>` : ''} <small>· ${esc(im.source || 'Wikimedia Commons')}</small></li>`).join('');
    const reveal = `<b>${y}</b>${n > 1 ? ' · ' + t('all four pictures') : ''}<ul class="timeline">${list}</ul>${why(y, y, ['photo', 'people', 'street', 'cars', 'tech'])}`;
    return Object.assign({ key: 'era:' + y, label: `${y}`, media, img: imgs[0], imgs, prompt: n === 1 ? 'Which year is this photo from?' : 'All four photos are from the same year. Which year?', kind: 'year', f: y, t: y, reveal,
      photo: { m: 'era', y, imgs } }, sliderFor(filter));
  }

  /* ---------- missed photos ----------
   * Full round and Era mix photos you scored badly on go into a pile (in this browser) that the "Missed photos"
   * mode replays. A good answer takes a photo out of the pile; another miss makes it come back more often. */
  const REVIEW = 'tt_review_v1', REVIEW_MAX = 60;
  const MISS_BELOW = 600, CLEAR_FROM = 800; // points on the 1,000 scale (Full round: 6,000 and 8,000 of 10,000)
  const reviewList = () => store.get(REVIEW, []);
  const photoImgs = p => p.imgs || [p.img];
  const photoId = p => p.m + '|' + photoImgs(p).map(im => im.link || im.file || im.src).join('|');
  // Returns +1 when the photo went into the pile, -1 when it left it, 0 otherwise.
  function reviewTrack(q, pts1000, last) {
    if (!q.photo) return 0;
    const list = reviewList(), id = photoId(q.photo), i = list.findIndex(x => x.id === id);
    if (pts1000 >= CLEAR_FROM) { if (i < 0) return 0; list.splice(i, 1); store.set(REVIEW, list); return -1; }
    if (pts1000 >= MISS_BELOW) return 0;
    const e = i >= 0 ? list.splice(i, 1)[0] : Object.assign({ id, miss: 0, at: Date.now() }, q.photo);
    e.miss++; e.last = last;
    list.unshift(e); store.set(REVIEW, list.slice(0, REVIEW_MAX));
    return i >= 0 ? 0 : 1;
  }
  const lastTime = e => !e.last ? '' : `<p class="lasttime">${t('📌 Last time you said <b>{y}</b>', { y: e.last.year })}${e.last.year === e.y ? '' : t(' ({n} off)', { n: Math.abs(e.last.year - e.y) })}${e.last.km != null ? t(', {d} away', { d: fmtKm(e.last.km) }) : ''}${e.miss > 1 ? t(' · missed {n} times', { n: e.miss }) : ''}.</p>`;

  const MODES = {
    review: {
      icon: '📌', title: 'Missed photos', hue: 8, hidden: true, noLearn: true, personal: true,
      blurb: 'The Full round and Era mix photos you scored badly on. Get one right (or close) and it leaves the pile; miss it again and it comes back more often.',
      types: [{ id: 'round', label: 'Full round photos (year + place)' }, { id: 'era', label: 'Era mix photos (year only)' }], rounds: '0',
      maxFor: s => s.type === 'era' ? 1000 : 10000,
      count: s => reviewList().filter(x => x.m === s.type).length,
      async question(rng, s, weight) {
        const pool = reviewList().filter(x => x.m === s.type);
        if (!pool.length) return null;
        const e = weightedPick(rng, pool, x => weight('review:' + x.id) * (1 + x.miss));
        const q = e.m === 'round' ? roundQ(e.y, e.img, e.pl) : eraQ(e.y, e.imgs);
        return Object.assign(q, { key: 'review:' + e.id, reveal: lastTime(e) + q.reveal });
      }
    },
    round: {
      icon: '🌍', title: 'Full round', hue: 200, cover: 'Times Square', noLearn: true, max: 10000, rounds: '5', archives: true,
      blurb: 'The real thing: one everyday photo from anywhere in the world, 1900 to today. Every photo was checked first: it has clues for both the year and the place. Photos up to 2000 come mostly from PastVu (pastvu.com) and Fortepan (fortepan.hu), later ones from Wikimedia Commons. Guess the year AND drop a pin, scored like TimeGuessr (up to 5,000 + 5,000 per round).',
      types: [{ id: 'full', label: 'Year + place (TimeGuessr scoring)' }],
      filters: ROUND_FILTERS,
      async question(rng, s, weight) {
        const f = s.filter || 'all', region = f.startsWith('g:') ? f.slice(2) : null;
        const span = yearSpan(f), all = (checked.round || []).filter(x => !Wiki.blocked(x.img));
        let pool = all.filter(x => x.y >= span[0] && x.y <= span[span.length - 1] && (!region || x.pl.g === region));
        if (!pool.length) pool = all; // an old link to a focus that has no photos
        // Every decade comes up equally often, however many photos it has.
        const dec = y => Math.floor(y / 10), per = {};
        pool.forEach(x => { per[dec(x.y)] = (per[dec(x.y)] || 0) + 1; });
        const x = weightedPick(rng, pool, e => weight(roundKey(e.img)) / per[dec(e.y)]);
        return roundQ(x.y, x.img, x.pl, f);
      }
    },
    cars: {
      icon: '🚗', title: 'Cars', hue: 14, cover: 'Ford Model T', blurb: 'When did this model come out? In street scenes the newest car sets the earliest possible year.',
      types: [{ id: 'year', label: 'Launch year (slider)' }],
      filters: [{ id: 'all', label: 'All eras' }, { id: 'pre45', label: '1900–1945' }, { id: '45-80', label: '1945–1980' }, { id: '80-00', label: '1980–2000' }, { id: 'post00', label: '2000–today' }],
      async question(rng, s, weight) {
        const lim = { all: [0, 9999], pre45: [0, 1945], '45-80': [1945, 1980], '80-00': [1980, 2000], post00: [2000, 9999] }[s.filter || 'all'];
        const pool = cars.filter(c => c.f >= lim[0] && c.f < lim[1]);
        const c = weightedPick(rng, pool, x => weight('cars:' + x.w) * checkedBoost('cars', x.w));
        const img = await checkedOr(rng, 'cars', c.w, () => itemPic(rng, c, 0.7));
        if (!img) return null;
        const reveal = `<b>${esc(c.n)}</b> · ${t('built')} ${range(c.f, c.t)} · ${esc(c.r)}<br><span class="tell">${esc(c.tell)}</span>
          ${why(c.f, c.f, ['cars', 'street'], { lead: carLead(c.f) })}
          <p class="sub">${t('In a street photo this car means the picture is from {y} or later; cars stay on the road for decades.', { y: c.f })}</p>`;
        return { key: 'cars:' + c.w, label: c.n, media: figure(img, 'a car'), img, prompt: 'When was this model launched?', kind: 'year', f: c.f, t: c.f, reveal };
      }
    },
    outfits: {
      icon: '👗', title: 'Outfits', hue: 330, cover: '1920s in Western fashion', blurb: 'Guess the year from clothes, hair and photo style. Fashion images by decade.',
      types: [{ id: 'mix', label: 'Mixed: both picture sets' }, { id: 'year', label: 'Exact year (thousands of dated Commons pictures)' }, { id: 'articles', label: 'Classic set (Wikipedia fashion articles)' }],
      filters: ERA_FILTERS,
      async question(rng, s, weight) {
        let it = null, source = '';
        const type = !s.type || s.type === 'mix' ? (rng() < 0.7 ? 'year' : 'articles') : s.type;
        const ys = yearSpan(s.filter), ck = checkedRound(rng, 'outfits', x => x.t >= ys[0] && x.f <= ys[ys.length - 1]);
        if (ck) { it = ck; source = ck.source; }
        if (!it && type !== 'articles') {
          const r = await yearPicture('outfits', rng, s.filter, weight);
          if (r) { it = { img: r.img, f: r.y, t: r.y }; source = `Commons: ${r.cat}`; }
        }
        if (!it) {
          const pool = await (this._pool || (this._pool = outfitPool()));
          if (!pool.length) { this._pool = null; return null; }
          const span = yearSpan(s.filter), sub = pool.filter(x => x.t >= span[0] && x.f <= span[span.length - 1]);
          it = weightedPick(rng, sub.length ? sub : pool, x => weight('outfits:' + idOf(x.img)));
          source = it.art.w;
        }
        const reveal = `<b>${it.f === it.t ? it.f : range(it.f, it.t)}</b> <small>(${esc(t(source))})</small>
          ${why(it.f, it.t, ['people', 'photo'], { pic: picDesc(it.img), lead: outfitLead(Math.round((it.f + it.t) / 2)) })}`;
        return Object.assign({ key: 'outfits:' + idOf(it.img), label: `${range(it.f, it.t)} · ${it.img.file ? normFile(it.img.file).replace(/\.\w+$/, '') : it.img.desc || t(source)}`, media: figure(it.img, 'historic fashion'), img: it.img, prompt: 'Which year is this outfit from?', kind: 'year', f: it.f, t: it.t, reveal }, sliderFor(s.filter));
      }
    },
    languages: {
      icon: '🔤', title: 'Languages', hue: 205, cover: 'Street name sign', blurb: 'Read the signs and name the language: Spain vs Latin America, Portugal vs Brazil, Nordic, Cyrillic, Eastern Europe, Asia…',
      types: [{ id: 'mix', label: 'Mixed: choose & type' }, { id: 'lang', label: 'Which language? (4 choices)' }, { id: 'type', label: 'Type the language name (no choices)' }],
      filters: [{ id: 'all', label: 'All' }].concat(Object.entries(D.languages.groups).map(([id, label]) => ({ id, label }))),
      async question(rng, s, weight) {
        const type = !s.type || s.type === 'mix' ? (rng() < 0.6 ? 'lang' : 'type') : s.type;
        if (type === 'type') {
          const { l, texts } = langPick(rng, s, weight, 'lang:type:');
          return { key: 'lang:type:' + l.id, label: LN(l.n) + t(' (typed)'), media: signs(texts, rng), prompt: 'Which language is this? Type it', kind: 'text', lang: l, reveal: langReveal(l) };
        }
        const { l, texts } = langPick(rng, s, weight, 'lang:');
        const g = s.filter && s.filter !== 'all' ? s.filter : l.g[0];
        let others = shuffle(rng, langs.filter(x => x !== l && x.g.includes(g)));
        if (others.length < 3) others = others.concat(shuffle(rng, langs.filter(x => x !== l && !others.includes(x))));
        const opts = shuffle(rng, [l, ...others.slice(0, 3)]);
        return { key: 'lang:' + l.id, label: LN(l.n), media: signs(texts, rng), prompt: 'Which language is this?', kind: 'choice', options: opts.map(o => ({ id: o.id, label: LN(o.n) })), answer: l.id, reveal: langReveal(l) };
      }
    },
    plates: {
      icon: '🚘', title: 'License plates', hue: 48, cover: 'Vehicle registration plate', blurb: 'Which country is this plate from? Name it or pin it on the map. Current and historic plates from Wikipedia.',
      types: [{ id: 'mix', label: 'Mixed: choices & map' }, { id: 'country', label: 'Which country? (4 choices)' }, { id: 'where', label: 'Where is it from? (pin the country on the map)' }],
      filters: [{ id: 'all', label: 'All' }].concat(plateGroups.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const type = !s.type || s.type === 'mix' ? (rng() < 0.5 ? 'where' : 'country') : s.type;
        const kp = type === 'where' ? 'plates:map:' : 'plates:';
        const pool = (s.filter && s.filter !== 'all' ? plates.filter(p => p.g === s.filter) : plates).filter(p => type !== 'where' || plateCountry(p));
        const p = weightedPick(rng, pool, x => weight(kp + x.c) * checkedBoost('plates', x.c));
        const img = await checkedOr(rng, 'plates', p.c, async () => { const gal = await Wiki.gallery(p.w, { allowSvg: true }); return gal.length ? pick(rng, gal) : null; });
        if (!img) return null;
        let others = shuffle(rng, plates.filter(x => x !== p && x.g === p.g));
        const opts = shuffle(rng, [p, ...others.slice(0, 3)]);
        const reveal = `<b>${esc(CN(p.c))}</b>${img.year ? ` · ${t('image year')} ${img.year}` : ''}<br><span class="tell">${t('Now:')} ${esc(p.now)}<br>${esc(p.tell)}</span>${img.desc ? `<br><span class="desc">${esc(img.desc)}</span>` : ''}`;
        if (type === 'where') {
          const co = plateCountry(p);
          return { key: kp + p.c, label: CN(p.c) + t(' (where)'), media: figure(img, 'license plate'), img, prompt: 'Where is this plate from? Pin the country', kind: 'map', place: p.c, lat: co.cap[1], lon: co.cap[2], r: co.r, reveal };
        }
        return { key: 'plates:' + p.c, label: CN(p.c), media: figure(img, 'license plate'), img, prompt: 'Which country is this plate from?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: CN(o.c) })), answer: p.c, reveal };
      }
    },
    landmarks: {
      icon: '🏙️', title: 'Landmarks', hue: 188, cover: 'Golden Gate Bridge', blurb: 'Where in the world is it? Drop a pin on the map for towers, bridges and skylines, or date them: a landmark sets the earliest possible year.',
      types: [{ id: 'mix', label: 'Mixed: map & year' }, { id: 'where', label: 'Where is it? (pin it on the map)' }, { id: 'year', label: 'Year completed (slider)' }],
      filters: [{ id: 'all', label: 'All' }].concat(D.landmarks.regions.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const where = !s.type || s.type === 'mix' ? rng() < 0.6 : s.type === 'where';
        const pool = (s.filter && s.filter !== 'all' ? marks.filter(l => l.g === s.filter) : marks).filter(l => !where || l.lat != null);
        const kp = where ? 'landmarks:map:' : 'landmarks:';
        const l = weightedPick(rng, pool, x => weight(kp + x.w) * checkedBoost('landmarks', x.w));
        const img = await checkedOr(rng, 'landmarks', l.w, () => itemPic(rng, l, 0.7));
        if (!img) return null;
        if (where) {
          const reveal = `<b>${esc(l.n)}</b> · ${esc(PN(l.city))} <small>(${esc(t(l.g))})</small><br><span class="tell">${esc(l.tell)}</span>
            <p class="sub">${t(l.gone ? 'Completed {y}, destroyed {g}. Once you know the place, the landmark also dates the photo: {y} or later and before {g}.' : 'Completed {y}. Once you know the place, the landmark also dates the photo: {y} or later.', { y: l.y, g: l.gone })}</p>`;
          return { key: kp + l.w, label: l.n + t(' (where)'), media: figure(img, 'a landmark'), img, prompt: 'Where is this?', kind: 'map', lat: l.lat, lon: l.lon, place: `${l.n}, ${l.city}`, reveal };
        }
        const reveal = `<b>${esc(l.n)}</b>, ${esc(PN(l.city))} · ${t(l.gone ? 'completed {y}, destroyed {g}' : 'completed {y}', { y: l.y, g: l.gone })}<br><span class="tell">${esc(l.tell)}</span>
          <p class="sub">${t(l.gone ? 'In a photo it sets the floor: the picture is from {y} or later and from before {g}.' : 'In a photo it sets the floor: the picture is from {y} or later.', { y: l.y, g: l.gone })} ${t('Look out for cranes: a half-built tower dates the photo to the construction years.')}</p>
          ${why(l.y, l.y, ['build', 'events'], { closed: true })}`;
        return { key: 'landmarks:' + l.w, label: l.n, media: figure(img, 'a landmark'), img, prompt: 'When was this completed?', kind: 'year', f: l.y, t: l.y, reveal };
      }
    },
    architecture: {
      icon: '🏛️', title: 'Architecture', hue: 262, cover: 'Fagus Factory',
      blurb: 'Where in the world is it? Pin famous buildings on the map, and place the ordinary streets in the background of most rounds: terraces, tenements, panel blocks, shophouses, favelas, suburbs, tower estates…',
      types: [{ id: 'mix', label: 'Mixed: famous & everyday' }, { id: 'where', label: 'Famous buildings: where is it? (map pin)' },
        { id: 'everydayregion', label: 'Everyday homes & streets: which part of the world? (4 choices)' }],
      filters: [{ id: 'all', label: 'Everything' }].concat(A.eras.map(e => ({ id: e.id, label: e.label })))
        .concat(H.regions.map(g => ({ id: 'r:' + g, label: `Everyday: ${g}` })))
        .concat(styles.map(st => ({ id: 's:' + st.id, label: `Style: ${st.n}` }))),
      async question(rng, s, weight) {
        let type = s.type === 'where' || s.type === 'everydayregion' ? s.type : 'mix';
        if (type === 'mix') type = (s.filter || '').startsWith('s:') ? 'where' : (s.filter || '').startsWith('r:') ? 'everydayregion' : rng() < 0.5 ? 'everydayregion' : 'where';
        if (type === 'everydayregion') return this.everyday(rng, s.filter, weight);
        const sts = stylesFor((s.filter || '').startsWith('r:') ? 'all' : s.filter);
        const pool = builds.filter(b => sts.some(st => st.id === b.s));
        if (type === 'where') {
          const b = weightedPick(rng, pool.filter(x => x.lat != null), x => weight('architecture:map:' + x.w) * checkedBoost('architecture', x.w));
          const img = b && await checkedOr(rng, 'architecture', b.w, () => itemPic(rng, b, 0.6, BUILD_BAD));
          if (!img) return null;
          return { key: 'architecture:map:' + b.w, label: b.n + t(' (where)'), media: figure(img, 'a building'), img, prompt: 'Where is this building?', kind: 'map', lat: b.lat, lon: b.lon, place: `${b.n}, ${b.city}`, reveal: buildExplain(b) };
        }
        return null;
      },
      // Everyday homes, apartment blocks and streets (data/houses.json).
      async everyday(rng, filter, weight) {
        const pool = housesFor(filter);
        const h = weightedPick(rng, pool, x => weight('houses:' + x.id) * checkedBoost('houses', x.id));
        const img = await checkedOr(rng, 'houses', h.id, async () => { const pics = await housePics(h); return pics.length ? pick(rng, pics) : null; });
        if (!img) return null;
        const noun = { House: 'houses', Apartments: 'buildings', Street: 'streets' }[h.k] || 'buildings';
        const base = { key: 'houses:' + h.id, label: nm(h), media: figure(img, 'an everyday building'), img, reveal: houseExplain(h, img) };
        const opts = shuffle(rng, [h.g, ...shuffle(rng, H.regions.filter(g => g !== h.g)).slice(0, 3)]);
        return Object.assign(base, { key: 'houses:region:' + h.id, label: nm(h) + t(' (where)'), prompt: `Where are ${noun} like this?`, kind: 'choice', options: opts.map(g => ({ id: g, label: t(g) })), answer: h.g });
      }
    },
    people: {
      icon: '🧑‍💼', title: 'People', hue: 28, cover: 'Winston Churchill', coverY: '9%',
      blurb: 'Leaders, royals, revolutionaries and icons: a face on a poster or at a rally dates a photo to a few years and pins the country. Who is it, when were they in power, and where?',
      types: [{ id: 'mix', label: 'Mixed: who, when & where' }, { id: 'who', label: 'Who is this? (4 choices)' }, { id: 'when', label: 'When were they in power? (slider)' }, { id: 'where', label: 'Which country? (pin it on the map)' }],
      filters: [{ id: 'all', label: 'Everyone' }, { id: 'must', label: 'Must know (Stalin, Churchill, JFK…)' }, { id: 'us', label: 'US presidents' }].concat(PE.kinds.map(k => ({ id: 'k:' + k, label: { Revolutionary: 'Revolutionaries' }[k] || k + 's' }))),
      async question(rng, s, weight) {
        const type = !s.type || s.type === 'mix' ? pick(rng, ['who', 'when', 'when', 'where']) : s.type;
        const f = s.filter || 'all';
        const pool = f === 'must' ? people.filter(x => MUST_PEOPLE.includes(x.n)) : f === 'us' ? people.filter(isUSPresident)
          : f.startsWith('k:') ? people.filter(x => x.k === f.slice(2)) : f.startsWith('g:') ? people.filter(x => x.g === f.slice(2)) : people;
        const kp = 'people:' + type + ':';
        const x = weightedPick(rng, pool, y => weight(kp + y.w) * checkedBoost('people', y.w));
        const img = await checkedOr(rng, 'people', x.w, () => itemPic(rng, x, 0.55, PERSON_BAD));
        if (!img) return null;
        const span = personSpan(x);
        const where = (x.places || [x.place]).map(pl => PN(pl[0])).join(t(' or '));
        const reveal = `<b>${esc(x.n)}</b> · ${esc(where)} · ${esc(t(x.k))}, ${span}<br><span class="tell">${esc(x.tell)}</span>
          ${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}
          <p class="sub">${t('A photo of them in public, or their portrait on a wall, usually means {r} in {p}.', { r: esc(span), p: esc(where) })}</p>
          ${why(x.f, Math.min(x.t, NOW), ['people', 'events'], { closed: true, sum: t('Their time:') })}`;
        const base = { key: kp + x.w, label: x.n + (type === 'who' ? '' : t(` (${type})`)), media: figure(img, 'a person'), img, reveal };
        if (type === 'where') return Object.assign(base, { prompt: 'Which country did this person lead or come from?', kind: 'map', place: x.place[0], lat: x.place[1], lon: x.place[2], r: x.r, places: x.places });
        if (type === 'when') return Object.assign(base, { prompt: 'When was this person in power (or at their most famous)?', kind: 'year', f: x.f, t: Math.min(x.t, NOW), also: x.also });
        let others = people.filter(y => y !== x && Math.abs(y.f - x.f) <= 25);
        if (others.length < 3) others = people.filter(y => y !== x);
        const opts = shuffle(rng, [x, ...shuffle(rng, others).slice(0, 3)]);
        return Object.assign(base, { prompt: 'Who is this?', kind: 'choice', options: opts.map(o => ({ id: o.w, label: o.n })), answer: x.w });
      }
    },
    events: {
      icon: '📰', title: 'Events', hue: 230, cover: 'Hindenburg disaster',
      blurb: 'The Hindenburg, the fall of the Berlin Wall, Woodstock, Olympic Games, earthquakes, revolutions: photos taken on the day are common rounds. Recognise the event and you have the year and the place at once.',
      types: [{ id: 'mix', label: 'Mixed: when, where & which' }, { id: 'year', label: 'When was it? (slider)' }, { id: 'where', label: 'Where was it? (pin it on the map)' }, { id: 'which', label: 'Which event is this? (4 choices)' }],
      filters: [{ id: 'all', label: 'All events' }, { id: 'must', label: 'Must know (D-Day, Berlin Wall, 9/11…)' }].concat(EV.kinds.map(k => ({ id: 'k:' + k, label: k }))).concat(EV.regions.map(g => ({ id: 'g:' + g, label: g }))),
      async question(rng, s, weight) {
        const f = s.filter || 'all';
        const pool = f === 'must' ? events.filter(x => MUST_EVENTS.includes(x.n)) : f.startsWith('k:') ? events.filter(x => x.k === f.slice(2)) : f.startsWith('g:') ? events.filter(x => x.g === f.slice(2)) : events;
        const type = !s.type || s.type === 'mix' ? pick(rng, ['year', 'year', 'where', 'which']) : s.type;
        const kp = 'events:' + type + ':';
        const x = weightedPick(rng, pool, y => weight(kp + y.w) * checkedBoost('events', y.w));
        const which = rng(), others = shuffle(rng, events.filter(y => y !== x)); // drawn before any network call, so challenge links stay identical
        const ck = checkedFor('events', x.w), pics = ck.length ? ck : await eventPics(x);
        if (!pics.length) return null;
        const img = pics[Math.floor(which * pics.length)];
        const base = { key: kp + x.w, label: nm(x) + (type === 'which' ? '' : t(` (${type})`)), media: figure(img, 'an event'), img, reveal: eventReveal(x, img) };
        if (type === 'where') return Object.assign(base, { prompt: 'Where did this happen? Pin it on the map', kind: 'map', place: x.place[0], lat: x.place[1], lon: x.place[2], r: x.r, places: x.places });
        if (type === 'year') return Object.assign(base, { prompt: 'When was this?', kind: 'year', f: img.year && img.year >= x.f && img.year <= x.t ? img.year : x.f, t: img.year && img.year >= x.f && img.year <= x.t ? img.year : x.t });
        // Wrong answers from around the same time, so the picture has to be recognised, not just dated.
        const near = others.filter(y => Math.abs(y.f - x.f) <= 12);
        const opts = shuffle(rng, [x, ...(near.length >= 3 ? near : others).slice(0, 3)]);
        return Object.assign(base, { prompt: 'Which event is this?', kind: 'choice', options: opts.map(o => ({ id: o.w, label: nm(o) })), answer: x.w });
      }
    },
    tech: {
      icon: '📱', title: 'Tech & gadgets', hue: 172, cover: 'LaserDisc',
      blurb: 'Phones, cameras, TVs, computers and street tech: a gadget in a photo sets a hard "not before" date. When did it come out, and what is it?',
      types: [{ id: 'mix', label: 'Mixed: year & name' }, { id: 'year', label: 'When did it come out? (slider)' }, { id: 'name', label: 'What is it? (4 choices)' }],
      filters: [{ id: 'all', label: 'All gadgets' }].concat(TE.kinds.map(k => ({ id: 'k:' + k, label: k }))),
      async question(rng, s, weight) {
        const f = s.filter || 'all';
        const pool = f.startsWith('k:') ? techs.filter(x => x.k === f.slice(2)) : techs;
        const type = !s.type || s.type === 'mix' ? pick(rng, ['year', 'year', 'name']) : s.type;
        const kp = 'tech:' + type + ':';
        const x = weightedPick(rng, pool, y => weight(kp + y.n) * checkedBoost('tech', y.n));
        const img = await checkedOr(rng, 'tech', x.n, () => photoOf(rng, x, 0));
        if (!img) return null;
        const reveal = `<b>${esc(nm(x))}</b> · ${t('first on sale')} ${x.f} · ${esc(t(x.k))}<br><span class="tell">${esc(x.tell)}</span>
          ${why(x.f, x.f, ['tech', 'street'], { closed: true, sum: t('Its time:') })}`;
        const base = { key: kp + x.n, label: nm(x) + (type === 'year' ? t(' (year)') : ''), media: figure(img, 'a gadget'), img, reveal };
        if (type === 'year') return Object.assign(base, { prompt: 'When did this first come out?', kind: 'year', f: x.f, t: x.f });
        let others = techs.filter(y => y !== x && y.k === x.k);
        if (others.length < 3) others = techs.filter(y => y !== x);
        const opts = shuffle(rng, [x, ...shuffle(rng, others).slice(0, 3)]);
        return Object.assign(base, { prompt: 'What is this?', kind: 'choice', options: opts.map(o => ({ id: o.n, label: nm(o) })), answer: x.n });
      }
    },
    hair: {
      icon: '💇', title: 'Haircuts', hue: 330, cover: 'Beehive (hairstyle)',
      blurb: 'Bobs, victory rolls, beehives, mullets, frosted tips: hair dates people in a photo to within a few years. When was this haircut in fashion, and what is it called? Moustaches and beards too.',
      types: [{ id: 'mix', label: 'Mixed: year & name' }, { id: 'year', label: 'When was it in fashion? (slider)' }, { id: 'name', label: 'Name the haircut (4 choices)' }],
      filters: [{ id: 'all', label: 'All styles' }].concat(HA.kinds.map(k => ({ id: 'k:' + k, label: k }))),
      async question(rng, s, weight) {
        const f = s.filter || 'all';
        const pool = f.startsWith('k:') ? hairs.filter(x => x.k === f.slice(2)) : hairs;
        const type = !s.type || s.type === 'mix' ? pick(rng, ['year', 'year', 'name']) : s.type;
        const kp = 'hair:' + type + ':';
        const x = weightedPick(rng, pool, y => weight(kp + y.n) * checkedBoost('hair', y.n));
        const which = rng(); // drawn before any network call, so challenge links stay identical
        const ck = checkedFor('hair', x.n), pics = ck.length ? ck : await hairPics(x);
        if (!pics.length) return null;
        const img = pics[Math.floor(which * pics.length)];
        const reveal = `<b>${esc(nm(x))}</b> · ${t('in fashion')} ${hairSpan(x)} · ${esc(t(x.k))}<br><span class="tell">${esc(x.tell)}</span>
          ${datedPic(img)}
          <p class="sub">${t('People keep a haircut for years after it peaks, and older people keep the styles of their youth: date a photo by the newest hairstyle in it, on the youngest people.')}</p>
          ${why(x.f, x.t == null ? NOW : x.t, ['people', 'photo'], { closed: true, sum: t('Its time:') })}`;
        const base = { key: kp + x.n, label: nm(x) + (type === 'year' ? t(' (year)') : ''), media: figure(img, 'a hairstyle'), img, reveal };
        if (type === 'year') return Object.assign(base, { prompt: 'When was this haircut in fashion?', kind: 'year', f: x.f, t: x.t == null ? NOW : x.t, also: x.also });
        let others = hairs.filter(y => y !== x && y.k === x.k);
        if (others.length < 3) others = hairs.filter(y => y !== x);
        const opts = shuffle(rng, [x, ...shuffle(rng, others).slice(0, 3)]);
        return Object.assign(base, { prompt: 'What is this haircut called?', kind: 'choice', options: opts.map(o => ({ id: o.n, label: nm(o) })), answer: x.n });
      }
    },
    domains: {
      icon: '🌐', title: 'Domain endings', hue: 200,
      blurb: 'A web address on a shop sign, van or poster gives the country away: .de, .ch, .co.uk, .com.br, .co.jp… Which country, where is it, and what is its ending?',
      types: [{ id: 'mix', label: 'Mixed: country, map & ending' }, { id: 'which', label: 'Which country? (4 choices)' }, { id: 'where', label: 'Where is it? (pin the country on the map)' }, { id: 'tld', label: 'What is the ending? (country → 4 endings)' }],
      filters: [{ id: 'all', label: 'Whole world' }].concat(CO.regions.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const pool = s.filter && s.filter !== 'all' ? domainCountries.filter(x => x.g === s.filter) : domainCountries;
        const type = !s.type || s.type === 'mix' ? pick(rng, ['which', 'which', 'where', 'tld']) : s.type;
        const kp = 'domains:' + type + ':';
        const x = weightedPick(rng, pool, y => weight(kp + y.c));
        const reveal = countryReveal(x);
        if (type === 'tld') {
          const opts = shuffle(rng, [x, ...otherCountries(rng, x, domainCountries)]);
          return { key: kp + x.c, label: CN(x.c) + t(' (ending)'), media: `<div class="media yearcard"><span>${t('Website ending for')}</span><b class="name">${esc(CN(x.c))}</b></div>`,
            prompt: `What is the domain ending of <em>${esc(CN(x.c))}</em>?`, kind: 'choice', options: opts.map(o => ({ id: o.c, label: o.tld[0] })), answer: x.c, reveal };
        }
        const tld = rng() < 0.6 || x.tld.length === 1 ? x.tld[0] : pick(rng, x.tld.slice(1));
        const base = { key: kp + x.c, label: CN(x.c) + (type === 'where' ? t(' (where)') : ''), media: domainSign(rng, tld), reveal };
        if (type === 'where') return Object.assign(base, { prompt: 'Which country is this website from? Pin it on the map', kind: 'map', place: x.c, lat: x.cap[1], lon: x.cap[2], r: x.r });
        const opts = shuffle(rng, [x, ...otherCountries(rng, x, domainCountries, o => !o.tld.includes(tld))]);
        return Object.assign(base, { prompt: 'Which country does this web address point to?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: CN(o.c) })), answer: x.c });
      }
    },
    flags: {
      icon: '🏳️', title: 'Flags', hue: 340, cover: 'Flag of Brazil',
      blurb: 'Flags on buildings, cars and uniforms: whose is it, where is it, and for old flags (Soviet, DDR, 48-star USA, Franco\'s Spain, Zaire…) when was it flown?',
      types: [{ id: 'mix', label: 'Mixed: today\'s & old flags' }, { id: 'which', label: 'Whose flag is this? (4 choices)' }, { id: 'where', label: 'Where is it flown? (pin it on the map)' }, { id: 'old', label: 'Old flags: when was it in use? (time scale)' }, { id: 'oldwhich', label: 'Old flags: whose was it? (4 choices)' }],
      filters: [{ id: 'all', label: 'Whole world' }].concat(CO.regions.map(g => ({ id: g, label: `${g} (today's flags)` }))),
      async question(rng, s, weight) {
        const region = s.filter && s.filter !== 'all' ? s.filter : null;
        let type = !s.type || s.type === 'mix' ? pick(rng, ['which', 'which', 'where', 'old', 'oldwhich']) : s.type;
        if (region && (type === 'old' || type === 'oldwhich')) type = 'which';
        const kp = 'flags:' + type + ':';
        if (type === 'old' || type === 'oldwhich') {
          const x = weightedPick(rng, oldFlags, y => weight(kp + y.n));
          const img = flagImg(x.file);
          const base = { key: kp + x.n, label: t('{c} flag', { c: nm(x) }) + (type === 'old' ? t(' (when)') : ''), media: flagMedia(img), img, reveal: oldFlagReveal(x) };
          if (type === 'old') return Object.assign(base, { prompt: 'When was this flag in use?', kind: 'year', f: Math.max(x.f, MIN_YEAR), t: x.t });
          const opts = shuffle(rng, [x, ...shuffle(rng, oldFlags.filter(o => o !== x)).slice(0, 3)]);
          return Object.assign(base, { prompt: 'Whose flag was this?', kind: 'choice', options: opts.map(o => ({ id: o.n, label: nm(o) })), answer: x.n });
        }
        // Romania and Chad fly practically the same flag, so neither can be pinned on the map from the picture ("twin").
        const pool = countries.filter(x => (!region || x.g === region) && !(type === 'where' && x.twin));
        const x = weightedPick(rng, pool, y => weight(kp + y.c));
        const img = flagImg(x.flag);
        const base = { key: kp + x.c, label: t('{c} flag', { c: CN(x.c) }) + (type === 'where' ? t(' (where)') : ''), media: flagMedia(img), img, reveal: flagReveal(x) };
        if (type === 'where') return Object.assign(base, { prompt: 'Where is this flag flown? Pin the country', kind: 'map', place: x.c, lat: x.cap[1], lon: x.cap[2], r: x.r });
        const opts = shuffle(rng, [x, ...otherCountries(rng, x, countries, o => o.c !== x.twin)]);
        return Object.assign(base, { prompt: 'Whose flag is this?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: CN(o.c) })), answer: x.c });
      }
    },
    traffic: {
      icon: '🚦', title: 'Traffic', hue: 4, cover: 'Stop sign',
      blurb: 'Road signs, road markings, stop signs and traffic lights: yellow or white centre lines, ALTO or PARE, mph or km/h. Which country is it?',
      types: [{ id: 'mix', label: 'Mixed: choices & map' }, { id: 'which', label: 'Which country? (4 choices)' }, { id: 'where', label: 'Where is it? (pin the country on the map)' }],
      filters: [{ id: 'all', label: 'Whole world' }].concat(CO.regions.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const type = !s.type || s.type === 'mix' ? (rng() < 0.6 ? 'which' : 'where') : s.type;
        const kp = 'traffic:' + type + ':';
        const pool = traffic.filter(x => x.co && (!s.filter || s.filter === 'all' || x.co.g === s.filter));
        const x = weightedPick(rng, pool, y => weight(kp + y.c) * checkedBoost('traffic', y.c));
        const which = rng(), others = shuffle(rng, traffic.filter(y => y !== x && y.co)); // drawn before any network call, so challenge links stay identical
        let gal = checkedFor('traffic', x.c);
        const live = !gal.length;
        if (live) gal = (await Wiki.category(trafficCat(x), { pages: 2, sub: 4 })).filter(im => !TRAFFIC_BAD.test(im.file));
        if (live && gal.length < 3) gal = gal.concat((await Wiki.gallery(x.w)).filter(im => !TRAFFIC_BAD.test(im.file)));
        if (!gal.length) return null;
        const img = gal[Math.floor(which * gal.length)];
        const reveal = `<b>${esc(CN(x.c))}</b><br><span class="tell">${esc(x.tell)}</span>${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}`;
        const base = { key: kp + x.c, label: CN(x.c) + (type === 'where' ? t(' (where)') : ''), media: figure(img, 'a road sign'), img, reveal };
        if (type === 'where') return Object.assign(base, { prompt: 'Which country is this road from? Pin it on the map', kind: 'map', place: x.c, lat: x.co.cap[1], lon: x.co.cap[2], r: x.co.r });
        const near = others.filter(y => y.co.g === x.co.g);
        const opts = shuffle(rng, [x, ...(near.length >= 3 ? near : others).slice(0, 3)]);
        return Object.assign(base, { prompt: 'Which country is this from?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: CN(o.c) })), answer: x.c });
      }
    },
    era: {
      icon: '🎞️', title: 'Era mix', hue: 40, cover: 'Migrant Mother', noLearn: true, archives: true,
      blurb: 'Everyday photos from one year, from the Library of Congress, European photo archives (Fortepan, Dutch National Archives, Nordic, Baltic, Greek… via Europeana) and Wikimedia Commons: streets, people, fashion, events. Guess the year from one picture, or from four at once.',
      types: [{ id: 'mix', label: 'Mixed: 1 or 4 pictures' }, { id: 'one', label: 'One picture (time scale)' }, { id: 'four', label: 'Four pictures from the same year (time scale)' }],
      filters: ERA_FILTERS,
      async question(rng, s, weight) {
        const n = s.type === 'one' ? 1 : s.type === 'four' ? 4 : rng() < 0.5 ? 1 : 4;
        const ys = yearSpan(s.filter);
        const ck = checkedEra(rng, n, ys, weight);
        if (ck) return eraQ(ck.y, ck.imgs, s.filter);
        const y = weightedPick(rng, ys, yy => weight('era:' + yy));
        const imgs = await eraPics(rng, y, n);
        return imgs.length < n ? null : eraQ(y, imgs, s.filter);
      }
    },
  };
  I.modes(MODES); // German names, descriptions and question types when the page is in German

  /* ------------------------------------------------------------ views */
  function setNav(id) {
    $$('header nav:not(.subnav) a').forEach(a => a.classList.toggle('on', a.dataset.nav === id));
    $$('header nav:not(.subnav) a').forEach(a => a.dataset.nav === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (id !== 'sheets') { const sn = $('#subnav'); if (sn && !sn.hidden) { sn.hidden = true; setTimeout(() => window.dispatchEvent(new Event('resize'))); } }
    const s2 = $('#subnav2'); if (s2 && !s2.hidden) { s2.hidden = true; s2.innerHTML = ''; } // timeline chapters: only the timeline sets them
  }

  /* Cover art for a mode: a Wikimedia photo over the mode's colour (the colour shows while it loads). */
  function cover(m) {
    return `<div ${coverAttrs('cover', m.cover).replace('style="', m.coverY ? `style="--cvy:${m.coverY};` : 'style="')}>${m.cover ? '' : `<span class="cv-tlds" aria-hidden="true">${['.de', '.jp', '.br', '.fr', '.co.uk', '.pl', '.it', '.ch', '.mx'].map(x => `<b>${x}</b>`).join('')}</span>`}</div>`;
  }
  // Covers with a copy in img/fixed/ are there at once; the others are filled in by loadCovers.
  function coverAttrs(cls, title) {
    const m = /\/thumb\/\w\/\w\w\/([^/]+)\/|Special:FilePath\/([^?]+)/.exec(COVER_SRC[title] || '');
    const pic = !title ? null : m ? Wiki.localFile(decodeURIComponent(m[1] || m[2])) : Wiki.localLead(title);
    // Absolute address: inside a CSS variable a relative one would be looked up next to the style sheet.
    return pic ? `class="${cls} has-img" style="--cv:url(&quot;${esc(new URL(pic.src, document.baseURI).href)}&quot;)"` : `class="${cls}"${title ? ` data-cover="${esc(title)}"` : ''}`;
  }
  // Cover pictures as direct Commons thumbnails, so the home page needs no API lookups; anything missing falls back to the article's lead image.
  // tools/fetch_images.py copies them into img/fixed/.
  const COVER_SRC = {
    "AEC Routemaster": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/RM8_AEC_Routemaster.jpg/500px-RM8_AEC_Routemaster.jpg",
    "Winston Churchill": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Sir_Winston_Churchill_-_19086236948_%28restored%29.jpg/500px-Sir_Winston_Churchill_-_19086236948_%28restored%29.jpg",
    "1920s in Western fashion": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Douglas_Fairbanks_and_Mary_Pickford_02.jpg/500px-Douglas_Fairbanks_and_Mary_Pickford_02.jpg",
    "Street name sign": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/%E4%B8%9C%E9%95%BF%E5%AE%89%E8%A1%97_%E8%A1%97%E7%89%8C.jpg/500px-%E4%B8%9C%E9%95%BF%E5%AE%89%E8%A1%97_%E8%A1%97%E7%89%8C.jpg",
    "Vehicle registration plate": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Two_Fiat_500s_Voltio.png/500px-Two_Fiat_500s_Voltio.png",
    "Neon sign": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/StateTheaterAuburnCA.jpg/500px-StateTheaterAuburnCA.jpg",
    "Rosetta Stone": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Rosetta_Stone.JPG/500px-Rosetta_Stone.JPG",
    "Fagus Factory": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Fagus_Gropius_Hauptgebaeude_200705_wiki_front.jpg/500px-Fagus_Gropius_Hauptgebaeude_200705_wiki_front.jpg",
    "Ford Model T": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/1925_Ford_Model_T_touring.jpg/500px-1925_Ford_Model_T_touring.jpg",
    "Golden Gate Bridge": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/GoldenGateBridge-001.jpg/500px-GoldenGateBridge-001.jpg",
    "Migrant Mother": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Lange-MigrantMother02.jpg/500px-Lange-MigrantMother02.jpg",
    "Ranch-style house": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/HouseII2007.jpg/500px-HouseII2007.jpg",
    "Stahlhelm": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Duitse_militaire_Stahlhelm_M.35%2C_grijsgroen_met_rijkswapen%2C_leren_binnenhelm_en_kinriem_met_gesp_050551.JPG/500px-Duitse_militaire_Stahlhelm_M.35%2C_grijsgroen_met_rijkswapen%2C_leren_binnenhelm_en_kinriem_met_gesp_050551.JPG",
    "Flag of Brazil": "https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_Brazil.svg?width=500",
    "LaserDisc": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/LaserDisc.jpg/500px-LaserDisc.jpg",
    "Times Square": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/New_york_times_square-terabass.jpg/500px-New_york_times_square-terabass.jpg"
  };
  function loadCovers(root = app) {
    $$('[data-cover]', root).forEach(el => {
      const t = el.dataset.cover;
      const show = src => new Promise(res => {
        const im = new Image();
        im.onload = () => { el.style.setProperty('--cv', `url("${src}")`); el.classList.add('has-img'); res(true); };
        im.onerror = () => res(false); im.src = src;
      });
      // A direct thumbnail that fails (renamed file, busy server) falls back to the article's lead picture.
      (COVER_SRC[t] ? show(COVER_SRC[t]) : Promise.resolve(false))
        .then(ok => ok || Wiki.lead(t).then(img => img && show(img.src)));
    });
  }
  // Thumbnails of the photos in the missed-photos pile (no answers on them, so they spoil nothing).
  const pileThumbs = (list, n) => list.slice(0, n).map(e => `<img src="${esc(thumb(photoImgs(e)[0].src, 330))}" alt="" loading="lazy" decoding="async">`).join('');
  function pileBar(list) {
    return `<a class="pilebar" href="#/mode/review"><span class="pb-thumbs">${pileThumbs(list, 4)}</span>
      <span class="pb-text"><b>${t(list.length === 1 ? '📌 {n} missed photo to replay' : '📌 {n} missed photos to replay', { n: list.length })}</b><small>${t('The Full round and Era mix photos you got wrong. Get one right and it leaves the pile.')}</small></span>
      <span class="btn sm primary">${t('Replay ▶')}</span></a>`;
  }
  const grade = p => t(p >= .85 ? 'Ranked-ready' : p >= .65 ? 'Solid round' : p >= .4 ? 'Getting there' : 'Keep training');

  // Home page: Full round on top, then the modes in categories.
  const HOME_GROUPS = [
    { title: 'Must know', sub: 'The tells that come up in almost every round', ids: ['cars', 'flags', 'languages', 'events'] },
    { title: 'Famous', sub: 'Faces and landmarks that give away the year and the place', ids: ['people', 'landmarks'] },
    { title: 'Dating', sub: 'Get the year from clothes, hair, gadgets and the whole picture', ids: ['era', 'outfits', 'hair', 'tech'] },
    { title: 'Places', sub: 'Pin the country and the city', ids: ['traffic', 'architecture', 'plates', 'domains'] }
  ];
  // The film strip: photos with a known year (from img/fixed/, credited in CREDITS.md), oldest first; true = upright format.
  const FILM = [
    [1900, 'Telephone operator, Tekoa, Washington, circa 1900 - DPLA - 7d8d288e2fdaf588a61306c205bb62ea.jpg'],
    [1916, 'Royal Irish Rifles ration party Somme July 1916.jpg'],
    [1929, 'Crowd outside nyse.jpg', true],
    [1930, 'Marche sel.jpg'],
    [1948, '(52nd Street, New York, N.Y., ca. 1948) (LOC) (5268916237) (cropped).jpg', true],
    [1958, 'Family watching television 1958.jpg'],
    [1964, 'Aankomst Beatles op Schiphol, de Beatles op de vliegtuigtrap met aan hun voeten , Bestanddeelnr 916-5123.jpg'],
    [1968, 'Carnaby Street, London in 1968.jpg'],
    [1969, 'Woodstock redmond stage.JPG'],
    [1976, 'CN Tower 1976.jpg', true],
    [1986, 'Irish girls 1986.jpg'],
    [1989, 'Praha 1989-11-25, Letná, dav (01).jpg'],
    [2000, 'Fireworks, Sydney Harbour Bridge, 2000 Summer Olympics closing ceremony.jpg'],
    [2015, 'Le Tour de France 2015 Stage 21 (19992590510).jpg'],
    [2021, '20210206 171157 (2) Fashion in 2021.jpg', true]
  ];
  function viewHome() {
    setNav('home');
    const st = stats();
    const card = id => {
      const m = MODES[id]; const ms = st.modes[id];
      const avg = ms && ms.rounds ? Math.round(ms.pts / ms.rounds) : null;
      return `<a class="card mode" href="#/mode/${id}" style="--h:${m.hue}">${cover(m)}
        <div class="body"><h3>${m.icon} ${m.title}</h3><p>${m.blurb}</p>
        ${ms ? `<div class="meta"><span>${t('{n} rounds', { n: ms.rounds })}</span><span class="meter"><i style="width:${avg / 10}%"></i></span><b>${avg}</b></div>` : ''}</div></a>`;
    };
    const all = Object.values(st.modes); const rounds = all.reduce((a, m) => a + m.rounds, 0);
    const avg = rounds ? Math.round(all.reduce((a, m) => a + m.pts, 0) / rounds) : 0;
    const perfect = all.reduce((a, m) => a + m.perfect, 0);
    app.innerHTML = `
      <section class="hero">
        <div>
          <p class="eyebrow">${t('Training ground for TimeGuessr')}</p>
          <h1>${t('Read any photo for <em>when</em> and <em>where</em>.')}</h1>
        </div>
        <div>
          <p class="lede">${t('Picture-first drills for the tells that win rounds: buildings and streets, cars, trams and buses, clothes, landmarks, signs, plates and flags. Every round ends with a <b>💡 Why this date?</b> breakdown, and the pictures you miss come back more often.')}</p>
          <div class="row">
            <a class="btn primary big" href="#/play/round?type=full&filter=all&n=5">${t('🌍 Full round ▶')}</a>
            <a class="btn big" href="#/play/people?type=mix&filter=must&n=10">${t('⭐ Must-know people')}</a>
            <a class="btn big" href="#/play/events?type=mix&filter=must&n=10">${t('⭐ Must-know events')}</a>
          </div>
          <p class="sub small">${t('Playing 2v2? Open a mode, press <b>Challenge link</b> and send it: you both get the same rounds.')}</p>
        </div>
      </section>
      <div class="film"><div class="film-track">${FILM.map(([y, file, tall]) => { const pic = Wiki.localFile(file); return pic ? `<a class="shot${tall ? ' tall' : ''}" href="#/sheets/zeitstrahl" aria-label="${t('Timeline')}: ${y}"><img src="${esc(pic.src)}" alt="" decoding="async"><span class="stamp" aria-hidden="true">${y}</span></a>` : ''; }).join('')}</div></div>
      ${reviewList().length ? pileBar(reviewList()) : ''}
      ${rounds ? `<div class="statline"><div><b>${rounds}</b><span>${t('rounds played')}</span></div><div><b>${avg}</b><span>${t('average points')}</span></div><div><b>${perfect}</b><span>${t('spot on')}</span></div><div><b>${st.games.length}</b><span>${t('games finished')}</span></div><a class="btn sm ghost" href="#/stats">${t('Progress →')}</a></div>` : ''}
      <section class="modegroup featured"><a class="card mode feature" href="#/mode/round" style="--h:${MODES.round.hue}">${cover(MODES.round)}
        <div class="body"><p class="eyebrow">${t('The real thing')}</p><h3>${MODES.round.title}</h3><p>${MODES.round.blurb}</p>
        <div class="row"><span class="btn primary">${t('🌍 Full round ▶')}</span>${st.modes.round ? `<span class="sub small">${t('{n} rounds', { n: st.modes.round.rounds })}</span>` : ''}</div></div></a></section>
      ${HOME_GROUPS.map(gr => { const ids = gr.ids.filter(k => MODES[k] && !MODES[k].hidden); return ids.length ? `<section class="modegroup"><h2 class="grouphead">${t(gr.title)}<small>${t(gr.sub)}</small></h2>
        <div class="grid modes">${ids.map(card).join('')}</div></section>` : ''; }).join('')}`;
    dragSideways($('.film'));
    loadCovers();
  }

  function viewMode(id) {
    const m = MODES[id]; if (!m) return viewHome();
    setNav('home');
    const last = store.get('tt_last_' + id, {});
    const ms = stats().modes[id];
    const pile = reviewList();
    // The missed-photos pile: each question type shows how many photos it holds, and starts on one that has some.
    const types = !m.count ? m.types : m.types.map(t => ({ id: t.id, label: t.label.replace(/\)$/, I.t(' · {n} in the pile)', { n: m.count({ type: t.id }) })) }));
    if (m.count && !m.count({ type: last.type })) last.type = (m.types.find(t => m.count({ type: t.id })) || m.types[0]).id;
    // Radio tiles: "Main label (detail)" shows the detail as a second line.
    const seg = (name, key, list, cur, cls = '') => {
      const c = list.some(o => o.id === cur) ? cur : list[0].id;
      return `<fieldset class="seg ${cls}"><legend>${name}</legend><div class="opts">${list.map(o => {
        const mm = /^(.*?)\s*\((.+)\)$/.exec(o.label); const main = mm ? mm[1] : o.label, det = mm ? mm[2] : '';
        return `<label><input type="radio" name="${key}" value="${esc(o.id)}"${o.id === c ? ' checked' : ''}><span><b>${esc(main)}</b>${det ? `<small>${esc(det)}</small>` : ''}</span></label>`;
      }).join('')}</div></fieldset>`;
    };
    app.innerHTML = `
      <section class="modehero" style="--h:${m.hue}">${cover(m)}
        <div class="mh-text"><div class="crumb"><a href="#/">${t('Train')}</a> / ${m.title}</div>
        <h1>${m.title}</h1><p>${m.blurb}</p></div>
      </section>
      <div class="modepage">
        <form id="setup" class="setup panel">
          ${seg(t(m.count ? 'Photos' : 'Question'), 'type', types, last.type, m.types.length > 2 ? 'wide' : '')}
          ${m.filters ? `<label class="field"><span>${t('Focus')}</span><select name="filter">${m.filters.map(o => `<option value="${o.id}"${o.id === last.filter ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>` : ''}
          <div class="two">
            ${seg(t('Rounds'), 'rounds', [{ id: '5', label: '5' }, { id: '10', label: '10' }, { id: '20', label: '20' }, { id: '0', label: m.count ? t('All') : '∞' }], last.rounds || m.rounds || '10', 'compact')}
            ${seg(t('Timer'), 'timer', [{ id: '0', label: t('Off') }, { id: '60', label: '60s' }, { id: '30', label: '30s' }, { id: '15', label: '15s' }], last.timer || '0', 'compact')}
          </div>
          <div class="row actions">
            <button class="btn primary big" type="submit">${t('Start ▶')}</button>
            ${m.personal ? '' : `<button class="btn big" type="button" id="challenge">${t('🔗 Challenge link')}</button>`}
          </div>
        </form>
        <aside class="side">
          ${m.count ? (pile.length ? `<div class="panel pilepanel"><h3>${t('Your pile')} <small>${pile.length}</small></h3><div class="pilegrid">${pileThumbs(pile, 12)}</div>
            <button class="btn sm ghost" type="button" id="clearpile">${t('Empty the pile')}</button></div>` : `<div class="panel pilepanel"><h3>${t('Your pile is empty')}</h3><p class="sub small">${t('Photos you score badly on in Full round or Era mix land here.')}</p></div>`) : ''}
          ${(id === 'round' || id === 'era') && pile.some(x => x.m === id) ? `<a class="panel pilelink" href="#/mode/review"><b>📌 ${pile.filter(x => x.m === id).length} missed photo${pile.filter(x => x.m === id).length === 1 ? '' : 's'}</b><small>${t('Replay the ones you got wrong ▶')}</small></a>` : ''}
          ${ms ? `<div class="panel mini-stats"><h3>${t('Your record')}</h3><div class="ring sm" style="--p:${ms.pts / ms.rounds / 10}"><div><b>${Math.round(ms.pts / ms.rounds)}</b><small>${t('avg')}</small></div></div>
            <p>${t('{n} rounds · {p}% spot on', { n: ms.rounds, p: Math.round(100 * ms.perfect / ms.rounds) })}</p>
            ${Object.keys(ms.miss).length ? `<p class="sub small">${t('Weak spots: ')}${Object.entries(ms.miss).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => esc(ms.labels[k] || k)).join(', ')}</p>` : ''}</div>` : ''}
          <div class="panel links"><h3>${t('Study')}</h3>
            ${!m.noLearn ? `<a href="#/learn/${id}">${t('🖼️ Learn gallery')}<small>${t('Every picture with its tells')}</small></a>` : ''}
            <a href="#/sheets/${sheetFor(id)}">${t({ kleidung: '👗 Clothes: decade by decade', autos: '🚗 Cars: decade by decade', technik: '📱 Technology: decade by decade', fakten: '💡 Facts: roads, plates, flags & more', karte: '🗺️ Map: flags, domains & languages', orte: '🏙️ Places: tell look-alike cities apart', zeitstrahl: '📅 Timeline: cars, hair, clothes & military by decade' }[sheetFor(id)])}<small>${t('📋 Cheat sheet')}</small></a>
            ${id === 'architecture' ? `<a href="#/learn/houses">${t('🏠 Everyday buildings')}<small>${t('Homes, apartments and streets by region')}</small></a>` : ''}
          </div>
          ${(D[SHEET_DATA[id] || id] || {}).about ? `<p class="sub small about">${esc(I.pick((D[SHEET_DATA[id] || id] || {}).about))}</p>` : ''}
        </aside>
      </div>`;
    loadCovers();
    const params = () => { const f = new FormData($('#setup')); const o = { type: f.get('type'), filter: f.get('filter') || 'all', rounds: f.get('rounds'), timer: f.get('timer') || '0' }; store.set('tt_last_' + id, o); return o; };
    const qs = (p, n) => `type=${p.type}&filter=${encodeURIComponent(p.filter)}&n=${n}${+p.timer ? '&t=' + p.timer : ''}`;
    $('#setup').onsubmit = e => { e.preventDefault(); const p = params(); location.hash = `#/play/${id}?${qs(p, p.rounds)}`; };
    if ($('#clearpile')) $('#clearpile').onclick = () => { if (confirm(t('Remove every photo from your missed-photos pile?'))) { store.set(REVIEW, []); viewMode(id); } };
    if ($('#challenge')) $('#challenge').onclick = () => {
      const p = params(); const seed = Math.random().toString(36).slice(2, 8);
      const url = location.href.split('#')[0] + `#/play/${id}?${qs(p, p.rounds === '0' ? 10 : p.rounds)}&seed=${seed}`;
      copyText(url);
      toast(t('Challenge link copied: send it to your teammate'));
    };
  }

  /* ---------------- play ---------------- */
  let game = null;
  async function viewPlay(id, q) {
    const m = MODES[id]; if (!m) return viewHome();
    setNav('home');
    let n = Math.max(0, Math.floor(+(q.get('n') || 10))) || 0; // 0: no end
    const seed = q.get('seed');
    const s = { type: m.types.some(t => t.id === q.get('type')) ? q.get('type') : m.types[0].id, filter: q.get('filter') || 'all' };
    if (m.count) { // the missed-photos pile: never more rounds than photos in it
      const c = m.count(s);
      if (!c) { app.innerHTML = `<section class="panel narrow empty-state"><h2>${m.icon} ${t('Nothing to replay')}</h2><p class="sub">${t(s.type === 'era' ? 'No Era mix photos in your pile right now. Photos you score badly on in Era mix land here.' : 'No Full round photos in your pile right now. Photos you score badly on in Full round land here.')}</p><div class="row"><a class="btn primary" href="#/mode/${s.type === 'era' ? 'era' : 'round'}">${t(s.type === 'era' ? 'Play Era mix ▶' : 'Play a Full round ▶')}</a><a class="btn ghost" href="#/">${t('Home')}</a></div></section>`; game = null; return; }
      n = n ? Math.min(n, c) : c;
    }
    game = { id, m, n, seed, limit: Math.max(0, Math.floor(+q.get('t'))) || 0, rng: rngFrom(seed || Math.random()), s, round: 0, total: 0, log: [], token: Symbol(), max: m.maxFor ? m.maxFor(s) : m.max || 1000, added: 0, cleared: 0, made: 0 };
    const baseWeight = seed ? NO_WEIGHT : missWeight(id);
    // Items already shown in this game are very unlikely to be picked again.
    const seen = game.seen = new Set();
    game.weight = k => seen.has(k) ? 0.01 : baseWeight(k);
    loadWhyFor(id);
    nextRound();
  }
  const cls = (pts, max = 1000) => pts >= max * .9 ? 'good' : pts >= max * .4 ? 'ok' : 'bad';
  function pips(g) {
    if (!g.n || g.n > 20) return '';
    return `<div class="pips">${Array.from({ length: g.n }, (_, i) => `<i class="${g.log[i] ? cls(g.log[i].pts, g.max) : i === g.round - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
  }
  function hud(g, q, clock = true) {
    return `<div class="hud" style="--h:${g.m.hue}">
      <a class="hud-mode" href="#/mode/${g.id}"><span class="ic">${g.m.icon}</span><span>${g.m.title}${q && q.sub ? `<small>${MODES[q.sub].title}</small>` : ''}</span></a>
      ${g.seed ? `<span class="pill">${t('challenge')} ${esc(g.seed)}</span>` : ''}
      <span class="hud-r">${!g.n && g.log.length ? `<button class="btn sm" type="button" data-finish>${t('Finish')}</button>` : ''}${g.limit && clock ? `<span class="clock" id="clock">⏱ ${g.limit}s</span>` : ''}<span id="score">${scoreHtml(g)}</span></span>
    </div>${pips(g)}${g.limit && clock ? `<div class="timebar"><i style="animation-duration:${g.limit}s"></i></div>` : ''}`;
  }
  const scoreHtml = g => `<span class="rd">${t('Round {r}', { r: g.round })}${g.n ? ' / ' + g.n : ''}</span><b>${g.total.toLocaleString(I.locale)}</b><small>${t('pts')}</small>`;
  const roundImgs = q => (q.imgs || [q.img]).filter(Boolean);
  const seenIds = q => [q.key, 'label:' + String(q.label || '').replace(/\s*\([^)]*\)$/, '').toLowerCase()].concat(roundImgs(q).map(im => 'img:' + (im.file ? normFile(im.file) : im.src)));
  const preload = src => new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = src; setTimeout(() => res(true), 6000); });
  // Make one round: pick a question and make sure its picture actually downloads. Rounds are made strictly
  // one after another, so a challenge link produces the same rounds for both players.
  function prepare(g) {
    const prev = g.making || Promise.resolve();
    const job = prev.then(async () => {
      Wiki.health.fails = 0; Sources.health.fails = 0;
      // Each round of a challenge has its own random numbers, so a picture that fails for one player doesn't shift all later rounds.
      const rng = g.seed ? rngFrom(`${g.seed}:${g.made}`) : g.rng;
      const useChecked = (checked[g.id] || []).length > 0; let nulls = 0; // checked pictures need no lookup, so go on with those for a few tries
      const down = () => g.m.archives && !useChecked ? Wiki.health.fails >= 2 && Sources.health.fails >= 3 : Wiki.health.fails >= 2 && (!useChecked || nulls >= 4);
      for (let i = 0; i < 16 && !down(); i++) {
        if (game !== g) return null;
        let qn = null;
        try { qn = await g.m.question.call(g.m, rng, g.s, g.weight); } catch (e) { console.warn(e); }
        if (!qn) { nulls++; continue; }
        // No item or picture twice in one game: the same thing asked another way ("Churchill" and "Churchill (when)")
        // counts as a repeat. Once the pool runs dry, start over.
        // Pictures you reported don't come back (except in challenge games, which must stay the same for both players).
        if (!g.seed && roundImgs(qn).some(isReported)) continue;
        if (roundImgs(qn).some(Wiki.blocked)) continue; // confirmed reports (data/blocked.json): gone for everyone
        const ids = seenIds(qn);
        if (ids.some(k => g.seen.has(k))) { if (i < 12) continue; g.seen.clear(); }
        // A picture that fails to download (deleted file, blocked host) would leave an empty frame: pick another round.
        if ((await Promise.all(roundImgs(qn).map(im => preload(im.src)))).every(Boolean)) {
          roundImgs(qn).forEach(im => { if (im.hi) new Image().src = im.hi; }); // sharper version: background download, swapped in when ready
          ids.forEach(k => g.seen.add(k)); g.made++; return qn;
        }
      }
      return null;
    });
    g.making = job.catch(() => null);
    return job;
  }
  async function nextRound() {
    const g = game; const tok = g.token;
    clearInterval(g.timerId); dropMap(g);
    if (g.n && g.round >= g.n) return endGame();
    g.round++;
    app.innerHTML = `<section class="play"><div class="fit">${hud(g, null, false)}<div class="loading"><span class="spinner"></span>${t('Developing the next picture…')}</div></div></section>`;
    const qn = await (g.next || prepare(g)); g.next = null;
    if (game !== g || tok !== g.token) return; // left the game while the picture was loading
    if (!qn) {
      app.innerHTML = `<section class="panel narrow"><h2>${t("Couldn't load pictures")}</h2><p>${t(Wiki.health.fails || Sources.health.fails ? 'The picture archives (Wikimedia Commons, Library of Congress, Europeana) are not answering right now (busy or rate-limited). Wait a minute and try again.' : 'No usable picture was found for these settings.')} ${t('If it keeps happening, check your connection or whether an ad/privacy blocker blocks wikimedia.org, loc.gov or europeana.eu.')}</p>
        <div class="row"><button class="btn primary" id="retry">${t('Try again')}</button><a class="btn" href="#/mode/${g.id}">${t('Back')}</a></div></section>`;
      g.round--; g.next = null; $('#retry').onclick = () => { app.innerHTML = '<section class="play"></section>'; nextRound(); };
      return;
    }
    g.q = qn; g.pin = null;
    renderQuestion();
    // Prepare the following round in the background (question + downloaded picture), so "Next" is instant.
    if (!g.n || g.round < g.n) g.next = prepare(g);
  }
  // The year picker: a time-scale tape you drag (or flick) under a fixed needle. Tap a spot to jump there;
  // arrow keys, Page Up/Down and the mouse wheel also move it.
  function tapeHtml(lo, hi) {
    const px = hi - lo > 45 ? 14 : 24, w = (hi - lo) * px;
    const decs = []; for (let d = Math.floor(lo / 10) * 10; d <= hi; d += 10) decs.push(d);
    const fives = []; for (let y = Math.ceil(lo / 5) * 5; y <= hi; y += 5) if (y % 10) fives.push(y);
    return `<div class="tape" id="tape" tabindex="0" role="slider" aria-label="Year: drag the time scale" aria-valuemin="${lo}" aria-valuemax="${hi}" style="--px:${px}px">
      <div class="tape-win"><div class="tape-strip" id="strip" style="width:${w + 1}px">
        ${decs.map(d => { const a = Math.max(d, lo), b = Math.min(d + 10, hi); return b <= a ? '' : `<span class="dec${(d / 10) % 2 ? ' alt' : ''}" style="left:${(a - lo) * px}px;width:${(b - a) * px}px"></span>`; }).join('')}
        ${decs.filter(d => d >= lo).map(d => `<span class="tk ten" style="left:${(d - lo) * px}px"><b>${d}</b></span>`).join('')}
        ${fives.map(y => `<span class="tk five" style="left:${(y - lo) * px}px">${px > 20 ? `<b>${y}</b>` : ''}</span>`).join('')}
      </div></div><i class="needle"></i></div>`;
  }
  function tapeInit(el, lo, hi, start, onChange) {
    const strip = $('.tape-strip', el), px = parseFloat(el.style.getPropertyValue('--px'));
    let cur = start, shown = null, raf = 0, drag = null;
    const clamp = v => Math.max(lo, Math.min(hi, v));
    const draw = () => {
      strip.style.transform = `translateX(${(el.clientWidth / 2 - (cur - lo) * px).toFixed(1)}px)`;
      const y = Math.round(cur); if (y !== shown) { shown = y; el.setAttribute('aria-valuenow', y); onChange(y); }
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const glide = (to, ms = 220) => {
      stop(); const from = cur, t0 = performance.now();
      const f = t => { const k = Math.min(1, (t - t0) / ms); cur = from + (to - from) * (1 - Math.pow(1 - k, 3)); draw(); raf = k < 1 ? requestAnimationFrame(f) : 0; };
      raf = requestAnimationFrame(f);
    };
    const snap = () => glide(clamp(Math.round(cur)), 160);
    const coast = v => { // a flick keeps the tape gliding, slowing down, then it snaps to a year
      stop(); let last = performance.now();
      const f = t => {
        const dt = Math.min(40, t - last); last = t; cur += v * dt; v *= Math.pow(.993, dt);
        if (cur <= lo || cur >= hi) { cur = clamp(cur); v = 0; }
        draw(); if (Math.abs(v) > .002) raf = requestAnimationFrame(f); else { raf = 0; snap(); }
      };
      raf = requestAnimationFrame(f);
    };
    el.addEventListener('pointerdown', e => {
      if (e.button) return; stop(); el.setPointerCapture(e.pointerId); el.classList.add('grab');
      drag = { x: e.clientX, v0: cur, moved: false, pts: [[performance.now(), e.clientX]] };
    });
    el.addEventListener('pointermove', e => {
      if (!drag) return; const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      cur = clamp(drag.v0 - dx / px); draw();
      drag.pts.push([performance.now(), e.clientX]); if (drag.pts.length > 6) drag.pts.shift();
    });
    const up = e => {
      if (!drag) return; el.classList.remove('grab');
      const d = drag; drag = null;
      if (!d.moved) { const r = el.getBoundingClientRect(); return glide(clamp(Math.round(cur + (e.clientX - r.left - r.width / 2) / px))); }
      const a = d.pts[0], b = d.pts[d.pts.length - 1], dt = b[0] - a[0];
      const v = dt > 0 && performance.now() - b[0] < 80 ? -(b[1] - a[1]) / dt / px : 0; // years per ms
      Math.abs(v) > .01 ? coast(Math.max(-.6, Math.min(.6, v))) : snap();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    let wheelT;
    el.addEventListener('wheel', e => {
      e.preventDefault(); stop();
      cur = clamp(cur + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / px); draw();
      clearTimeout(wheelT); wheelT = setTimeout(snap, 120);
    }, { passive: false });
    el.addEventListener('keydown', e => {
      const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      if (k) { e.preventDefault(); glide(clamp(Math.round(cur) + k * (e.shiftKey ? 10 : 1)), 120); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); glide(e.key === 'Home' ? lo : hi); }
    });
    if (window.ResizeObserver) new ResizeObserver(draw).observe(el);
    draw();
    return { get value() { return Math.round(clamp(cur)); } };
  }
  const canHover = () => matchMedia('(hover: hover)').matches;
  // Suggestions under the "type the language" box (instead of the browser's own datalist): the closest names
  // first, arrow keys to move, Enter or a click to pick and guess.
  const LANG_NAMES = () => [...new Set(langs.map(l => l.n).concat(['Spanish', 'Portuguese', 'Chinese']).map(LN))].sort((a, b) => a.localeCompare(b, I.locale));
  function langSuggest(inp, ul, pickIt) {
    const names = LANG_NAMES(); let items = [], cur = -1;
    const close = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); cur = -1; };
    const draw = () => {
      const v = inp.value.trim().toLowerCase();
      items = !v ? [] : names.filter(n => n.toLowerCase().startsWith(v)).concat(names.filter(n => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 7);
      if (!items.length) return close();
      cur = Math.min(cur, items.length - 1);
      ul.innerHTML = items.map((n, i) => { const k = n.toLowerCase().indexOf(v); return `<li role="option" data-i="${i}" class="${i === cur ? 'on' : ''}" aria-selected="${i === cur}">${esc(n.slice(0, k))}<b>${esc(n.slice(k, k + v.length))}</b>${esc(n.slice(k + v.length))}</li>`; }).join('');
      ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
    };
    const choose = i => { inp.value = items[i]; close(); pickIt(); };
    inp.addEventListener('input', () => { cur = -1; draw(); });
    inp.addEventListener('keydown', e => {
      if (ul.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : items.length - 1 + (cur < 0 ? 1 : 0))) % items.length; draw(); }
      else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); choose(cur); }
      else if (e.key === 'Escape') close();
    });
    ul.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
    inp.addEventListener('blur', () => setTimeout(close, 100));
  }
  function renderQuestion() {
    const g = game, q = g.q;
    let answerUi = '', bar = '';
    const lo = q.min || MIN_YEAR, hi = q.max || NOW;
    const start = Math.max(lo, Math.min(hi, g.lastGuess || Math.round((lo + hi) / 2)));
    if (q.kind === 'year') {
      answerUi = tapeHtml(lo, hi);
      bar = `<div class="barval"><span class="yearval" id="yv">${start}</span><small>${t('drag the scale')}</small></div><button class="btn primary big" id="go">${t('Lock in')}</button>`;
    } else if (q.kind === 'full') {
      answerUi = `<div id="tapebox">${tapeHtml(lo, hi)}</div>` + (hasMap()
        ? `<div class="mapbox"><div id="map" class="map"></div><div class="maphint" id="maphint">${t('📍 Tap the map to drop your pin')}</div></div>`
        : `<p class="sub center">${t('The map could not load (is cdnjs or the map tile server blocked?).')}</p>`);
      bar = `<div class="barval"><span class="yearval" id="yv">${start}</span><small id="pinstate">${t('drag the scale · drop a pin')}</small></div><button class="btn primary big" id="go" disabled>${t('Lock in')}</button>`;
    } else if (q.kind === 'map') {
      answerUi = hasMap()
        ? `<div class="mapbox"><div id="map" class="map"></div><div class="maphint" id="maphint">${t('📍 Tap the map to drop your pin')}</div></div>`
        : `<p class="sub center">${t('The map could not load (is cdnjs or the map tile server blocked?).')} ${t('Pick another question type for this mode.')}</p>`;
      bar = `<div class="barval"><span class="barhint" id="pinstate">${t('No pin yet')}</span></div><button class="btn primary big" id="go" disabled>${t('Lock in')}</button>`;
    } else if (q.kind === 'text') {
      bar = `<form class="typeans" id="tform" autocomplete="off"><div class="acwrap"><input id="ta" type="text" placeholder="${t('e.g. Norwegian, Thai…')}" aria-label="language name" autocapitalize="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-autocomplete="list" aria-controls="acl" aria-expanded="false">
        <ul class="acl" id="acl" role="listbox" hidden></ul></div>
        <button class="btn primary big" id="go" type="submit">${t('Guess')}</button></form>`;
    } else {
      answerUi = `<div class="choices">${q.options.map((o, i) => `<button class="btn choice" data-id="${esc(o.id)}"><kbd>${i + 1}</kbd><span>${esc(o.label)}</span></button>`).join('')}</div>`;
      bar = `<div class="barval"><span class="barhint">${t('Tap an answer')}<span class="kbdhint">${t(' · or press ')}<kbd>1</kbd>–<kbd>4</kbd></span></span></div>`;
    }
    $('.play').innerHTML = `<div class="fit">${hud(g, q)}<div class="board k-${q.kind}${q.kind === 'map' || q.kind === 'full' ? ' maplay' : ''}"><div class="stage">${q.media}</div>
      <div class="console"><h2 class="prompt">${I.prompt(q.prompt)}</h2>
      <div id="answer">${answerUi}</div></div></div></div>
      <div class="actbar" id="actbar">${bar}</div>
      <div id="reveal"></div>`;
    window.scrollTo(0, 0);
    if (q.kind === 'year') {
      const yv = $('#yv');
      const tape = g.tape = tapeInit($('#tape'), lo, hi, start, y => { yv.textContent = y; });
      $('#go').onclick = () => answer(tape.value);
      if (canHover()) $('#tape').focus({ preventScroll: true });
    } else if (q.kind === 'map') {
      $('#go').onclick = () => { if (g.pin || !g.map) answer(g.pin); };
      if (hasMap()) pinMap(g); else $('#go').disabled = false; // no map: go on without a pin
    } else if (q.kind === 'full') {
      zoomable($('.stage figure.media'));
      const yv = $('#yv');
      const tape = g.tape = tapeInit($('#tape'), lo, hi, start, y => { yv.textContent = y; });
      $('#go').onclick = () => { if (g.pin || !g.map) answer({ year: tape.value, pin: g.pin }); };
      if (hasMap()) pinMap(g); else $('#go').disabled = false;
    } else if (q.kind === 'text') {
      $('#tform').onsubmit = e => { e.preventDefault(); answer($('#ta').value); };
      langSuggest($('#ta'), $('#acl'), () => answer($('#ta').value));
      if (canHover()) $('#ta').focus({ preventScroll: true });
    } else {
      $$('.choice').forEach(b => b.onclick = () => answer(b.dataset.id));
    }
    $$('.qcell').forEach(c => c.onclick = () => { const im = q.imgs[+c.dataset.q]; openLB({ src: im.hi || im.src, title: t('Picture {i} of {n}', { i: +c.dataset.q + 1, n: q.imgs.length }), body: `<p class="sub">${t('Tap outside the picture to go back.')}</p>` }); });
    if (g.limit) startClock(g);
  }
  // The pin map of a map / full round: tap to drop the pin, drag it to adjust; "Lock in" unlocks once a pin is down.
  function pinMap(g) {
    const map = g.map = newMap($('#map'));
    g.pin = null; g.pinM = null;
    const setPin = ll => { const w = ll.wrap(); g.pin = { lat: w.lat, lon: w.lng }; $('#go').disabled = false; $('#maphint').hidden = true; $('#pinstate').textContent = t('📍 Pin dropped · drag it to adjust'); };
    map.on('click', e => {
      if (g.answered === g.round) return;
      if (g.pinM) g.pinM.setLatLng(e.latlng);
      else g.pinM = L.marker(e.latlng, { icon: pinIcon('guess'), draggable: true, keyboard: false }).addTo(map).on('dragend', ev => setPin(ev.target.getLatLng()));
      setPin(e.latlng);
    });
    const Big = L.Control.extend({ options: { position: 'topright' }, onAdd() {
      const b = L.DomUtil.create('button', 'maplang mapbig'); b.type = 'button'; b.textContent = '⤢'; b.title = t('Bigger map'); b.setAttribute('aria-label', b.title);
      L.DomEvent.disableClickPropagation(b);
      b.onclick = () => bigMap(g, !$('.mapbox.big'));
      return b;
    } });
    new Big().addTo(map);
    setTimeout(() => { if (g.map === map) map.invalidateSize(); }, 60);
  }
  // The map over the whole play area (Lock in stays visible below it), or back in its place.
  function bigMap(g, on) {
    const box = $('.mapbox'); if (!box || box.classList.contains('big') === on) return;
    box.classList.toggle('big', on);
    const b = $('.mapbig', box); b.textContent = on ? '✕' : '⤢'; b.title = t(on ? 'Smaller map' : 'Bigger map'); b.setAttribute('aria-label', b.title);
    if (g.map) g.map.invalidateSize({ animate: false });
  }
  function startClock(g) {
    let left = g.limit; const round = g.round;
    clearInterval(g.timerId);
    g.timerId = setInterval(() => {
      const el = $('#clock');
      if (game !== g || g.round !== round || g.answered === round || !el) return clearInterval(g.timerId);
      left--; el.textContent = `⏱ ${left}s`; el.classList.toggle('low', left <= 5);
      if (left > 0) return;
      clearInterval(g.timerId);
      const q = g.q;
      if (q.kind === 'year') answer(g.tape.value, true);
      else if (q.kind === 'map') answer(g.pin || null, true);
      else if (q.kind === 'full') answer({ year: g.tape.value, pin: g.pin || null }, true);
      else if (q.kind === 'text') answer($('#ta').value, true);
      else answer(null, true);
    }, 1000);
  }
  function countUp(el, to) {
    const t0 = performance.now(), dur = 700;
    const step = t => { const k = Math.min(1, (t - t0) / dur); el.textContent = '+' + Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function answer(val, timedOut) {
    const g = game, q = g.q; if (g.answered === g.round) return; g.answered = g.round;
    clearInterval(g.timerId);
    bigMap(g, false);
    const tb = $('.timebar'); if (tb) tb.classList.add('stop');
    let pts, verdict;
    let last = null; // your answer, kept with a missed photo
    if (q.kind === 'year') {
      g.lastGuess = val; last = { year: val };
      const r = yearScore(val, q.f, q.t, q.also); pts = r.pts;
      verdict = r.off === 0 ? t('Spot on: <b>{v}</b>', { v: val }) : t(r.off === 1 ? 'You said <b>{v}</b>, {n} year off' : 'You said <b>{v}</b>, {n} years off', { v: val, n: r.off });
      $('#answer').innerHTML = `<div class="yearline">${yearLine(val, q.f, q.t, q.also)}</div>`;
    } else if (q.kind === 'map') {
      // A question can have several right places (a tram that runs in many cities): the nearest one counts.
      const places = (q.places || [[q.place, q.lat, q.lon]]).map(([n, lat, lon]) => ({ n, lat, lon }));
      const near = val ? places.reduce((a, b) => km(val, a) <= km(val, b) ? a : b) : places[0];
      const d = val ? km(val, near) : null, r = q.r || 25;
      pts = val ? geoScore(d, r) : 0;
      verdict = !val ? t('No pin dropped') : t(d <= r ? 'Spot on: <b>{d}</b> from {p}' : '<b>{d}</b> from {p}', { d: fmtKm(d), p: esc(PN(near.n)) });
      showTruth(g, q, places, near);
    } else if (q.kind === 'full') {
      // TimeGuessr scoring: year (out of 5,000) + place (out of 5,000). Without exact coordinates the whole
      // country (r km around its centre) counts as the right place.
      g.lastGuess = val.year;
      const off = Math.abs(val.year - q.f), yp = tgYear(off);
      const d = val.pin ? km(val.pin, q) : null, gp = val.pin ? tgGeo(Math.max(0, d - (q.r || 0))) : 0;
      pts = yp + gp; last = { year: val.year, km: d == null ? null : Math.round(Math.max(0, d - (q.r || 0))) };
      const fmt = n => n.toLocaleString(I.locale);
      verdict = `<span class="vpart">📅 <b>${val.year}</b>${off ? t(', {n} off', { n: off }) : t(', spot on')}<span class="vpts"> · ${fmt(yp)}</span></span> <span class="vpart">📍 ${val.pin ? `<b>${fmtKm(d)}</b>${q.r && d <= q.r ? t(' (in the country)') : ''}` : t('no pin')}<span class="vpts"> · ${fmt(gp)}</span></span>`;
      $('#tapebox').innerHTML = `<div class="yearline">${yearLine(val.year, q.f, q.t)}</div>`;
      const pl = { n: q.place, lat: q.lat, lon: q.lon };
      showTruth(g, q, [pl], pl);
      if (g.map && q.r) L.circle([q.lat, q.lon], { radius: q.r * 1000, color: '#2f9e5b', weight: 1.5, fillOpacity: 0.08, interactive: false }).addTo(g.map);
    } else if (q.kind === 'text') {
      const r = judgeLang(val, q.lang); pts = r.pts; verdict = r.msg;
      const inp = $('#ta'); inp.disabled = true; inp.classList.add(pts >= 900 ? 'right' : pts ? 'close' : 'wrong'); $('#go').disabled = true;
    } else {
      pts = val === q.answer ? 1000 : 0;
      verdict = t(pts ? 'Correct!' : timedOut && val == null ? 'No answer' : 'Not quite');
      $$('.choice').forEach(b => { b.disabled = true; if (b.dataset.id === q.answer) b.classList.add('right'); else if (b.dataset.id === val) b.classList.add('wrong'); });
    }
    if (timedOut) verdict = t("⏱ Time's up. ") + verdict;
    g.total += pts;
    g.log.push({ label: q.label, pts, sub: q.sub, q, verdict });
    recordRound(q.sub || g.id, q.key, q.label, Math.round(pts * 1000 / g.max)); // stats stay on the 1000 scale
    const pile = reviewTrack(q, pts * 1000 / g.max, last);
    if (pile > 0) g.added++; else if (pile < 0) g.cleared++;
    $('#score').innerHTML = scoreHtml(g);
    const pp = $('.pips'); if (pp) pp.outerHTML = pips(g);
    const credits = `<div class="credits">${roundImgs(q).map(credit).join('')}</div>`;
    // Score and "Next" take the place of "Lock in" in the bar pinned to the bottom of the screen, so they never
    // need a scroll; the explanation sits underneath it.
    const bar = $('#actbar');
    bar.className = `actbar done ${cls(pts, g.max)}`;
    bar.innerHTML = `<div class="barres"><div class="ptsbox"><span class="pts" id="pts">+0</span><small>/ ${g.max.toLocaleString(I.locale)}</small></div><div class="vwrap"><div class="verdict">${verdict}</div><button class="whylink" id="why" type="button">${t('Why? See the answer ↓')}</button></div></div>
      <button class="btn primary big" id="next">${t(g.n && g.round >= g.n ? 'Results' : 'Next')} <span aria-hidden="true">→</span></button>
      <div class="scorebar"><i style="width:${pts / g.max * 100}%"></i></div>`;
    $('#reveal').innerHTML = `<div class="reveal ${cls(pts, g.max)}">
        <p class="eyebrow">${t('The answer')}</p>
        <div id="whypic"></div>
        <div class="explain">${q.reveal}</div>${credits}
        <div class="row">${g.n ? '' : `<button class="btn sm" type="button" data-finish>${t('Finish and see the results')}</button>`}<a class="btn ghost sm" href="#/mode/${g.id}">${t('Quit game')}</a><button class="btn ghost sm" type="button" id="report">${t('🚩 Report picture')}</button></div></div>`;
    showWhy(q, whyMode(q, g), $('#whypic'));
    countUp($('#pts'), pts);
    $('#next').onclick = nextRound;
    $('#report').onclick = () => openReport(g, q);
    $('#why').onclick = () => $('#reveal .reveal').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#next').focus({ preventScroll: true });
  }
  // After a map / full round: show the right place (and any other right places), and a line from the pin to it.
  function showTruth(g, q, places, near) {
    const map = g.map; if (!map) return;
    if (g.pinM) g.pinM.dragging.disable();
    // Draw the answer on the same copy of the world as the pin, so the line takes the short way round.
    const gl = g.pinM ? g.pinM.getLatLng().lng : near.lon;
    const wrap = lon => { while (lon - gl > 180) lon -= 360; while (gl - lon > 180) lon += 360; return lon; };
    places.filter(x => x !== near).forEach(x => L.circleMarker([x.lat, wrap(x.lon)], { radius: 6, color: '#fff', weight: 2, fillColor: '#2f9e5b', fillOpacity: 1 }).addTo(map).bindTooltip(esc(PN(x.n))));
    const tl = wrap(near.lon);
    L.marker([near.lat, tl], { icon: pinIcon('truth'), keyboard: false }).addTo(map)
      .bindTooltip(esc(PN(q.places ? near.n : q.place)), { permanent: true, direction: 'top', offset: [0, -30], className: 'pintip' });
    if (g.pinM) {
      L.polyline([g.pinM.getLatLng(), [near.lat, tl]], { color: '#1d1a16', weight: 3, dashArray: '2 8', lineCap: 'round' }).addTo(map);
      map.flyToBounds(L.latLngBounds([g.pinM.getLatLng(), [near.lat, tl]]).pad(0.35), { maxZoom: 11, duration: 0.8 });
    } else map.flyTo([near.lat, tl], 6, { duration: 0.8 });
  }
  function yearLine(guess, f, to, also) {
    const pos = y => ((y - MIN_YEAR) / (NOW - MIN_YEAR) * 100).toFixed(2) + '%';
    const hi = to == null ? NOW : to;
    const band2 = also ? `<div class="band" style="left:${pos(also[0])};width:calc(${pos(also[1] == null ? NOW : also[1])} - ${pos(also[0])} + 4px)"></div>` : '';
    return `<div class="track"><div class="band" style="left:${pos(f)};width:calc(${pos(hi)} - ${pos(f)} + 4px)"></div>${band2}<div class="mark guess" style="left:${pos(guess)}"><span>${guess}</span></div><div class="mark truth" style="left:${pos(f)}"><span>${f === hi ? f : f + '–' + (to == null ? t('today') : hi)}</span></div></div><div class="axis">${[1900, 1925, 1950, 1975, 2000].map(y => `<span style="left:${pos(y)}">${y}</span>`).join('')}<span style="left:100%">${NOW}</span></div>`;
  }
  // End of a game: what happened to the missed-photos pile.
  function pileNote(g) {
    const left = reviewList().length;
    if (g.id === 'review') return `<p class="pilenote">📌 ${g.cleared ? `<b>${g.cleared}</b> photo${g.cleared === 1 ? '' : 's'} cleared from your pile. ` : 'No photos cleared this time. '}${left ? `${left} still to go.` : 'The pile is empty: well done!'}</p>`;
    if (!g.added) return '';
    return `<p class="pilenote">📌 <b>${g.added}</b> photo${g.added === 1 ? '' : 's'} you missed went into your pile. <a href="#/mode/review">Replay ${g.added === 1 ? 'it' : 'them'} →</a></p>`;
  }
  // One round of the finished game again: picture, your answer and the explanation.
  function openRound(g, l) {
    const q = l.q, imgs = roundImgs(q);
    openLB({ src: imgs.length === 1 ? imgs[0].src : '', hi: imgs.length === 1 ? imgs[0].hi : '', title: esc(l.label),
      body: `${imgs.length === 1 ? '' : `<div class="lbmedia">${imgs.length ? imgs.map(im => `<img src="${esc(im.src)}" alt="">`).join('') : q.media}</div>`}
        <p class="yourans"><b class="${cls(l.pts, g.max)}">+${l.pts.toLocaleString(I.locale)}</b> ${l.verdict}</p><div id="lbwhy"></div><div class="explain">${q.reveal}</div><div class="credits">${imgs.map(credit).join('')}</div>` });
    showWhy(q, whyMode(q, g), $('#lbwhy'));
  }
  function endGame() {
    const g = game; g.token = Symbol(); clearInterval(g.timerId); dropMap(g); LB = []; // an endless game can end in the middle of a round
    const max = g.log.length * g.max;
    const spot = g.log.filter(l => l.pts >= g.max * .9).length;
    const text = `TimeTrainer · ${g.m.title}${g.seed ? ' · challenge ' + g.seed : ''}: ${g.total}/${max} pts (${spot}/${g.log.length} perfect)`;
    window.scrollTo(0, 0);
    recordGame({ mode: g.id, pts: g.total, max, seed: g.seed || null, at: Date.now() });
    const p = max ? g.total / max : 0;
    app.innerHTML = `<section class="panel result" style="--h:${g.m.hue}">
      <div class="result-top">
        <div class="ring" style="--p:${(p * 100).toFixed(1)}"><div><b>${g.total.toLocaleString(I.locale)}</b><small>${t('of {n}', { n: max.toLocaleString(I.locale) })}</small></div></div>
        <div><p class="eyebrow">${g.m.icon} ${g.m.title}${g.seed ? ` · challenge ${esc(g.seed)}` : ''}</p><h1>${grade(p)}</h1>
        <p class="sub">${t('{s} of {n} spot on · {p}% of the maximum', { s: spot, n: g.log.length, p: Math.round(p * 100) })}</p>
        ${pileNote(g)}
        <div class="row"><button class="btn primary" id="again">${t('Play again ▶')}</button><button class="btn" id="share">${t('Copy result')}</button><a class="btn ghost" href="#/mode/${g.id}">${t('Settings')}</a><a class="btn ghost" href="#/sheets/${sheetFor(g.id)}">${t('Cheat sheet')}</a></div></div>
      </div>
      <p class="sub small reshint">${t('Click a round to see its picture and explanation again.')}</p>
      <ol class="results">${g.log.map((l, i) => `<li class="${cls(l.pts, g.max)}" role="button" tabindex="0" data-round="${i}"><span class="lab">${l.sub ? MODES[l.sub].icon + ' ' : ''}${esc(l.label)}</span><span class="bar"><i style="width:${l.pts / g.max * 100}%"></i></span><b>${l.pts.toLocaleString(I.locale)}</b></li>`).join('')}</ol></section>`;
    $$('[data-round]').forEach(li => { li.onclick = () => openRound(g, g.log[+li.dataset.round]); li.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } }; });
    $('#share').onclick = () => copyText(text + (g.seed ? '\n' + location.href : ''));
    $('#again').onclick = () => { const q = new URLSearchParams(location.hash.split('?')[1] || ''); q.delete('seed'); location.hash = `#/play/${g.id}?${q}&r=${Date.now() % 1e5}`; };
  }
  app.addEventListener('click', e => { if (e.target.closest('[data-finish]') && game && game.log.length) endGame(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-lb]')) { e.target.click(); return; }
    if (!game || !$('.play') || $('.lightbox') || e.repeat) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'Enter' && e.target.closest && e.target.closest('a, button, summary')) return; // it does its own thing (Report picture, a credit link…)
    if (e.key === 'Enter') { const n = $('#next'); if (n) { e.preventDefault(); n.click(); } else if ($('#go')) { e.preventDefault(); $('#go').click(); } }
    if (/^[1-4]$/.test(e.key)) { const b = $$('.choice')[+e.key - 1]; if (b && !b.disabled) b.click(); }
  });

  /* ---------------- learn galleries ---------------- */
  // A small thumbnail that fails (picture smaller than the requested width) falls back to the full-size file.
  document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset.full && t.src !== t.dataset.full) t.src = t.dataset.full; }, true);
  const lazyObs = 'IntersectionObserver' in window ? new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) { lazyObs.unobserve(en.target); en.target._load(); } }), { rootMargin: '400px' }) : null;
  function lazy(el, fn) { el._load = fn; lazyObs ? lazyObs.observe(el) : fn(); }

  /* Lightbox: every picture in a learn gallery opens big, with its explanation. */
  /* ---------- reporting a picture ----------
   * The site has no server: a report hides the picture in this browser and opens a pre-filled GitHub issue
   * (label "report") that the maintainer reviews in the repository's Issues tab. */
  const REPORTED = 'tt_reported_v1', REPORT_REPO = 'https://github.com/endodod/timetrainer/issues/new';
  const imgId = im => im ? (im.file ? normFile(im.file) : im.link || im.src) : '';
  const isReported = im => store.get(REPORTED, []).includes(imgId(im));
  const REPORT_REASONS = [['mode', "Doesn't fit this game mode"], ['item', "Doesn't show what it should"], ['year', 'Wrong year'], ['place', 'Wrong location'], ['other', 'Something else']];
  function openReport(g, q) {
    const imgs = roundImgs(q);
    openLB({ title: t('🚩 Report picture'), body: `<form id="repform" class="repform">
      <p class="sub small">${t('Tell us what is wrong. The picture is hidden for you right away, and a GitHub issue opens with the details filled in so it can be fixed for everyone.')}</p>
      ${imgs.length > 1 ? `<label class="field"><span>${t('Which picture?')}</span><select name="pic">${imgs.map((im, i) => `<option value="${i}">${t('Picture {i} of {n}', { i: i + 1, n: imgs.length })}</option>`).join('')}<option value="all">${t('All of them')}</option></select></label>` : ''}
      <fieldset class="repreasons">${REPORT_REASONS.map(([id, l], i) => `<label><input type="radio" name="why" value="${id}"${i ? '' : ' checked'}> ${t(l)}</label>`).join('')}</fieldset>
      <label class="field"><span>${t('Details (optional)')}</span><textarea name="note" rows="3" placeholder="${esc(t('e.g. the photo is from 1975, not 1962'))}"></textarea></label>
      <div class="row"><button class="btn primary" type="submit">${t('Send report')}</button><button class="btn ghost" type="button" id="repcancel">${t('Cancel')}</button></div></form>` });
    $('#repcancel').onclick = closeLB;
    $('#repform').onsubmit = e => {
      e.preventDefault();
      const f = new FormData(e.target), which = f.get('pic'), why = f.get('why'), note = String(f.get('note') || '').trim();
      const pics = which == null || which === 'all' ? imgs : [imgs[+which]];
      const list = store.get(REPORTED, []); pics.forEach(im => { const id = imgId(im); if (id && !list.includes(id)) list.push(id); }); store.set(REPORTED, list.slice(-500));
      const reason = (REPORT_REASONS.find(r => r[0] === why) || REPORT_REASONS[4])[1];
      const answer = String(q.label || '') + (q.f != null && q.kind !== 'choice' ? ` · year ${q.f === q.t ? q.f : q.f + '–' + q.t}` : '') + (q.place ? ` · place ${q.place}` : '');
      const body = [`**Mode:** ${g.m.title} (${g.id}, ${g.s.type}${g.s.filter && g.s.filter !== 'all' ? ', focus ' + g.s.filter : ''})`, `**Problem:** ${reason}`, `**Answer shown:** ${answer}`,
        `**Picture:**`, ...pics.map(im => `- ${im.file ? 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(String(im.file).replace(/ /g, '_')).replace(/%3A/g, ':') : im.link || im.src}`),
        note ? `**Details:** ${note}` : '', `_Key: ${q.key || ''}_`].filter(Boolean).join('\n');
      const url = `${REPORT_REPO}?labels=report&title=${encodeURIComponent(`Report: ${reason} · ${g.m.title} · ${String(q.label || '').slice(0, 60)}`)}&body=${encodeURIComponent(body)}`;
      window.open(url, '_blank', 'noopener');
      closeLB(); toast(t('Thanks! The picture won\'t come up again for you.'));
      const b = $('#report'); if (b) { b.disabled = true; b.textContent = t('🚩 Reported'); }
    };
  }
  let LB = [];
  const lb = fn => LB.push(fn) - 1;
  let lbFrom = null; // what had the focus before, so closing gives it back
  function openLB(o) {
    closeLB(); lbFrom = document.activeElement;
    const el = document.createElement('div'); el.className = 'lightbox';
    el.innerHTML = `<div class="lbbox" role="dialog" aria-modal="true" aria-label="${esc(o.title.replace(/<[^>]+>/g, ''))}"><button class="lbx" aria-label="Close">✕</button>
      ${o.src ? `<div class="lbimg"><img src="${esc(o.src)}" alt=""></div>` : ''}<div class="lbtext"><h2>${o.title}</h2>${o.body}${o.file || o.by ? `<div class="credits">${credit(o.by || { file: o.file })}</div>` : ''}</div></div>`;
    el.onclick = e => { if (e.target === el || e.target.closest('.lbx')) closeLB(); };
    document.body.appendChild(el); document.body.classList.add('noscroll');
    $('.lbx', el).focus();
    if (o.hi && o.hi !== o.src) { const pre = new Image(); pre.onload = () => { const im = $('.lbimg img', el); if (im && pre.naturalWidth > im.naturalWidth) im.src = o.hi; }; pre.src = o.hi; }
  }
  function closeLB() {
    const l = $('.lightbox'); document.body.classList.remove('noscroll'); if (!l) return;
    l.remove(); if (lbFrom && lbFrom.isConnected) lbFrom.focus({ preventScroll: true }); lbFrom = null;
  }
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('.lightbox')) closeLB(); else if (game) bigMap(game, false); });
  app.addEventListener('click', e => {
    const c = e.target.closest('[data-lb]'); if (!c || !LB[+c.dataset.lb]) return;
    e.preventDefault(); const im = c.querySelector('img');
    openLB(Object.assign(im && im.dataset.big ? { src: im.src, hi: im.dataset.big } : { src: im && (im.dataset.full || im.src) }, LB[+c.dataset.lb]()));
    if (!im && c.dataset.w) Wiki.lead(c.dataset.w).then(img => { // card image not loaded yet
      const box = $('.lightbox .lbbox'); if (img && box && !$('.lbimg', box)) box.insertAdjacentHTML('afterbegin', `<div class="lbimg"><img src="${esc(img.src)}" alt=""></div>`);
    });
  });
  // A card with a local picture opens it at once; the sharper original (data-big) replaces it there when it has loaded.
  const localCard = (pic, inner, fn) => `<div class="card pic" tabindex="0" data-lb="${lb(() => Object.assign({ file: pic.file }, fn()))}"><img src="${esc(pic.src)}" data-full="${esc(fileThumb(pic.file, 1280))}" data-big="${esc(fileThumb(pic.file, 1280))}" alt="" loading="lazy" decoding="async">${inner}</div>`;
  const leadCard = (w, inner, fn, cat) => Wiki.localLead(w, cat) ? localCard(Wiki.localLead(w, cat), inner, fn) : `<div class="card pic" data-w="${esc(w || '')}"${cat ? ` data-cat="${esc(cat)}"` : ''} data-lb="${lb(fn)}" tabindex="0"><div class="ph"></div>${inner}</div>`;
  // A device of the Tech mode, in its learn gallery and on the Technology cheat sheet.
  const techCard = x => leadCard(x.nolead ? '' : x.w, `<div class="cap"><b>${esc(nm(x))}</b><span>${x.f}</span><em>${esc(x.tell)}</em></div>`,
    () => ({ title: `${esc(nm(x))} <small>${x.f}</small>`, body: `<p class="tell">${esc(x.tell)}</p>${why(x.f, x.f, ['tech', 'street'], { sum: t('Its time:') })}` }), x.nolead ? catsOf(x)[0] : '');
  const loadLeads = () => $$('.pic[data-w]').forEach(el => lazy(el, async () => {
    let img = el.dataset.w ? await Wiki.lead(el.dataset.w) : null;
    if (!img && el.dataset.cat) img = (await Wiki.category(el.dataset.cat, { pages: 1 }))[0] || null;
    el.querySelector('.ph').outerHTML = img ? `<img src="${esc(thumb(img.src, 330))}" data-full="${esc(img.src)}" alt="" loading="lazy" decoding="async">` : `<div class="ph none">${t('no image')}</div>`; if (img) el.dataset.file = img.file;
  }));
  // Grid of Commons pictures with a "show all" button; body(img) gives the lightbox explanation.
  function picGrid(el, list, cap, body, first = 12) {
    const card = img => `<div class="card pic" tabindex="0" data-lb="${lb(() => Object.assign({ file: img.file, by: img }, body(img)))}"><img src="${esc(thumb(img.src, 330))}" data-full="${esc(img.src)}" alt="" loading="lazy" decoding="async"><div class="cap">${cap(img)}</div></div>`;
    if (!list.length) { el.innerHTML = `<p class="sub">${t('No pictures found (Wikimedia may be busy; try again later).')}</p>`; return; }
    el.innerHTML = list.slice(0, first).map(card).join('') + (list.length > first ? `<button class="btn sm ghost more">${t('Show all {n} ▾', { n: list.length })}</button>` : '');
    const more = $('.more', el); if (more) more.onclick = () => { more.remove(); el.insertAdjacentHTML('beforeend', list.slice(first).map(card).join('')); };
  }
  // Year-by-year learn page for outfits / photos: each year is its own lazily loaded Commons category.
  function yearLearn(id, title, about, decadeNote, fields) {
    const decs = eras.filter(e => e.d <= NOW - 1);
    app.innerHTML = `<section>${learnHead(id, title, `<p class="sub">${esc(about)} ${t('Every picture below is filed under its exact year on Wikimedia Commons. Click one for the explanation.')}</p>`)}
      <div class="chips">${decs.map(e => `<a class="chip" href="#dec${e.d}" data-jump="dec${e.d}">${decS(e.d)}</a>`).join('')}</div>
      ${decs.map(e => `<h2 id="dec${e.d}" class="dechead">${decS(e.d)}</h2>${decadeNote(e)}
        ${yearSpan('d' + e.d).map(y => `<h3 class="yearhead">${y}</h3><div class="grid gallery small" data-year="${y}"><div class="loading">${t('Loading {y}…', { y })}</div></div>`).join('')}`).join('')}</section>`;
    $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
    $$('[data-year]').forEach(el => lazy(el, async () => {
      const y = +el.dataset.year, own = (checked[id] || []).filter(x => x.f === y && x.t === y && !Wiki.blocked(x.img)).map(x => x.img);
      const lists = await Promise.all(YEAR_CATS[id](y).map(c => Wiki.category(c, { pages: 2 })));
      const seen = new Set(); const list = withChecked(own, [].concat(...lists).filter(x => !seen.has(x.file) && seen.add(x.file)));
      picGrid(el, list, img => `<em>${esc(img.desc || String(img.file || '').replace(/^File:/, ''))}</em>`, img => ({ title: `${y}`, body: why(y, y, fields, { pic: picDesc(img), lead: id === 'outfits' ? decadeNote(eraOf(y)) : '' }) }));
    }));
  }
  // Overview map on the landmark / architecture learn pages.
  let learnMap = null;
  const placeMap = () => hasMap() ? `<div class="learnmap"><div id="lmap"></div><p class="sub small">${t('Every place in this mode. Tap a dot for its name.')}</p></div>` : '';
  function fillPlaceMap(list) {
    const el = $('#lmap'); if (!el || !hasMap()) return;
    const map = learnMap = newMap(el, { scrollWheelZoom: false });
    list.forEach(x => L.circleMarker([x.lat, x.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: '#ff8b3d', fillOpacity: 1 }).addTo(map)
      .bindPopup(`<b>${esc(x.n)}</b><br>${esc(x.sub)}`));
    if (list.length) map.fitBounds(L.latLngBounds(list.map(x => [x.lat, x.lon])).pad(0.08));
  }
  const archTabs = on => `<div class="tabs">${[['architecture', '🏛️ Famous buildings & styles'], ['houses', '🏠 Everyday homes, apartments & streets']].map(([k, l]) => `<a class="tab${k === on ? ' on' : ''}" href="#/learn/${k}">${t(l)}</a>`).join('')}</div>`;
  function learnHead(id, title, extra = '') { return `<div class="crumb"><a href="#/">${t('Train')}</a> / <a href="#/mode/${id}">${MODES[id].title}</a> / ${t('Learn gallery')}</div><p class="eyebrow">${t('Learn gallery')}</p><h1>${MODES[id].icon} ${title}</h1>${extra}`; }

  function viewLearn(id) {
    setNav('home'); LB = [];
    const head = (title, extra = '') => learnHead(id, title, extra);
    if (id === 'cars') {
      const decs = [...new Set(cars.map(c => decade(c.f)))].sort((a, b) => a - b);
      app.innerHTML = `<section>${head(t('Car gallery'), `<p class="sub">${t('Sorted by launch year. Hover or tap a card for the tell.')} ${esc(D.cars.about)}</p>`)}
        <div class="chips">${decs.map(d => `<a class="chip" href="#dec${d}" onclick="document.getElementById('dec${d}').scrollIntoView({behavior:'smooth'});return false">${decS(d)}</a>`).join('')}</div>
        ${decs.map(d => `<h2 id="dec${d}" class="dechead">${decS(d)}</h2><div class="grid gallery">${cars.filter(c => decade(c.f) === d).sort((a, b) => a.f - b.f).map(c => leadCard(c.nolead ? '' : c.w, `<div class="cap"><b>${esc(c.n)}</b><span>${range(c.f, c.t)} · ${esc(c.r)}</span><em>${esc(c.tell)}</em></div>`,
          () => { return { title: `${esc(c.n)} <small>${range(c.f, c.t)}</small>`, body: `<p class="tell">${esc(c.tell)}</p>${why(c.f, c.f, ['cars', 'street'], { lead: carLead(c.f) })}` }; }, c.nolead ? catsOf(c)[0] : '')).join('')}</div>`).join('')}</section>`;
      loadLeads();
    } else if (id === 'landmarks') {
      app.innerHTML = `<section>${head(t('Landmarks'), `<p class="sub">${esc(D.landmarks.about)}</p>`)}
        ${placeMap()}
        ${D.landmarks.regions.map(g => `<h2 class="dechead">${esc(t(g))}</h2><div class="grid gallery">${marks.filter(l => l.g === g).sort((a, b) => a.y - b.y).map(l => leadCard(l.w, `<div class="cap"><b>${esc(l.n)}</b><span>${markRange(l)} · ${esc(PN(l.city))}</span><em>${esc(l.tell)}</em></div>`,
          () => ({ title: `${esc(l.n)} <small>${markRange(l)}</small>`, body: `<p class="tell">${esc(l.tell)}</p><p class="sub">${esc(PN(l.city))}. ${t(l.gone ? 'A photo showing it is from {y} or later and before {g}.' : 'A photo showing it is from {y} or later.', { y: l.y, g: l.gone })}</p>${why(l.y, l.y, ['build', 'events'])}` }))).join('')}</div>`).join('')}</section>`;
      loadLeads(); fillPlaceMap(marks.map(l => ({ lat: l.lat, lon: l.lon, n: l.n, sub: `${PN(l.city)} · ${markRange(l)}` })));
    } else if (id === 'people') {
      app.innerHTML = `<section>${head(t('People'), `<p class="sub">${esc(PE.about)} ${t('Click any picture for the explanation.')}</p>`)}
        <div class="chips">${PE.regions.map((g, i) => `<a class="chip" href="#pg${i}" data-jump="pg${i}">${esc(t(g))}</a>`).join('')}</div>
        ${PE.regions.map((g, i) => `<h2 id="pg${i}" class="dechead">${esc(t(g))}</h2><div class="grid gallery">${people.filter(x => x.g === g).sort((a, b) => a.f - b.f).map(x => leadCard(x.w, `<div class="cap"><b>${esc(x.n)}</b><span>${personSpan(x)} · ${esc(PN(x.place[0]))}</span><em>${esc(x.tell)}</em></div>`,
          () => ({ title: `${esc(x.n)} <small>${personSpan(x)}</small>`, body: `<p class="tell">${esc(x.tell)}</p><p class="sub">${esc(t(x.k))} · ${esc(PN(x.place[0]))}</p>${why(x.f, Math.min(x.t, NOW), ['people', 'events'], { sum: t('Their time:') })}` }))).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      loadLeads();
    } else if (id === 'events') {
      const decs = [...new Set(events.map(x => decade(x.f)))].sort((a, b) => a - b);
      app.innerHTML = `<section>${head(t('Events'), `<p class="sub">${esc(EV.about)} ${t('Click any picture for the explanation.')}</p>`)}
        <div class="chips">${decs.map(d => `<a class="chip" href="#ev${d}" data-jump="ev${d}">${decS(d)}</a>`).join('')}</div>
        ${decs.map(d => `<h2 id="ev${d}" class="dechead">${decS(d)}</h2><div class="grid gallery">${events.filter(x => decade(x.f) === d).map(x => leadCard(x.w, `<div class="cap"><b>${esc(nm(x))}</b><span>${evSpan(x)} · ${esc(evWhere(x))}</span><em>${esc(x.tell)}</em></div>`,
          () => ({ title: `${esc(nm(x))} <small>${evSpan(x)}</small>`, body: `<p class="tell">${esc(x.tell)}</p><p class="sub">${esc(t(x.k))} · ${esc(evWhere(x))}</p>${why(x.f, x.f, ['events', 'photo'], { sum: t('The world then:') })}` }), x.cats[0])).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      loadLeads();
    } else if (id === 'tech') {
      app.innerHTML = `<section>${head(t('Tech & gadgets'), `<p class="sub">${esc(TE.about)} ${t('Click any picture for the explanation.')}</p>`)}
        <div class="chips">${TE.kinds.map((k, i) => `<a class="chip" href="#tg${i}" data-jump="tg${i}">${esc(t(k))}</a>`).join('')}</div>
        ${TE.kinds.map((k, i) => `<h2 id="tg${i}" class="dechead">${esc(t(k))}</h2><div class="grid gallery">${techs.filter(x => x.k === k).sort((a, b) => a.f - b.f).map(techCard).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      loadLeads();
    } else if (id === 'domains') {
      app.innerHTML = `<section>${head(t('Domain endings'), `<p class="sub">${esc(CO.about)}</p>`)}
        <div class="chips">${CO.regions.map((g, i) => `<a class="chip" href="#dg${i}" data-jump="dg${i}">${esc(t(g))}</a>`).join('')}</div>
        ${CO.regions.map((g, i) => `<h2 id="dg${i}" class="dechead">${esc(t(g))}</h2><div class="grid tldgrid">${domainCountries.filter(x => x.g === g).sort((a, b) => a.tld[0].localeCompare(b.tld[0])).map(x =>
          `<div class="card tldcard"><b class="tld">${esc(x.tld[0])}</b><div><h3>${esc(CN(x.c))}</h3>${x.tld.length > 1 ? `<p class="sub small">${t('also')} ${x.tld.slice(1).map(esc).join(' · ')}</p>` : ''}${x.dtell ? `<p class="small">${esc(x.dtell)}</p>` : ''}</div></div>`).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
    } else if (id === 'flags') {
      const card = (img, title, sub, tell) => `<div class="card pic flagcard"><img src="${esc(img.src)}" alt="" loading="lazy" decoding="async"><div class="cap"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}<em>${esc(tell || '')}</em></div></div>`;
      app.innerHTML = `<section>${head(t('Flags'), `<p class="sub">${esc(D.flags.about)}</p>`)}
        <div class="chips"><a class="chip" href="#fgold" data-jump="fgold">${t('Old flags')}</a>${CO.regions.map((g, i) => `<a class="chip" href="#fg${i}" data-jump="fg${i}">${esc(t(g))}</a>`).join('')}</div>
        <h2 id="fgold" class="dechead">${t('Old flags that date a photo')}</h2><div class="grid gallery">${oldFlags.slice().sort((a, b) => a.t - b.t).map(x => card(flagImg(x.file, 330), nm(x), `${x.f}–${x.t}`, x.tell)).join('')}</div>
        ${CO.regions.map((g, i) => `<h2 id="fg${i}" class="dechead">${esc(t(g))}</h2><div class="grid gallery">${countries.filter(x => x.g === g).map(x => card(flagImg(x.flag, 330), CN(x.c), x.tld[0] || '', x.ftell)).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
    } else if (id === 'hair') {
      const card = (x, i) => {
        const cap = `<div class="cap"><b>${esc(nm(x))}</b><span>${hairSpan(x)}</span><em>${esc(x.tell)}</em></div>`, info = () => ({ title: `${esc(nm(x))} <small>${hairSpan(x)}</small>`, body: `<p class="tell">${esc(x.tell)}</p>${why(x.f, x.t == null ? NOW : x.t, ['people', 'photo'], { sum: t('Its time:') })}` });
        const pic = Wiki.localLead('hair:' + x.n) || Wiki.localLead(((x.leads || []).slice(-1)[0] || [])[0]); // the last lead is the one hairPics puts first
        return pic ? localCard(pic, cap, info) : `<div class="card pic" data-hair="${i}" data-lb="${lb(info)}" tabindex="0"><div class="ph"></div>${cap}</div>`;
      };
      app.innerHTML = `<section>${head(t('Haircuts'), `<p class="sub">${esc(HA.about)} ${t('Click any picture for the explanation.')}</p>`)}
        <div class="chips">${HA.kinds.map((k, i) => `<a class="chip" href="#hk${i}" data-jump="hk${i}">${esc(t(k))}</a>`).join('')}</div>
        ${HA.kinds.map((k, i) => `<h2 id="hk${i}" class="dechead">${esc(t(k))}</h2><div class="grid gallery">${hairs.map((x, j) => [x, j]).filter(([x]) => x.k === k).sort((a, b) => a[0].f - b[0].f).map(([x, j]) => card(x, j)).join('')}</div>`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      $$('[data-hair]').forEach(el => lazy(el, async () => {
        const img = (await hairPics(hairs[+el.dataset.hair]))[0];
        el.querySelector('.ph').outerHTML = img ? `<img src="${esc(thumb(img.src, 330))}" data-full="${esc(img.src)}" alt="" loading="lazy" decoding="async">` : `<div class="ph none">${t('no image')}</div>`;
      }));
    } else if (id === 'outfits') {
      yearLearn('outfits', t('Fashion year by year'), D.outfits.about, e => outfitLead(e.d) || `<p class="tell">${esc(e.people)}</p>`, ['people', 'photo']);
    } else if (id === 'houses') {
      app.innerHTML = `<section>${learnHead('architecture', t('Everyday buildings'), `${archTabs('houses')}<p class="sub">${esc(H.about)} ${t('Click any picture for the explanation.')}</p>`)}
        <div class="chips">${H.regions.map((g, i) => `<a class="chip" href="#hr${i}" data-jump="hr${i}">${esc(t(g))}</a>`).join('')}</div>
        ${H.regions.map((g, i) => `<h2 id="hr${i}" class="dechead">${esc(t(g))}</h2>${houses.filter(h => h.g === g).sort((a, b) => a.f - b.f).map(h => `
          <h3 class="yearhead">${KIND_ICON[h.k] || ''} ${esc(nm(h))} <small>${houseRange(h)}</small></h3>${houseBlock(h, false)}
          <div class="grid gallery small" data-house="${h.id}"><div class="loading">${t('Loading…')}</div></div>`).join('')}`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      $$('[data-house]').forEach(el => lazy(el, async () => {
        const h = houses.find(x => x.id === el.dataset.house);
        picGrid(el, withChecked(checkedFor('houses', h.id), await housePics(h)), img => `<em>${esc(img.desc || normFile(img.file))}</em>`, img => ({ title: `${esc(nm(h))} <small>${houseRange(h)}</small>`, body: houseExplain(h, img) }), 8);
      }));
    } else if (id === 'architecture') {
      app.innerHTML = `<section>${head(t('Famous buildings by style'), `${archTabs('architecture')}<p class="sub">${esc(A.about)} ${t('Click any picture for the explanation.')}</p>`)}
        ${placeMap()}
        <div class="chips">${styles.map(st => `<a class="chip" href="#st-${st.id}" data-jump="st-${st.id}">${esc(t(st.n))}</a>`).join('')}</div>
        ${styles.map(st => `<h2 id="st-${st.id}" class="dechead">${esc(t(st.n))} <small>${styleRange(st)}</small></h2>${styleBlock(st)}
          <div class="grid gallery">${builds.filter(b => b.s === st.id).sort((a, b) => a.y - b.y).map(b => leadCard(b.w, `<div class="cap"><b>${esc(b.n)}</b><span>${buildRange(b)} · ${esc(PN(b.city))}</span><em>${esc(b.tell)}</em></div>`,
            () => ({ title: `${esc(b.n)} <small>${buildRange(b)}</small>`, body: buildExplain(b) }))).join('')}</div>
          ${st.cats.length ? `<h3 class="yearhead">${t('More {s} from Wikimedia Commons', { s: esc(t(st.n)) })}</h3><div class="grid gallery small" data-style="${st.id}"><div class="loading">${t('Loading…')}</div></div>` : ''}`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      loadLeads(); fillPlaceMap(builds.filter(b => b.lat != null).map(b => ({ lat: b.lat, lon: b.lon, n: b.n, sub: `${PN(b.city)} · ${buildRange(b)} · ${t(styleById[b.s].n)}` })));
      $$('[data-style]').forEach(el => lazy(el, async () => {
        const st = styleById[el.dataset.style];
        picGrid(el, await styleImages(st), img => `<em>${esc(img.desc || img.file.replace(/^File:/, ''))}</em>`, img => ({ title: esc(t(st.n)), body: `${picDesc(img) ? `<p class="thispic"><b>${t('This picture:')}</b> ${esc(picDesc(img))}</p>` : ''}${styleBlock(st)}` }));
      }));
    } else if (id === 'traffic') {
      app.innerHTML = `<section>${head(t('Road signs & traffic by country'), `<p class="sub">${esc(I.pick(D.traffic.about))}</p>`)}
        ${CO.regions.map(g => `<h2 class="dechead">${esc(t(g))}</h2><div class="grid plates">${traffic.filter(x => x.co && x.co.g === g).map(x => { const pics = checkedFor('traffic', x.c);
          return `<div class="card plate"><h3>${esc(I.countryName(x.c))}</h3><p class="tell">${esc(x.tell)}</p>${pics.length ? `<div class="strip">${pics.map(img => `<a href="${esc(Wiki.fileUrl(img.file))}" data-lb="${lb(() => ({ src: thumb(img.src, 960), title: esc(I.countryName(x.c)), body: `<p class="tell">${esc(x.tell)}</p>`, file: img.file }))}"><img src="${esc(thumb(img.src, 330))}" data-full="${esc(img.src)}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}</div>`; }).join('')}</div>`).join('')}</section>`;
    } else if (id === 'plates') {
      app.innerHTML = `<section>${head(t('Plates by country'), `<p class="sub">${esc(D.plates.about)}</p>`)}
        ${plateGroups.map(gr => `<h2 class="dechead">${esc(t(gr))}</h2><div class="grid plates">${plates.filter(p => p.g === gr).map(p => `<div class="card plate" data-w="${esc(p.w)}" data-c="${esc(p.c)}"><h3>${esc(CN(p.c))}</h3><p class="now">${esc(p.now)}</p><p class="tell">${esc(p.tell)}</p><div class="strip"><div class="loading">…</div></div></div>`).join('')}</div>`).join('')}</section>`;
      // The checked pictures come first and show at once; the article's others follow when Wikipedia answers.
      $$('.plate[data-w]').forEach(el => lazy(el, async () => {
        const own = checkedFor('plates', el.dataset.c), strip = el.querySelector('.strip');
        const show = list => { strip.innerHTML = list.slice(0, 8).map(img => `<a href="${esc(Wiki.fileUrl(img.file))}" target="_blank" rel="noopener" title="${esc(img.desc || img.file)}"><img src="${esc(img.src)}" alt="" loading="lazy">${img.year ? `<span>${img.year}</span>` : ''}</a>`).join('') || `<span class="sub">${t('no images')}</span>`; };
        if (own.length) show(own);
        show(withChecked(own, await Wiki.gallery(el.dataset.w, { allowSvg: true })));
      }));
    } else if (id === 'languages') {
      const rng = rngFrom('learn');
      app.innerHTML = `<section>${head(t('Languages & scripts'), `<p class="sub">${esc(D.languages.about)}</p>`)}
        ${Object.entries(D.languages.groups).map(([g, label]) => `<h2 class="dechead">${esc(I.label(label))}</h2><div class="grid langs">${langs.filter(l => l.g[0] === g).map(l => `<div class="card lang"><h3>${esc(LN(l.n))} <small>${esc(t(l.script))}</small></h3>${signs(l.s.slice(0, 4), rng)}<p><b>${t('Unique:')}</b> ${esc(l.uniq)}</p><p><b>${t('Giveaways:')}</b> ${esc(l.words)}</p><p><b>${t('Don\'t confuse:')}</b> ${esc(l.vs)}</p></div>`).join('')}</div>`).join('')}</section>`;
    } else viewHome();
  }

  /* ---------------- cheat sheets: the Zeitstrahl (timeline) and the Karte (map) ---------------- */
  const SHEET_TABS = [['zeitstrahl', '📅 Timeline'], ['kleidung', '👗 Clothes'], ['autos', '🚗 Cars'], ['technik', '📱 Technology'], ['karte', '🗺️ Map'], ['orte', '🏙️ Places'], ['fakten', '💡 Facts']];
  const SHEET_DATA = { uniforms: 'military', domains: 'countries' };
  // Which cheat sheet a mode links to.
  const sheetFor = id => id === 'traffic' ? 'fakten' : id === 'cars' ? 'autos' : id === 'outfits' ? 'kleidung' : id === 'tech' ? 'technik' : ['languages', 'flags', 'domains', 'plates'].includes(id) ? 'karte' : ['landmarks', 'architecture', 'round'].includes(id) ? 'orte' : 'zeitstrahl';
  // The cheat-sheet tabs live in a second bar of the sticky header (shown only on cheat-sheet pages).
  const sheetTabs = on => {
    const sn = $('#subnav'); if (!sn) return '';
    sn.innerHTML = SHEET_TABS.map(([k, l]) => `<a class="${k === on ? 'on' : ''}" href="#/sheets/${k}">${t(l)}</a>`).join('');
    const cur = $('a.on', sn); sn.scrollLeft = cur ? cur.offsetLeft - sn.offsetLeft - 40 : 0; // phones: one row that scrolls sideways
    if (sn.hidden) { sn.hidden = false; setTimeout(() => window.dispatchEvent(new Event('resize'))); }
    return '';
  };
  // Old links (#/sheets/eras, #/sheets/languages) land on the matching new sheet.
  function viewSheets(id) { return ['karte', 'map', 'languages'].includes(id) ? viewWorldMap() : ['orte', 'places'].includes(id) ? viewPlaces() : ['fakten', 'facts'].includes(id) ? viewFacts() : ['kleidung', 'clothes', 'outfits'].includes(id) ? viewDecadeSheet('clothes', 'kleidung') : ['autos', 'cars'].includes(id) ? viewDecadeSheet('cars', 'autos') : ['technik', 'tech', 'technology'].includes(id) ? viewDecadeSheet('tech', 'technik') : viewTimeline(); }

  /* ---------------- progress ---------------- */
  function viewStats() {
    setNav('stats');
    const s = stats();
    const ids = [...new Set([...Object.keys(MODES), ...Object.keys(s.modes)])].filter(k => s.modes[k]);
    app.innerHTML = `<section>
      <p class="eyebrow">${t('Your training')}</p><h1>${t('Progress')}</h1>
      ${reviewList().length ? pileBar(reviewList()) : ''}
      ${ids.length ? `<div class="grid statgrid">${ids.map(k => { const m = s.modes[k], M = MODES[k] || { title: k, icon: '', hue: 30 }, avg = Math.round(m.pts / m.rounds); return `<div class="card statcard" style="--h:${M.hue}">
        <div class="sc-top"><div class="ring sm" style="--p:${avg / 10}"><div><b>${avg}</b><small>${t('avg')}</small></div></div>
        <div><h3>${M.icon} ${M.title}</h3><p class="sub small">${t('{n} rounds · {p}% spot on', { n: m.rounds, p: Math.round(100 * m.perfect / m.rounds) })}</p>${MODES[k] ? `<a class="btn sm" href="#/mode/${k}">${t('Train ▶')}</a>` : ''}</div></div>
        ${Object.keys(m.miss).length ? `<p class="weakhead">${t('Weak spots')} <small>${t('(come up more often)')}</small></p><ul class="weak">${Object.entries(m.miss).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([key, n]) => `<li><span>${esc(m.labels[key] || key)}</span><small>×${n}</small></li>`).join('')}</ul>` : `<p class="sub small">${t('No weak spots right now.')}</p>`}</div>`; }).join('')}</div>` : `<div class="panel narrow empty-state"><p>${t('No rounds played yet.')}</p><a class="btn primary" href="#/">${t('Start training ▶')}</a></div>`}
      ${s.games.length ? `<h2>${t('Recent games')}</h2><div class="panel tablewrap"><table class="mini"><tbody>${s.games.slice(0, 15).map(g => `<tr><td>${new Date(g.at).toLocaleString(I.locale)}</td><td>${(MODES[g.mode] || { icon: '' }).icon} ${(MODES[g.mode] || { title: g.mode }).title}</td><td class="num"><span class="bar"><i style="width:${g.max ? g.pts / g.max * 100 : 0}%"></i></span>${g.pts.toLocaleString(I.locale)} / ${g.max.toLocaleString(I.locale)}</td><td>${g.seed ? '<span class="pill">challenge ' + esc(g.seed) + '</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="row"><button class="btn ghost" id="reset">${t('Reset progress')}</button><button class="btn ghost" id="cache">${t('Clear image cache ({n})', { n: Wiki.cacheSize() })}</button></div>
    </section>`;
    $('#reset').onclick = () => { if (confirm(t('Reset all progress, including your missed-photos pile?'))) { store.set(STATS, { modes: {}, games: [] }); store.set(REVIEW, []); viewStats(); } };
    $('#cache').onclick = () => { Wiki.clearCache(); Sources.clearCache(); toast(t('Image cache cleared')); viewStats(); };
  }

  /* ---------------- timeline (Zeitstrahl): one classic example per decade for cars, hair and clothes ---------------- */
  const decLabel = d => `${d}${LANG === 'de' ? 'er' : 's'}`;
  const KIND_L = { helmet: 'Helmet', uniform: 'Uniform', rifle: 'Rifle', truck: 'Truck', women: 'Women', men: 'Men', beard: 'Beard',
    wclothes: "Women's clothes", mclothes: "Men's clothes", wacc: "Women's accessory", macc: "Men's accessory" };
  // A picture card, opening the lightbox: a fixed Commons file (file), else the lead picture of a Wikipedia article (w).
  // Both come from img/fixed/ when there is a copy (tools/fetch_images.py).
  const fileThumb = (f, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.replace(/^File:/, '').replace(/ /g, '_'))}?width=${w}`;
  function picCard(x, inner, fn) {
    if (!x.file) return leadCard(x.w, inner, fn, x.cat);
    if (Wiki.localFile(x.file)) return localCard(Wiki.localFile(x.file), inner, fn);
    return `<div class="card pic" tabindex="0" data-lb="${lb(() => Object.assign({ file: x.file }, fn()))}"><img src="${esc(fileThumb(x.file, 400))}" data-full="${esc(fileThumb(x.file, 1280))}" alt="" loading="lazy" decoding="async">${inner}</div>`;
  }
  // Click and drag a strand to move through time (touch screens swipe natively). A drag doesn't open the picture under it.
  function dragSideways(el) {
    let st = null, moved = false;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      st = { x: e.clientX, l: el.scrollLeft }; moved = false;
    });
    el.addEventListener('pointermove', e => {
      if (!st) return;
      const dx = e.clientX - st.x;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('dragging'); el.setPointerCapture(e.pointerId); }
      if (moved) { e.preventDefault(); el.scrollLeft = st.l - dx; }
    });
    const end = () => { st = null; el.classList.remove('dragging'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    el.addEventListener('dragstart', e => e.preventDefault());
  }
  // How many years later a look reaches other regions, for one strand of the timeline.
  const lagBox = s => { const P = I.pick; return `<div class="lagbox"><h3>⏳ ${t('Delay by region')} <small>${t('years behind the trend (estimate)')}</small></h3>
          <ul class="lag">${s.lag.map(l => `<li><span class="lag-r">${esc(P(l.r))}</span><b class="lag-v${/^±/.test(l.v) ? ' zero' : ''}">${esc(l.v)}</b><span class="lag-n">${esc(P(l))}</span></li>`).join('')}</ul>
        </div>`; };
  function viewTimeline() {
    setNav('sheets'); LB = [];
    const TL = D.timeline, P = I.pick;
    const strands = TL.strands;
    const name = e => LANG === 'de' && e.n_de ? e.n_de : e.n;
    const card = (s, e, x) => picCard(x, `<div class="cap">${x.k ? `<small class="kind">${t(KIND_L[x.k] || x.k)}</small>` : ''}<b>${esc(name(x))}</b>${x.y ? `<small>${esc(x.y)}</small>` : ''}</div>`,
      () => ({ title: `${decLabel(e.d)} · ${esc(name(x))}`, body: `<p class="tl-y">${s.icon} ${esc(P(s.title))}${x.k ? ' · ' + t(KIND_L[x.k] || x.k) : ''} · ${esc(x.y || e.y)}</p><p>${esc(P(e))}</p>` }));
    app.innerHTML = `<section class="timeline">
      <p class="eyebrow">${t('Cheat sheets')}</p>${sheetTabs('zeitstrahl')}<h1>📅 ${t('Timeline')}</h1>
      <p class="sub about">${esc(P(TL.about))}</p>
      <p class="sub small tl-hint">🖱️ ${t('Click and drag a strand to move through time.')}</p>
      ${strands.map(s => `<section class="strand s-${s.id}" id="tl-${s.id}">
        <div class="strandhead"><h2>${s.icon} ${esc(P(s.title))}</h2><small class="sub">${esc(P(s.sub || ''))}</small>${D.sheets[s.id] ? `<a class="btn sm ghost" href="#/sheets/${s.id === 'cars' ? 'autos' : 'kleidung'}">${t('More detail ▶')}</a>` : ''}</div>
        <div class="strahl"><div class="strahl-track">${s.eras.map(e => `<div class="era">
          <div class="era-dot"><b>${decLabel(e.d)}</b><small>${esc(e.y)}</small></div>
          <div class="stack">${(e.items || [e]).map(x => card(s, e, x)).join('')}</div>
          <p class="era-note">${esc(P(e))}</p></div>`).join('')}</div></div>
        ${lagBox(s)}</section>`).join('')}
      <p class="sub small">${t('Rough estimate: how many years a look reaches the street later than where it started. In a photo, the newest thing you see still gives the earliest possible year.')}</p>
    </section>`;
    // The chapters (cars, hair, clothes, military) are a third bar in the sticky header.
    const s2 = $('#subnav2');
    if (s2) {
      s2.innerHTML = strands.map(s => `<a href="#tl-${s.id}" data-jump="tl-${s.id}">${s.icon} ${esc(P(s.title))}</a>`).join('');
      s2.hidden = false; setTimeout(() => window.dispatchEvent(new Event('resize')));
    }
    $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $$('.strahl').forEach(dragSideways);
    loadLeads();
  }

  /* ---------------- world map (Karte): flags, domain endings and languages ---------------- */
  // Every language spoken in two or more countries gets its own colour, the same on the map and in the list.
  const LANG_COLORS = ['#f0a83c', '#3d8be8', '#e5484d', '#2fa35f', '#a259d9', '#13b5c4', '#ff7ab6', '#8b5a2b', '#c9d941', '#1f4fa8', '#ffe066', '#0f8f7a',
    '#ff6a00', '#7a6cf0', '#9e1f3a', '#6b8e23', '#ffb3a7', '#5cc8ff', '#c48b9f', '#40e0a0', '#d4a5ff', '#556b2f', '#00ced1', '#ff1493'];
  const LANG_SOLO = '#8a8178';
  function langColors(list) {
    const n = {}; list.forEach(c => (c.langs || []).forEach(l => { n[l] = (n[l] || 0) + 1; }));
    const prim = {}; list.forEach(c => { const l = (c.langs || [])[0]; if (l) prim[l] = (prim[l] || 0) + 1; });
    // Only languages of two or more countries get a colour, each its own; the most widespread get the most distinct ones.
    const shared = Object.keys(n).filter(l => n[l] > 1).sort((a, b) => (prim[b] || 0) - (prim[a] || 0) || n[b] - n[a] || a.localeCompare(b));
    const col = {}; shared.forEach((l, i) => { col[l] = LANG_COLORS[i] || `hsl(${Math.round((i * 137.508) % 360)} ${[70, 55, 85][i % 3]}% ${[52, 40, 64][i % 3]}%)`; });
    return { col: l => col[l] || LANG_SOLO, has: l => !!col[l], shared, n };
  }
  // Country outlines (data/world.js, ~550 KB) load only when the map is opened.
  let worldReq = null;
  const loadWorld = () => worldReq || (worldReq = window.TT_WORLD ? Promise.resolve(window.TT_WORLD) : new Promise(res => {
    const s = document.createElement('script'); s.src = 'data/world.js';
    s.onload = () => res(window.TT_WORLD || null); s.onerror = () => { worldReq = null; res(null); };
    document.head.appendChild(s);
  }));
  /* Quick facts about a language for the map cheat sheet: script, letters that give it away, everyday words and sign words.
   * From data/languages.json where it has the language, otherwise from this short list. */
  const LANG_FACTS = {
    English: ['Latin', 'no accents at all', 'street, road, exit, parking, pharmacy, open, sale, way out (UK) / exit (US)', 'UK: "Way out", "Car park", "Chemist"; US: "Exit", "Parking lot", "Drugstore"'],
    German: ['Latin', 'ä ö ü ß, long compound words, nouns capitalised', 'Straße, Ausfahrt, Einfahrt, Apotheke, Bäckerei, geöffnet, Rathaus', 'Austria: "Trafik", "Jänner"; Switzerland: no ß ("Strasse")'],
    Dutch: ['Latin', 'ij, double vowels (aa, ee, oo, uu)', 'straat, uitgang, ingang, apotheek, fietspad, gesloten, te koop', 'Belgium (Flemish) looks the same; "-straat" and "-weg" everywhere'],
    Swahili: ['Latin', 'no special letters, many words start with ki-, wa-, m-', 'karibu (welcome), duka (shop), hoteli, barabara (road), soko (market)', 'East Africa: Kenya, Tanzania, Uganda; signs often mixed with English'],
    Afrikaans: ['Latin', 'ê ë ô, "die" for "the"', 'straat, uitgang, apteek, winkel, verbode, welkom', 'Close to Dutch: "uitgang" but "apteek", "nie ... nie"'],
    Irish: ['Latin', 'á é í ó ú (síneadh fada), bh, mh', 'sráid (street), fáilte (welcome), oifig an phoist (post office), amach (exit)', 'Shown above English on Irish road signs; Irish only in the Gaeltacht areas'],
    Welsh: ['Latin', 'll, dd, w and y as vowels', 'stryd (street), croeso (welcome), allanfa (exit), araf (slow)', 'Bilingual signs in Wales, Welsh usually first'],
    Maltese: ['Latin', 'ħ ġ ż ċ, "għ"', 'triq (street), ħanut (shop), spiżerija (pharmacy), merħba (welcome)', 'Arabic grammar in Latin letters, plenty of Italian and English loanwords'],
    Basque: ['Latin', 'tx, tz, k where Spanish has c, -ak plurals', 'kalea (street), irteera (exit), ongi etorri (welcome), udala (town hall)', 'Next to Spanish on signs in the Basque Country and Navarre'],
    Uzbek: ['Latin (older signs Cyrillic)', 'oʻ, gʻ, sh, ch', 'koʻchasi (street), chiqish (exit), dorixona (pharmacy), xush kelibsiz (welcome)', 'Mixed Latin and Cyrillic signs on the same street'],
    Azerbaijani: ['Latin', 'ə (schwa), ş ç ğ ı ö ü', 'küçəsi (street), çıxış (exit), aptek (pharmacy), xoş gəlmisiniz (welcome)', 'Like Turkish, but the ə gives it away'],
    Amharic: ["Ge'ez (Ethiopic) syllables", 'ሀ ለ ሐ መ … each sign is a syllable', 'selam (hello), megbiya (entrance), mewcha (exit)', 'Only Ethiopia (and Eritrea for Tigrinya) uses this script'],
    Nepali: ['Devanagari', 'same script as Hindi', 'सडक (road), बाटो (way), नमस्ते (hello), पसल (shop)', 'Looks like Hindi; mountains, Kathmandu temples and prayer flags help'],
    Somali: ['Latin', 'double vowels (aa, oo), x and q a lot', 'waddo (road), suuq (market), soo dhowow (welcome), farmashiye', 'Lots of x and q: "xaafad", "qaybta"'],
    Hausa: ['Latin (also Arabic script)', 'ɓ ɗ ƙ ƴ hooked letters', 'sannu (hello), kasuwa (market), hanya (road)', 'Northern Nigeria and Niger, signs mostly English or French'],
    Zulu: ['Latin', 'words start with um-, i-, ku-, aba-; clicks as c, q, x', 'sawubona (hello), umgwaqo (road), ngena (enter), phuma (exit)', 'South Africa: shown next to English and Afrikaans'],
    Malagasy: ['Latin', 'no c, q, u, w, x; words end in -y', 'arabe (avenue), fivoahana (exit), tongasoa (welcome)', 'Madagascar: signs often in French too'],
    Quechua: ['Latin', 'q, k, ll, ch, apostrophes (k\'a)', 'ñan (road), allillanchu (hello), wasi (house)', 'Peru and Bolivia, almost always next to Spanish']
  };
  function langInfo(l, n) {
    const LN = I.langName, LD = D.languages.items.filter(x => x.n === l || x.n.startsWith(l + ' (') || (l === 'Persian' && x.n.startsWith('Persian')) || (l === 'Filipino' && x.n.startsWith('Filipino')));
    const ex = LANG_FACTS[l];
    const rows = LD.length ? LD.map(x => `<div class="wi-var">${LD.length > 1 ? `<h4>${esc(x.n)}</h4>` : ''}
        <p><b>${t('Script')}:</b> ${esc(x.script || '')}${x.uniq ? ` · <b>${t('Give-away letters')}:</b> <span class="wi-uniq">${esc(x.uniq)}</span>` : ''}</p>
        ${x.words ? `<p><b>${t('Example words')}:</b> ${esc(x.words)}</p>` : ''}
        ${x.s && x.s.length ? `<p><b>${t('On signs')}:</b> ${x.s.slice(0, 5).map(w => `<span class="wi-sign">${esc(w)}</span>`).join(' ')}</p>` : ''}
        ${x.vs ? `<p class="sub small">${esc(x.vs)}</p>` : ''}</div>`).join('')
      : ex ? `<p><b>${t('Script')}:</b> ${esc(ex[0])} · <b>${t('Give-away letters')}:</b> <span class="wi-uniq">${esc(ex[1])}</span></p>
        <p><b>${t('Example words')}:</b> ${esc(ex[2])}</p><p class="sub small">${esc(ex[3])}</p>`
      : `<p class="sub small">${t('No example words for this language yet.')}</p>`;
    return `<h3>🗣️ ${esc(LN(l))} <small>${t('{n} countries', { n })}</small></h3>${rows}`;
  }
  // Map countries whose flag file is not called 'Flag of <name>.svg' (Saint Martin officially flies the French flag).
  const EXTRA_FLAGS = { 'Macao S.A.R': 'Flag of Macau.svg', 'Saint Martin': 'Flag of France.svg' };
  function viewWorldMap() {
    setNav('sheets');
    const list = countries.slice().sort((a, b) => I.countryName(a.c).localeCompare(I.countryName(b.c), I.locale));
    const EXTRA = window.TT_EXTRA || {}; // the other countries on the map (outline + languages only), once data/world.js is loaded
    let LC = langColors(list.concat(Object.keys(EXTRA).map(c => ({ c, langs: EXTRA[c] })))); const LN = I.langName, CN = I.countryName;
    const flagSrc = (f, w) => flagImg(f, w).src;
    const chip = l => `<button type="button" class="lchip" data-l="${esc(l)}" style="--lc:${LC.col(l)}">${esc(LN(l))}</button>`;
    app.innerHTML = `<section class="worldmap">
      <p class="eyebrow">${t('Cheat sheets')}</p>${sheetTabs('karte')}<h1>🗺️ ${t('Map')}</h1>
      <p class="sub about">${t('Flags, domain endings and languages of {n} countries. Search by country, domain ending or language.', { n: list.length })}</p>
      <div class="wm-modes" role="tablist">
        <button type="button" role="tab" data-mode="langs">🗣️ ${t('Countries by language')}</button>
        <button type="button" role="tab" data-mode="flags">🏳️ ${t('Flags in the country')}</button>
      </div>
      <div class="wm-legend" id="wmlegend"><h3>${t('Languages shared by several countries')}</h3>
        <div class="lchips" id="wmchips"></div>
        <p class="sub small">${t('Every language spoken in two or more countries has its own colour; countries with several of them are striped. Grey: a language of only one country. Click a language to show every country where it is spoken.')}</p></div>
      <p class="sub small" id="wmflaghint" hidden>${t('Every country is filled with its flag; small ones show a little flag that grows as you zoom in. Search a country to fly to it, or click one for details.')}</p>
      <div class="wm-tools"><input class="search" id="wmq" type="search" placeholder="${esc(t('Search: country, .de, Spanish…'))}" autocomplete="off"><span class="pill" id="wmn"></span><button class="btn sm ghost" id="wmclear">${t('Clear')}</button></div>
      <div class="wm-body">
        <div class="wm-list" id="wmlist">${list.map((c, i) => `<div class="wm-row" data-i="${i}" tabindex="0">
          <img class="wm-flag" src="${esc(flagSrc(c.flag, 80))}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">
          <div class="wm-main"><b>${esc(CN(c.c))}</b>${CN(c.c) !== c.c ? ` <small>${esc(c.c)}</small>` : ''}
            <div class="wm-tld">${c.tld.map(d => `<code>${esc(d)}</code>`).join('')}</div>
            <div class="wm-langs">${(c.langs || []).map(chip).join('')}</div></div></div>`).join('')}
          <p class="sub empty" id="wmnone" hidden>${t('Nothing matches.')}</p></div>
        <div class="wm-mapwrap">${hasMap() ? `<div id="lmap" class="wm-map"><div class="loading"><span class="spinner"></span>${t('Loading the map…')}</div></div>` : `<p class="sub center">${t('The map could not load (is cdnjs or the map tile server blocked?).')}</p>`}
          <div class="wm-info panel" id="wminfo" hidden></div></div>
      </div></section>`;
    const hay = list.map(c => [c.c, CN(c.c), c.cap[0], ...c.tld, ...(c.langs || []), ...(c.langs || []).map(l => I.LANG_DE[l] || l)].join(' ').toLowerCase());
    const rows = $$('.wm-row');
    let map = null, pm = null, only = null, mode = store.get('tt_map_mode', 'langs') === 'flags' ? 'flags' : 'langs', match = list.map(() => true), EXL = {}, exDone = false; const wmBox = $('#wmlist');
    const idx = new Map(list.map((c, i) => [c.c, i])), flagImgs = {};
    const popup = c => `<div class="wm-pop"><img src="${esc(flagSrc(c.flag, 160))}" alt=""><b>${esc(CN(c.c))}</b><br><small>${esc(c.cap[0])}</small>
      <p>${c.tld.map(d => `<code>${esc(d)}</code>`).join(' ')}</p><p>${(c.langs || []).map(l => `<span class="dot" style="background:${LC.col(l)}"></span>${esc(LN(l))}`).join('<br>')}</p>
      ${c.ftell ? `<p class="small">🏳️ ${esc(c.ftell)}</p>` : ''}${c.dtell ? `<p class="small">🌐 ${esc(c.dtell)}</p>` : ''}</div>`;
    const legend = () => { $('#wmchips').innerHTML = LC.shared.map(l => `<span class="lwrap">${chip(l)}<small class="lcount">${LC.n[l]}</small></span>`).join('') + `<span class="lchip solo" style="--lc:${LANG_SOLO}">${t('only in one country')}</span>`; };
    legend();
    const exFlag = name => EXTRA_FLAGS[name] || 'Flag of ' + name + '.svg';
    // A country's full name finds only that country ("Russia", not everywhere Russian is spoken).
    const named = (c, v) => c.toLowerCase() === v || CN(c).toLowerCase() === v;
    const exact = v => !!v && (list.some(c => named(c.c, v)) || Object.keys(EXL).some(n => named(n, v)));
    const exMatch = (name, v) => only ? EXL[name].includes(only) : !v || (exact(v) ? named(name, v) : exHay(name).includes(v));
    const exHay = name => [name, CN(name), ...EXL[name], ...EXL[name].map(l => I.LANG_DE[l] || l)].join(' ').toLowerCase();
    // How a country is printed: its flag, or the colours of its shared languages (striped if several, grey if none);
    // with a language picked, that language's colour where it is spoken.
    const styleOf = id => {
      const i = idx.get(id), ls = i != null ? list[i].langs || [] : EXL[id] || [];
      const on = i != null ? match[i] : exMatch(id, $('#wmq') ? $('#wmq').value.trim().toLowerCase() : '');
      if (mode === 'flags') return { on, img: flagImgs[id] };
      const sh = ls.filter(LC.has);
      return { on, colors: only ? [on ? LC.col(only) : '#3a3129'] : sh.length ? sh.map(LC.col) : [LANG_SOLO] };
    };
    // Flag pictures load the first time the flag map is opened; the map is printed again once they are there.
    const loadFlags = () => {
      const all = list.map(c => [c.c, c.flag]).concat(Object.keys(EXL).map(n => [n, exFlag(n)])).filter(([id]) => !flagImgs[id]);
      return Promise.all(all.map(([id, f]) => new Promise(res => { const im = flagImgs[id] = new Image(); im.onload = im.onerror = res; im.src = flagSrc(f, 640); })));
    };
    const setMode = m => {
      mode = m; store.set('tt_map_mode', m);
      $$('.wm-modes button').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      $('#wmlegend').hidden = m === 'flags'; $('#wmflaghint').hidden = m !== 'flags';
      if (!pm) return;
      if (m === 'flags') loadFlags().then(() => { if (pm && mode === 'flags') pm.relayout(); }); else pm.relayout();
    };
    const paint = () => { if (pm) pm.repaint(); };
    // Fly to a country and open its details.
    const visit = id => {
      if (!pm || !pm.bounds(id)) return;
      const b = pm.bounds(id), c = b.getCenter(), top = Math.min(b.getNorth(), Math.max(62, c.lat)); // the details open above the country, not over its flag (in the far north there is no room)
      map.closePopup(); map.stop(); map.once('moveend', () => details(id, [top, c.lng]));
      map.flyToBounds(b.pad(0.1), { maxZoom: 7, duration: 0.6, paddingTopLeft: [0, Math.min(230, map.getSize().y * 0.45)] });
      $('.wm-mapwrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    const details = (id, ll) => L.popup({ maxWidth: 260 }).setLatLng(ll).setContent(popup(idx.has(id) ? list[idx.get(id)] : { c: id, flag: exFlag(id), cap: [''], tld: [], langs: EXL[id] })).openOn(map);
    const apply = (fly) => {
      const v = $('#wmq').value.trim().toLowerCase(); let n = 0; const full = exact(v);
      list.forEach((c, i) => {
        const show = only ? (c.langs || []).includes(only) : !v || (full ? named(c.c, v) : hay[i].includes(v));
        match[i] = show; rows[i].hidden = !show; n += show;
      });
      // The other countries on the map (no flag/domain data) join the list when a language or search matches them.
      $$('.wm-row[data-x]').forEach(r => { const show = !!(only || v) && exMatch(r.dataset.x, v); r.hidden = !show; n += show; });
      $('#wmn').textContent = t('{n} countries', { n }); $('#wmnone').hidden = n > 0;
      // Quick facts and example words for the language picked (or typed in full).
      const lname = only || LC.shared.concat(Object.keys(LC.n)).find(l => l.toLowerCase() === v || LN(l).toLowerCase() === v);
      $('#wminfo').hidden = !lname; if (lname) $('#wminfo').innerHTML = langInfo(lname, n);
      $$('.lchip[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === only));
      paint();
      if (map && fly && (v || only)) {
        const bs = list.filter((c, i) => match[i]).map(c => c.c).concat($$('.wm-row[data-x]:not([hidden])').map(r => only ? '' : r.dataset.x)).map(pm.bounds).filter(Boolean);
        if (bs.length) map.flyToBounds(bs.reduce((a, b) => a.extend(b), L.latLngBounds(bs[0].getSouthWest(), bs[0].getNorthEast())).pad(0.15), { maxZoom: bs.length > 1 ? 5 : 7, duration: 0.6 });
      }
    };
    $('#wmq').oninput = () => { only = null; apply(true); };
    $('#wmq').onkeydown = e => { if (e.key !== 'Enter') return; const v = e.target.value.trim().toLowerCase(), found = $$('.wm-row:not([hidden])'), r = found.find(x => $('.wm-main', x).textContent.trim().toLowerCase().startsWith(v)) || found[0]; if (r && v) visit(r.dataset.x || list[+r.dataset.i].c); };
    $$('.wm-modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    $('#wmclear').onclick = () => { only = null; $('#wmq').value = ''; apply(); if (map) map.flyTo([30, 15], 2, { duration: 0.6 }); };
    const root = $('.worldmap');
    root.addEventListener('click', e => {
      const b = e.target.closest('.lchip[data-l]');
      if (b) { if (mode === 'flags') setMode('langs'); only = only === b.dataset.l ? null : b.dataset.l; $('#wmq').value = only ? LN(only) : ''; apply(true); return; }
      const r = e.target.closest('.wm-row'); if (r) visit(r.dataset.x || list[+r.dataset.i].c);
    });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.wm-row')) e.target.click(); });
    setMode(mode); apply();
    // The other countries (outline and languages only, from data/world.js) join the list, so a language lists every country that speaks it.
    loadWorld().then(() => {
      const box0 = $('#wmlist'); if (!box0 || box0 !== wmBox || exDone) return;
      exDone = true;
      const EX = EXL = window.TT_EXTRA || {};
      const box = $('#wmlist'), known = new Set(list.map(c => c.c));
      Object.keys(EX).filter(n => !known.has(n)).forEach(name => box.insertAdjacentHTML('beforeend', `<div class="wm-row" data-x="${esc(name)}" tabindex="0" hidden>
          <img class="wm-flag" src="${esc(flagSrc(exFlag(name), 80))}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">
          <div class="wm-main"><b>${esc(CN(name))}</b><div class="wm-langs">${EX[name].map(chip).join('')}</div></div></div>`));
      $$('.wm-row', box).sort((a, b) => $('b', a).textContent.localeCompare($('b', b).textContent, I.locale)).forEach(r => box.insertBefore(r, $('#wmnone')));
      LC = langColors(list.concat(Object.keys(EX).map(c => ({ c, langs: EX[c] })))); legend();
      $$('.wm-langs .lchip[data-l]').forEach(b => b.style.setProperty('--lc', LC.col(b.dataset.l)));
      apply();
    });
    if (!hasMap()) return;
    loadWorld().then(W => {
      const el = $('#lmap'); if (!el || !el.isConnected) return;
      el.innerHTML = '';
      map = learnMap = newMap(el, { plain: true, minZoom: 2, maxZoom: 8, worldCopyJump: false, maxBounds: [[-75, -200], [85, 220]] });
      map.attributionControl.addAttribution(`${t('Map data')}: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a>`);
      map.setView([30, 15], 2);
      const P = window.TT_PRINT || {}, polys = c => (W && W[c]) || [];
      const tiny = geo => { const pts = geo.flat(2); return ![0, 1].some(k => Math.max(...pts.map(p => p[k])) - Math.min(...pts.map(p => p[k])) >= 1.2); };
      const spot = c => (P.spots || {})[c];
      const shapes = list.map(c => {
        const geo = polys(c.c), small = tiny(geo); // small countries (Malta, Singapore, Tuvalu…) get a marker, so they can be found zoomed out
        return { id: c.c, name: CN(c.c), polys: geo, small, at: small || !spot(c.c) ? [c.cap[2], c.cap[1]] : spot(c.c) };
      }).concat(Object.keys(EXL).filter(n => polys(n).length).map(n => ({ id: n, name: CN(n), polys: polys(n), small: tiny(polys(n)), minor: true, at: spot(n) })));
      pm = PrintMap(map, {
        shapes, lakes: P.lakes, land: P.land,
        cities: (P.cities || []).map(([en, de, lon, lat, z, cap]) => ({ name: (LANG === 'de' && de) || en, at: [lon, lat], z, cap }))
      }, styleOf);
      const tipOf = id => {
        const c = idx.has(id) ? list[idx.get(id)] : { tld: [], langs: EXL[id] };
        return `<b>${esc(CN(id))}</b>${c.tld.length ? ` · ${esc(c.tld.join(' '))}` : ''}<br>${(c.langs || []).map(LN).map(esc).join(', ')}`;
      };
      const tip = L.tooltip({ sticky: true, direction: 'right', offset: [12, 0] }); let over = null;
      const leave = () => { over = null; map.closeTooltip(tip); el.style.cursor = ''; };
      map.on('mousemove', e => {
        const id = pm.at(e.latlng); if (!id) return leave();
        if (id !== over) { over = id; tip.setContent(tipOf(id)); el.style.cursor = 'pointer'; }
        tip.setLatLng(e.latlng); if (!map.hasLayer(tip)) map.openTooltip(tip);
      });
      map.on('mouseout zoomstart dragstart', leave);
      map.on('click', e => {
        const id = pm.at(e.latlng); if (!id) return;
        leave(); details(id, e.latlng);
        const r = idx.has(id) ? rows[idx.get(id)] : $$('.wm-row[data-x]').find(x => x.dataset.x === id);
        if (r && !r.hidden) { r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1200); }
      });
      setMode(mode);
      setTimeout(() => { if (el.isConnected) { map.invalidateSize(); apply(); } }, 60);
    });
  }

  /* ---------------- places (Orte): how to tell look-alike cities apart, one classic picture per city ---------------- */
  function viewPlaces() {
    setNav('sheets'); LB = [];
    const PL = D.places, P = I.pick;
    const name = c => LANG === 'de' && c.n_de ? c.n_de : c.n;
    app.innerHTML = `<section class="places">
      <p class="eyebrow">${t('Cheat sheets')}</p>${sheetTabs('orte')}<h1>🏙️ ${t('Places')}</h1>
      <p class="sub about">${esc(P(PL.about))}</p>
      <div class="chips">${PL.groups.map(g => `<a class="chip" href="#pl-${g.id}" data-jump="pl-${g.id}">${g.icon} ${esc(P(g.title))}</a>`).join('')}</div>
      <div class="sheettools"><input class="search" id="plq" type="search" placeholder="${esc(t('Filter… (e.g. trams, tiles, left)'))}" autocomplete="off"></div>
      ${PL.groups.map(g => `<section class="plgroup" id="pl-${g.id}" data-g>
        <h2>${g.icon} ${esc(P(g.title))}</h2>
        <p class="pllead">🔎 <b>${t('How to tell them apart')}:</b> ${esc(P(g.lead))}</p>
        <div class="plgrid">${g.cities.map(c => { const lbox = when => () => ({ title: `${esc(name(c))} · ${when} <small>${esc(I.countryName(c.c))}</small>`, body: `<p>${esc(P(c))}</p><p class="sub small">${g.icon} ${esc(P(g.title))}</p>` });
          return `<div class="plcity" data-city><div class="plpics">
          ${c.old ? picCard(c.old, `<span class="pltag">${esc(c.old.y || '1950s/60s')}</span>`, lbox(esc(c.old.y || ''))) : ''}
          ${picCard({ w: c.w }, `<span class="pltag now">${t('Today')}</span>`, lbox(t('Today')))}</div>
          <div class="pltext"><h3>${esc(name(c))} <small>${esc(I.countryName(c.c))}</small></h3><p>${esc(P(c))}</p></div></div>`; }).join('')}</div>
      </section>`).join('')}
      <p class="sub empty" id="plnone" hidden>${t('Nothing matches.')}</p>
    </section>`;
    $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('#plq').oninput = e => {
      const v = e.target.value.trim().toLowerCase(); let any = false;
      $$('[data-g]').forEach(gr => {
        const whole = !v || $('.pllead', gr).textContent.toLowerCase().includes(v) || $('h2', gr).textContent.toLowerCase().includes(v);
        let n = 0;
        $$('[data-city]', gr).forEach(c => { const show = whole || c.textContent.toLowerCase().includes(v); c.hidden = !show; n += show; });
        gr.hidden = !n; any = any || n > 0;
      });
      $('#plnone').hidden = any;
    };
    loadLeads();
  }

  /* Simple drawings for the Facts sheet where no clean, comparable photos exist: roads from above, kerbs, traffic lights. */
  const DIAG = (() => {
    const sv = b => `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg" role="img">${b}</svg>`;
    const road = inner => sv(`<rect width="160" height="100" fill="#7d8a6a"/><rect y="18" width="160" height="64" fill="#4a4a4d"/>${inner}`);
    const edge = (c = '#fff') => `<rect y="22" width="160" height="3" fill="${c}"/><rect y="75" width="160" height="3" fill="${c}"/>`;
    const dash = (y, c = '#fff') => Array.from({ length: 6 }, (_, i) => `<rect x="${i * 28 + 4}" y="${y}" width="16" height="3" fill="${c}"/>`).join('');
    const kerb = stripes => sv(`<rect width="160" height="100" fill="#4a4a4d"/><rect y="0" width="160" height="40" fill="#b9b2a6"/>${stripes.map((c, i) => `<rect x="${i * 20}" y="40" width="20" height="16" fill="${c}"/>`).join('')}`);
    const alt = (a, b) => Array.from({ length: 8 }, (_, i) => i % 2 ? b : a);
    const lamp = (x, y, c, on) => `<circle cx="${x}" cy="${y}" r="7" fill="${on ? c : '#2b2b2b'}"/>`;
    const head = (x, y, on, horiz) => horiz
      ? `<rect x="${x}" y="${y}" width="52" height="20" rx="4" fill="#111"/>${lamp(x + 10, y + 10, '#3fcf6b', on === 'g')}${lamp(x + 26, y + 10, '#f2b134', on === 'a')}${lamp(x + 42, y + 10, '#e5484d', on === 'r')}`
      : `<rect x="${x}" y="${y}" width="20" height="52" rx="4" fill="#111"/>${lamp(x + 10, y + 10, '#e5484d', on === 'r' || on === 'ra')}${lamp(x + 10, y + 26, '#f2b134', on === 'a' || on === 'ra')}${lamp(x + 10, y + 42, '#3fcf6b', on === 'g')}`;
    const sky = b => sv(`<rect width="160" height="100" fill="#cfe3f2"/>${b}`);
    return {
      'road-yellow': road(edge() + '<rect y="47" width="160" height="2.5" fill="#f2c232"/><rect y="51" width="160" height="2.5" fill="#f2c232"/>'),
      'road-white': road(edge() + dash(48)),
      'road-jp': road(edge() + '<rect y="48" width="160" height="3" fill="#f2c232"/>'),
      'road-nz': road(edge() + dash(46) + '<rect y="52" width="160" height="2.5" fill="#f2c232"/>'),
      'road-dyl': road(dash(48) + '<rect y="20" width="160" height="2" fill="#f2c232"/><rect y="24" width="160" height="2" fill="#f2c232"/><rect y="74" width="160" height="2" fill="#f2c232"/><rect y="78" width="160" height="2" fill="#f2c232"/>'),
      'road-sa': road('<rect y="22" width="160" height="3" fill="#f2c232"/><rect y="75" width="160" height="3" fill="#f2c232"/>' + dash(48)),
      'kerb-bw': kerb(alt('#111', '#f5f5f5')), 'kerb-yb': kerb(alt('#f2c232', '#111')), 'kerb-rw': kerb(alt('#d6343a', '#f5f5f5')), 'kerb-blw': kerb(alt('#2f6fd6', '#f5f5f5')),
      'tl-wire': sky('<line x1="0" y1="14" x2="160" y2="22" stroke="#222" stroke-width="2"/>' + `<rect x="0" y="10" width="6" height="90" fill="#555"/><rect x="154" y="18" width="6" height="82" fill="#555"/>` + head(46, 18, 'r') + head(96, 20, 'g')),
      'tl-horiz': sky('<rect x="10" y="20" width="6" height="80" fill="#888"/><rect x="10" y="26" width="90" height="5" fill="#888"/>' + head(94, 18, 'g', true)),
      'tl-horiz-kr': sky('<rect x="10" y="20" width="6" height="80" fill="#888"/><rect x="10" y="26" width="90" height="5" fill="#888"/><rect x="94" y="18" width="52" height="20" rx="4" fill="#111"/>' + lamp(104, 28, '#e5484d', true) + lamp(120, 28, '#f2b134', false) + lamp(136, 28, '#3fcf6b', false)),
      'tl-repeat': sky('<rect x="76" y="10" width="6" height="90" fill="#555"/>' + head(82, 10, 'r') + `<rect x="84" y="66" width="12" height="28" rx="3" fill="#111"/>${lamp(90, 73, '#e5484d', true).replace('r="7"', 'r="4"')}${lamp(90, 81, '#f2b134', false).replace('r="7"', 'r="4"')}${lamp(90, 89, '#3fcf6b', false).replace('r="7"', 'r="4"')}`),
      'tl-count': sky('<rect x="56" y="20" width="6" height="80" fill="#555"/>' + head(62, 18, 'r') + '<rect x="86" y="30" width="34" height="24" rx="3" fill="#111"/><text x="103" y="49" font-size="18" font-family="monospace" fill="#e5484d" text-anchor="middle">27</text>'),
      'tl-redamber': sky('<rect x="72" y="40" width="6" height="60" fill="#555"/>' + head(65, 6, 'ra'))
    };
  })();
  const flagOf = c => { const k = D.countries.items.find(x => x.c === c); return flagImg(k ? k.flag : EXTRA_FLAGS[c] || `Flag of ${c}.svg`, 80).src; };
  // One tile of the Facts sheet or of the quick clues on the Clothes, Cars and Technology sheets; s is its section (icon, title).
  function factTile(x, s) {
    const P = I.pick, name = x => LANG === 'de' && x.n_de ? x.n_de : x.n;
    const lbox = () => ({ title: esc(name(x)), body: `<p>${esc(P(x))}</p><p class="sub small">${s.icon} ${esc(P(s.title))}</p>` });
    // Several pictures (e.g. every country's stop sign): a wide tile with a captioned strip.
    if (x.pics) return `<div class="plcity facard wide" data-city><div class="fapics">${x.pics.map(([f, c]) => f[0] === '@' ? `<div class="card pic diag">${DIAG[f.slice(1)] || ''}<small class="facap">${esc(c)}</small></div>` : picCard({ file: 'File:' + f }, `<small class="facap">${esc(c)}</small>`, () => ({ title: `${esc(name(x))} · ${esc(c)}`, body: `<p>${esc(P(x))}</p>` }))).join('')}</div>
    <div class="pltext"><h3>${esc(name(x))}</h3><p>${esc(P(x))}</p></div></div>`;
    // A list of years (hosts, winners, hemlines): a wide tile with a compact table. Row: [year, English, German if different]; the year can be [English, German] too.
    if (x.rows) return `<div class="plcity facard wide" data-city><div class="pltext"><h3>${esc(name(x))}</h3><p>${esc(P(x))}</p>
    <ul class="farows">${x.rows.map(([y, en, de]) => `<li><b>${esc([].concat(y)[LANG === 'de' && Array.isArray(y) ? 1 : 0])}</b> <span>${esc(LANG === 'de' && de ? de : en)}</span></li>`).join('')}</ul></div></div>`;
    // Countries in groups (languages, colonies): flag, name, year or languages, short note. A row's "c" picks the flag, "n" another name.
    if (x.lists) return `<div class="plcity facard wide" data-city><div class="pltext"><h3>${esc(name(x))}</h3><p>${esc(P(x))}</p>
    ${x.lists.map(g => `<div data-list>${g.t ? `<h4>${esc(P(g.t))}</h4>` : ''}<ul class="faland${g.rows[0].l ? ' langs' : ''}">${g.rows.map(r => `<li><img src="${esc(flagOf(r.c))}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'"><div><span>${esc(r.n ? name(r) : I.countryName(r.c))}</span>${r.y || r.l ? ` <b>${esc(r.y || r.l.map(I.langName).join(' · '))}</b>` : ''}${r.en ? `<small>${esc(P(r))}</small>` : ''}</div></li>`).join('')}</ul></div>`).join('')}</div></div>`;
    return `<div class="plcity facard" data-city>${x.w || x.file || x.cat ? picCard({ file: x.file, w: x.w, cat: x.cat }, '', lbox) : ''}
    <div class="pltext"><h3>${esc(name(x))}</h3><p>${esc(P(x))}</p></div></div>`; 
  }
  function viewFacts() {
    setNav('sheets'); LB = [];
    const F = D.facts, P = I.pick;
    app.innerHTML = `<section class="places facts">
      <p class="eyebrow">${t('Cheat sheets')}</p>${sheetTabs('fakten')}<h1>💡 ${t('Facts')}</h1>
      <p class="sub about">${esc(P(F.about))}</p>
      <div class="chips">${F.sections.map(s => `<a class="chip" href="#fa-${s.id}" data-jump="fa-${s.id}">${s.icon} ${esc(P(s.title))}</a>`).join('')}</div>
      <div class="sheettools"><input class="search" id="faq" type="search" placeholder="${esc(t('Filter…'))}" autocomplete="off"></div>
      ${F.sections.map(s => `<section class="plgroup" id="fa-${s.id}" data-g>
        <h2>${s.icon} ${esc(P(s.title))}</h2>
        <p class="pllead">💡 ${esc(P(s.lead))}</p>
        <div class="plgrid fagrid">${s.items.map(x => factTile(x, s)).join('')}</div>
      </section>`).join('')}
      <p class="sub empty" id="fanone" hidden>${t('Nothing matches.')}</p>
    </section>`;
    $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('#faq').oninput = e => {
      const v = e.target.value.trim().toLowerCase(); let any = false;
      $$('[data-g]').forEach(gr => {
        const whole = !v || $('.pllead', gr).textContent.toLowerCase().includes(v) || $('h2', gr).textContent.toLowerCase().includes(v);
        let n = 0;
        $$('[data-city]', gr).forEach(c => { const show = whole || c.textContent.toLowerCase().includes(v); c.hidden = !show; n += show;
          // In a country list, keep only the rows that match, unless the card's own title or text matches.
          const all = whole || $$('h3, .pltext > p', c).some(e => e.textContent.toLowerCase().includes(v));
          $$('[data-list]', c).forEach(l => {
            const head = $('h4', l), group = all || (head && head.textContent.toLowerCase().includes(v)); let k = 0;
            $$('li', l).forEach(r => { r.hidden = !(group || r.textContent.toLowerCase().includes(v)); k += !r.hidden; });
            l.hidden = !k;
          }); });
        gr.hidden = !n; any = any || n > 0;
      });
      $('#fanone').hidden = any;
    };
    loadLeads();
  }

  /* Clothes, Cars and Technology cheat sheets (data/sheets.json): quick clues, then every decade in detail.
   * The pictures are the timeline's (Technology has its own, in each era's items); Cars and Technology add
   * the decade's other models from the mode's gallery. */
  function viewDecadeSheet(id, tab) {
    setNav('sheets'); LB = [];
    const S = D.sheets[id], P = I.pick, clues = Object.assign({ icon: S.icon }, S.clues);
    const strand = D.timeline.strands.find(s => s.id === id) || S;
    const name = x => LANG === 'de' && x.n_de ? x.n_de : x.n;
    const cols = Object.keys(S.table);
    const thumbPic = e => { const x = strand.eras.find(y => y.d === e.d).items[0]; return picCard(x, '', () => ({ title: `${decLabel(e.d)} · ${esc(name(x))}`, body: `<p>${esc(P(e))}</p>` })); };
    const pics = e => {
      const te = strand.eras.find(x => x.d === e.d), title = n => `${decLabel(e.d)} · ${esc(n)}`;
      const main = te.items.map(x => picCard(x, `<div class="cap">${x.k ? `<small class="kind">${t(KIND_L[x.k] || x.k)}</small>` : ''}<b>${esc(name(x))}</b>${x.y ? `<small>${esc(x.y)}</small>` : ''}</div>`,
        () => ({ title: title(name(x)), body: `<p>${esc(P(te))}</p>` })));
      const more = id === 'tech' ? techs.filter(x => decade(x.f) === e.d && !te.items.some(y => y.id === x.n)).sort((a, b) => a.f - b.f).map(techCard)
        : id !== 'cars' ? [] : cars.filter(c => decade(c.f) === e.d && !te.items.some(x => x.w === c.w)).sort((a, b) => a.f - b.f)
        .map(c => leadCard(c.nolead ? '' : c.w, `<div class="cap"><b>${esc(c.n)}</b><small>${range(c.f, c.t)} · ${esc(c.r)}</small></div>`,
          () => ({ title: `${esc(c.n)} <small>${range(c.f, c.t)}</small>`, body: `<p class="tell">${esc(c.tell)}</p>` }), c.nolead ? catsOf(c)[0] : ''));
      return [main.join(''), more.join('')];
    };
    app.innerHTML = `<section class="places facts decsheet">
      <p class="eyebrow">${t('Cheat sheets')}</p>${sheetTabs(tab)}<h1>${S.icon} ${esc(P(S.title))}</h1>
      <p class="sub about">${esc(P(S.about))}</p>
      ${S.src ? `<p class="sub small"><a href="${esc(S.src.url)}" target="_blank" rel="noopener">${esc(P(S.src))} ↗</a></p>` : ''}
      <div class="sheettools"><input class="search" id="dsq" type="search" placeholder="${esc(t('Filter…'))}" autocomplete="off"></div>
      <p class="sub small dshint">${t('Tap a decade for pictures and details.')}</p>
      <div class="dstable" id="ds-table" tabindex="0" role="region" aria-label="${esc(P(S.title))}"><table>
        <thead><tr><th scope="col">${t('Decade')}</th>${cols.map(k => `<th scope="col">${esc(P(S.table[k]))}</th>`).join('')}</tr></thead>
        <tbody>${S.eras.map(e => `<tr data-d="${e.d}"><th scope="row"><button type="button" aria-controls="ds-${e.d}">${decLabel(e.d)}</button>${thumbPic(e)}</th>${cols.map(k => `<td data-l="${esc(P(S.table[k]))}">${esc(P(e.short[k]))}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>
      <h2 class="dshead">${t('Every decade in detail')}</h2>
      ${S.eras.map(e => { const [main, more] = pics(e); return `<details class="dsera" id="ds-${e.d}" data-d="${e.d}">
        <summary><h3>${decLabel(e.d)}</h3><span>${esc(P(e))}</span></summary>
        <div class="dspics">${main}</div>
        <div class="dsparts">${e.parts.map(p => `<div class="dspart${p.k === 'mix' ? ' mix' : ''}"><h4>${esc(P(S.parts[p.k]))}</h4><p>${esc(P(p))}</p></div>`).join('')}</div>
        ${more ? `<h4 class="dsmore">${t(id === 'tech' ? 'More devices from these years' : 'More cars from these years')}</h4><div class="dspics">${more}</div>` : ''}
        <button type="button" class="btn sm ghost dsup">▲ ${t('Back to the table')}</button></details>`; }).join('')}
      <section class="plgroup" id="ds-clues">
        <h2>💡 ${esc(P(S.clues.title))}</h2><p class="pllead">${esc(P(S.clues.lead))}</p>
        <div class="plgrid fagrid">${S.clues.items.map(x => factTile(x, clues)).join('')}</div></section>
      <section class="plgroup" id="ds-lag">${lagBox(strand)}</section>
      <p class="sub empty" id="dsnone" hidden>${t('Nothing matches.')}</p>
    </section>`;
    const jump = el => el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $$('.dstable tbody tr').forEach(tr => tr.onclick = ev => {
      if (ev.target.closest('.pic')) return; // the small picture opens large
      const box = $('#ds-' + tr.dataset.d); box.open = true; jump(box);
      $('summary', box).focus({ preventScroll: true });
    });
    $$('.dsup').forEach(b => b.onclick = () => jump($('#ds-table')));
    // The filter looks at the short row, the full text and the picture names of a decade, and at each quick clue.
    const has = (el, v) => el.textContent.toLowerCase().includes(v);
    $('#dsq').oninput = e => {
      const v = e.target.value.trim().toLowerCase(); let eras = 0, tiles = 0;
      $$('.dsera').forEach(box => {
        const row = $(`.dstable tr[data-d="${box.dataset.d}"]`), show = has(row, v) || has(box, v);
        row.hidden = box.hidden = !show; eras += show;
      });
      $$('#ds-clues [data-city]').forEach(c => { c.hidden = !has(c, v); tiles += !c.hidden; });
      $('#ds-table').hidden = $('.dshead').hidden = $('.dshint').hidden = !eras;
      $('#ds-clues').hidden = !tiles;
      $('#dsnone').hidden = eras + tiles > 0;
    };
    loadLeads();
  }

  /* ------------------------------------------------------------ router */
  function route() { show(); setTitle(); }
  // The tab, the history and bookmarks say which page it is.
  function setTitle() {
    const [view, id] = location.hash.slice(1).split('?')[0].split('/').filter(Boolean), h = $('h1', app);
    const name = (view === 'mode' || view === 'play') && MODES[id] ? MODES[id].title : view && h ? h.textContent.replace(/^[^\p{L}\p{N}]+/u, '') : '';
    document.title = name ? `${name} · TimeTrainer` : 'TimeTrainer';
  }
  function show() {
    if (game) { game.token = Symbol(); clearInterval(game.timerId); dropMap(game); } // cancel pending loads, the round timer and the map
    if (learnMap) { const lm = { map: learnMap }; learnMap = null; dropMap(lm); }
    closeLB();
    const [path, qs] = (location.hash.slice(1) || '/').split('?');
    const parts = path.split('/').filter(Boolean);
    const q = new URLSearchParams(qs || '');
    window.scrollTo(0, 0);
    // Removed / merged modes: Houses lives in Architecture now.
    if ((parts[0] === 'mode' || parts[0] === 'play') && parts[1] === 'houses') {
      const t = { year: 'everyday', type: 'everydaytype', region: 'everydayregion' }[q.get('type')] || 'everyday';
      q.set('type', t); if (q.get('filter') && q.get('filter') !== 'all' && !/^(pre45|postwar|post80)$/.test(q.get('filter'))) q.set('filter', 'r:' + q.get('filter'));
      return location.replace(`#/${parts[0]}/architecture${parts[0] === 'play' ? '?' + q : ''}`);
    }
    // "Type the language" was briefly its own mode: it is a question type of Languages now.
    if ((parts[0] === 'mode' || parts[0] === 'play') && parts[1] === 'langtype') { q.set('type', 'type'); return location.replace(`#/${parts[0]}/languages${parts[0] === 'play' ? '?' + q : ''}`); }
    if ((parts[0] === 'mode' || parts[0] === 'play' || parts[0] === 'learn') && parts[1] && !MODES[parts[1]] && parts[1] !== 'houses') return location.replace('#/');
    switch (parts[0]) {
      case 'mode': return viewMode(parts[1]);
      case 'play': return viewPlay(parts[1], q);
      case 'learn': return viewLearn(parts[1]);
      case 'sheets': return viewSheets(parts[1]);
      case 'stats': return viewStats();
      case 'zeitstrahl': case 'timeline': return location.replace('#/sheets/zeitstrahl');
      case 'karte': case 'map': return location.replace('#/sheets/karte');
      default: game = null; return viewHome();
    }
  }
  $$('[data-i18n]').forEach(el => { el.innerHTML = esc(t(el.textContent.trim())); });
  $$('.langsw [data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === LANG); b.setAttribute('aria-pressed', b.dataset.lang === LANG); b.onclick = () => { if (b.dataset.lang !== LANG) I.set(b.dataset.lang); }; });
  window.addEventListener('hashchange', route);
  route();
})();
