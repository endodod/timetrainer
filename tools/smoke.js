#!/usr/bin/env node
/* Smoke test: opens every page of the site in headless Chromium with the network switched off and fails on
 * any JavaScript error. Also plays two games that need no network (Languages, Domain endings) to the end,
 * and replays a photo from the missed-photos pile.
 *
 *     npm install --no-save playwright && npx playwright install chromium   (once)
 *     node tools/smoke.js
 *     node tools/smoke.js challenge     (only the checks whose name matches)
 */
const path = require('path');
const { chromium } = require('playwright');

const BASE = 'file://' + path.resolve(__dirname, '..', 'index.html');
// A 1×1 picture, so a pile photo "downloads" without the network.
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const failures = [];
const fail = msg => { failures.push(msg); console.log('  ✗ ' + msg); };

async function playToEnd(p, hash, answer) {
  await p.goto(BASE + hash);
  for (let i = 0; i < 25; i++) {
    const el = await p.waitForSelector('#go, .choice, .result, #retry', { timeout: 20000 }).catch(() => null);
    if (!el) return fail(`${hash}: no round appeared`);
    if (await p.$('.result')) return;
    if (await p.$('#retry')) return fail(`${hash}: "Couldn't load pictures"`);
    await answer(p);
    const next = await p.waitForSelector('#next', { timeout: 5000 }).catch(() => null);
    if (!next || !(await p.$('#reveal .reveal'))) return fail(`${hash}: no answer shown`);
    await next.click();
  }
  fail(`${hash}: never reached the results`);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.route(/^https?:/, r => r.abort()); // no network: fonts, maps and pictures just don't load
  const p = await ctx.newPage();
  let errors = [];
  p.on('pageerror', e => errors.push(e.message));
  // A question that throws is skipped quietly by the game, so its error only shows up as a console warning.
  p.on('console', m => { if (/^(Type|Reference|Range)Error/.test(m.text())) errors.push(m.text().split('\n')[0]); });
  const only = process.argv[2] && new RegExp(process.argv[2], 'i');
  const check = async (label, fn) => {
    if (only && !only.test(label)) return;
    errors = [];
    try { await fn(); } catch (e) { fail(`${label}: ${e.message.split('\n')[0]}`); }
    await p.waitForTimeout(300);
    if (errors.length) fail(`${label}: ${errors.join(' | ')}`);
    else console.log('  ✓ ' + label);
  };

  await p.goto(BASE);
  const modes = await p.$$eval('.card.mode', as => as.map(a => a.getAttribute('href').split('/').pop()));
  if (modes.length < 10) fail(`home page lists only ${modes.length} modes`);
  const learn = ['cars', 'outfits', 'plates', 'landmarks', 'architecture', 'houses', 'people', 'events', 'tech', 'hair', 'domains', 'flags', 'languages', 'traffic'];
  const pages = ['#/', '#/sheets/zeitstrahl', '#/sheets/karte', '#/sheets/orte', '#/sheets/kleidung', '#/sheets/autos', '#/sheets/technik', '#/sheets/eras', '#/stats', '#/mode/review'].concat(modes.map(m => '#/mode/' + m), learn.map(m => '#/learn/' + m));
  for (const h of pages) {
    await check(h, async () => {
      await p.goto(BASE + h);
      await p.waitForSelector('main#app > *', { timeout: 5000 });
      if (h.startsWith('#/mode/') && !(await p.$('#setup'))) throw new Error('no setup form');
    });
  }

  await check('play Languages to the end', () => playToEnd(p, '#/play/languages?type=lang&filter=all&n=3', p => p.click('.choice')));
  await check('play Languages (typed) to the end', () => playToEnd(p, '#/play/languages?type=type&filter=all&n=2', async p => { await p.fill('#ta', 'Spanish'); await p.click('#go'); }));
  await check('play Domain endings to the end', () => playToEnd(p, '#/play/domains?type=which&filter=all&n=3', p => p.click('.choice')));

  await check('keys and leaving mid-round', async () => {
    await p.goto(BASE + '#/play/languages?type=lang&filter=all&n=5');
    await p.click('.choice'); await p.click('#report');
    await p.fill('.repform textarea', 'line one'); await p.press('.repform textarea', 'Enter');
    if (!(await p.$('.repform')) || !/Round 1/.test(await p.textContent('#score .rd'))) throw new Error('Enter in the report form skips to the next round');
    await p.keyboard.press('Escape');
    await p.focus('#next'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => /Round 2/.test((document.querySelector('#score .rd') || {}).textContent), null, { timeout: 5000 });
    await p.goto(BASE + '#/play/cars?n=5'); await p.goto(BASE + '#/'); await p.waitForTimeout(500);
    await p.goto(BASE + '#/stats');
  });

  await check('endless game: finish it and open a round again', async () => {
    await p.goto(BASE + '#/play/languages?type=lang&filter=all&n=0');
    await p.waitForSelector('.choice');
    if (await p.$('[data-finish]')) throw new Error('nothing to finish before the first answer');
    await p.click('.choice'); await p.click('#next'); await p.waitForSelector('.choice:not([disabled])');
    await p.click('.hud [data-finish]');
    if ((await p.$$('.results li')).length !== 1) throw new Error('the results do not list the one round played');
    await p.press('.results li', 'Enter');
    if (!(await p.$('.lightbox .explain')) || !(await p.$('.lightbox .sign'))) throw new Error('the round does not open again');
    await p.keyboard.press('Escape');
    if (await p.$('.lightbox')) throw new Error('Escape does not close it');
  });

  await check('page titles, traffic gallery and checked plates without a network', async () => {
    await p.goto(BASE + '#/mode/cars'); if ((await p.title()) !== 'Cars · TimeTrainer') throw new Error('title is ' + await p.title());
    await p.goto(BASE + '#/sheets/fakten'); if ((await p.title()) !== 'Facts · TimeTrainer') throw new Error('title is ' + await p.title());
    await p.goto(BASE + '#/learn/traffic');
    if ((await p.$$('.card.plate')).length < 39 || (await p.$$('.card.plate .strip a')).length < 60) throw new Error('countries or pictures missing from the traffic gallery');
    await p.goto(BASE + '#/learn/plates'); await p.waitForSelector('.card.plate .strip a', { timeout: 3000 });
  });

  await check('missed-photos pile', async () => {
    await p.evaluate(px => localStorage.setItem('tt_review_v1', JSON.stringify([
      { id: 'era|test', m: 'era', y: 1955, imgs: [{ src: px, file: '', link: 'https://example.org/photo', desc: 'Test photo', year: 1955, source: 'Test' }], miss: 1, at: Date.now(), last: { year: 1990 } }])), PIXEL);
    await p.goto(BASE + '#/');
    if (!(await p.$('.pilebar'))) throw new Error('home page shows no missed-photos bar');
    await p.goto(BASE + '#/mode/review');
    await p.check('input[name=type][value=era]', { force: true });
    await p.click('#setup button[type=submit]');
    await p.waitForSelector('#go', { timeout: 10000 });
    await p.click('#go');
    const last = await p.textContent('.lasttime').catch(() => '');
    if (!/1990/.test(last)) throw new Error('replay does not show the last answer');
    await p.click('#next');
    await p.waitForSelector('.result .pilenote', { timeout: 10000 });
  });

  await check('cheat sheets: timeline strands and map search', async () => {
    await p.goto(BASE + '#/sheets/zeitstrahl');
    const strands = await p.$$eval('.strand', s => s.length), eras = await p.$$eval('.strand .era', s => s.length);
    if (strands < 4 || eras < strands * 12) throw new Error(`timeline shows ${strands} strands, ${eras} decades`);
    if ((await p.$$eval('.lagbox', s => s.length)) !== strands) throw new Error('a strand has no delay box');
    const thin = await p.$$eval('.strand .era .stack', st => st.filter(s => s.querySelectorAll('.card').length < 2).length);
    if (thin) throw new Error(`${thin} decades have fewer than 2 pictures`);
    const before = await p.$eval('#tl-cars .strahl', el => el.scrollLeft);
    const bx = await (await p.$('#tl-cars .strahl')).boundingBox();
    await p.mouse.move(bx.x + bx.width * 0.8, bx.y + 60); await p.mouse.down();
    await p.mouse.move(bx.x + bx.width * 0.3, bx.y + 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(100);
    if ((await p.$eval('#tl-cars .strahl', el => el.scrollLeft)) <= before) throw new Error('dragging a strand does not move through time');
    if ((await p.$$eval('#subnav2 a', a => a.length)) < 4) throw new Error('timeline chapters missing from the third bar');
    await p.goto(BASE + '#/sheets/karte');
    const all = await p.$$eval('.wm-row:not([hidden])', r => r.length);
    await p.fill('#wmq', '.de');
    const de = await p.$$eval('.wm-row:not([hidden])', r => r.length);
    if (!(all > 50 && de >= 1 && de < all)) throw new Error(`map search: ${all} rows, ${de} for ".de"`);
    await p.fill('#wmq', '');
    await p.click('.wm-legend .lchip[data-l="Spanish"]');
    const es = await p.$$eval('.wm-row:not([hidden])', r => r.length);
    if (es < 10) throw new Error(`only ${es} Spanish-speaking countries`);
    await p.click('.wm-legend .lchip[data-l="Spanish"]'); await p.click('.wm-legend .lchip[data-l="French"]');
    const fr = await p.$$eval('.wm-row:not([hidden]) .wm-main > b', b => b.map(x => x.textContent));
    if (!fr.includes('Chad')) throw new Error('French does not list Chad: ' + fr.join(', '));
    await p.click('.wm-modes [data-mode="flags"]'); await p.click('#wmclear'); await p.fill('#wmq', 'Russia');
    const ru = await p.$$eval('.wm-row:not([hidden]) .wm-main > b', b => b.map(x => x.textContent));
    if (!(await p.isHidden('#wmlegend')) || ru.join() !== 'Russia') throw new Error('flag map: search for Russia lists ' + ru.join(', '));
    if (!(await p.evaluate(() => typeof PrintMap === 'function'))) throw new Error('js/printmap.js did not load');
    await p.goto(BASE + '#/sheets/orte');
    const cities = await p.$$eval('.plcity', c => c.length);
    const lonely = await p.$$eval('.plcity', c => c.filter(x => x.querySelectorAll('.plpics .card').length < 2).length);
    if (lonely) throw new Error(`${lonely} cities lack an old or a current picture`);
    await p.fill('#plq', 'tram');
    const tram = await p.$$eval('.plcity:not([hidden])', c => c.length);
    if (!(cities > 30 && tram >= 1 && tram < cities)) throw new Error(`places: ${cities} cities, ${tram} for "tram"`);
    await p.goto(BASE + '#/sheets/fakten');
    if ((await p.$$eval('#fa-sports .farows', l => l.filter(x => x.children.length >= 20).length)) !== 4) throw new Error('sports section lacks a year list');
    await p.fill('#faq', 'Lillehammer');
    const hits = await p.$$eval('.facard:not([hidden]) h3', h => h.map(x => x.textContent));
    if (hits.length !== 1 || !/Winter/.test(hits[0])) throw new Error('facts search for Lillehammer: ' + hits.join(', '));
    const groups = await p.$$eval('.faland', l => l.length);
    const noFlag = await p.$$eval('#fa-colonies .faland img, #fa-multilang .faland img', l => l.filter(i => !/img\/fixed\//.test(i.getAttribute('src'))).map(i => i.nextElementSibling.textContent));
    if (groups < 20 || noFlag.length) throw new Error(`country lists: ${groups} groups, no local flag for: ${noFlag.join(', ')}`);
    await p.fill('#faq', 'Gold Coast');
    const rows = await p.$$eval('.faland li:not([hidden])', l => l.filter(x => x.offsetParent).map(x => x.querySelector('span').textContent));
    if (rows.join() !== 'Ghana') throw new Error('facts search for Gold Coast: ' + rows.join(', '));
    for (const s of ['kleidung', 'autos', 'technik']) {
      await p.goto(BASE + '#/sheets/' + s);
      await p.waitForSelector('#ds-2020');
      const n = await p.$$eval('.dsparts', d => d.filter(x => x.children.length >= 5).length);
      const rows = await p.$$eval('.dstable tbody tr', r => r.filter(x => x.querySelectorAll('td').length === 4 && [...x.children].every(c => c.textContent.trim())).length);
      if (rows !== 13) throw new Error(`${s}: ${rows} full table rows`);
      await p.click('.dstable tr[data-d="1950"] button');
      if ((await p.$$eval('.dsera[open]', d => d.map(x => x.id))).join() !== 'ds-1950') throw new Error(`${s}: the 1950s row does not open its details`);
      const bare = await p.$$eval('summary + .dspics', d => d.filter(x => x.children.length < 3).length);
      if (n !== 13 || bare) throw new Error(`${s}: ${n} detailed decades, ${bare} without pictures`);
    }
    await p.goto(BASE + '#/sheets/autos');
    await p.waitForSelector('#ds-2020');
    await p.fill('#dsq', 'Trabant');
    const trab = await p.$$eval('.dstable tbody tr:not([hidden]) button', h => h.map(x => x.textContent));
    if (!trab.includes('1960s') || trab.includes('1920s')) throw new Error('cars sheet search for Trabant: ' + trab.join(', '));
  });

  await check('Full round: five different checked photos, credited to their source', async () => {
    const png = Buffer.from(PIXEL.split(',')[1], 'base64');
    await ctx.route(/pastvu\.com|wikimedia\.org/, r => r.fulfill({ contentType: 'image/png', body: png }));
    const seen = new Set();
    await p.goto(BASE + '#/play/round?n=5&t=1');
    for (let i = 0; i < 5; i++) { // no map offline, so the 1-second timer ends each round
      await p.waitForSelector('#go', { timeout: 20000 });
      seen.add(await p.$eval('.media img', im => im.src));
      await p.waitForSelector('#next', { timeout: 8000 });
      const href = await p.$eval('.credits a', a => a.href);
      if (!/^https:\/\/(pastvu\.com\/p\/\d+|commons\.wikimedia\.org|www\.loc\.gov|.*europeana)/.test(href)) throw new Error('no source link: ' + href);
      await p.click('#next');
    }
    if (seen.size !== 5) throw new Error(`only ${seen.size} different photos`);
    await p.waitForSelector('.result');
    if (!(await p.$('.foot a[href="https://pastvu.com"]'))) throw new Error('no PastVu notice');
  });

  await check('outfits: checked photos from archives without a Commons file name', async () => {
    await ctx.route(/pastvu\.com|fortepan\.download|loc\.gov|europeana\.eu/, r => r.fulfill({ contentType: 'image/png', body: Buffer.from(PIXEL.split(',')[1], 'base64') }));
    await p.goto(BASE + '#/'); await p.reload();
    const n = await p.evaluate(() => { const c = window.TT_DATA.checked; c.outfits.splice(0, c.outfits.length, ...c.outfits.filter(x => !x.img.file)); return c.outfits.length; });
    if (n < 50) throw new Error('only ' + n + ' such photos');
    await playToEnd(p, '#/play/outfits?n=3', p => p.click('#go'));
    await p.reload();
  });

  await check('map questions without a map: the round can still be answered', async () => {
    await ctx.route(/pastvu\.com|fortepan\.download|loc\.gov|wikimedia\.org/, r => r.fulfill({ contentType: 'image/png', body: Buffer.from(PIXEL.split(',')[1], 'base64') }));
    for (const m of ['round', 'flags']) {
      await p.goto(BASE + `#/play/${m}?type=${m === 'round' ? 'full' : 'where'}&n=2`);
      await p.waitForSelector('#go', { timeout: 20000 }); await p.click('#go', { timeout: 3000 }); await p.waitForSelector('#next');
    }
  });

  await check('challenge link: both players get the same rounds', async () => {
    // The second player's browser fails one more picture lookup than the first; the photo server answers both.
    await Promise.all(['cars', 'outfits', 'events', 'people'].map(async m => {
      const plays = await Promise.all([0, 1].map(async k => {
        const c2 = await browser.newContext(), q = await c2.newPage(); const srcs = [];
        await c2.route(/^https?:/, r => r.abort());
        await c2.route(/(pastvu\.com|fortepan\.download|tile\.loc\.gov|api\.europeana\.eu|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//, r => r.fulfill({ contentType: 'image/png', body: Buffer.from(PIXEL.split(',')[1], 'base64') }));
        if (k) await c2.route(/w\/api\.php/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
        await q.goto(BASE + `#/play/${m}?n=4&t=1&seed=smoke`);
        for (let i = 0; i < 4; i++) {
          await q.waitForSelector('#go, .choice', { timeout: 20000 });
          srcs.push(await q.$eval('.media img', im => im.src) + ' ' + await q.textContent('.prompt'));
          await q.click('#next', { timeout: 8000 });
        }
        await c2.close(); return srcs.join('\n');
      }));
      if (plays[0] !== plays[1]) throw new Error(`${m}: the rounds differ`);
    }));
  });

  await check('German interface', async () => {
    await p.evaluate(() => localStorage.setItem('tt_lang', 'de'));
    await p.reload();
    for (const h of ['#/', '#/mode/cars', '#/sheets/zeitstrahl', '#/sheets/karte', '#/sheets/orte', '#/sheets/fakten', '#/sheets/kleidung', '#/sheets/autos', '#/sheets/technik', '#/stats']) {
      await p.goto(BASE + h); await p.waitForSelector('main#app > *', { timeout: 5000 });
    }
    await p.goto(BASE + '#/'); await p.reload();
    const nav = await p.textContent('header nav');
    if (!/Spickzettel/.test(nav)) throw new Error('header is not German: ' + nav);
    if (!await p.evaluate(() => { const c = window.TT_DATA.cars.items[0]; return c.tell === c.tell_de; })) throw new Error('clue texts are not German');
    await playToEnd(p, '#/play/domains?type=which&filter=all&n=2', p => p.click('.choice'));
    if (!/Nochmal spielen/.test(await p.textContent('.result'))) throw new Error('results screen is not German');
    // Every learn page and focus menu: no English left from the interface (words that only occur in English sentences).
    const english = /\b(the|and|with|from|Click|Learn|styles|Everyday|Women|Loading)\b/;
    for (const id of learn) {
      await p.goto(BASE + '#/learn/' + id);
      const head = await p.$$eval('h1, .chip, .tab, .dechead, section > .sub', els => els.map(e => e.textContent)), left = head.find(x => english.test(x));
      if (left) throw new Error(`#/learn/${id} has English text: ${left.slice(0, 120)}`);
    }
    for (const id of modes) {
      await p.goto(BASE + '#/mode/' + id);
      const left = (await p.$$eval('select[name=filter] option', os => os.map(o => o.textContent))).find(x => english.test(x));
      if (left) throw new Error(`the focus menu of ${id} has English text: ${left}`);
    }
    // Typed languages: German names count, and a name that is only one or two letters off another language is not that language.
    await p.goto(BASE + '#/play/languages?type=type&n=1');
    await p.waitForSelector('#ta'); await p.fill('#ta', 'Span');
    if (!/Spanisch/.test(await p.textContent('#acl'))) throw new Error('language suggestions are not German');
    await p.click('#go'); await p.waitForSelector('#next');
    await p.evaluate(() => localStorage.setItem('tt_lang', 'en'));
    await p.reload();
  });

  await browser.close();
  console.log(failures.length ? `\n${failures.length} problem(s)` : '\nAll good');
  process.exit(failures.length ? 1 : 0);
})();
