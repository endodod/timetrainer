#!/usr/bin/env node
/* Checked pictures (data/checked.json): collect what a mode really shows, look at it, keep what fits.
 *
 *     node tools/collect_pics.js collect cars 90        # 90 different pictures, as players would get them
 *     node tools/collect_pics.js accept cars 1,4,7-12   # keep these numbers, then rebuild the bundle
 *     node tools/collect_pics.js count
 *
 * "collect" plays the mode in headless Chromium and writes tools/.cache/checked/<mode>.json plus numbered contact
 * sheets (<mode>-1.jpg, …) with the answer under every picture. Pictures that don't download are left out.
 * It needs the network: Wikimedia, loc.gov, Europeana and Fortepan. "architecture" collects famous buildings
 * and "houses" everyday ones; both belong to the Architecture mode.
 */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, '.cache', 'checked');
const FILE = path.join(ROOT, 'data', 'checked.json');
const TYPES = { cars: 'year', outfits: 'mix', plates: 'country', landmarks: 'year', architecture: 'where', houses: 'everydayregion', people: 'who', events: 'which', tech: 'name', hair: 'name', traffic: 'which', round: 'full', era: 'one' };
const PER_SHEET = 12, PER_ITEM = 2;

async function collect(mode, want) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
    await p.goto('file://' + path.join(ROOT, 'index.html'));
    const { list, tries } = await p.evaluate(async ({ mode, type, want, perItem }) => {
      const { MODES, checked, rngFrom } = window.TT_TOOLS, m = MODES[mode === 'houses' ? 'architecture' : mode];
      Object.keys(checked).forEach(k => delete checked[k]); // collect from the live sources only
      const rng = rngFrom('collect:' + mode), seen = new Set(), used = {}, list = [];
      const loads = src => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth >= 150); im.onerror = () => res(false); im.src = src; setTimeout(() => res(false), 20000); });
      const strip = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };
      let tries = 0;
      while (list.length < want && tries++ < want * 6) {
        window.Wiki.health.fails = 0; window.Sources.health.fails = 0;
        const q = await m.question.call(m, rng, { type, filter: 'all' }, k => 1 / (1 + 9 * (used[k] || 0))).catch(() => null);
        const img = q && (q.img || (q.imgs || [])[0]);
        if (!img || seen.has(img.src) || window.Wiki.blocked(img)) continue;
        seen.add(img.src); used[q.key] = (used[q.key] || 0) + 1;
        if (used[q.key] > perItem && !['round', 'era', 'outfits'].includes(mode)) continue;
        if (!(await loads(img.src))) continue;
        const rec = { img };
        if (mode === 'round') Object.assign(rec, { y: q.photo.y, pl: q.photo.pl });
        else if (mode === 'era') rec.y = q.f;
        else if (mode === 'outfits') Object.assign(rec, { f: q.f, t: q.t, source: (/^.*?\(([^)]*)\)/.exec(strip(q.reveal)) || [])[1] || '' });
        else rec.id = q.key.replace(/^\w+:/, '').replace(/^(map|region|which|who|name):/, '');
        list.push({ rec, label: q.label, answer: strip(q.reveal.split('<details')[0]).slice(0, 300) });
      }
      return { list, tries };
    }, { mode, type: TYPES[mode], want, perItem: PER_ITEM });
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, mode + '.json'), JSON.stringify(list, null, 1));
    const esc = s => String(s || '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    for (let i = 0; i < list.length; i += PER_SHEET) {
      await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(4,300px);font:13px sans-serif}div{height:330px;overflow:hidden}img{width:296px;height:250px;object-fit:contain;background:#ddd}</style>` +
        list.slice(i, i + PER_SHEET).map((x, j) => `<div><img src="${esc(x.rec.img.src)}"><b>#${i + j + 1} ${esc(x.label)}</b> ${esc(x.rec.y || x.rec.f || '')}<br>${esc((x.rec.img.desc || x.rec.img.file || '').slice(0, 110))}</div>`).join(''), { waitUntil: 'load', timeout: 60000 });
      await p.screenshot({ path: path.join(OUT, `${mode}-${i / PER_SHEET + 1}.jpg`), type: 'jpeg', quality: 80 });
    }
    console.log(`${mode}: ${list.length} pictures in ${tries} tries, ${Math.ceil(list.length / PER_SHEET)} sheets in ${path.relative(ROOT, OUT)}/`);
  } finally { await browser.close(); }
}

function accept(mode, spec) {
  const list = JSON.parse(fs.readFileSync(path.join(OUT, mode + '.json'), 'utf8'));
  const all = JSON.parse(fs.readFileSync(FILE, 'utf8')), have = all[mode] = all[mode] || [];
  for (const part of spec.split(',')) {
    const [a, b = a] = part.split('-').map(Number);
    for (let n = a; n <= b; n++) {
      if (!list[n - 1]) throw new Error(`${mode} has no picture #${n}`);
      if (!have.some(x => x.img.src === list[n - 1].rec.img.src)) have.push(list[n - 1].rec);
    }
  }
  fs.writeFileSync(FILE, JSON.stringify(all, null, 1) + '\n');
  execFileSync('python3', [path.join(__dirname, 'build_data.py')], { stdio: 'inherit' });
  console.log(`${mode}: ${have.length} checked pictures`);
}

const [cmd, mode, arg] = process.argv.slice(2);
if (cmd === 'count') for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')))) console.log(k, v.length);
else if (cmd === 'collect' && TYPES[mode]) collect(mode, +arg || 90).catch(e => { console.error(e); process.exit(1); });
else if (cmd === 'accept' && TYPES[mode] && arg) accept(mode, arg);
else { console.error('usage: collect <mode> [n] | accept <mode> <numbers> | count\nmodes: ' + Object.keys(TYPES).join(' ')); process.exit(2); }
