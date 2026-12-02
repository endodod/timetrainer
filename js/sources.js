/* TimeTrainer: dated photos from free archives besides Wikimedia Commons.
 *
 * Library of Congress (loc.gov JSON API): no key, CORS-enabled, thousands of
 * photos per year (1900s–2000s, mostly American, also worldwide). Each photo
 * keeps a link to its catalogue page for credit and rights information.
 */
window.Sources = (function () {
  'use strict';
  const cache = {};
  // The "photo, print, drawing" format also holds drawings, posters and documents: keep photographs only.
  const NOT_PHOTO = /drawing|poster|cartoon|caricature|\bmap\b|maps|lithograph|engraving|etching|woodcut|illustration|\bprints?\b|design|elevation|\bplan\b|plans|sketch|painting|advertis|label|sheet music|document|letter|manuscript|cover|title page|postcard|stereograph|broadside|chart|diagram|seal|stamp|certificate|currency|banknote/i;
  const strip = s => String(s || '').replace(/^\[|\]$/g, '').replace(/\s+/g, ' ').trim();

  // One page (50 results) of Library of Congress photos dated to exactly `year`.
  function locYear(year, page = 1) {
    const k = year + '|' + page;
    if (cache[k]) return cache[k];
    const url = `https://www.loc.gov/photos/?dates=${year}/${year}&fa=online-format:image&fo=json&c=50&sp=${page}&at=results,pagination`;
    cache[k] = fetch(url).then(r => r.ok ? r.json() : Promise.reject(new Error('loc ' + r.status))).then(d => {
      const list = [];
      for (const r of d.results || []) {
        if (r.access_restricted || !String(r.date || '').startsWith(String(year))) continue;
        const urls = r.image_url || [];
        const src = String(urls[urls.length - 1] || '').split('#')[0];
        if (!/\.jpe?g$/i.test(src)) continue;
        if (NOT_PHOTO.test([r.title, ...(r.subject || []), ...(r.original_format || [])].join(' | ').replace('photo, print, drawing', ''))) continue;
        list.push({ src, file: '', link: r.url || r.id, desc: strip(r.title), year, source: 'Library of Congress', place: (r.location || [])[0] || '' });
      }
      const total = (d.pagination && d.pagination.total) || 0;
      return { list, pages: Math.max(1, Math.min(20, Math.ceil(total / 50))) };
    }).catch(e => { console.warn('loc failed', year, page, e); delete cache[k]; return { list: [], pages: 0 }; });
    return cache[k];
  }

  return { locYear };
})();
