// "Habe ich" mit einem Tipp: Comic (mit Cover), Film (mit Plakat), Karte. node e2e/habe.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS, CARDS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS.__olsearch = [{ title: 'Absolute Batman Vol. 1: The Zoo', cover_i: 4242, publisher: ['DC Comics'], author_name: ['Scott Snyder'] }];
BOOKS.__itunes = {
  'Thunderbolts*': [{ trackName: 'Thunderbolts*', releaseDate: '2025-05-01T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg' }],
  'WandaVision': [{ collectionName: 'WandaVision', releaseDate: '2021-01-15T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/wv/100x100bb.jpg' }],
  'The Return of the First Avenger': [], 'captain america the winter soldier': [{ trackName: 'The Return of the First Avenger', releaseDate: '2014-03-27T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/cap2/100x100bb.jpg' }]
};
CARDS.pkm.push({ lang: 'de', id: 'base1-4', localId: '4', name: 'Glurak', image: 'https://assets.tcgdex.net/de/base/base1/4', category: 'Pokemon', rarity: 'Selten', set: { id: 'base1', name: 'Basis-Set', cardCount: { official: 102 } }, variants: { holo: true } });
CARDS.pkmSets = { base1: { id: 'base1', name: 'Basis-Set', releaseDate: '1999-01-09' } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(200); };
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { S.set.ed = 'en'; }); // diese Prüfungen betreffen US-Cover
  // Comic
  await p.evaluate(() => { U.tab = 'ent'; U.st = [{ k: 'kat', id: 'abs-batman' }]; render(); });
  await tap('[data-a="addser"]'); await p.waitForTimeout(500);
  const c = await p.evaluate(() => Object.values(S.c).find(c => c.s === 'abs-batman'));
  t(c && c.n === 1 && /4242/.test(c.img), 'Comic direkt in der Sammlung, Band 1, mit Cover ' + JSON.stringify(c && { n: c.n, img: c.img }));
  t(await p.evaluate(() => cur().k === 'cm' && /In deiner Sammlung/.test(document.body.innerText)), 'Comic-Seite mit Hinweis');
  await tap('[data-a="undo"]'); t(await p.evaluate(() => !Object.values(S.c).some(c => c.s === 'abs-batman')), 'Rückgängig');
  // Comic ohne gefundenes Cover: trotzdem sofort eingetragen
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'cap-zdarsky' }]; render(); }); await tap('[data-a="addser"]'); await p.waitForTimeout(400);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'cap-zdarsky')), 'ohne Cover trotzdem eingetragen');
  // Film
  await p.evaluate(() => { U.tab = 'film'; U.st = [{ k: 'fl', id: 'mcu-thunderbolts' }]; render(); });
  await p.waitForFunction(() => document.querySelector('.hero>.cov img'), null, { timeout: 5000 }).catch(() => {});
  t(await p.evaluate(() => /600x600bb/.test((document.querySelector('.hero>.cov img') || {}).src || '')), 'Filmseite: Plakat in groß');
  await tap('[data-a="fhave"]');
  t(await p.evaluate(() => S.m['mcu-thunderbolts'].own === 'ja'), 'Film: Habe ich → in der Sammlung');
  t(await p.locator('[data-a2="fown"]').count() === 1 && await p.locator('[data-a="fhave"]').count() === 0, 'Format-Auswahl erscheint');
  await p.selectOption('[data-a2="fown"]', 'bd'); t(await p.evaluate(() => S.m['mcu-thunderbolts'].own === 'bd'), 'Format Blu-ray');
  await p.selectOption('[data-a2="fown"]', ''); await p.waitForTimeout(150); t(await p.locator('[data-a="fhave"]').count() === 1, 'Entfernen zeigt wieder Habe ich');
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'mcu-wandavision' }]; render(); }); await p.waitForTimeout(600);
  t(await p.evaluate(() => /wv\/600x600bb/.test((document.querySelector('.hero>.cov img') || {}).src || '')), 'Serie: Plakat über tvSeason');
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'mcu-cap-2' }]; render(); }); await p.waitForTimeout(800);
  t(await p.evaluate(() => /cap2\//.test((document.querySelector('.hero>.cov img') || {}).src || '')), 'deutscher Titel ohne Treffer: englischer Titel');
  // Karte
  await p.evaluate(() => { U.tab = 'kart'; U.st = [{ k: 'kscan' }]; render(); });
  await p.evaluate(() => kGo({ g: 'pkm', name: 'Glurak' }, 0)); await p.waitForTimeout(800);
  t(await p.locator('[data-a="kquick"]').count() >= 1, 'Karten-Treffer mit Habe ich');
  await tap('[data-a="kquick"]'); await p.waitForTimeout(300);
  t(await p.evaluate(() => Object.values(S.k).some(k => k.ref === 'base1-4' && k.qty === 1 && k.img)), 'Karte direkt in der Sammlung mit Bild');
  await p.evaluate(() => kGo({ g: 'pkm', name: 'Glurak' }, 0)); await p.waitForTimeout(800); await tap('[data-a="kquick"]'); await p.waitForTimeout(300);
  t(await p.evaluate(() => Object.values(S.k).filter(k => k.ref === 'base1-4').length === 1 && Object.values(S.k).find(k => k.ref === 'base1-4').qty === 2), 'zweites Mal: Anzahl 2');
  await tap('[data-a="undo"]'); t(await p.evaluate(() => Object.values(S.k).find(k => k.ref === 'base1-4').qty === 1), 'Rückgängig: wieder 1');
  await p.setViewportSize({ width: 320, height: 700 }); await p.evaluate(() => kGo({ g: 'pkm', name: 'Glurak' }, 0)); await p.waitForTimeout(600);
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'Kartenliste 320 px ohne Querscrollen');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
