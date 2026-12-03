/* TimeTrainer: dated everyday photos from free photo archives (no Wikipedia articles).
 *
 * Library of Congress (loc.gov JSON API): no key, CORS-enabled, thousands of dated photos per year,
 *   mostly American (Detroit Publishing, Bain News, Harris & Ewing, FSA/OWI, NY World-Telegram,
 *   U.S. News & World Report, Highsmith…). Photos carry their state and city.
 * Europeana (api.europeana.eu Search API): free, CORS-enabled, millions of photos from European
 *   archives and museums. Only a hand-picked list of photo archives is used (Fortepan, the Dutch
 *   National Archives, Finnish Heritage Agency, Swedish, Norwegian, Estonian, Greek, Hungarian… local
 *   collections), only records typed as photographs, only records dated to one exact year.
 *   Pictures come from Europeana's own thumbnail server (fast, always https); a sharper version is
 *   loaded in the background where the archive serves one reliably.
 *
 * Every photo keeps a link to its catalogue page for credit and rights information.
 */
window.Sources = (function () {
  'use strict';
  // Europeana's public demo key works out of the box. A personal key is free (pro.europeana.eu/get-api):
  // set it with localStorage.setItem('tt_eu_key', '…') or put it here.
  let EU_KEY = 'api2demo';
  try { EU_KEY = localStorage.getItem('tt_eu_key') || EU_KEY; } catch (e) { /* private mode */ }
  const strip = s => String(s || '').replace(/^\[|\]$/g, '').replace(/\s+/g, ' ').trim();
  const health = { fails: 0 };
  async function getJson(url) {
    const r = await fetch(url).catch(e => { health.fails++; throw e; });
    if (!r.ok) { health.fails++; throw new Error('HTTP ' + r.status); }
    health.fails = 0;
    return r.json();
  }

  /* ------------------------------------------------------------ Library of Congress */
  const locCache = {};
  // The "photo, print, drawing" format also holds drawings, posters and documents: keep photographs only.
  const NOT_PHOTO = /drawing|poster|cartoon|caricature|\bmap\b|maps|lithograph|engraving|etching|woodcut|illustration|\bprints?\b|design|elevation|\bplan\b|plans|sketch|painting|advertis|label|sheet music|document|letter|manuscript|cover|title page|postcard|stereograph|broadside|chart|diagram|seal|stamp|certificate|currency|banknote|reproduction|copy of|photomechanical/i;
  // Largest listed size between 600 and 1600 px ("…v.jpg" is 1024 px). Rights-restricted items only have a 150 px thumbnail: skipped.
  function locSrc(urls) {
    let best = null;
    for (const u of urls || []) {
      const m = /#h=(\d+)&w=(\d+)/.exec(u); if (!m) continue;
      const side = Math.max(+m[1], +m[2]);
      if (side >= 600 && side <= 1600) best = u.split('#')[0];
    }
    return best;
  }
  // One page (50 results) of Library of Congress photos dated to exactly `year`; opts.us: only photos located in the United States.
  function locYear(year, page = 1, opts = {}) {
    const k = year + '|' + page + '|' + (opts.us ? 'us' : '');
    if (locCache[k]) return locCache[k];
    const fa = 'online-format:image' + (opts.us ? '|location_country:united states' : '');
    const url = `https://www.loc.gov/photos/?dates=${year}/${year}&fa=${encodeURIComponent(fa)}&fo=json&c=50&sp=${page}&at=results,pagination`;
    locCache[k] = getJson(url).then(d => {
      const list = [];
      for (const r of d.results || []) {
        if (r.access_restricted || !String(r.date || '').startsWith(String(year))) continue;
        const src = locSrc(r.image_url);
        if (!src) continue;
        if (NOT_PHOTO.test([r.title, ...(r.subject || []), ...(r.original_format || [])].join(' | ').replace('photo, print, drawing', ''))) continue;
        const state = (r.location_state || [])[0] || '', city = (r.location_city || [])[0] || '';
        const place = [city, state].filter(Boolean).map(s => s.replace(/\s*\(.*\)$/, '').replace(/\b\w/g, c => c.toUpperCase())).join(', ') || (r.location || [])[0] || '';
        list.push({ src, file: '', link: r.url || r.id, desc: strip(r.title), year, source: 'Library of Congress', place, state, city });
      }
      const total = (d.pagination && d.pagination.of) || 0;
      return { list, pages: Math.max(1, Math.min(20, Math.ceil(total / 50))) };
    }).catch(e => { console.warn('loc failed', year, page, e); delete locCache[k]; return { list: [], pages: 0 }; });
    return locCache[k];
  }

  /* ------------------------------------------------------------ Europeana */
  const EU = 'https://api.europeana.eu/record/v2/search.json';
  /* Photo archives used: name as Europeana spells it, country, 1 = every record is a photo (otherwise only
   * records Europeana types as photographs), last year trusted (later dates there are often scan dates), first year
   * the photos show that country (the Greek refugee archive's older photos are from Asia Minor). */
  const EU_ARCHIVES = [
    ['Fortepan', 'Hungary', 1], ['Balaton Museum', 'Hungary', 1, 1990], ['Thorma János Museum - Kiskunhalas', 'Hungary', 1, 1990],
    ['Herman Ottó Museum', 'Hungary', 1, 1990], ['HNM-PCC Hungarian National Museum', 'Hungary', 0], ['Hungarian Museum of Trade and Tourism', 'Hungary', 1, 1990], ['Déri Museum - Debrecen', 'Hungary', 1, 1990],
    ['National Archives of the Netherlands', 'Netherlands', 1], ['Cultural Heritage Agency of the Netherlands', 'Netherlands', 0], ['CODA Museum', 'Netherlands', 0],
    ['Regional Archive Nijmegen', 'Netherlands', 0], ["City Archives' s-Hertogenbosch", 'Netherlands', 0], ['Zutphen Regional Archive', 'Netherlands', 1], ['Regional Archive Langstraat Heusden Altena', 'Netherlands', 0],
    ['Deutsche Fotothek', 'Germany', 0], ['Museum of City History Leipzig', 'Germany', 0], ['Allied Museum', 'Germany', 1],
    ['National Library of France', 'France', 0], ['National Library of Ireland', 'Ireland', 1],
    ['National Library of Scotland', 'United Kingdom', 1], ['National Library of Wales', 'United Kingdom', 0],
    ['Finnish Heritage Agency', 'Finland', 0],
    ['Jamtli', 'Sweden', 0], ['Skelleftea museum', 'Sweden', 0], ['Sörmland Museum', 'Sweden', 0], ['Blekinge Museum', 'Sweden', 0], ['Malmö Museum', 'Sweden', 0], ['Helsingborg Museum', 'Sweden', 0],
    ['The Norwegian Museum of Cultural History', 'Norway', 0], ['Glomdal Museum', 'Norway', 0], ['Domkirkeodden', 'Norway', 0], ['Museum in Nord-Østerdalen', 'Norway', 0],
    ['The Royal Library: The National Library of Denmark and Copenhagen University Library', 'Denmark', 0], ['Workers Museum', 'Denmark', 1],
    ['Hellenic Literary and Historical Archive - Cultural Foundation of the National Bank Of Greece', 'Greece', 0], ['Historical Archives of Greek Refugees, Municipality of Kalamaria', 'Greece', 0, 9999, 1924],
    ['Veria Central Public Library', 'Greece', 0], ['Athens City Museum – Vouros-Eutaxias Foundation', 'Greece', 0], ['Thessaloniki International Fair S.A.', 'Greece', 0],
    ['Vorarlberg State Library', 'Austria', 0], ['University of Graz', 'Austria', 0], ['Museum of the Working World', 'Austria', 0],
    ['Estonian National Museum', 'Estonia', 0], ['Saaremaa Museum', 'Estonia', 0], ['Virumaa Museums', 'Estonia', 0], ['Estonian Rural Museum Foundation', 'Estonia', 0],
    ['Tallinn City Museum', 'Estonia', 0], ['Järvamaa Museum', 'Estonia', 0], ['Tartu City Museum', 'Estonia', 0], ['Estonian Road Museum', 'Estonia', 0],
    ['Klaipėda County I. Simonaitytė Public Library', 'Lithuania', 1], ['National Library of Latvia', 'Latvia', 0],
    ['Warmia-Mazury Digital Library', 'Poland', 0], ['Grodzka Gate – NN Theatre', 'Poland', 0], ['Wolskie Regionalia Social Digital Archive', 'Poland', 0], ['Lower Silesian Digital Library', 'Poland', 0],
    ['National Archives of Romania', 'Romania', 1], ['Public Library Pencho Slaveykov, Varna', 'Bulgaria', 0],
    ['Photographic Archive of the Civic Museums of Turin', 'Italy', 1], ['Internet Culturale', 'Italy', 0],
    ['Archivo de la Diputación Provincial de Cáceres', 'Spain', 1, 1990], ['Archivo de la Diputación de Castellón', 'Spain', 1, 1990], ['National Library of Spain', 'Spain', 0], ['Image Archive of Castilla La Mancha', 'Spain', 1],
    ['National Library of Israel', 'Israel', 1],
  ].map(([name, country, photo, until = 9999, from = 0]) => ({ name, country, photo, until, from }));
  const covers = (a, year) => year >= a.from && year <= a.until;
  // Big national collections with many photos taken abroad (French press agencies in Cairo, Danish expeditions…):
  // fine for guessing the year, not for the place, so Full rounds don't use them.
  const ABROAD = new Set(['National Library of France', 'The Royal Library: The National Library of Denmark and Copenhagen University Library']);
  EU_ARCHIVES.forEach(a => { a.abroad = ABROAD.has(a.name); });
  const archiveByName = Object.fromEntries(EU_ARCHIVES.map(a => [a.name, a]));
  const euCountries = [...new Set(EU_ARCHIVES.filter(a => !a.abroad).map(a => a.country))];
  // Titles that give away a non-photo or a later copy (several languages: the archives catalogue in their own).
  const EU_BAD = /mise en sc|th[ée][âa]tre|theatre|affiche|poster|plakat|tekening|teckning|drawing|zeichnung|rajz|karta\b|kaart\b|\bmap\b|landkarte|post ?card|postkarte|vykort|ansichtkaart|prentbriefkaart|levelezőlap|képeslap|pocztówka|postikortti|carte postale|cartolina|tarjeta postal|reproducti|reproduktion|\brepro\b|painting|maleri|målning|schilderij|gemälde|film ?still|filmstill|flyfoto|flygfoto|luftbild|luchtfoto|ilmakuva|aerial|föremål|object/i;
  const q = s => '"' + s.replace(/"/g, '\\"') + '"';
  function euQuery(archives) {
    const photoOnly = archives.filter(a => a.photo);
    return `DATA_PROVIDER:(${archives.map(a => q(a.name)).join(' OR ')}) AND (proxy_dc_type:"http://data.europeana.eu/concept/48"` +
      (photoOnly.length ? ` OR DATA_PROVIDER:(${photoOnly.map(a => q(a.name)).join(' OR ')})` : '') +
      ') NOT proxy_dc_type:(Föremål OR Object OR "Kulturhistoriskt föremål" OR Rekvisita)';
  }
  function euUrl(query, extra) {
    const p = new URLSearchParams({ wskey: EU_KEY, query, media: 'true', thumbnail: 'true' });
    p.append('qf', 'TYPE:IMAGE');
    for (const [k, v] of extra) p.append(k, v);
    return EU + '?' + p.toString();
  }
  // How many dated photos each archive has for one year (and country): small, cached in the browser for 30 days.
  const FKEY = 'tt_eu_facets_v1';
  let facetCache;
  try { facetCache = JSON.parse(localStorage.getItem(FKEY)) || {}; } catch (e) { facetCache = {}; }
  const pendingFacet = {};
  function euArchivesFor(year, country) {
    const k = year + '|' + (country || '');
    const c = facetCache[k];
    if (c && Date.now() - c.at < 30 * 864e5) return Promise.resolve(c.f);
    if (pendingFacet[k]) return pendingFacet[k];
    const archives = EU_ARCHIVES.filter(a => covers(a, year) && (!country || (a.country === country && !a.abroad)));
    if (!archives.length) return Promise.resolve([]);
    pendingFacet[k] = getJson(euUrl(euQuery(archives), [['qf', 'YEAR:' + year], ['rows', '0'], ['profile', 'facets'], ['facet', 'DATA_PROVIDER'], ['f.DATA_PROVIDER.facet.limit', '100']]))
      .then(d => {
        const fields = ((d.facets || [])[0] || {}).fields || [];
        const f = fields.filter(x => x.count >= 5 && archives.includes(archiveByName[x.label])).map(x => [x.label, x.count]);
        facetCache[k] = { at: Date.now(), f };
        try { localStorage.setItem(FKEY, JSON.stringify(facetCache)); } catch (e) { facetCache = { [k]: facetCache[k] }; }
        return f;
      })
      .catch(e => { console.warn('europeana facets failed', year, country, e); return []; })
      .finally(() => { delete pendingFacet[k]; });
    return pendingFacet[k];
  }
  // Coordinates of the photo's place when the archive gives a precise one (not just the country's centre).
  function euSpot(it) {
    const la = it.edmPlaceLatitude || [], lo = it.edmPlaceLongitude || [];
    let best = null, bestDec = 0;
    for (let i = 0; i < Math.min(la.length, lo.length); i++) {
      const dec = Math.min((String(la[i]).split('.')[1] || '').replace(/0+$/, '').length, (String(lo[i]).split('.')[1] || '').replace(/0+$/, '').length);
      if (dec >= 2 && dec > bestDec && isFinite(+la[i]) && isFinite(+lo[i])) { best = { lat: +la[i], lon: +lo[i] }; bestDec = dec; }
    }
    return best;
  }
  // A sharper version for hosts that reliably serve one at a sensible size (≈1,200–1,600 px).
  function euHi(it, archive) {
    const u = String((it.edmIsShownBy || [])[0] || '');
    if (/^https:\/\/pdms\.dimu\.org\/image\/[\w-]+/.test(u)) return u.replace(/\?.*$/, '') + '?dimension=1200x1200';
    if (/^https:\/\/volare\.vorarlberg\.at\/api\/imageserver\?IIIF=.*\/full\/full\//.test(u)) return u.replace('/full/full/', '/full/1200,/');
    if (archive === 'Fortepan') { const m = /\/(\d+)\.jpe?g$/i.exec(u); if (m) return `https://fortepan.download/file/fortepan-eu/1600/fortepan_${m[1]}.jpg`; }
    return '';
  }
  const itemCache = {};
  function euItems(year, archive, start, order) {
    const k = [year, archive, start, order].join('|');
    if (!itemCache[k]) {
      const a = archiveByName[archive];
      itemCache[k] = getJson(euUrl(euQuery([a]), [['qf', 'YEAR:' + year], ['rows', '50'], ['start', String(start)], ['sort', 'europeana_id ' + order], ['profile', 'minimal']]))
        .then(d => (d.items || []).filter(it => (it.year || []).length === 1 && +it.year[0] === year && (it.edmPreview || [])[0] && !EU_BAD.test((it.title || []).join(' ')))
          .map(it => {
            const title = strip((it.title || [])[0] || (it.dcDescription || [])[0] || '');
            const preview = it.edmPreview[0].replace(/^http:/, 'https:');
            return Object.assign({
              src: preview + (preview.includes('?') ? '&' : '?') + 'size=w400', hi: euHi(it, archive), file: '',
              link: String(it.guid || '').replace(/\?.*$/, '') || 'https://www.europeana.eu/item' + it.id,
              desc: /^(fotografi[ae]?|photograph(ie)?|photo|foto|bild|kép|fénykép|valokuva|zdjęcie|φωτογραφία|untitled|ohne titel|zonder titel|utan titel)$/i.test(title) ? '' : title,
              year, source: 'Europeana · ' + archive, place: a.abroad ? '' : a.country, country: a.abroad ? '' : a.country
            }, euSpot(it) || {});
          }))
        .catch(e => { console.warn('europeana failed', year, archive, e); delete itemCache[k]; return []; });
    }
    return itemCache[k];
  }
  /* One Europeana photo from `year` (optionally from one country). `r` holds four random numbers drawn
   * before any network call, so a challenge link gives both players the same picture. Archives are
   * picked by the square root of how many photos they have, so the big ones don't drown out the rest. */
  async function euPick(r, year, country) {
    const fs = await euArchivesFor(year, country);
    if (!fs.length) return null;
    let x = r[0] * fs.reduce((s, f) => s + Math.sqrt(f[1]), 0), pick = fs[fs.length - 1];
    for (const f of fs) { x -= Math.sqrt(f[1]); if (x <= 0) { pick = f; break; } }
    // The API pages up to 1,000 results deep; reading from either end of the archive's list doubles what can be reached.
    const start = 1 + Math.floor(r[1] * Math.max(0, Math.min(pick[1], 1000) - 50));
    const list = await euItems(year, pick[0], start, r[2] < 0.5 ? 'asc' : 'desc');
    return list.length ? list[Math.floor(r[3] * list.length)] : null;
  }

  function clearCache() { facetCache = {}; try { localStorage.removeItem(FKEY); } catch (e) { /* private mode */ } }

  return { locYear, euPick, euCountries, health, clearCache };
})();
