// Echte Cover für Katalog-Reihen (Open Library) und Amazon-Kurzlink. node e2e/cov.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS.__olsearch = [{ title: 'Batman: Year One', cover_i: 1 }, { title: 'Absolute Batman', cover_i: 666, publisher: ['Hockey Verlag'], author_name: ['Scott Snyder'] }, { title: 'Absolute Batman Vol. 1: The Zoo', cover_i: 4242, publisher: ['DC Comics'], author_name: ['Scott Snyder'] }, { title: 'Absolute Batman', author_name: ['Scott Snyder'] }];
BOOKS['9783741645310'] = { dnb: { title: 'Absolute Superman. 1, Der letzte Staub von Krypton / Jason Aaron', creator: ['Aaron, Jason'], publisher: 'Panini', date: '2025' } };
BOOKS.__amz = { 'https://amzn.eu/d/0hkodbBi': 'https://www.amazon.de/Absolute-Superman-letzte-Staub-Krypton/dp/3741645313?ref=x' };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { S.set.ed = 'en'; }); // diese Prüfungen betreffen US-Cover
  t(await p.evaluate(() => /maximum-scale=1/.test(document.querySelector('meta[name=viewport]').content) && getComputedStyle(document.documentElement).touchAction === 'manipulation'), 'kein Hineinzoomen durch Doppeltippen');
  await p.evaluate(() => { U.tab = 'ent'; U.st = [{ k: 'kat', id: 'abs-batman' }]; render(); });
  await p.waitForFunction(() => document.querySelector('.hero>.cov img'), null, { timeout: 8000 }).catch(() => {});
  t(await p.evaluate(() => (document.querySelector('.hero>.cov img') || {}).src === 'https://covers.openlibrary.org/b/id/4242-M.jpg'), 'Katalogseite: echtes Cover (passender Titel, nicht Year One)');
  t(await p.evaluate(() => JSON.parse(localStorage.getItem('longbox-covers3'))['abs-batman'].u.includes('4242')), 'Cover im Gerät gemerkt');
  const q0 = BOOKS.__olq; await p.evaluate(() => render()); await p.waitForTimeout(300);
  t(await p.evaluate(() => { render(); return !!document.querySelector('.hero>.cov img') && !SCQ.includes('abs-batman'); }), 'zweites Mal ohne neue Abfrage, Bild sofort da');
  // eigener Comic mit deutscher ISBN, ohne Bild: Cover über die Nationalbibliothek
  await p.evaluate(() => { const f = newF({ s: 'abs-flash', n: 2, isbn: '9783741601111', pub: 'dc' }); S.c[f.id] = f; U.st = [{ k: 'cm', id: f.id }]; render(); });
  t(await p.evaluate(() => /portal\.dnb\.de\/opac\/mvb\/cover\?isbn=9783741601111/.test(document.querySelector('.cov img') ? document.querySelector('.cov img').src : '')), 'eigener Comic: DNB-Cover zur ISBN');
  // Amazon-Kurzlink
  await p.evaluate(() => { window.LONGBOX_CONFIG = Object.assign({}, window.LONGBOX_CONFIG, { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_x' }); U.st = []; U.tab = 'samm'; render(); });
  await tap('[data-a="scan"]'); await p.fill('#lkin', 'https://amzn.eu/d/0hkodbBi'); await tap('[data-a="lkgo"]'); await p.waitForTimeout(900);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741645310' && c.s === 'abs-superman')), 'Amazon-Kurzlink: Absolute Superman eingetragen');
  await p.evaluate(() => { U.st = [{ k: 'scan' }]; render(); }); await p.fill('#lkin', 'https://amzn.eu/d/unbekannt'); await tap('[data-a="lkgo"]'); await p.waitForTimeout(500);
  t(/Amazon-Kurzlink kann ich noch nicht/.test(await p.evaluate(() => document.body.innerText)), 'Kurzlink unbekannt: Hinweis');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
