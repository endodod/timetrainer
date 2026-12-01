/* TimeTrainer: picture-based drills for TimeGuessr. Vanilla JS, no build step. */
(function () {
  'use strict';
  const D = window.TT_DATA;
  const app = document.getElementById('app');
  const NOW = new Date().getFullYear();
  const MIN_YEAR = 1900;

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
  const range = (f, t) => t == null ? `${f}–today` : (f === t ? `${f}` : `${f}–${t}`);
  function yearScore(guess, f, t) {
    const hi = t == null ? NOW : t;
    const d = guess < f ? f - guess : guess > hi ? guess - hi : 0;
    return { pts: Math.round(1000 * Math.exp(-d / 7)), off: d };
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  }
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast('Copied to clipboard'); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied'); }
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
  function figure(img, alt) {
    if (!img) return `<div class="media empty">Image could not be loaded</div>`;
    // --img feeds the blurred backdrop that fills the letterbox around the picture.
    return `<figure class="media" style="--img:url(&quot;${esc(img.src)}&quot;)"><img src="${esc(img.src)}" alt="${esc(alt || 'quiz image')}" loading="eager" decoding="async"></figure>`;
  }

  /* ------------------------------------------------------------ map guessing (Leaflet) */
  const hasMap = () => !!window.L;
  const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
  function newMap(el, o = {}) {
    const map = L.map(el, Object.assign({ worldCopyJump: true, minZoom: 1, maxZoom: 17, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90 }, o));
    L.tileLayer(TILES, { maxZoom: 19, attribution: TILE_ATTR }).addTo(map);
    map.setView([28, 12], el.clientWidth < 520 ? 1 : 2);
    return map;
  }
  const pinIcon = cls => L.divIcon({ className: 'pin ' + cls, html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] });
  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // Full marks within 25 km (same city), ~620 at 500 km, ~140 at 2,000 km.
  const geoScore = d => d <= 25 ? 1000 : Math.round(1000 * Math.exp(-(d - 25) / 1000));
  const fmtKm = d => d < 1 ? 'under 1 km' : `${Math.round(d).toLocaleString('en')} km`;
  function dropMap(g) { if (g && g.map) { try { g.map.remove(); } catch (e) { } g.map = null; g.pinM = null; } }
  function credit(img) {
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
  const brands = D.logos.brands;
  const outfitArts = D.outfits.articles;
  const plateGroups = [...new Set(plates.map(p => p.g))];
  const marks = D.landmarks.items;
  const markRange = l => l.gone ? `${l.y}–${l.gone}` : `${l.y}+`;

  /* Timeline: pick items whose years are far enough apart that the order is unambiguous. */
  function spreadPick(rng, pool, n, gap) {
    const out = [];
    for (const x of shuffle(rng, pool)) { if (out.every(o => Math.abs(o.year - x.year) >= gap)) out.push(x); if (out.length === n) break; }
    return out;
  }
  const carSrc = c => ({ id: 'c:' + c.w, label: c.n, year: c.f, what: 'launched', get: () => Wiki.lead(c.w) });
  const markSrc = l => ({ id: 'l:' + l.w, label: `${l.n} (${l.city})`, year: l.y, what: 'completed', get: () => Wiki.lead(l.w) });
  const archSrc = b => ({ id: 'a:' + b.w, label: `${b.n} (${b.city})`, year: b.y, what: 'built', get: () => Wiki.lead(b.w) });
  async function timelineItems(rng, kind) {
    if (kind === 'logos') {
      for (const b of shuffle(rng, brands).slice(0, 6)) {
        const list = await Wiki.logos(b.b, b.cats);
        const items = spreadPick(rng, list.map(l => ({ id: 'g:' + l.file, label: `${b.b} logo`, year: l.from, what: 'introduced', img: l, logo: true })), 4, 3);
        if (items.length >= 3) return items;
      }
      return null;
    }
    const archPool = () => D.architecture.items.filter(b => !b.yt && !marks.some(l => l.w === b.w)).map(archSrc);
    const pool = kind === 'cars' ? cars.map(carSrc) : kind === 'landmarks' ? marks.map(markSrc) : kind === 'architecture' ? archPool() : cars.map(carSrc).concat(marks.map(markSrc), archPool());
    const items = spreadPick(rng, pool, 7, kind === 'mixed' ? 5 : 3);
    const imgs = await Promise.all(items.map(x => x.get()));
    const ok = items.filter((x, i) => (x.img = imgs[i]));
    return ok.length >= 4 ? ok.slice(0, 4) : null;
  }

  const countries = D.countries.items.filter(c => plates.some(p => p.c === c.c));
  const plateByC = Object.fromEntries(plates.map(p => [p.c, p]));
  const langById = Object.fromEntries(langs.map(l => [l.id, l]));
  const mil = D.military.items;
  const photoDecs = D.photos.decades;
  const CLUE_ICONS = { Transport: '✈️', 'Events & politics': '📜', Objects: '🧸', Street: '🛣️', People: '🧍', Money: '💶', Tech: '📱' };
  const cluePool = D.clues.items.map(x => ({ text: x.c, f: x.f, t: x.t, cat: x.cat, icon: CLUE_ICONS[x.cat] || '•' }))
    .concat(cars.map(c => ({ text: `${c.n} parked on the street`, f: c.f, cat: 'Cars', icon: '🚗', w: c.w, what: 'This car' })))
    .concat(marks.map(l => ({ text: `${l.n} on the skyline`, f: l.y, t: l.gone, cat: 'Landmarks', icon: '🏙️', w: l.w, what: 'This landmark' })));
  // Currency without the country adjective ('Swiss franc CHF' -> 'franc CHF') and without its history.
  const money = cur => cur.split(' (')[0].replace(/ since \d+/, '').replace(/^([A-Z][\w]*\s)+(?=[a-zł])/, '');

  /* ---------- decade explanations ("Why this date?") ---------- */
  const eras = D.eras.decades;
  const eraOf = y => eras.find(e => e.d === decade(Math.max(1900, Math.min(y, eras[eras.length - 1].d)))) || eras[0];
  const EX = { photo: '📷 Photo', people: '🧍 People & clothes', street: '🛣️ Street', cars: '🚗 Cars', tech: '📱 Tech', build: '🏛️ Buildings', events: '📜 History' };
  /* A learning block for any dated picture: what this picture shows, what the decade looks like
   * in the fields that matter for this mode, and how the neighbouring decades differ. */
  function why(f, t, fields, o = {}) {
    const hi = t == null ? NOW : t, e = eraOf(Math.round((f + hi) / 2));
    const rows = fields.filter(k => e[k]).map(k => `<li><b>${EX[k]}:</b> ${esc(e[k])}</li>`).join('');
    const vs = [e.vsPrev && `<li><b>⬅ ${e.d - 10}s instead?</b> ${esc(e.vsPrev.replace(/^\d{4}s:\s*/, ''))}</li>`, e.vsNext && `<li><b>➡ ${e.d + 10}s instead?</b> ${esc(e.vsNext.replace(/^\d{4}s:\s*/, ''))}</li>`].filter(Boolean).join('');
    return `<details class="why"${o.closed ? '' : ' open'}><summary>💡 ${o.sum ? esc(o.sum) + ' ' : `Why ${f === hi ? f : `${f}–${t == null ? 'today' : hi}`}? `}Learn the ${e.d}s</summary>
      ${o.pic ? `<p class="thispic"><b>This picture:</b> ${esc(o.pic)}</p>` : ''}${o.lead || ''}
      ${rows ? `<ul class="whylist">${rows}</ul>` : ''}${vs ? `<p class="vshead">Telling it apart from the neighbours</p><ul class="whylist vs">${vs}</ul>` : ''}</details>`;
  }
  const picDesc = img => img && img.desc && img.desc.length > 8 && !/^(own work|unknown|photo|image)\.?$/i.test(img.desc) ? img.desc : '';

  /* ---------- per-year pictures from Commons (thousands of exactly dated images) ---------- */
  const DEC_FILTERS = [{ id: 'all', label: 'All decades' }].concat(eras.map(e => ({ id: 'd' + e.d, label: `Focus: ${e.d}s` })));
  function yearSpan(filter) {
    const d = filter && /^d\d{4}$/.test(filter) ? +filter.slice(1) : null;
    const f = d || MIN_YEAR, t = Math.min(d ? d + 9 : NOW, NOW - 1);
    return Array.from({ length: t - f + 1 }, (_, i) => f + i);
  }
  // Narrow the slider when training one decade, so you practise the exact year, not the decade.
  function sliderFor(filter) { const d = filter && /^d\d{4}$/.test(filter) ? +filter.slice(1) : null; return d ? { min: Math.max(MIN_YEAR, d - 10), max: Math.min(NOW, d + 19) } : {}; }
  const YEAR_CATS = {
    outfits: y => [`Fashion in ${y}`],
    photos: y => [`${y} photographs`, `People in ${y}`]
  };
  async function yearPicture(mode, rng, filter, weight) {
    const ys = yearSpan(filter);
    for (let i = 0; i < 4; i++) {
      const y = pick(rng, ys);
      for (const cat of shuffle(rng, YEAR_CATS[mode](y))) {
        const list = await Wiki.category(cat, { pages: 2 });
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
    return `<details class="why"${open ? ' open' : ''}><summary>🏛️ ${esc(st.n)} · ${styleRange(st)}</summary>
      <ul class="whylist"><li><b>Look for:</b> ${esc(st.feat)}</li><li><b>Why it dates:</b> ${esc(st.ex)}</li><li><b>Don't confuse:</b> ${esc(st.vs)}</li></ul></details>`;
  }
  const buildRange = b => b.yt ? `${b.y}–${b.yt}` : `${b.y}`;
  function buildExplain(b) {
    const st = styleById[b.s];
    return `<b>${esc(b.n)}</b>, ${esc(b.city)} · built ${buildRange(b)} · ${esc(st.n)}<br><span class="tell">${esc(b.tell)}</span>
      <p class="sub">A photo showing it can't be older than ${b.y}${b.yt ? ` (this type was built ${b.y}–${b.yt})` : ''}.</p>${styleBlock(st)}`;
  }
  /* ---------- houses & streets ---------- */
  const H = D.houses;
  const houses = H.items;
  const houseRange = h => range(h.f, h.t >= NOW ? null : h.t);
  function housesFor(filter) {
    if (!filter || filter === 'all') return houses;
    if (filter === 'pre45') return houses.filter(h => h.f < 1945);
    if (filter === 'post45') return houses.filter(h => h.f >= 1945);
    return houses.filter(h => h.g === filter);
  }
  const HOUSE_BAD = /painting|gemälde|interior|kitchen|living.?room|bedroom|bathroom|floor.?plan|\bplan\b|diagram|drawing|sketch|elevation|furniture|chair|table|lamp|portrait|advert|catalog|cover|book|stamp/i;
  const normFile = f => (f || '').replace(/^File:/, '').replace(/_/g, ' ');
  async function housePics(h) {
    const [lead, gal] = await Promise.all([h.nolead ? null : Wiki.lead(h.w), Wiki.gallery(h.w)]);
    const list = gal.filter(x => /\.(jpe?g|png)$/i.test(x.file) && !HOUSE_BAD.test(x.file + ' ' + (x.desc || '')));
    if (lead && /\.(jpe?g|png)$/i.test(lead.file) && !list.some(x => normFile(x.file) === normFile(lead.file))) list.unshift(lead);
    return list;
  }
  function houseBlock(h, open = true) {
    return `<details class="why"${open ? ' open' : ''}><summary>🏠 ${esc(h.n)} · ${houseRange(h)}</summary>
      <ul class="whylist"><li><b>Look for:</b> ${esc(h.feat)}</li><li><b>Why it dates:</b> ${esc(h.ex)}</li><li><b>Don't confuse:</b> ${esc(h.vs)}</li></ul></details>`;
  }
  function houseExplain(h, img) {
    const mid = Math.round((h.f + Math.min(h.t, NOW)) / 2);
    return `<b>${esc(h.n)}</b> · ${esc(h.g)} · mainly built ${houseRange(h)}${picDesc(img) ? `<p class="thispic"><b>This picture:</b> ${esc(picDesc(img))}</p>` : ''}
      ${houseBlock(h)}<p class="sub">In a street photo these houses mean ${h.f} or later; they stand for a century, so check cars and people for the real year.</p>
      ${why(mid, mid, ['build', 'street', 'cars'], { closed: true, sum: 'Peak of this house type:' })}`;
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
  function logoRange(list, i) {
    const l = list[i];
    if (l.to) return [l.from, l.to];
    const next = list.slice(i + 1).find(x => x.from > l.from);
    return [l.from, next ? next.from - 1 : null];
  }

  const MODES = {
    cars: {
      icon: '🚗', title: 'Cars', hue: 14, cover: 'Ford Model T', blurb: 'Date the car or name the model. In street scenes the newest car sets the earliest possible year.',
      types: [{ id: 'year', label: 'Launch year (slider)' }, { id: 'model', label: 'Name the model (4 choices)' }],
      filters: [{ id: 'all', label: 'All eras' }, { id: 'pre45', label: '1900–1945' }, { id: '45-80', label: '1945–1980' }, { id: '80-00', label: '1980–2000' }, { id: 'post00', label: '2000–today' }],
      async question(rng, s, weight) {
        const lim = { all: [0, 9999], pre45: [0, 1945], '45-80': [1945, 1980], '80-00': [1980, 2000], post00: [2000, 9999] }[s.filter || 'all'];
        const pool = cars.filter(c => c.f >= lim[0] && c.f < lim[1]);
        const c = weightedPick(rng, pool, x => weight('cars:' + x.w));
        const img = await Wiki.lead(c.w);
        if (!img) return null;
        const row = carRow(c.f);
        const reveal = `<b>${esc(c.n)}</b> · built ${range(c.f, c.t)} · ${esc(c.r)}<br><span class="tell">${esc(c.tell)}</span>
          ${why(c.f, c.f, ['cars', 'street'], { lead: row ? `<p class="thispic"><b>${esc(row[0])} car shapes:</b> ${esc(row[1])} <small>(e.g. ${esc(row[2])})</small></p>` : '', closed: s.type === 'model' })}
          <p class="sub">In a street photo this car means the picture is from ${c.f} or later; cars stay on the road for decades.</p>`;
        if (s.type === 'model') {
          const near = cars.filter(x => x !== c && Math.abs(x.f - c.f) <= 12);
          const opts = shuffle(rng, [c, ...shuffle(rng, near.length >= 3 ? near : cars.filter(x => x !== c)).slice(0, 3)]);
          return { key: 'cars:' + c.w, label: c.n, media: figure(img, 'a car'), img, prompt: 'Which model is this?', kind: 'choice', options: opts.map(o => ({ id: o.w, label: o.n })), answer: c.w, reveal };
        }
        return { key: 'cars:' + c.w, label: c.n, media: figure(img, 'a car'), img, prompt: 'When was this model launched?', kind: 'year', f: c.f, t: c.f, reveal };
      }
    },
    outfits: {
      icon: '👗', title: 'Outfits', hue: 330, cover: '1920s in Western fashion', blurb: 'Guess the year from clothes, hair and photo style. Fashion images by decade.',
      types: [{ id: 'year', label: 'Exact year (thousands of dated Commons pictures)' }, { id: 'articles', label: 'Classic set (Wikipedia fashion articles)' }],
      filters: DEC_FILTERS,
      async question(rng, s, weight) {
        let it = null, source = '';
        if (s.type !== 'articles') {
          const r = await yearPicture('outfits', rng, s.filter, weight);
          if (r) { it = { img: r.img, f: r.y, t: r.y }; source = `Commons: ${r.cat}`; }
        }
        if (!it) {
          const pool = await (this._pool || (this._pool = outfitPool()));
          if (!pool.length) { this._pool = null; return null; }
          const span = yearSpan(s.filter), sub = pool.filter(x => x.t >= span[0] && x.f <= span[span.length - 1]);
          it = weightedPick(rng, sub.length ? sub : pool, x => weight('outfits:' + x.img.file));
          source = it.art.w;
        }
        const row = outfitRow(Math.round((it.f + it.t) / 2));
        const reveal = `<b>${it.f === it.t ? it.f : range(it.f, it.t)}</b> <small>(${esc(source)})</small>
          ${why(it.f, it.t, ['photo'], { pic: picDesc(it.img), lead: row.length ? `<ul class="whylist"><li><b>👗 Women:</b> ${esc(row[1])}</li><li><b>🎩 Men:</b> ${esc(row[2])}</li><li><b>⚡ Quick tell:</b> ${esc(row[3])}</li></ul>` : '' })}`;
        return Object.assign({ key: 'outfits:' + it.img.file, label: it.img.file.replace(/^File:/, ''), media: figure(it.img, 'historic fashion'), img: it.img, prompt: 'Which year is this outfit from?', kind: 'year', f: it.f, t: it.t, reveal }, sliderFor(s.filter));
      }
    },
    languages: {
      icon: '🔤', title: 'Languages', hue: 205, signs: ['Farmacia', 'Ausgang', 'Улица', 'Rua'], blurb: 'Read the signs and name the language: Spain vs Latin America, Portugal vs Brazil, Nordic, Cyrillic, Eastern Europe, Asia…',
      types: [{ id: 'lang', label: 'Which language? (4 choices)' }],
      filters: [{ id: 'all', label: 'All' }].concat(Object.entries(D.languages.groups).map(([id, label]) => ({ id, label }))),
      async question(rng, s, weight) {
        const pool = s.filter && s.filter !== 'all' ? langs.filter(l => l.g.includes(s.filter)) : langs;
        const l = weightedPick(rng, pool, x => weight('lang:' + x.id));
        const g = s.filter && s.filter !== 'all' ? s.filter : l.g[0];
        let others = shuffle(rng, langs.filter(x => x !== l && x.g.includes(g)));
        if (others.length < 3) others = others.concat(shuffle(rng, langs.filter(x => x !== l && !others.includes(x))));
        const opts = shuffle(rng, [l, ...others.slice(0, 3)]);
        // Prefer samples that no other language uses (e.g. 'Аптека' is Russian AND Ukrainian AND Bulgarian).
        const uniqueS = l.s.filter(t => !sampleOwners[t.toLowerCase()] || sampleOwners[t.toLowerCase()] === 1);
        const texts = shuffle(rng, uniqueS.length >= 3 ? uniqueS : l.s).slice(0, 3);
        const reveal = `<b>${esc(l.n)}</b> · ${esc(l.script)}<br><span class="tell">Unique: ${esc(l.uniq)}<br>Giveaways: ${esc(l.words)}<br>vs. others: ${esc(l.vs)}</span>`;
        return { key: 'lang:' + l.id, label: l.n, media: signs(texts, rng), prompt: 'Which language is this?', kind: 'choice', options: opts.map(o => ({ id: o.id, label: o.n })), answer: l.id, reveal };
      }
    },
    plates: {
      icon: '🚘', title: 'License plates', hue: 48, plate: 'TT · 1900', blurb: 'Which country is this plate from? Current and historic plates from Wikipedia.',
      types: [{ id: 'country', label: 'Which country? (4 choices)' }],
      filters: [{ id: 'all', label: 'All' }].concat(plateGroups.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const pool = s.filter && s.filter !== 'all' ? plates.filter(p => p.g === s.filter) : plates;
        const p = weightedPick(rng, pool, x => weight('plates:' + x.c));
        const gal = await Wiki.gallery(p.w, { allowSvg: true });
        if (!gal.length) return null;
        const img = pick(rng, gal);
        let others = shuffle(rng, plates.filter(x => x !== p && x.g === p.g));
        const opts = shuffle(rng, [p, ...others.slice(0, 3)]);
        const reveal = `<b>${esc(p.c)}</b>${img.year ? ` · image year ${img.year}` : ''}<br><span class="tell">Now: ${esc(p.now)}<br>${esc(p.tell)}</span>${img.desc ? `<br><span class="desc">${esc(img.desc)}</span>` : ''}`;
        return { key: 'plates:' + p.c, label: p.c, media: figure(img, 'license plate'), img, prompt: 'Which country is this plate from?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: o.c })), answer: p.c, reveal };
      }
    },
    logos: {
      icon: '🥤', title: 'Logos & brands', hue: 356, blurb: 'When was this version of the logo in use? Coca-Cola, Pepsi, Shell, BP, VW, Apple…',
      types: [{ id: 'year', label: 'When was it in use? (slider)' }],
      async question(rng, s, weight) {
        const b = pick(rng, brands);
        const list = await Wiki.logos(b.b, b.cats);
        if (!list.length) return null;
        const i = list.indexOf(weightedPick(rng, list, x => weight('logos:' + x.file)));
        const l = list[i]; const [f, t] = logoRange(list, i);
        const tl = b.timeline.map(([y, txt]) => `<li${y <= (t || NOW) && y >= f - 1 ? ' class="hit"' : ''}><b>${y}</b> ${esc(txt)}</li>`).join('');
        const reveal = `<b>${esc(b.b)}</b>: this design ${range(f, t)}<ul class="timeline">${tl}</ul>`;
        return { key: 'logos:' + l.file, label: `${b.b} ${l.from}`, media: figure(l, b.b + ' logo').replace('class="media"', 'class="media logo"'), img: l, prompt: `When was this ${esc(b.b)} logo in use?`, kind: 'year', f, t: t == null ? NOW : t, reveal };
      }
    },
    landmarks: {
      icon: '🏙️', title: 'Landmarks', hue: 188, cover: 'Golden Gate Bridge', blurb: 'Where in the world is it? Drop a pin on the map for towers, bridges and skylines, or date them: a landmark sets the earliest possible year.',
      types: [{ id: 'where', label: 'Where is it? (pin it on the map)' }, { id: 'year', label: 'Year completed (slider)' }],
      filters: [{ id: 'all', label: 'All' }].concat(D.landmarks.regions.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const where = s.type === 'where';
        const pool = (s.filter && s.filter !== 'all' ? marks.filter(l => l.g === s.filter) : marks).filter(l => !where || l.lat != null);
        const kp = where ? 'landmarks:map:' : 'landmarks:';
        const l = weightedPick(rng, pool, x => weight(kp + x.w));
        const img = await Wiki.lead(l.w);
        if (!img) return null;
        if (where) {
          const reveal = `<b>${esc(l.n)}</b> · ${esc(l.city)} <small>(${esc(l.g)})</small><br><span class="tell">${esc(l.tell)}</span>
            <p class="sub">Completed ${l.y}${l.gone ? `, destroyed ${l.gone}` : ''}. Once you know the place, the landmark also dates the photo: ${l.y} or later${l.gone ? ` and before ${l.gone}` : ''}.</p>`;
          return { key: kp + l.w, label: `${l.n} (where)`, media: figure(img, 'a landmark'), img, prompt: 'Where is this?', kind: 'map', lat: l.lat, lon: l.lon, place: `${l.n}, ${l.city}`, reveal };
        }
        const reveal = `<b>${esc(l.n)}</b>, ${esc(l.city)} · completed ${l.y}${l.gone ? `, destroyed ${l.gone}` : ''}<br><span class="tell">${esc(l.tell)}</span>
          <p class="sub">In a photo it sets the floor: the picture is from ${l.y} or later${l.gone ? ` and from before ${l.gone}` : ''}. Look out for cranes: a half-built tower dates the photo to the construction years.</p>
          ${why(l.y, l.y, ['build', 'events'], { closed: true })}`;
        return { key: 'landmarks:' + l.w, label: l.n, media: figure(img, 'a landmark'), img, prompt: 'When was this completed?', kind: 'year', f: l.y, t: l.y, reveal };
      }
    },
    photos: {
      icon: '📷', title: 'Photo era', hue: 34, cover: 'Migrant Mother', blurb: 'Date a photo from its look alone: grain, colour cast, sharpness, flash. Pictures from the Wikipedia decade articles.',
      types: [{ id: 'year', label: 'Exact year (thousands of dated Commons photos)' }, { id: 'articles', label: 'Classic set (Wikipedia decade articles)' }],
      filters: DEC_FILTERS,
      async question(rng, s, weight) {
        let it = null, source = '';
        if (s.type !== 'articles') {
          const r = await yearPicture('photos', rng, s.filter, weight);
          if (r) { it = { img: r.img, f: r.y, t: r.y }; source = `Commons: ${r.cat}`; }
        }
        if (!it) {
          const pool = await (this._pool || (this._pool = outfitPool(photoDecs)));
          if (!pool.length) { this._pool = null; return null; }
          const span = yearSpan(s.filter), sub = pool.filter(x => x.t >= span[0] && x.f <= span[span.length - 1]);
          it = weightedPick(rng, sub.length ? sub : pool, x => weight('photos:' + x.img.file));
          source = it.art.w;
        }
        const reveal = `<b>${it.f === it.t ? it.f : range(it.f, it.t)}</b> <small>(${esc(source)})</small>
          ${why(it.f, it.t, ['photo', 'people', 'street', 'cars', 'tech'], { pic: picDesc(it.img) })}`;
        return Object.assign({ key: 'photos:' + it.img.file, label: it.img.file.replace(/^File:/, ''), media: figure(it.img, 'historic photo'), img: it.img, prompt: 'Which year is this photo from?', kind: 'year', f: it.f, t: it.t, reveal }, sliderFor(s.filter));
      }
    },
    houses: {
      icon: '🏠', title: 'Houses & streets', hue: 96, cover: 'Ranch-style house', blurb: 'Date ordinary homes: Victorian terraces, Craftsman bungalows, 1930s semis, ranch houses, panel blocks, McMansions… the houses in the background of most rounds.',
      types: [{ id: 'year', label: 'When was this type built? (slider)' }, { id: 'type', label: 'Name the house type (4 choices)' }, { id: 'region', label: 'Where are houses like this? (4 regions)' }],
      filters: [{ id: 'all', label: 'All regions & eras' }].concat(H.regions.map(g => ({ id: g, label: g }))).concat([{ id: 'pre45', label: 'Types from before 1945' }, { id: 'post45', label: 'Types from 1945 on' }]),
      async question(rng, s, weight) {
        const pool = housesFor(s.filter);
        const h = weightedPick(rng, pool, x => weight('houses:' + x.id));
        const pics = await housePics(h);
        if (!pics.length) return null;
        const img = pick(rng, pics);
        const base = { key: 'houses:' + h.id, label: h.n, media: figure(img, 'a house'), img, reveal: houseExplain(h, img) };
        if (s.type === 'region') {
          const opts = shuffle(rng, [h.g, ...shuffle(rng, H.regions.filter(g => g !== h.g)).slice(0, 3)]);
          return Object.assign(base, { key: 'houses:region:' + h.id, prompt: 'Where are houses like this?', kind: 'choice', options: opts.map(g => ({ id: g, label: g })), answer: h.g });
        }
        if (s.type === 'type') {
          let others = houses.filter(x => x !== h && x.g === h.g);
          if (others.length < 3) others = houses.filter(x => x !== h);
          // Prefer look-alikes from nearby years so the choice isn't trivial.
          others = shuffle(rng, others.sort((a, b) => Math.abs(a.f - h.f) - Math.abs(b.f - h.f)).slice(0, 6));
          const opts = shuffle(rng, [h, ...others.slice(0, 3)]);
          return Object.assign(base, { prompt: 'Which type of house is this?', kind: 'choice', options: opts.map(o => ({ id: o.id, label: o.n })), answer: h.id });
        }
        return Object.assign(base, { prompt: 'When were houses like this built?', kind: 'year', f: h.f, t: Math.min(h.t, NOW) });
      }
    },
    architecture: {
      icon: '🏛️', title: 'Architecture', hue: 262, cover: 'Fagus Factory', blurb: 'Date buildings and name their style: Art Nouveau, Art Deco, Bauhaus, Stalinist, Brutalism, panel blocks, Postmodern, Deconstructivism, parametric…',
      types: [{ id: 'year', label: 'Year built (slider)' }, { id: 'where', label: 'Where is it? (pin it on the map)' }, { id: 'style', label: 'Name the style (4 choices)' }, { id: 'stylepic', label: 'Date it from its style: more pictures (slider)' }],
      filters: [{ id: 'all', label: 'All styles' }].concat(A.eras.map(e => ({ id: e.id, label: e.label }))).concat(styles.map(st => ({ id: 's:' + st.id, label: `Only: ${st.n}` }))),
      async question(rng, s, weight) {
        const sts = stylesFor(s.filter);
        const pool = builds.filter(b => sts.some(st => st.id === b.s));
        if (s.type === 'where') {
          const b = weightedPick(rng, pool.filter(x => x.lat != null), x => weight('architecture:map:' + x.w));
          const img = b && await Wiki.lead(b.w);
          if (!img) return null;
          return { key: 'architecture:map:' + b.w, label: `${b.n} (where)`, media: figure(img, 'a building'), img, prompt: 'Where is this building?', kind: 'map', lat: b.lat, lon: b.lon, place: `${b.n}, ${b.city}`, reveal: buildExplain(b) };
        }
        if (s.type === 'year' || !s.type) {
          const b = weightedPick(rng, pool, x => weight('architecture:' + x.w));
          const img = await Wiki.lead(b.w);
          if (!img) return null;
          return { key: 'architecture:' + b.w, label: b.n, media: figure(img, 'a building'), img, prompt: 'When was this built?', kind: 'year', f: b.y, t: b.yt || b.y, reveal: buildExplain(b) };
        }
        const st = weightedPick(rng, sts, x => weight('architecture:style:' + x.id));
        let img = null, b = null;
        const bs = pool.filter(x => x.s === st.id);
        if (s.type === 'style' && bs.length && rng() < 0.5) { b = pick(rng, bs); img = await Wiki.lead(b.w); }
        if (!img) { const list = await styleImages(st); if (list.length) img = pick(rng, list); }
        if (!img && bs.length) { b = pick(rng, bs); img = await Wiki.lead(b.w); }
        if (!img) return null;
        const about = b ? buildExplain(b) : `<b>${esc(st.n)}</b> · ${styleRange(st)}${picDesc(img) ? `<p class="thispic"><b>This picture:</b> ${esc(picDesc(img))}</p>` : ''}${styleBlock(st)}`;
        const key = 'architecture:style:' + st.id;
        if (s.type === 'style') {
          const near = styles.filter(x => x !== st).sort((a, c) => Math.abs(a.f - st.f) - Math.abs(c.f - st.f)).slice(0, 6);
          const opts = shuffle(rng, [st, ...shuffle(rng, near).slice(0, 3)]);
          return { key, label: st.n, media: figure(img, 'a building'), img, prompt: 'Which architectural style is this?', kind: 'choice', options: opts.map(o => ({ id: o.id, label: o.n })), answer: st.id, reveal: about };
        }
        return { key, label: st.n, media: figure(img, 'a building'), img, prompt: 'When was this built? (any year in the style\'s heyday counts)', kind: 'year', f: st.f, t: Math.min(st.t, NOW), reveal: about };
      }
    },
    uniforms: {
      icon: '🪖', title: 'Uniforms & helmets', hue: 72, cover: 'Stahlhelm', blurb: 'Helmets and camouflage date soldiers to the war: Pickelhaube, Brodie, Stahlhelm, M1, PASGT, Woodland, desert, digital…',
      types: [{ id: 'year', label: 'When was it in use? (slider)' }, { id: 'name', label: 'Name it (4 choices)' }],
      filters: [{ id: 'all', label: 'All' }].concat(D.military.kinds.map(k => ({ id: k, label: k }))),
      async question(rng, s, weight) {
        const pool = s.filter && s.filter !== 'all' ? mil.filter(x => x.k === s.filter) : mil;
        const it = weightedPick(rng, pool, x => weight('uniforms:' + x.w));
        const img = await Wiki.lead(it.w);
        if (!img) return null;
        const reveal = `<b>${esc(it.n)}</b> · ${esc(it.army)} · ${range(it.f, it.t)}<br><span class="tell">${esc(it.tell)}</span>${why(it.f, it.t == null ? NOW : Math.min(it.t, it.f + 9), ['events', 'photo'], { closed: true, sum: 'When it was introduced:' })}`;
        const base = { key: 'uniforms:' + it.w, label: it.n, media: figure(img, it.k.toLowerCase()), img, reveal };
        if (s.type === 'name') {
          const opts = shuffle(rng, [it, ...shuffle(rng, mil.filter(x => x !== it && x.k === it.k)).slice(0, 3)]);
          return Object.assign(base, { prompt: `Which ${it.k.toLowerCase()} is this?`, kind: 'choice', options: opts.map(o => ({ id: o.w, label: o.n })), answer: it.w });
        }
        return Object.assign(base, { prompt: `When was this ${it.k.toLowerCase()} in use?`, kind: 'year', f: it.f, t: it.t == null ? NOW : it.t });
      }
    },
    location: {
      icon: '🌍', title: 'Which country?', hue: 160, cover: 'Shibuya Crossing', noLearn: true, blurb: 'Location before year: name the country from signs, plates, driving side, currency and web addresses.',
      types: [{ id: 'country', label: 'Which country? (4 choices)' }],
      filters: [{ id: 'all', label: 'All' }].concat(plateGroups.map(g => ({ id: g, label: g }))),
      async question(rng, s, weight) {
        const pool = s.filter && s.filter !== 'all' ? countries.filter(c => plateByC[c.c].g === s.filter) : countries;
        const c = weightedPick(rng, pool, x => weight('location:' + x.c));
        const p = plateByC[c.c];
        let img = null, pic = '';
        if (!c.l.length || rng() < 0.5) {
          const gal = await Wiki.gallery(p.w, { allowSvg: true });
          if (gal.length) { img = pick(rng, gal); pic = figure(img, 'license plate'); }
        }
        if (!pic && c.l.length) { const l = langById[pick(rng, c.l)]; pic = signs(shuffle(rng, l.s).slice(0, 2), rng); }
        const text = shuffle(rng, [['🚗', `Traffic drives on the ${c.d.split(' ')[0].toLowerCase()}`], ['💰', `Price tags: ${money(c.cur)}`], ['🌐', `Web addresses on signs: ${c.tld.split(' (')[0]}`], ['👀', c.x]]).slice(0, pic ? 2 : 3);
        const opts = shuffle(rng, [c, ...shuffle(rng, countries.filter(x => x !== c && plateByC[x.c].g === p.g)).slice(0, 3)]);
        const media = `<div class="clueboard">${pic}<ul class="cluelist">${text.map(([i, t]) => `<li><span>${i}</span>${esc(t)}</li>`).join('')}</ul></div>`;
        const reveal = `<b>${esc(c.c)}</b><br><span class="tell">Drives: ${esc(c.d)}<br>Money: ${esc(c.cur)}<br>Web: ${esc(c.tld)}<br>Plates: ${esc(p.now)}<br>${esc(c.x)}</span>`;
        return { key: 'location:' + c.c, label: c.c, media, img, prompt: 'Which country is this?', kind: 'choice', options: opts.map(o => ({ id: o.c, label: o.c })), answer: c.c, reveal };
      }
    },
    clues: {
      icon: '🧩', title: 'Newest clue', hue: 285, cover: 'Times Square', noLearn: true, blurb: 'A scene with 3–4 clues: find the newest one and name the earliest year the photo could be from.',
      types: [{ id: 'named', label: 'Clues as text' }, { id: 'pics', label: 'Cars & landmarks as photos (harder)' }],
      async question(rng, s) {
        const src = pick(rng, ['obj', 'obj', 'car', 'mark']);
        const targets = cluePool.filter(x => x.f >= 1915 && (src === 'car' ? x.cat === 'Cars' : src === 'mark' ? x.cat === 'Landmarks' : !x.w));
        const target = pick(rng, targets);
        const cats = new Set([target.cat]); const others = [];
        for (const x of shuffle(rng, cluePool)) {
          if (others.length === (rng() < 0.5 ? 2 : 3)) break;
          if (x.f <= target.f - 4 && (x.t == null || x.t >= target.f) && !cats.has(x.cat)) { others.push(x); cats.add(x.cat); }
        }
        if (others.length < 2) return null;
        const scene = shuffle(rng, [target, ...others]).map(x => Object.assign({}, x));
        if (s.type === 'pics') {
          const imgs = await Promise.all(scene.map(x => x.w ? Wiki.lead(x.w) : null));
          scene.forEach((x, i) => { x.img = imgs[i]; });
        }
        const media = `<div class="scene">${scene.map(x => x.img
          ? `<figure class="sc pic"><img src="${esc(x.img.src)}" alt=""><figcaption>${x.icon} ${x.what} is in the photo</figcaption></figure>`
          : `<div class="sc"><span class="ic">${x.icon}</span>${esc(x.text)}</div>`).join('')}</div>`;
        const reveal = `The newest clue sets the floor:<ol class="timeline">${scene.slice().sort((a, b) => b.f - a.f).map(x => `<li${x === scene.find(y => y.text === target.text) ? ' class="hit"' : ''}><b>${x.f}${x.t ? '–' + x.t : '+'}</b> ${esc(x.text)}</li>`).join('')}</ol>`;
        return { key: null, label: target.text, media, imgs: scene.map(x => x.img).filter(Boolean), prompt: 'What is the earliest year this photo could be from?', kind: 'year', f: target.f, t: target.f, reveal };
      }
    },
    timeline: {
      icon: '📅', title: 'Timeline', hue: 222, noLearn: true, blurb: 'Put 4 pictures in order, oldest to newest. Trains the core skill: spotting which thing in a photo is the newest.',
      types: [{ id: 'mixed', label: 'Cars + landmarks + buildings' }, { id: 'cars', label: 'Cars only' }, { id: 'landmarks', label: 'Landmarks only' }, { id: 'architecture', label: 'Buildings only' }, { id: 'logos', label: 'Logos of one brand' }],
      async question(rng, s) {
        const items = await timelineItems(rng, s.type || 'mixed');
        if (!items) return null;
        const sorted = items.slice().sort((a, b) => a.year - b.year);
        const reveal = `<ol class="timeline">${sorted.map(x => `<li><b>${x.year}</b> ${esc(x.label)} <small>(${x.what})</small></li>`).join('')}</ol>`;
        return { key: null, label: 'Timeline: ' + sorted.map(x => x.year).join(' → '), items, prompt: 'Click them from oldest to newest', kind: 'order', reveal };
      }
    },
    gauntlet: {
      icon: '🏆', title: 'Gauntlet (mixed)', hue: 42, noLearn: true, blurb: 'Everything mixed like a real round: cars, outfits, photos, buildings, houses, landmarks, logos, plates and languages.',
      types: [{ id: 'mix', label: 'Mixed' }],
      async question(rng, s, weight) {
        const m = pick(rng, ['cars', 'cars', 'outfits', 'outfits', 'photos', 'photos', 'architecture', 'houses', 'landmarks', 'landmarks', 'uniforms', 'logos', 'plates', 'languages', 'location', 'clues']);
        const type = { cars: rng() < 0.6 ? 'year' : 'model', outfits: 'year', photos: 'year', architecture: rng() < 0.5 ? 'year' : rng() < 0.5 ? 'where' : 'style', houses: rng() < 0.6 ? 'year' : rng() < 0.5 ? 'type' : 'region', landmarks: rng() < 0.6 ? 'where' : 'year', uniforms: 'year', logos: 'year', plates: 'country', languages: 'lang', location: 'country', clues: 'named' }[m];
        const q = await MODES[m].question.call(MODES[m], rng, { type, filter: 'all' }, weight === NO_WEIGHT ? NO_WEIGHT : missWeight(m));
        if (q) q.sub = m;
        return q;
      }
    }
  };

  /* ------------------------------------------------------------ views */
  function setNav(id) { $$('header nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === id)); }

  /* Cover art for a mode: a Wikipedia lead picture, or a drawn sign / plate, over the mode's colour. */
  function cover(m) {
    const art = m.signs ? `<div class="cv-signs">${m.signs.map((t, i) => `<span class="sign ${SIGN_STYLES[i % SIGN_STYLES.length]}">${esc(t)}</span>`).join('')}</div>`
      : m.plate ? `<div class="cv-plate"><span class="eu">EU</span>${esc(m.plate)}</div>` : '';
    return `<div class="cover"${m.cover ? ` data-cover="${esc(m.cover)}"` : ''}>${art}<span class="cv-icon">${m.icon}</span></div>`;
  }
  // Cover pictures as direct Commons thumbnails, so the home page needs no API lookups; anything missing falls back to the article's lead image.
  const COVER_SRC = {
    "Fagus Factory": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Fagus_Gropius_Hauptgebaeude_200705_wiki_front.jpg/500px-Fagus_Gropius_Hauptgebaeude_200705_wiki_front.jpg",
    "Ford Model T": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/1925_Ford_Model_T_touring.jpg/500px-1925_Ford_Model_T_touring.jpg",
    "Golden Gate Bridge": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/GoldenGateBridge-001.jpg/500px-GoldenGateBridge-001.jpg",
    "Migrant Mother": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Lange-MigrantMother02.jpg/500px-Lange-MigrantMother02.jpg",
    "Ranch-style house": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/HouseII2007.jpg/500px-HouseII2007.jpg",
    "Shibuya Crossing": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Shibuya_Crossing%2C_Aerial.jpg/500px-Shibuya_Crossing%2C_Aerial.jpg",
    "Stahlhelm": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Duitse_militaire_Stahlhelm_M.35%2C_grijsgroen_met_rijkswapen%2C_leren_binnenhelm_en_kinriem_met_gesp_050551.JPG/500px-Duitse_militaire_Stahlhelm_M.35%2C_grijsgroen_met_rijkswapen%2C_leren_binnenhelm_en_kinriem_met_gesp_050551.JPG",
    "Times Square": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/New_york_times_square-terabass.jpg/500px-New_york_times_square-terabass.jpg"
  };
  function loadCovers(root = app) {
    $$('[data-cover]', root).forEach(el => {
      const src = COVER_SRC[el.dataset.cover];
      (src ? Promise.resolve({ src }) : Wiki.lead(el.dataset.cover)).then(img => {
        if (!img) return;
        const im = new Image(); im.onload = () => { el.style.setProperty('--cv', `url("${img.src}")`); el.classList.add('has-img'); }; im.src = img.src;
      });
    });
  }
  const HOME_GROUPS = [
    { t: 'When is it?', d: 'Date the picture from clothes, cars, buildings and the photo itself.', ids: ['photos', 'outfits', 'cars', 'architecture', 'houses', 'uniforms', 'logos'] },
    { t: 'Where is it?', d: 'Pin landmarks on the map and read signs, plates and street tells.', ids: ['landmarks', 'location', 'languages', 'plates'] },
    { t: 'Put it together', d: 'Combine clues the way a real round does.', ids: ['clues', 'timeline', 'gauntlet'] }
  ];
  const grade = p => p >= .85 ? 'Ranked-ready' : p >= .65 ? 'Solid round' : p >= .4 ? 'Getting there' : 'Keep training';

  function viewHome() {
    setNav('home');
    const st = stats();
    const card = id => {
      const m = MODES[id]; const ms = st.modes[id];
      const avg = ms && ms.rounds ? Math.round(ms.pts / ms.rounds) : null;
      return `<a class="card mode" href="#/mode/${id}" style="--h:${m.hue}">${cover(m)}
        <div class="body"><h3>${m.title}</h3><p>${m.blurb}</p>
        <div class="meta">${ms ? `<span>${ms.rounds} rounds</span><span class="meter"><i style="width:${avg / 10}%"></i></span><b>${avg}</b>` : '<span>Not played yet</span>'}</div></div></a>`;
    };
    const all = Object.values(st.modes); const rounds = all.reduce((a, m) => a + m.rounds, 0);
    const avg = rounds ? Math.round(all.reduce((a, m) => a + m.pts, 0) / rounds) : 0;
    const perfect = all.reduce((a, m) => a + m.perfect, 0);
    const decs = Array.from({ length: Math.floor((NOW - 1900) / 10) + 1 }, (_, i) => 1900 + i * 10);
    app.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <p class="eyebrow">Training ground for TimeGuessr</p>
          <h1>Read any photo for <em>when</em> and <em>where</em>.</h1>
          <p class="lede">Picture-first drills for the tells that win rounds: cars, clothes, photo look, buildings, houses, landmarks, signs, plates and logos.
          Every round ends with a <b>💡 Why this date?</b> breakdown, and the pictures you miss come back more often.</p>
          <div class="row">
            <a class="btn primary big" href="#/play/gauntlet?type=mix&filter=all&n=10">Play the Gauntlet ▶</a>
            <a class="btn big" href="#/play/landmarks?type=where&filter=all&n=10">📍 Pin landmarks</a>
            <a class="btn ghost big" href="#/sheets">Cheat sheets</a>
          </div>
          <p class="sub small">Playing 2v2? Open a mode, press <b>Challenge link</b> and send it: you both get the same rounds.</p>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="film">${['Migrant Mother', 'Ford Model T', '1920s in Western fashion', 'Golden Gate Bridge', 'Fagus Factory', 'Times Square'].map((t, i) => `<div class="frame f${i}" data-cover="${esc(t)}"><span>${['1936', '1925', '1920s', '1937', '1913', 'today'][i]}</span></div>`).join('')}</div>
        </div>
      </section>
      <div class="ribbon" aria-hidden="true">${decs.map(d => `<span>${d}</span>`).join('')}</div>
      ${rounds ? `<div class="statline"><div><b>${rounds}</b><span>rounds played</span></div><div><b>${avg}</b><span>average points</span></div><div><b>${perfect}</b><span>spot on</span></div><div><b>${st.games.length}</b><span>games finished</span></div><a class="btn sm ghost" href="#/stats">Progress →</a></div>` : ''}
      ${HOME_GROUPS.map((g, gi) => `<section class="modegroup">
        <div class="grouphead"><h2>${g.t}</h2><p>${g.d}</p></div>
        <div class="grid modes">${g.ids.map(card).join('')}${gi === HOME_GROUPS.length - 1 ? `
          <a class="card mode" href="#/sheets/general" style="--h:20">${cover({ icon: '🕰️' })}<div class="body"><h3>Era tells</h3><p>The baseline for any photo: photo quality, phones, streetlights, landmarks, historical events.</p><div class="meta"><span>Cheat sheet</span></div></div></a>` : ''}</div></section>`).join('')}`;
    loadCovers();
  }

  function viewMode(id) {
    const m = MODES[id]; if (!m) return viewHome();
    setNav('home');
    const last = store.get('tt_last_' + id, {});
    const ms = stats().modes[id];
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
        <div class="mh-text"><div class="crumb"><a href="#/">Train</a> / ${m.title}</div>
        <h1>${m.title}</h1><p>${m.blurb}</p></div>
      </section>
      <div class="modepage">
        <form id="setup" class="setup panel">
          ${seg('Question', 'type', m.types, last.type, m.types.length > 2 ? 'wide' : '')}
          ${m.filters ? `<label class="field"><span>Focus</span><select name="filter">${m.filters.map(o => `<option value="${o.id}"${o.id === last.filter ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>` : ''}
          <div class="two">
            ${seg('Rounds', 'rounds', [{ id: '5', label: '5' }, { id: '10', label: '10' }, { id: '20', label: '20' }, { id: '0', label: '∞' }], last.rounds || '10', 'compact')}
            ${seg('Timer', 'timer', [{ id: '0', label: 'Off' }, { id: '60', label: '60s' }, { id: '30', label: '30s' }, { id: '15', label: '15s' }], last.timer || '0', 'compact')}
          </div>
          <div class="row actions">
            <button class="btn primary big" type="submit">Start ▶</button>
            <button class="btn big" type="button" id="challenge">🔗 Challenge link</button>
          </div>
        </form>
        <aside class="side">
          ${ms ? `<div class="panel mini-stats"><h3>Your record</h3><div class="ring sm" style="--p:${ms.pts / ms.rounds / 10}"><div><b>${Math.round(ms.pts / ms.rounds)}</b><small>avg</small></div></div>
            <p>${ms.rounds} rounds · ${Math.round(100 * ms.perfect / ms.rounds)}% spot on</p>
            ${Object.keys(ms.miss).length ? `<p class="sub small">Weak spots: ${Object.entries(ms.miss).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => esc(ms.labels[k] || k)).join(', ')}</p>` : ''}</div>` : ''}
          <div class="panel links"><h3>Study</h3>
            ${!m.noLearn ? `<a href="#/learn/${id}">🖼️ Learn gallery<small>Every picture with its tells</small></a>` : ''}
            ${hasSheet(id) ? `<a href="#/sheets/${id}">📋 Cheat sheet<small>The key facts on one page</small></a>` : ''}
            <a href="#/sheets/general">🕰️ Era tells<small>Baseline clues for any photo</small></a>
          </div>
          ${(D[SHEET_DATA[id] || id] || {}).about ? `<p class="sub small about">${esc((D[SHEET_DATA[id] || id] || {}).about)}</p>` : ''}
        </aside>
      </div>`;
    loadCovers();
    const params = () => { const f = new FormData($('#setup')); const o = { type: f.get('type'), filter: f.get('filter') || 'all', rounds: f.get('rounds'), timer: f.get('timer') || '0' }; store.set('tt_last_' + id, o); return o; };
    const qs = (p, n) => `type=${p.type}&filter=${encodeURIComponent(p.filter)}&n=${n}${+p.timer ? '&t=' + p.timer : ''}`;
    $('#setup').onsubmit = e => { e.preventDefault(); const p = params(); location.hash = `#/play/${id}?${qs(p, p.rounds)}`; };
    $('#challenge').onclick = () => {
      const p = params(); const seed = Math.random().toString(36).slice(2, 8);
      const url = location.href.split('#')[0] + `#/play/${id}?${qs(p, p.rounds === '0' ? 10 : p.rounds)}&seed=${seed}`;
      copyText(url);
      toast('Challenge link copied: send it to your teammate');
    };
  }

  /* ---------------- play ---------------- */
  let game = null;
  async function viewPlay(id, q) {
    const m = MODES[id]; if (!m) return viewHome();
    setNav('home');
    const n = +(q.get('n') || 10);
    const seed = q.get('seed');
    game = { id, m, n, seed, limit: +(q.get('t') || 0), rng: rngFrom(seed || Math.random()), s: { type: q.get('type') || m.types[0].id, filter: q.get('filter') || 'all' }, round: 0, total: 0, log: [], token: Symbol() };
    game.weight = seed ? NO_WEIGHT : missWeight(id);
    nextRound();
  }
  const cls = pts => pts >= 900 ? 'good' : pts >= 400 ? 'ok' : 'bad';
  function pips(g) {
    if (!g.n || g.n > 20) return '';
    return `<div class="pips">${Array.from({ length: g.n }, (_, i) => `<i class="${g.log[i] ? cls(g.log[i].pts) : i === g.round - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
  }
  function hud(g, q, clock = true) {
    return `<div class="hud" style="--h:${g.m.hue}">
      <a class="hud-mode" href="#/mode/${g.id}"><span class="ic">${g.m.icon}</span><span>${g.m.title}${q && q.sub ? `<small>${MODES[q.sub].title}</small>` : ''}</span></a>
      ${g.seed ? `<span class="pill">challenge ${esc(g.seed)}</span>` : ''}
      <span class="hud-r">${g.limit && clock ? `<span class="clock" id="clock">⏱ ${g.limit}s</span>` : ''}<span id="score"><span class="rd">Round ${g.round}${g.n ? ' / ' + g.n : ''}</span><b>${g.total.toLocaleString('en')}</b><small>pts</small></span></span>
    </div>${pips(g)}${g.limit && clock ? `<div class="timebar"><i style="animation-duration:${g.limit}s"></i></div>` : ''}`;
  }
  const roundImgs = q => (q.imgs || (q.items ? q.items.map(x => x.img) : [q.img])).filter(Boolean);
  const preload = src => new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = src; setTimeout(() => res(true), 6000); });
  async function nextRound() {
    const g = game; const tok = g.token;
    clearInterval(g.timerId); dropMap(g);
    if (g.n && g.round >= g.n) return endGame();
    g.round++;
    app.innerHTML = `<section class="play">${hud(g, null, false)}<div class="loading"><span class="spinner"></span>Developing the next picture…</div></section>`;
    let qn = null;
    Wiki.health.fails = 0;
    for (let i = 0; i < 10 && !qn && Wiki.health.fails < 2; i++) {
      try { qn = await g.m.question.call(g.m, g.rng, g.s, g.weight); } catch (e) { console.warn(e); }
      if (tok !== game.token) return;
      // A picture that fails to download (deleted file, blocked host) would leave an empty frame: pick another round.
      if (qn && !(await Promise.all(roundImgs(qn).map(im => preload(im.src)))).every(Boolean)) qn = null;
      if (tok !== game.token) return;
    }
    if (!qn) {
      app.innerHTML = `<section class="panel narrow"><h2>Couldn't load pictures</h2><p>${Wiki.health.fails ? 'Wikipedia / Wikimedia Commons is not answering right now (busy or rate-limited). Wait a minute and try again.' : 'No usable picture was found for these settings.'} If it keeps happening, check your connection or whether an ad/privacy blocker blocks wikipedia.org and wikimedia.org.</p>
        <div class="row"><button class="btn primary" id="retry">Try again</button><a class="btn" href="#/mode/${g.id}">Back</a></div></section>`;
      g.round--; $('#retry').onclick = () => { app.innerHTML = '<section class="play"></section>'; nextRound(); };
      return;
    }
    g.q = qn;
    renderQuestion();
  }
  function renderQuestion() {
    const g = game, q = g.q;
    let answerUi = '', stage = `<div class="stage">${q.media}</div>`;
    const lo = q.min || MIN_YEAR, hi = q.max || NOW;
    const start = Math.max(lo, Math.min(hi, g.lastGuess || Math.round((lo + hi) / 2)));
    const pct = y => ((y - lo) / (hi - lo) * 100).toFixed(2) + '%';
    if (q.kind === 'year') {
      const step = hi - lo > 60 ? 25 : hi - lo > 30 ? 10 : 5;
      const ticks = []; for (let y = Math.ceil(lo / step) * step; y <= hi; y += step) ticks.push(y);
      answerUi = `<div class="yearpick">
          <div class="yeardisplay"><button class="step" data-d="-1" aria-label="one year earlier">‹</button><div class="yearval" id="yv">${start}</div><button class="step" data-d="1" aria-label="one year later">›</button></div>
          <div class="range"><input type="range" id="yr" min="${lo}" max="${hi}" value="${start}" style="--p:${pct(start)}" aria-label="year"><div class="ticks">${ticks.map(y => `<span style="left:${pct(y)}">${y}</span>`).join('')}</div></div>
          <div class="decades">${hi - lo <= 40
            ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(y => y % 2 === 0 || hi - lo <= 20).map(y => `<button class="chip" data-y="${y}">${y}</button>`).join('')
            : Array.from({ length: Math.floor((NOW - MIN_YEAR) / 10) + 1 }, (_, i) => MIN_YEAR + i * 10).map(d => `<button class="chip" data-y="${d + 5}">${d}s</button>`).join('')}</div>
          <div class="row center"><button class="btn sm ghost" data-d="-10">−10</button><button class="btn primary big" id="go">Lock in ⏎</button><button class="btn sm ghost" data-d="10">+10</button></div></div>`;
    } else if (q.kind === 'map') {
      answerUi = hasMap()
        ? `<div class="mapbox"><div id="map" class="map"></div><div class="maphint" id="maphint">📍 Click the map to drop your pin · scroll or pinch to zoom</div></div>
           <div class="row center"><button class="btn primary big" id="go" disabled>Lock in ⏎</button></div>`
        : `<p class="sub center">The map could not load (is unpkg/cdnjs or the map tile server blocked?). Pick another question type for this mode.</p>`;
    } else if (q.kind === 'order') {
      stage = `<div class="ogrid">${q.items.map((x, i) => `<button class="ocard${x.logo ? ' logo' : ''}" data-i="${i}"><img src="${esc(x.img.src)}" alt="picture ${i + 1}"><kbd>${i + 1}</kbd><span class="rank"></span><span class="olab"></span></button>`).join('')}</div>`;
      answerUi = `<div class="row center"><button class="btn ghost" id="undo">Undo</button><button class="btn primary big" id="go" disabled>Check order ⏎</button></div>`;
    } else answerUi = `<div class="choices">${q.options.map((o, i) => `<button class="btn choice" data-id="${esc(o.id)}"><kbd>${i + 1}</kbd><span>${esc(o.label)}</span></button>`).join('')}</div>`;
    $('.play').innerHTML = `${hud(g, q)}<div class="board${q.kind === 'map' ? ' maplay' : ''}">${stage}
      <div class="console"><h2 class="prompt">${q.prompt}</h2>
      <div id="answer">${answerUi}</div></div></div>
      <div id="reveal"></div>`;
    if (q.kind === 'year') {
      const yr = $('#yr'), yv = $('#yv');
      const set = v => { v = Math.max(lo, Math.min(hi, v)); yr.value = v; yv.textContent = v; yr.style.setProperty('--p', pct(v)); };
      yr.oninput = () => set(+yr.value);
      $$('[data-d]').forEach(b => b.onclick = () => set(+yr.value + +b.dataset.d));
      $$('[data-y]').forEach(b => b.onclick = () => set(+b.dataset.y));
      $('#go').onclick = () => answer(+yr.value);
      yr.focus({ preventScroll: true });
    } else if (q.kind === 'map') {
      if (!hasMap()) return;
      const map = g.map = newMap($('#map'));
      g.pin = null; g.pinM = null;
      const setPin = ll => { const w = ll.wrap(); g.pin = { lat: w.lat, lon: w.lng }; $('#go').disabled = false; $('#maphint').hidden = true; };
      map.on('click', e => {
        if (g.answered === g.round) return;
        if (g.pinM) g.pinM.setLatLng(e.latlng);
        else g.pinM = L.marker(e.latlng, { icon: pinIcon('guess'), draggable: true, keyboard: false }).addTo(map).on('dragend', ev => setPin(ev.target.getLatLng()));
        setPin(e.latlng);
      });
      setTimeout(() => map.invalidateSize(), 60);
      $('#go').onclick = () => { if (g.pin) answer(g.pin); };
    } else if (q.kind === 'order') {
      g.order = [];
      const paint = () => {
        $$('.ocard').forEach(b => { const r = g.order.indexOf(+b.dataset.i); b.classList.toggle('picked', r >= 0); b.querySelector('.rank').textContent = r >= 0 ? r + 1 : ''; });
        $('#go').disabled = g.order.length < q.items.length;
      };
      $$('.ocard').forEach(b => b.onclick = () => {
        if (g.answered === g.round) return;
        const i = +b.dataset.i, r = g.order.indexOf(i);
        if (r >= 0) g.order.splice(r); // un-pick this card and everything after it
        else {
          g.order.push(i);
          if (g.order.length === q.items.length - 1) g.order.push(q.items.findIndex((_, k) => !g.order.includes(k))); // last one is forced
        }
        paint();
      });
      $('#undo').onclick = () => { if (g.answered !== g.round) { g.order.pop(); paint(); } };
      $('#go').onclick = () => answer(g.order.slice());
    } else {
      $$('.choice').forEach(b => b.onclick = () => answer(b.dataset.id));
    }
    if (g.limit) startClock(g);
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
      if (q.kind === 'year') answer(+$('#yr').value, true);
      else if (q.kind === 'map') answer(g.pin || null, true);
      else if (q.kind === 'order') answer(g.order.concat(q.items.map((_, i) => i).filter(i => !g.order.includes(i))), true);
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
    const tb = $('.timebar'); if (tb) tb.classList.add('stop');
    let pts, verdict;
    if (q.kind === 'year') {
      g.lastGuess = val;
      const r = yearScore(val, q.f, q.t); pts = r.pts;
      verdict = r.off === 0 ? `Spot on: <b>${val}</b>` : `You said <b>${val}</b>, ${r.off} year${r.off === 1 ? '' : 's'} off`;
      $('#answer').innerHTML = `<div class="yearline">${yearLine(val, q.f, q.t)}</div>`;
    } else if (q.kind === 'map') {
      const truth = { lat: q.lat, lon: q.lon };
      const d = val ? km(val, truth) : null;
      pts = val ? geoScore(d) : 0;
      verdict = !val ? 'No pin dropped' : d <= 25 ? `Spot on: <b>${fmtKm(d)}</b> away` : `<b>${fmtKm(d)}</b> away`;
      const map = g.map;
      if (map) {
        if (g.pinM) g.pinM.dragging.disable();
        // Draw the answer on the same copy of the world as the pin, so the line takes the short way round.
        const gl = g.pinM ? g.pinM.getLatLng().lng : q.lon; let tl = q.lon;
        while (tl - gl > 180) tl -= 360; while (gl - tl > 180) tl += 360;
        L.marker([q.lat, tl], { icon: pinIcon('truth'), keyboard: false }).addTo(map)
          .bindTooltip(esc(q.place), { permanent: true, direction: 'top', offset: [0, -30], className: 'pintip' });
        if (g.pinM) {
          L.polyline([g.pinM.getLatLng(), [q.lat, tl]], { color: '#1d1a16', weight: 3, dashArray: '2 8', lineCap: 'round' }).addTo(map);
          map.flyToBounds(L.latLngBounds([g.pinM.getLatLng(), [q.lat, tl]]).pad(0.35), { maxZoom: 11, duration: 0.8 });
        } else map.flyTo([q.lat, tl], 6, { duration: 0.8 });
      }
      const go = $('#go'); if (go) go.closest('.row').remove();
    } else if (q.kind === 'order') {
      // Score = share of pairs that are in the right relative order.
      let good = 0, all = 0;
      for (let a = 0; a < val.length; a++) for (let b = a + 1; b < val.length; b++) { all++; if (q.items[val[a]].year < q.items[val[b]].year) good++; }
      pts = Math.round(1000 * good / all);
      verdict = pts === 1000 ? 'Perfect order!' : `${good} of ${all} pairs in the right order`;
      const truth = q.items.map((x, i) => i).sort((a, b) => q.items[a].year - q.items[b].year);
      $$('.ocard').forEach(b => {
        const i = +b.dataset.i, mine = val.indexOf(i), right = truth.indexOf(i), x = q.items[i];
        b.disabled = true; b.classList.remove('picked'); b.classList.add(mine === right ? 'right' : 'wrong');
        b.querySelector('.rank').textContent = mine === right ? right + 1 : `${mine + 1}→${right + 1}`;
        b.querySelector('.olab').innerHTML = `<b>${x.year}</b> ${esc(x.label)}`;
      });
      $('#answer').innerHTML = '';
    } else {
      pts = val === q.answer ? 1000 : 0;
      verdict = pts ? 'Correct!' : timedOut && val == null ? 'No answer' : 'Not quite';
      $$('.choice').forEach(b => { b.disabled = true; if (b.dataset.id === q.answer) b.classList.add('right'); else if (b.dataset.id === val) b.classList.add('wrong'); });
    }
    if (timedOut) verdict = `⏱ Time's up. ${verdict}`;
    g.total += pts;
    g.log.push({ label: q.label, pts, sub: q.sub });
    recordRound(q.sub || g.id, q.key, q.label, pts);
    $('#score').innerHTML = `<span class="rd">Round ${g.round}${g.n ? ' / ' + g.n : ''}</span><b>${g.total.toLocaleString('en')}</b><small>pts</small>`;
    const pp = $('.pips'); if (pp) pp.outerHTML = pips(g);
    const credits = `<div class="credits">${roundImgs(q).map(credit).join('')}</div>`;
    $('#reveal').innerHTML = `<div class="reveal ${cls(pts)}">
        <div class="rhead"><div class="verdict">${verdict}</div><div class="ptsbox"><span class="pts" id="pts">+0</span><small>/ 1000</small></div></div>
        <div class="scorebar"><i style="width:${pts / 10}%"></i></div>
        <div class="explain">${q.reveal}</div>${credits}
        <div class="row"><button class="btn primary" id="next">${g.n && g.round >= g.n ? 'See results' : 'Next round'} ⏎</button><a class="btn ghost" href="#/mode/${g.id}">Quit</a></div></div>`;
    countUp($('#pts'), pts);
    $('#next').onclick = nextRound;
    $('#next').focus({ preventScroll: true });
    if (q.kind !== 'map' || window.innerWidth < 900) setTimeout(() => { const r = $('#reveal .reveal'); if (r && r.getBoundingClientRect().top > window.innerHeight * .75) r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 80);
  }
  function yearLine(guess, f, t) {
    const pos = y => ((y - MIN_YEAR) / (NOW - MIN_YEAR) * 100).toFixed(2) + '%';
    const hi = t == null ? NOW : t;
    return `<div class="track"><div class="band" style="left:${pos(f)};width:calc(${pos(hi)} - ${pos(f)} + 4px)"></div><div class="mark guess" style="left:${pos(guess)}"><span>${guess}</span></div><div class="mark truth" style="left:${pos(f)}"><span>${f === hi ? f : f + '–' + (t == null ? 'now' : hi)}</span></div></div><div class="axis">${[1900, 1925, 1950, 1975, 2000].map(y => `<span style="left:${pos(y)}">${y}</span>`).join('')}<span style="left:100%">${NOW}</span></div>`;
  }
  function endGame() {
    const g = game; const max = g.log.length * 1000;
    const spot = g.log.filter(l => l.pts >= 900).length;
    const text = `TimeTrainer · ${g.m.title}${g.seed ? ' · challenge ' + g.seed : ''}: ${g.total}/${max} pts (${spot}/${g.log.length} perfect)`;
    recordGame({ mode: g.id, pts: g.total, max, seed: g.seed || null, at: Date.now() });
    const p = max ? g.total / max : 0;
    app.innerHTML = `<section class="panel result" style="--h:${g.m.hue}">
      <div class="result-top">
        <div class="ring" style="--p:${(p * 100).toFixed(1)}"><div><b>${g.total.toLocaleString('en')}</b><small>of ${max.toLocaleString('en')}</small></div></div>
        <div><p class="eyebrow">${g.m.icon} ${g.m.title}${g.seed ? ` · challenge ${esc(g.seed)}` : ''}</p><h1>${grade(p)}</h1>
        <p class="sub">${spot} of ${g.log.length} spot on · ${Math.round(p * 100)}% of the maximum</p>
        <div class="row"><button class="btn primary" id="again">Play again ▶</button><button class="btn" id="share">Copy result</button><a class="btn ghost" href="#/mode/${g.id}">Settings</a>${hasSheet(g.id) ? `<a class="btn ghost" href="#/sheets/${g.id}">Cheat sheet</a>` : ''}</div></div>
      </div>
      <ol class="results">${g.log.map(l => `<li class="${cls(l.pts)}"><span class="lab">${l.sub ? MODES[l.sub].icon + ' ' : ''}${esc(l.label)}</span><span class="bar"><i style="width:${l.pts / 10}%"></i></span><b>${l.pts}</b></li>`).join('')}</ol></section>`;
    $('#share').onclick = () => copyText(text + (g.seed ? '\n' + location.href : ''));
    $('#again').onclick = () => { const q = new URLSearchParams(location.hash.split('?')[1] || ''); q.delete('seed'); location.hash = `#/play/${g.id}?${q}&r=${Date.now() % 1e5}`; };
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-lb]')) { e.target.click(); return; }
    if (!game || !$('.play')) return;
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.key === 'Enter') { const n = $('#next'); if (n) { e.preventDefault(); n.click(); } else if ($('#go')) { e.preventDefault(); $('#go').click(); } }
    if (/^[1-4]$/.test(e.key)) { const b = $$('.choice, .ocard')[+e.key - 1]; if (b && !b.disabled) b.click(); }
    if (e.key === 'Backspace' && $('#undo')) { e.preventDefault(); $('#undo').click(); }
  });

  /* ---------------- learn galleries ---------------- */
  const lazyObs = 'IntersectionObserver' in window ? new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) { lazyObs.unobserve(en.target); en.target._load(); } }), { rootMargin: '400px' }) : null;
  function lazy(el, fn) { el._load = fn; lazyObs ? lazyObs.observe(el) : fn(); }

  /* Lightbox: every picture in a learn gallery opens big, with its explanation. */
  let LB = [];
  const lb = fn => LB.push(fn) - 1;
  function openLB(o) {
    closeLB();
    const el = document.createElement('div'); el.className = 'lightbox';
    el.innerHTML = `<div class="lbbox" role="dialog" aria-modal="true" aria-label="${esc(o.title.replace(/<[^>]+>/g, ''))}"><button class="lbx" aria-label="Close">✕</button>
      ${o.src ? `<div class="lbimg"><img src="${esc(o.src)}" alt=""></div>` : ''}<div class="lbtext"><h2>${o.title}</h2>${o.body}${o.file ? `<div class="credits">${credit({ file: o.file })}</div>` : ''}</div></div>`;
    el.onclick = e => { if (e.target === el || e.target.closest('.lbx')) closeLB(); };
    document.body.appendChild(el); document.body.classList.add('noscroll');
    $('.lbx', el).focus();
  }
  function closeLB() { const l = $('.lightbox'); if (l) l.remove(); document.body.classList.remove('noscroll'); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLB(); });
  app.addEventListener('click', e => {
    const c = e.target.closest('[data-lb]'); if (!c || !LB[+c.dataset.lb]) return;
    e.preventDefault(); const im = c.querySelector('img');
    openLB(Object.assign({ src: im && im.src }, LB[+c.dataset.lb]()));
    if (!im && c.dataset.w) Wiki.lead(c.dataset.w).then(img => { // card image not loaded yet
      const box = $('.lightbox .lbbox'); if (img && box && !$('.lbimg', box)) box.insertAdjacentHTML('afterbegin', `<div class="lbimg"><img src="${esc(img.src)}" alt=""></div>`);
    });
  });
  const leadCard = (w, inner, fn) => `<div class="card pic" data-w="${esc(w)}" data-lb="${lb(fn)}" tabindex="0"><div class="ph"></div>${inner}</div>`;
  const loadLeads = () => $$('.pic[data-w]').forEach(el => lazy(el, async () => { const img = await Wiki.lead(el.dataset.w); el.querySelector('.ph').outerHTML = img ? `<img src="${esc(img.src)}" alt="" loading="lazy">` : '<div class="ph none">no image</div>'; if (img) el.dataset.file = img.file; }));
  // Grid of Commons pictures with a "show all" button; body(img) gives the lightbox explanation.
  function picGrid(el, list, cap, body, first = 12) {
    const card = img => `<div class="card pic" tabindex="0" data-lb="${lb(() => Object.assign({ file: img.file }, body(img)))}"><img src="${esc(img.src)}" alt="" loading="lazy"><div class="cap">${cap(img)}</div></div>`;
    if (!list.length) { el.innerHTML = '<p class="sub">No pictures found (Wikimedia may be busy; try again later).</p>'; return; }
    el.innerHTML = list.slice(0, first).map(card).join('') + (list.length > first ? `<button class="btn sm ghost more">Show all ${list.length} ▾</button>` : '');
    const more = $('.more', el); if (more) more.onclick = () => { more.remove(); el.insertAdjacentHTML('beforeend', list.slice(first).map(card).join('')); };
  }
  // Year-by-year learn page for outfits / photos: each year is its own lazily loaded Commons category.
  function yearLearn(id, title, about, decadeNote, fields) {
    const decs = eras.filter(e => e.d <= NOW - 1);
    app.innerHTML = `<section>${learnHead(id, title, `<p class="sub">${esc(about)} Every picture below is filed under its exact year on Wikimedia Commons. Click one for the explanation.</p>`)}
      <div class="chips">${decs.map(e => `<a class="chip" href="#dec${e.d}" data-jump="dec${e.d}">${e.d}s</a>`).join('')}</div>
      ${decs.map(e => `<h2 id="dec${e.d}" class="dechead">${e.d}s</h2>${decadeNote(e)}
        ${yearSpan('d' + e.d).map(y => `<h3 class="yearhead">${y}</h3><div class="grid gallery small" data-year="${y}"><div class="loading">Loading ${y}…</div></div>`).join('')}`).join('')}</section>`;
    $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
    $$('[data-year]').forEach(el => lazy(el, async () => {
      const y = +el.dataset.year;
      const lists = await Promise.all(YEAR_CATS[id](y).map(c => Wiki.category(c, { pages: 2 })));
      const seen = new Set(); const list = [].concat(...lists).filter(x => !seen.has(x.file) && seen.add(x.file));
      picGrid(el, list, img => `<em>${esc(img.desc || img.file.replace(/^File:/, ''))}</em>`, img => ({ title: `${y}`, body: why(y, y, fields, { pic: picDesc(img), lead: id === 'outfits' ? decadeNote(eraOf(y)) : '' }) }));
    }));
  }
  // Overview map on the landmark / architecture learn pages.
  let learnMap = null;
  const placeMap = () => hasMap() ? `<div class="learnmap"><div id="lmap"></div><p class="sub small">Every place in this mode. Tap a dot for its name.</p></div>` : '';
  function fillPlaceMap(list) {
    const el = $('#lmap'); if (!el || !hasMap()) return;
    const map = learnMap = newMap(el, { scrollWheelZoom: false });
    list.forEach(x => L.circleMarker([x.lat, x.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: '#e8a33d', fillOpacity: 1 }).addTo(map)
      .bindPopup(`<b>${esc(x.n)}</b><br>${esc(x.sub)}`));
    if (list.length) map.fitBounds(L.latLngBounds(list.map(x => [x.lat, x.lon])).pad(0.08));
  }
  function learnHead(id, t, extra = '') { return `<div class="crumb"><a href="#/">Train</a> / <a href="#/mode/${id}">${MODES[id].title}</a> / Learn</div><p class="eyebrow">Learn gallery</p><h1>${MODES[id].icon} ${t}</h1>${extra}`; }

  function viewLearn(id) {
    setNav('home'); LB = [];
    const head = (t, extra = '') => learnHead(id, t, extra);
    if (id === 'cars') {
      const decs = [...new Set(cars.map(c => decade(c.f)))].sort((a, b) => a - b);
      app.innerHTML = `<section>${head('Car gallery', `<p class="sub">Sorted by launch year. Hover/tap a card for the tell. ${D.cars.about}</p>`)}
        <div class="chips">${decs.map(d => `<a class="chip" href="#dec${d}" onclick="document.getElementById('dec${d}').scrollIntoView({behavior:'smooth'});return false">${d}s</a>`).join('')}</div>
        ${decs.map(d => `<h2 id="dec${d}" class="dechead">${d}s</h2><div class="grid gallery">${cars.filter(c => decade(c.f) === d).sort((a, b) => a.f - b.f).map(c => leadCard(c.w, `<div class="cap"><b>${esc(c.n)}</b><span>${range(c.f, c.t)} · ${esc(c.r)}</span><em>${esc(c.tell)}</em></div>`,
          () => { const row = carRow(c.f); return { title: `${esc(c.n)} <small>${range(c.f, c.t)}</small>`, body: `<p class="tell">${esc(c.tell)}</p>${why(c.f, c.f, ['cars', 'street'], { lead: row ? `<p class="thispic"><b>${esc(row[0])} car shapes:</b> ${esc(row[1])}</p>` : '' })}` }; })).join('')}</div>`).join('')}</section>`;
      loadLeads();
    } else if (id === 'landmarks') {
      app.innerHTML = `<section>${head('Landmarks', `<p class="sub">${esc(D.landmarks.about)}</p>`)}
        ${placeMap()}
        ${D.landmarks.regions.map(g => `<h2 class="dechead">${esc(g)}</h2><div class="grid gallery">${marks.filter(l => l.g === g).sort((a, b) => a.y - b.y).map(l => leadCard(l.w, `<div class="cap"><b>${esc(l.n)}</b><span>${markRange(l)} · ${esc(l.city)}</span><em>${esc(l.tell)}</em></div>`,
          () => ({ title: `${esc(l.n)} <small>${markRange(l)}</small>`, body: `<p class="tell">${esc(l.tell)}</p><p class="sub">${esc(l.city)}. A photo showing it is from ${l.y} or later${l.gone ? ` and before ${l.gone}` : ''}.</p>${why(l.y, l.y, ['build', 'events'])}` }))).join('')}</div>`).join('')}</section>`;
      loadLeads(); fillPlaceMap(marks.map(l => ({ lat: l.lat, lon: l.lon, n: l.n, sub: `${l.city} · ${markRange(l)}` })));
    } else if (id === 'uniforms') {
      app.innerHTML = `<section>${head('Uniforms & helmets', `<p class="sub">${esc(D.military.about)}</p>`)}
        ${D.military.kinds.map(k => `<h2 class="dechead">${esc(k)}</h2><div class="grid gallery">${mil.filter(x => x.k === k).sort((a, b) => a.f - b.f).map(x => leadCard(x.w, `<div class="cap"><b>${esc(x.n)}</b><span>${range(x.f, x.t)} · ${esc(x.army)}</span><em>${esc(x.tell)}</em></div>`,
          () => ({ title: `${esc(x.n)} <small>${range(x.f, x.t)}</small>`, body: `<p class="tell">${esc(x.tell)}</p><p class="sub">${esc(x.army)}</p>${why(x.f, x.t == null ? NOW : Math.min(x.t, x.f + 9), ['events', 'photo'], { sum: 'When it was introduced:' })}` }))).join('')}</div>`).join('')}</section>`;
      loadLeads();
    } else if (id === 'photos') {
      yearLearn('photos', 'Photos year by year', D.photos.about, e => { const pd = photoDecs.find(x => x.f === e.d); return `<p class="tell"><b>📷 Look:</b> ${esc(pd ? pd.look : e.photo)}<br><b>🛣️ Street:</b> ${esc(e.street)}</p>`; }, ['photo', 'people', 'street', 'cars', 'tech']);
    } else if (id === 'outfits') {
      yearLearn('outfits', 'Fashion year by year', D.outfits.about, e => { const row = outfitRow(e.d); return row.length ? `<p class="tell"><b>👗 Women:</b> ${esc(row[1])}<br><b>🎩 Men:</b> ${esc(row[2])}<br><b>⚡ Quick tell:</b> ${esc(row[3])}</p>` : `<p class="tell">${esc(e.people)}</p>`; }, ['photo']);
    } else if (id === 'houses') {
      app.innerHTML = `<section>${head('Houses & streets', `<p class="sub">${esc(H.about)} Click any picture for the explanation.</p>`)}
        <div class="chips">${H.regions.map((g, i) => `<a class="chip" href="#hr${i}" data-jump="hr${i}">${esc(g)}</a>`).join('')}</div>
        ${H.regions.map((g, i) => `<h2 id="hr${i}" class="dechead">${esc(g)}</h2>${houses.filter(h => h.g === g).sort((a, b) => a.f - b.f).map(h => `
          <h3 class="yearhead">${esc(h.n)} <small>${houseRange(h)}</small></h3>${houseBlock(h, false)}
          <div class="grid gallery small" data-house="${h.id}"><div class="loading">Loading…</div></div>`).join('')}`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      $$('[data-house]').forEach(el => lazy(el, async () => {
        const h = houses.find(x => x.id === el.dataset.house);
        picGrid(el, await housePics(h), img => `<em>${esc(img.desc || normFile(img.file))}</em>`, img => ({ title: `${esc(h.n)} <small>${houseRange(h)}</small>`, body: houseExplain(h, img) }), 8);
      }));
    } else if (id === 'architecture') {
      app.innerHTML = `<section>${head('Architecture by style', `<p class="sub">${esc(A.about)} Click any picture for the explanation.</p>`)}
        ${placeMap()}
        <div class="chips">${styles.map(st => `<a class="chip" href="#st-${st.id}" data-jump="st-${st.id}">${esc(st.n)}</a>`).join('')}</div>
        ${styles.map(st => `<h2 id="st-${st.id}" class="dechead">${esc(st.n)} <small>${styleRange(st)}</small></h2>${styleBlock(st)}
          <div class="grid gallery">${builds.filter(b => b.s === st.id).sort((a, b) => a.y - b.y).map(b => leadCard(b.w, `<div class="cap"><b>${esc(b.n)}</b><span>${buildRange(b)} · ${esc(b.city)}</span><em>${esc(b.tell)}</em></div>`,
            () => ({ title: `${esc(b.n)} <small>${buildRange(b)}</small>`, body: buildExplain(b) }))).join('')}</div>
          ${st.cats.length ? `<h3 class="yearhead">More ${esc(st.n)} from Wikimedia Commons</h3><div class="grid gallery small" data-style="${st.id}"><div class="loading">Loading…</div></div>` : ''}`).join('')}</section>`;
      $$('[data-jump]').forEach(a => a.onclick = ev => { ev.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
      loadLeads(); fillPlaceMap(builds.filter(b => b.lat != null).map(b => ({ lat: b.lat, lon: b.lon, n: b.n, sub: `${b.city} · ${buildRange(b)} · ${styleById[b.s].n}` })));
      $$('[data-style]').forEach(el => lazy(el, async () => {
        const st = styleById[el.dataset.style];
        picGrid(el, await styleImages(st), img => `<em>${esc(img.desc || img.file.replace(/^File:/, ''))}</em>`, img => ({ title: esc(st.n), body: `${picDesc(img) ? `<p class="thispic"><b>This picture:</b> ${esc(picDesc(img))}</p>` : ''}${styleBlock(st)}` }));
      }));
    } else if (id === 'plates') {
      app.innerHTML = `<section>${head('Plates by country', `<p class="sub">${D.plates.about}</p>`)}
        ${plateGroups.map(gr => `<h2 class="dechead">${esc(gr)}</h2><div class="grid plates">${plates.filter(p => p.g === gr).map(p => `<div class="card plate" data-w="${esc(p.w)}"><h3>${esc(p.c)}</h3><p class="now">${esc(p.now)}</p><p class="tell">${esc(p.tell)}</p><div class="strip"><div class="loading">…</div></div></div>`).join('')}</div>`).join('')}</section>`;
      $$('.plate[data-w]').forEach(el => lazy(el, async () => {
        const list = await Wiki.gallery(el.dataset.w, { allowSvg: true });
        el.querySelector('.strip').innerHTML = list.slice(0, 8).map(img => `<a href="${esc(Wiki.fileUrl(img.file))}" target="_blank" rel="noopener" title="${esc(img.desc || img.file)}"><img src="${esc(img.src)}" alt="" loading="lazy">${img.year ? `<span>${img.year}</span>` : ''}</a>`).join('') || '<span class="sub">no images</span>';
      }));
    } else if (id === 'logos') {
      app.innerHTML = `<section>${head('Logo timelines', `<p class="sub">${D.logos.about}</p>`)}
        ${brands.map(b => `<div class="card brand" data-b="${esc(b.b)}"><h3>${esc(b.b)}</h3><div class="strip logos"><div class="loading">…</div></div><ul class="timeline">${b.timeline.map(([y, t]) => `<li><b>${y}</b> ${esc(t)}</li>`).join('')}</ul></div>`).join('')}</section>`;
      $$('.brand[data-b]').forEach(el => lazy(el, async () => {
        const b = brands.find(x => x.b === el.dataset.b);
        const list = await Wiki.logos(b.b, b.cats);
        el.querySelector('.strip').innerHTML = list.map((l, i) => { const [f, t] = logoRange(list, i); return `<a href="${esc(Wiki.fileUrl(l.file))}" target="_blank" rel="noopener" title="${esc(l.file)}"><img src="${esc(l.src)}" alt="" loading="lazy"><span>${range(f, t)}</span></a>`; }).join('') || '<span class="sub">no historic logo files found on Commons, use the timeline</span>';
      }));
    } else if (id === 'languages') {
      const rng = rngFrom('learn');
      app.innerHTML = `<section>${head('Languages & scripts', `<p class="sub">${D.languages.about}</p>`)}
        ${Object.entries(D.languages.groups).map(([g, label]) => `<h2 class="dechead">${esc(label)}</h2><div class="grid langs">${langs.filter(l => l.g[0] === g).map(l => `<div class="card lang"><h3>${esc(l.n)} <small>${esc(l.script)}</small></h3>${signs(l.s.slice(0, 4), rng)}<p><b>Unique:</b> ${esc(l.uniq)}</p><p><b>Giveaways:</b> ${esc(l.words)}</p><p><b>Don't confuse:</b> ${esc(l.vs)}</p></div>`).join('')}</div>`).join('')}</section>`;
    } else viewHome();
  }

  /* ---------------- cheat sheets ----------------
   * Each sheet is a list of sections. A section is shown as cards (one per group) and
   * keeps a flat table (cols/rows) for the CSV download. A fact is
   * { tag, h, sub, body, kv: [[label, text]], note }. */
  function sheetSections(id) {
    switch (id) {
      case 'general': {
        const icons = { Photo: '📷', People: '🧍', Street: '🛣️', Tech: '📺', History: '📜', Architecture: '🏛️' };
        return [
          { title: 'Work through a photo like this', cols: ['#', 'Tip'], rows: D.general.baseline_tips.map((t, i) => [i + 1, t]), one: true,
            groups: [{ ordered: true, items: D.general.baseline_tips.map(t => ({ body: t })) }] },
          { title: 'Era tells', cols: ['Category', 'Clue', 'Period'], rows: D.general.sheet,
            groups: groupBy(D.general.sheet, r => r[0]).map(([name, rs]) => ({ name: `${icons[name] || ''} ${name}`, items: rs.map(r => ({ tag: r[2], body: r[1] })) })) },
          { title: 'Decade by decade', cols: ['Decade', 'Photo', 'People', 'Street', 'Cars', 'Tech', 'Buildings', 'History'], rows: eras.map(e => [`${e.d}s`, e.photo, e.people, e.street, e.cars, e.tech, e.build, e.events]),
            groups: eras.map(e => ({ name: `${e.d}s`, items: [{ kv: Object.keys(EX).filter(k => e[k]).map(k => [EX[k].replace(/^\S+\s/, ''), e[k]]) }].concat(e.vsNext ? [{ note: `Next decade: ${e.vsNext}` }] : []) })) },
          { title: 'Objects that date a photo', cols: ['Clue', 'Year', 'Note'], rows: D.logos.sheet_extra,
            groups: [{ name: 'Not before…', items: D.logos.sheet_extra.slice().sort((a, b) => a[1] - b[1]).map(r => ({ tag: r[1], h: r[0], body: r[2] })) }] }];
      }
      case 'cars': return [
        { title: 'Car shapes by era', cols: ['Era', 'What to look for', 'Typical models'], rows: D.cars.sheet,
          groups: D.cars.sheet.map(r => ({ name: r[0], items: [({ body: r[1], note: 'e.g. ' + r[2] })] })) },
        { title: 'Models by launch decade', cols: ['Model', 'From', 'To', 'Region', 'Tell'], rows: cars.slice().sort((a, b) => a.f - b.f).map(c => [c.n, c.f, c.t == null ? 'today' : c.t, c.r, c.tell]),
          groups: groupBy(cars.slice().sort((a, b) => a.f - b.f), c => decade(c.f)).map(([d, cs]) => ({ name: `${d}s`, items: cs.map(c => ({ tag: range(c.f, c.t), h: c.n, sub: c.r, body: c.tell })) })) }];
      case 'outfits': return [
        { title: 'Fashion by decade', cols: ['Decade', 'Women', 'Men', 'Quick tell'], rows: D.outfits.sheet,
          groups: D.outfits.sheet.map(r => ({ name: r[0], lead: r[3], items: [({ kv: [['Women', r[1]], ['Men', r[2]]] })] })) }];
      case 'languages': return [
        { title: 'Languages & scripts', cols: ['Language', 'Script', 'Unique letters', 'Giveaway words', "Don't confuse with"], rows: langs.map(l => [l.n, l.script, l.uniq, l.words, l.vs]),
          groups: Object.entries(D.languages.groups).map(([g, label]) => ({ name: label, items: langs.filter(l => l.g[0] === g).map(l => ({ h: l.n, sub: l.script, kv: [['Letters', l.uniq], ['Words', l.words], ['Not', l.vs]] })) })) }];
      case 'plates': return [
        { title: 'License plates', cols: ['Country', 'Region', 'Current format', 'Tells & history'], rows: plates.map(p => [p.c, p.g, p.now, p.tell]),
          groups: plateGroups.map(gr => ({ name: gr, items: plates.filter(p => p.g === gr).map(p => ({ h: p.c, kv: [['Now', p.now]], body: p.tell })) })) }];
      case 'logos': return [
        { title: 'Logo changes', cols: ['Brand', 'Year', 'Change'], rows: brands.flatMap(b => b.timeline.map(([y, t]) => [b.b, y, t])),
          groups: brands.map(b => ({ name: b.b, items: b.timeline.map(([y, t]) => ({ tag: y, body: t })) })) }];
      case 'photos': return [
        { title: 'The look of each decade', cols: ['Decade', 'Look'], rows: photoDecs.map(d => [`${d.f}s`, d.look]), one: true,
          groups: [{ items: photoDecs.map(d => ({ tag: `${d.f}s`, body: d.look })) }] },
        { title: 'Photo tells', cols: ['Clue', 'Period'], rows: D.general.sheet.filter(r => r[0] === 'Photo').map(r => [r[1], r[2]]), one: true,
          groups: [{ items: D.general.sheet.filter(r => r[0] === 'Photo').map(r => ({ tag: r[2], body: r[1] })) }] }];
      case 'uniforms': return [
        { title: 'Uniforms & helmets', cols: ['Name', 'Kind', 'Army', 'From', 'To', 'Tell'], rows: mil.map(x => [x.n, x.k, x.army, x.f, x.t == null ? 'today' : x.t, x.tell]),
          groups: D.military.kinds.map(k => ({ name: k, items: mil.filter(x => x.k === k).sort((a, b) => a.f - b.f).map(x => ({ tag: range(x.f, x.t), h: x.n, sub: x.army, body: x.tell })) })) }];
      case 'location': return [
        { title: 'Country tells', cols: ['Country', 'Region', 'Drives', 'Currency', 'Web', 'Tell'], rows: countries.map(c => [c.c, plateByC[c.c].g, c.d, c.cur, c.tld, c.x]),
          groups: plateGroups.map(g => ({ name: g, items: countries.filter(c => plateByC[c.c].g === g).map(c => ({ h: c.c, kv: [['Drives', c.d], ['Money', c.cur], ['Web', c.tld]], body: c.x })) })) },
        { title: 'Driving on the left', cols: ['Country'], rows: leftDrive().map(x => [x]), one: true,
          groups: [{ items: [{ body: leftDrive().join(' · ') }] }] }];
      case 'clues': return [
        { title: 'Not before… (and gone after)', cols: ['Clue', 'Category', 'From', 'Until'], rows: D.clues.items.map(x => [x.c, x.cat, x.f, x.t || '']),
          groups: groupBy(D.clues.items.slice().sort((a, b) => a.f - b.f), x => x.cat).map(([cat, xs]) => ({ name: `${CLUE_ICONS[cat] || ''} ${cat}`, items: xs.map(x => ({ tag: x.t ? `${x.f}–${x.t}` : `${x.f}+`, body: x.c })) })) }];
      case 'houses': return [
        { title: 'House types by region', cols: ['House type', 'Region', 'From', 'To', 'Look for', 'Why it dates', "Don't confuse"], rows: houses.map(h => [h.n, h.g, h.f, h.t >= NOW ? 'today' : h.t, h.feat, h.ex, h.vs]),
          groups: H.regions.map(g => ({ name: g, items: houses.filter(h => h.g === g).sort((a, b) => a.f - b.f).map(h => ({ tag: houseRange(h), h: h.n, kv: [['Look for', h.feat], ['Dates', h.ex], ['Not', h.vs]] })) })) },
        { title: 'By decade', cols: ['Decade', 'New house types'], rows: groupBy(houses.slice().sort((a, b) => a.f - b.f), h => decade(Math.max(h.f, 1890))).map(([d, hs]) => [`${d === 1890 ? 'before 1900' : d + 's'}`, hs.map(h => h.n).join(', ')]),
          groups: groupBy(houses.slice().sort((a, b) => a.f - b.f), h => decade(Math.max(h.f, 1890))).map(([d, hs]) => ({ name: `${d === 1890 ? 'Before 1900' : d + 's'}`, items: [{ body: hs.map(h => `${h.n} (${h.g})`).join(' · ') }] })) }];
      case 'architecture': return [
        { title: 'Styles and their time windows', cols: ['Style', 'From', 'To', 'Look for', 'Why it dates', "Don't confuse"], rows: styles.map(st => [st.n, st.f, st.t > NOW ? 'today' : st.t, st.feat, st.ex, st.vs]),
          groups: A.eras.map(e => ({ name: e.label, items: stylesFor(e.id).map(st => ({ tag: styleRange(st), h: st.n, kv: [['Look for', st.feat], ['Dates', st.ex], ['Not', st.vs]] })) })) },
        { title: 'Buildings by style', cols: ['Building', 'City', 'Style', 'Built', 'Tell'], rows: builds.map(b => [b.n, b.city, styleById[b.s].n, buildRange(b), b.tell]),
          groups: styles.map(st => ({ name: st.n, items: builds.filter(b => b.s === st.id).sort((a, b) => a.y - b.y).map(b => ({ tag: buildRange(b), h: b.n, sub: b.city, body: b.tell })) })) }];
      case 'landmarks': return [
        { title: 'Landmarks: not before…', cols: ['Landmark', 'City', 'Region', 'Completed', 'Gone', 'Tell'], rows: marks.map(l => [l.n, l.city, l.g, l.y, l.gone || '', l.tell]),
          groups: D.landmarks.regions.map(g => ({ name: g, items: marks.filter(l => l.g === g).sort((a, b) => a.y - b.y).map(l => ({ tag: markRange(l), h: l.n, sub: l.city, body: l.tell })) })) },
        { title: 'By decade', cols: ['Decade', 'Landmarks'], rows: groupBy(marks.slice().sort((a, b) => a.y - b.y), l => decade(l.y)).map(([d, ls]) => [`${d}s`, ls.map(l => `${l.n} ${l.y}`).join(', ')]),
          groups: groupBy(marks.slice().sort((a, b) => a.y - b.y), l => decade(l.y)).map(([d, ls]) => ({ name: `${d}s`, items: [({ body: ls.map(l => `${l.n} (${l.y})`).join(' · ') })] })) }];
    }
    return [];
  }
  function renderFact(f) {
    return `<li class="fact">${f.tag != null ? `<span class="tag">${esc(f.tag)}</span>` : ''}${f.h ? `<b>${esc(f.h)}</b>${f.sub ? ` <small>${esc(f.sub)}</small>` : ''}${f.body || f.kv ? '<br>' : ''}` : ''}${f.body ? `<span>${esc(f.body)}</span>` : ''}${(f.kv || []).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span>${esc(v)}</div>`).join('')}${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}</li>`;
  }
  const SHEET_TABS = [['general', '🕰️ Era tells'], ['clues', '🧩 Clues'], ['cars', '🚗 Cars'], ['outfits', '👗 Outfits'], ['photos', '📷 Photos'], ['landmarks', '🏙️ Landmarks'], ['architecture', '🏛️ Architecture'], ['houses', '🏠 Houses'], ['uniforms', '🪖 Military'],
    ['location', '🌍 Countries'], ['languages', '🔤 Languages'], ['plates', '🚘 Plates'], ['logos', '🥤 Logos']];
  const SHEET_DATA = { location: 'countries', uniforms: 'military' };
  function hasSheet(id) { return SHEET_TABS.some(([k]) => k === id); }
  const leftDrive = () => countries.filter(c => /left/i.test(c.d)).map(c => c.d.startsWith('Left') ? c.c : `${c.c} (until ${c.d.match(/until (\d+)/)[1]})`);
  function viewSheets(id) {
    setNav('sheets');
    if (!hasSheet(id)) id = 'general';
    const secs = sheetSections(id);
    const about = (D[SHEET_DATA[id] || id] || {}).about || '';
    app.innerHTML = `<section class="sheets">
      <p class="eyebrow">Study</p><h1>Cheat sheets</h1>
      <div class="tabs">${SHEET_TABS.map(([k, l]) => `<a class="tab${k === id ? ' on' : ''}" href="#/sheets/${k}">${l}</a>`).join('')}</div>
      ${about ? `<p class="sub about">${esc(about)}</p>` : ''}
      <div class="sheettools"><input class="search" id="flt" placeholder="Filter… (e.g. 1970, Japan, chrome)"><button class="btn sm" id="print">Print</button><a class="btn sm ghost" href="TimeTrainer_Cheatsheets.xlsx">Excel ⬇</a></div>
      ${secs.map((t, i) => `<section class="sheet" data-sec>
        <div class="sheethead"><h2>${esc(t.title)}</h2><button class="btn sm ghost" data-csv="${i}">CSV ⬇</button></div>
        <div class="sgroups${t.one ? ' one' : ''}">${t.groups.map(g => `<div class="sgroup" data-g>
          ${g.name ? `<h3>${esc(g.name)}</h3>` : ''}${g.lead ? `<p class="lead">${esc(g.lead)}</p>` : ''}
          <${g.ordered ? 'ol' : 'ul'} class="facts">${g.items.map(renderFact).join('')}</${g.ordered ? 'ol' : 'ul'}></div>`).join('')}</div></section>`).join('')}
      <p class="sub empty" id="none" hidden>Nothing matches.</p>
    </section>`;
    $$('[data-csv]').forEach(b => b.onclick = () => { const t = secs[+b.dataset.csv]; download(`timetrainer-${id}-${t.title.toLowerCase().replace(/\W+/g, '-').replace(/-$/, '')}.csv`, '﻿' + [t.cols, ...t.rows].map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv'); });
    $('#print').onclick = () => window.print();
    $('#flt').oninput = e => {
      const v = e.target.value.trim().toLowerCase(); let any = false;
      $$('[data-sec]').forEach(sec => {
        let secAny = false;
        $$('[data-g]', sec).forEach(gr => {
          const head = (($('h3', gr) || {}).textContent || '') + ' ' + (($('.lead', gr) || {}).textContent || '');
          const whole = !v || head.toLowerCase().includes(v);
          let n = 0;
          $$('.fact', gr).forEach(li => { const show = whole || li.textContent.toLowerCase().includes(v); li.hidden = !show; n += show; });
          gr.hidden = !n; secAny = secAny || n > 0;
        });
        sec.hidden = !secAny; any = any || secAny;
      });
      $('#none').hidden = any;
    };
  }

  /* ---------------- progress ---------------- */
  function viewStats() {
    setNav('stats');
    const s = stats();
    const ids = [...new Set([...Object.keys(MODES), ...Object.keys(s.modes)])].filter(k => s.modes[k]);
    app.innerHTML = `<section>
      <p class="eyebrow">Your training</p><h1>Progress</h1>
      ${ids.length ? `<div class="grid statgrid">${ids.map(k => { const m = s.modes[k], M = MODES[k] || { title: k, icon: '', hue: 30 }, avg = Math.round(m.pts / m.rounds); return `<div class="card statcard" style="--h:${M.hue}">
        <div class="sc-top"><div class="ring sm" style="--p:${avg / 10}"><div><b>${avg}</b><small>avg</small></div></div>
        <div><h3>${M.icon} ${M.title}</h3><p class="sub small">${m.rounds} rounds · ${Math.round(100 * m.perfect / m.rounds)}% spot on</p>${MODES[k] ? `<a class="btn sm" href="#/mode/${k}">Train ▶</a>` : ''}</div></div>
        ${Object.keys(m.miss).length ? `<p class="weakhead">Weak spots <small>(come up more often)</small></p><ul class="weak">${Object.entries(m.miss).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([key, n]) => `<li><span>${esc(m.labels[key] || key)}</span><small>×${n}</small></li>`).join('')}</ul>` : '<p class="sub small">No weak spots right now.</p>'}</div>`; }).join('')}</div>` : '<div class="panel narrow empty-state"><p>No rounds played yet.</p><a class="btn primary" href="#/">Start training ▶</a></div>'}
      ${s.games.length ? `<h2>Recent games</h2><div class="panel tablewrap"><table class="mini"><tbody>${s.games.slice(0, 15).map(g => `<tr><td>${new Date(g.at).toLocaleString()}</td><td>${(MODES[g.mode] || { icon: '' }).icon} ${(MODES[g.mode] || { title: g.mode }).title}</td><td class="num"><span class="bar"><i style="width:${g.max ? g.pts / g.max * 100 : 0}%"></i></span>${g.pts.toLocaleString('en')} / ${g.max.toLocaleString('en')}</td><td>${g.seed ? '<span class="pill">challenge ' + esc(g.seed) + '</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="row"><button class="btn ghost" id="reset">Reset progress</button><button class="btn ghost" id="cache">Clear image cache (${Wiki.cacheSize()})</button></div>
    </section>`;
    $('#reset').onclick = () => { if (confirm('Reset all progress?')) { store.set(STATS, { modes: {}, games: [] }); viewStats(); } };
    $('#cache').onclick = () => { Wiki.clearCache(); toast('Image cache cleared'); viewStats(); };
  }

  /* ------------------------------------------------------------ router */
  function route() {
    if (game) { game.token = Symbol(); clearInterval(game.timerId); dropMap(game); } // cancel pending loads, the round timer and the map
    if (learnMap) { const lm = { map: learnMap }; learnMap = null; dropMap(lm); }
    closeLB();
    const [path, qs] = (location.hash.slice(1) || '/').split('?');
    const parts = path.split('/').filter(Boolean);
    const q = new URLSearchParams(qs || '');
    window.scrollTo(0, 0);
    switch (parts[0]) {
      case 'mode': return viewMode(parts[1]);
      case 'play': return viewPlay(parts[1], q);
      case 'learn': return viewLearn(parts[1]);
      case 'sheets': return viewSheets(parts[1]);
      case 'stats': return viewStats();
      default: game = null; return viewHome();
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();
