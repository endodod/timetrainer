/* A world map printed as one picture, for the Map cheat sheet (needs Leaflet).
 *
 * Sea, land, colours or flags, borders, lakes and names are all painted into the same picture tiles, once per zoom
 * level. While zooming, the browser only stretches finished pictures; nothing is redrawn until the zoom has settled,
 * and then the visible part is printed again at full sharpness. A small print of the whole world lies underneath, so
 * no gaps show on the way.
 *
 *     const pm = PrintMap(map, { shapes, lakes, land, cities }, id => style);
 *     shapes  [{ id, polys: [[ring, hole…]…] in [lon, lat], name, at: [lon, lat], small: true = gets a marker }]
 *     style   { on: bool, colors: ['#…', …] (several = stripes), img: <img> (a flag) }
 *     pm.repaint()     after a style has changed          pm.relayout()  after switching between colours and flags
 *     pm.at(latlng)    id of the country there, or null   pm.bounds(id)  bounds of its main part
 */
(() => {
  const U = 65536, SEA = '#aad3df', LAND = '#f3eee3', INK = '#1d1a16', TILE = 512, FONT = 'Inter, system-ui, sans-serif';
  const px = lon => (lon + 180) / 360 * U;
  const py = lat => { const s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * U; };
  const lonOf = x => x / U * 360 - 180;
  const latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / U))) * 180 / Math.PI;
  const hits = (b, c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1];
  const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const area = b => (b[2] - b[0]) * (b[3] - b[1]);

  // One polygon: a path to fill, and one for its border that leaves out the cut along the 180° meridian.
  // `rough` holds the same two without the points too close together to tell apart up to zoom level 4.
  function part(rings) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const pts = rings.map(r => r.map(([lon, lat]) => [px(lon), py(lat), Math.abs(lon) > 179.98]));
    pts.forEach(r => r.forEach(([x, y]) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }));
    const paths = min => {
      const fill = new Path2D(), line = new Path2D();
      pts.forEach(r => {
        let last = null;
        r.forEach((p, i) => {
          if (last && i < r.length - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) < min) return;
          if (last) fill.lineTo(p[0], p[1]); else fill.moveTo(p[0], p[1]);
          if (!last || (p[2] && last[2])) line.moveTo(p[0], p[1]); else line.lineTo(p[0], p[1]);
          last = p;
        });
        fill.closePath();
      });
      return { fill, line };
    };
    return Object.assign(paths(0), { box, shift: 0, rough: paths(9) });
  }

  // Parts of a country that lie close together share one flag; far-off ones (Alaska, French Guiana) get their own.
  function groups(parts) {
    if (parts.some(p => p.box[2] > U - 40)) parts.forEach(p => { if (p.box[2] < U / 4) p.shift = U; }); // Russia and Fiji go on across 180°
    const GAP = 4.5 / 360 * U; let gs = [];
    parts.forEach(p => {
      let g = { parts: [p], box: [p.box[0] + p.shift, p.box[1], p.box[2] + p.shift, p.box[3]] }, grown = true;
      while (grown) {
        grown = false;
        gs = gs.filter(o => {
          if (!hits([g.box[0] - GAP, g.box[1] - GAP, g.box[2] + GAP, g.box[3] + GAP], o.box)) return true;
          g = { parts: g.parts.concat(o.parts), box: join(g.box, o.box) }; grown = true; return false;
        });
      }
      gs.push(g);
    });
    return gs.sort((a, b) => area(b.box) - area(a.box));
  }

  // Where to put a flag so that it covers a box: stretched a little if that shows more of it, the rest is cropped.
  function flagRect(b, img) {
    const w = b[2] - b[0], h = b[3] - b[1], real = img.naturalWidth / img.naturalHeight;
    const asp = Math.max(real / 1.5, Math.min(real * 1.5, w / h));
    const fw = Math.max(w, h * asp), fh = fw / asp;
    return [(b[0] + b[2] - fw) / 2, (b[1] + b[3] - fh) / 2, fw, fh];
  }

  window.PrintMap = (map, data, style) => {
    const shapes = data.shapes.map(s => {
      const parts = s.polys.map(part), gs = groups(parts);
      return Object.assign({}, s, { parts, gs, x: px(s.at[0]), y: py(s.at[1]), size: gs.length ? area(gs[0].box) : 0 });
    }).sort((a, b) => b.size - a.size);
    const byId = new Map(shapes.map(s => [s.id, s]));
    const lakes = (data.lakes || []).map(part), land = (data.land || []).map(part);
    const cities = (data.cities || []).map(c => Object.assign({ x: px(c.at[0]), y: py(c.at[1]) }, c));
    const probe = document.createElement('canvas').getContext('2d');
    // A colour as it looks when printed on land: `a` = how strong. One solid colour, so each country is filled only once.
    const inks = {}, rgb = col => { probe.fillStyle = '#000'; probe.fillStyle = col; const v = parseInt(probe.fillStyle.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; };
    const ink = (col, a) => inks[col + a] || (inks[col + a] = `rgb(${rgb(col).map((v, i) => Math.round(v * a + rgb(LAND)[i] * (1 - a))).join(',')})`);

    /* ---- markers and names: placed once per zoom level for the whole world, so they never break at a tile edge ---- */
    let plans = {};
    function plan(z) {
      if (plans[z]) return plans[z];
      const k = 256 * 2 ** z / U, taken = [], markers = [], names = [];
      const free = b => !taken.some(o => hits(b, o));
      const text = (o, s, x, y, size, weight, dot) => {
        const font = `${weight} ${size}px ${FONT}`; probe.font = font;
        const w = probe.measureText(s).width / 2 + 3, box = [x - w, y - size * 0.65, x + w, y + size * 0.65];
        if (!free(box)) return false;
        taken.push(box); names.push({ o, s, x, y, font, box, dot }); return true;
      };
      const widest = s => s.gs.length ? Math.max(s.gs[0].box[2] - s.gs[0].box[0], s.gs[0].box[3] - s.gs[0].box[1]) * k : 0;
      shapes.filter(s => s.small && widest(s) < 30 && (z > 3 || !s.minor)).sort((a, b) => !!a.minor - !!b.minor || b.size - a.size).forEach(s => {
        const x = s.x * k, y = s.y * k, img = style(s.id).img;
        const h = !img ? 9 : z > 3 ? 13 : 10, w = img ? Math.min(2 * h, h * (img.naturalWidth / img.naturalHeight || 1.5)) : 9;
        let box = [x - w / 2 - 1, y - h / 2 - 1, x + w / 2 + 1, y + h / 2 + 1], tiny = false;
        if (!free(box)) { if (s.minor) return; tiny = true; box = [x - 3.5, y - 3.5, x + 3.5, y + 3.5]; }
        taken.push(box); markers.push({ s, x, y, w, h, tiny, box });
      });
      const marked = new Map(markers.map(m => [m.s, m]));
      shapes.forEach(s => {
        const m = marked.get(s);
        if (m) { if (z >= (s.minor ? 6 : 5)) text(s, s.name, m.x, m.y + m.h / 2 + 9, 11, 600); return; }
        if (!s.gs.length) return;
        const g = s.gs[0].box, w = (g[2] - g[0]) * k, size = Math.round(Math.max(11, Math.min(17, 8 + Math.sqrt(area(g)) * k / 45)));
        probe.font = `600 ${size}px ${FONT}`;
        if (probe.measureText(s.name).width < w * 1.15) text(s, s.name, s.x * k, s.y * k, size, 600);
      });
      if (z >= 5) cities.forEach(c => { if (c.cap || z >= c.z) text(null, c.name, c.x * k, c.y * k - 9, 11, 500, true); });
      return plans[z] = { markers, names };
    }

    /* ---- printing: one square of the world, `size` px wide with its corner at (ox, oy), `s` device pixels per px ---- */
    function print(cv, z, ox, oy, size, s, words) {
      const c = cv.getContext('2d'), k = 256 * 2 ** z / U;
      const view = [ox / k, oy / k, (ox + size) / k, (oy + size) / k];
      const at = p => z > 4 ? p : p.rough; // the outline to use at this zoom level
      const world = () => c.setTransform(k * s, 0, 0, k * s, -ox * s, -oy * s);
      const paper = () => c.setTransform(s, 0, 0, s, -ox * s, -oy * s);
      c.imageSmoothingQuality = 'high'; c.lineJoin = 'round';
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = SEA; c.fillRect(0, 0, cv.width, cv.height);
      world(); c.fillStyle = LAND;
      land.forEach(p => { if (hits(p.box, view)) c.fill(at(p).fill, 'evenodd'); });
      const seen = shapes.map(o => [o, o.parts.filter(p => hits(p.box, view))]).filter(x => x[1].length);
      const looks = new Map(shapes.map(o => [o, style(o.id)]));
      seen.forEach(([o, parts]) => {
        const st = looks.get(o), all = new Path2D(); parts.forEach(p => all.addPath(at(p).fill));
        c.globalAlpha = 1;
        if (!st.colors) {
          const ready = st.img && st.img.naturalWidth;
          if (!ready || !st.on) { c.fillStyle = LAND; c.fill(all, 'evenodd'); }
          if (!ready) return;
          if (!st.on) c.globalAlpha = 0.12;
          o.gs.forEach(g => [0, U].forEach(shift => {
            const ps = g.parts.filter(p => p.shift === shift && parts.includes(p)); if (!ps.length) return;
            const clip = new Path2D(); ps.forEach(p => clip.addPath(at(p).fill));
            const [x, y, w, h] = flagRect(g.box, st.img);
            c.save(); c.clip(clip, 'evenodd'); c.drawImage(st.img, x - shift, y, w, h); c.restore();
          }));
          return;
        }
        const cols = st.colors.map(col => ink(col, st.on ? 0.62 : 0.1));
        if (cols.length < 2) { c.fillStyle = cols[0]; c.fill(all, 'evenodd'); return; }
        // Diagonal stripes, counted from the corner of the world so that they run on across tile edges.
        const n = cols.length, d = 10 / k, from = Math.floor((view[0] + view[1]) / d), to = Math.ceil((view[2] + view[3]) / d);
        c.save(); c.clip(all, 'evenodd');
        for (let i = from; i < to; i++) {
          const a = i * d, b = a + d, y0 = view[1], y1 = view[3];
          c.fillStyle = cols[i % n]; c.beginPath();
          c.moveTo(a - y0, y0); c.lineTo(b - y0, y0); c.lineTo(b - y1, y1); c.lineTo(a - y1, y1); c.fill();
        }
        c.restore();
      });
      c.globalAlpha = 1; c.fillStyle = SEA;
      lakes.forEach(p => { if (hits(p.box, view)) c.fill(at(p).fill, 'evenodd'); });
      c.strokeStyle = INK;
      seen.forEach(([o, parts]) => {
        const on = looks.get(o).on; c.globalAlpha = on ? 0.85 : 0.3; c.lineWidth = (on ? 0.8 : 0.5) / k;
        parts.forEach(p => c.stroke(at(p).line));
      });
      if (!words) return;
      paper();
      const sheet = [ox, oy, ox + size, oy + size], { markers, names } = plan(z);
      markers.forEach(m => {
        if (!hits([m.box[0] - 2, m.box[1] - 2, m.box[2] + 2, m.box[3] + 2], sheet)) return;
        const st = looks.get(m.s), img = st.img && st.img.naturalWidth ? st.img : null;
        c.globalAlpha = st.on ? 1 : 0.2; c.lineWidth = 1.2; c.strokeStyle = INK;
        if (img && !m.tiny) {
          c.drawImage(img, m.x - m.w / 2, m.y - m.h / 2, m.w, m.h); c.lineWidth = 0.8; c.strokeRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h);
        } else {
          const r = m.tiny ? 2.5 : 4.5, cols = img || !st.colors ? ['#fff'] : st.colors;
          cols.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(m.x, m.y); c.arc(m.x, m.y, r, i / cols.length * 2 * Math.PI, (i + 1) / cols.length * 2 * Math.PI); c.fill(); });
          c.beginPath(); c.arc(m.x, m.y, r, 0, 2 * Math.PI); c.stroke();
        }
      });
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#fffc'; c.fillStyle = INK;
      names.forEach(n => {
        if (!hits([n.box[0] - 3, n.box[1] - 3, n.box[2] + 3, n.box[3] + 14], sheet)) return;
        c.globalAlpha = !n.o ? 0.8 : looks.get(n.o).on ? 1 : 0.35;
        c.font = n.font; c.lineWidth = 3; c.strokeText(n.s, n.x, n.y); c.fillText(n.s, n.x, n.y);
        if (n.dot) { c.beginPath(); c.arc(n.x, n.y + 9, 1.8, 0, 2 * Math.PI); c.lineWidth = 2; c.stroke(); c.fill(); }
      });
    }

    /* ---- the two prints: the whole world once (underneath), and sharp tiles for the zoom level in view ---- */
    const sharp = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const canvas = size => { const cv = document.createElement('canvas'); cv.width = cv.height = size; return cv; };
    const WORLD = [[-85.0511, -180], [85.0511, 180]];
    const base = canvas(2048); base.style.zIndex = 0; // Leaflet's CSS lifts canvases above the tiles
    const under = L.svgOverlay(base, WORLD, { pane: 'tilePane' }).addTo(map);
    const live = new Map(); let queue = [], ticking = false;
    const draw = (cv, p) => print(cv, p.z, p.x * TILE, p.y * TILE, TILE, sharp, true);
    // New tiles are printed one per frame, and only once the zoom has settled, so the page never stalls.
    let still = 0; map.on('zoomanim zoom', () => { still = performance.now() + 150; });
    const work = () => {
      if (performance.now() < still) return requestAnimationFrame(work);
      while (queue.length) { const [cv, p, done] = queue.shift(); if (live.has(cv)) { draw(cv, p); done(null, cv); break; } }
      ticking = queue.length > 0; if (ticking) requestAnimationFrame(work);
    };
    const Tiles = L.GridLayer.extend({
      createTile(p, done) {
        const cv = canvas(TILE * sharp); live.set(cv, p); queue.push([cv, p, done]);
        if (!ticking) { ticking = true; requestAnimationFrame(work); }
        return cv;
      }
    });
    const tiles = new Tiles({ tileSize: TILE, noWrap: true, bounds: WORLD, updateWhenZooming: false, updateWhenIdle: false, keepBuffer: 1, zIndex: 1, maxZoom: 20 });
    tiles.on('tileunload', e => live.delete(e.tile));
    tiles.addTo(map);

    let due = false;
    const repaint = () => {
      if (due) return; due = true;
      requestAnimationFrame(() => { due = false; live.forEach((p, cv) => draw(cv, p)); requestAnimationFrame(() => print(base, 2, 0, 0, 1024, 2, false)); });
    };
    repaint();
    return {
      repaint, layers: [under, tiles],
      relayout() { plans = {}; repaint(); },
      at(ll) {
        const z = Math.round(map.getZoom()), k = 256 * 2 ** z / U, x = px(ll.lng), y = py(ll.lat);
        const m = plan(z).markers.find(o => Math.abs(o.x - x * k) < Math.max(7, o.w / 2) && Math.abs(o.y - y * k) < 7);
        if (m) return m.s.id;
        const s = shapes.find(o => o.parts.some(p => x >= p.box[0] && x <= p.box[2] && y >= p.box[1] && y <= p.box[3] && probe.isPointInPath(p.fill, x, y, 'evenodd')));
        return s ? s.id : null;
      },
      bounds(id) {
        const s = byId.get(id); if (!s) return null;
        const b = s.gs.length ? s.gs[0].box : [s.x - 20, s.y - 20, s.x + 20, s.y + 20];
        return L.latLngBounds([latOf(b[3]), lonOf(b[0])], [latOf(b[1]), lonOf(b[2])]);
      }
    };
  };
})();
