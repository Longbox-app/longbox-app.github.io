// Deutsche/englische Ausgaben, deutsche Cover (feste ISBN, lobid), Plakat-Rückfall. node e2e/ed.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS.__olsearch = [{ title: 'Rook: Exodus Vol. 1', cover_i: 77, publisher: ['DC Comics'], author_name: ['Geoff Johns'] }];
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  // alter Speicher mit leeren Treffern (aus der Zeit, als Bilder nicht ladbar waren)
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('longbox-covers3', JSON.stringify({ 'f:mcu-thor': { u: '', t: Date.now() }, 'abs-batman#2@de': { u: '', t: Date.now() } })); localStorage.setItem('longbox-cv-it2', '1'); } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(500);
  t(await p.evaluate(() => !('f:mcu-thor' in scLoad()) && !('abs-batman#2@de' in scLoad())), 'alte leere Treffer einmal vergessen');
  // 1) deutscher Band mit fester ISBN
  await p.evaluate(() => { for (const n of [1, 2]) { const f = newF({ s: 'abs-batman', n, pub: 'dc' }); S.c[f.id] = f; } const g = newF({ s: 'abs-superman', n: 2, pub: 'dc' }); S.c[g.id] = g; U.st = [{ k: 'ser', id: 'abs-batman' }]; render(); });
  t(await p.evaluate(() => Object.values(S.c).every(c => c.lang === 'de')), 'Standard: deutsche Ausgaben');
  await p.waitForTimeout(1500); await p.evaluate(() => render()); await p.waitForTimeout(200);
  t(await p.evaluate(() => serImg('abs-batman#2@de') === 'https://portal.dnb.de/opac/mvb/cover?isbn=9783741645303'), 'Absolute Batman 2: Cover über feste ISBN');
  t(await p.evaluate(() => serImg('abs-superman#2@de') === 'https://portal.dnb.de/opac/mvb/cover?isbn=9783741645327' || (SCQ.includes('abs-superman#2@de'))), 'Absolute Superman 2: feste ISBN');
  // 2) ohne feste ISBN: lobid
  BOOKS.__lobidtit = [{ title: 'Absolute Flash', isPartOf: [{ numbering: '2' }], isbn: ['978-3-7416-4600-3'], publication: [{ publishedBy: ['Panini'] }] }, { title: 'Absolute Flash', isPartOf: [{ numbering: '1' }], isbn: ['9783741645990'], publication: [{ publishedBy: ['Panini'] }] }];
  t(await p.evaluate(async () => await deCov(SERM['abs-flash'], 2)) === 'https://portal.dnb.de/opac/mvb/cover?isbn=9783741646003', 'ohne feste ISBN: Cover über lobid');
  // 3) deutsche Reihe vorhanden, Band fehlt: kein US-Cover
  t(await p.evaluate(async () => await deCov(SERM['abs-flash'], 5)) === '', 'deutscher Band ohne Cover bleibt gezeichnet');
  // 4) Reihe gar nicht auf Deutsch: Band 1 nimmt US-Cover
  BOOKS.__lobidtit = []; BOOKS.__dnbtit = [];
  t(/covers\.openlibrary\.org\/b\/id\/77/.test(await p.evaluate(async () => await deCov(SERM['rook-exodus'], 1))), 'nicht auf Deutsch erschienen: Band 1 mit US-Cover');
  // 5) Katalogseite im deutschen Modus fragt das deutsche Cover
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-ww' }]; render(); });
  t(await p.evaluate(() => !!document.querySelector('.hero>.cov[data-sc="abs-ww#1@de"]') || serImg('abs-ww#1@de') !== undefined), 'Katalogseite: deutsches Band-1-Cover');
  // 6) Einstellung englisch
  await p.evaluate(() => { U.st = [{ k: 'menu' }]; render(); });
  t((await txt()).includes('Welche Ausgaben sammelst du?'), 'Einstellung im Menü');
  await p.locator('[data-a="sed"][data-v="en"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => S.set.ed === 'en' && newF().lang === 'en'), 'englisch: neue Comics englisch');
  await p.evaluate(() => { S.set.fol = ['abs-batman']; U.st = [{ k: 'ser', id: 'abs-batman' }]; render(); });
  let s = await txt();
  t(s.includes('US-Ausgabe') && !s.includes('Deutsch: 2. Februar'), 'englisch: Kommt bald nur US');
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-ww' }]; render(); });
  t(await p.evaluate(() => !document.querySelector('[data-sc$="@de"]')), 'englisch: Katalog mit US-Cover');
  await p.locator('header [data-a="back"]').click();
  await p.evaluate(() => { U.st = [{ k: 'menu' }]; render(); });
  await p.locator('[data-a="sed"][data-v="de"]').click(); await p.waitForTimeout(200);
  await p.evaluate(() => { U.st = [{ k: 'ser', id: 'abs-batman' }]; render(); });
  s = await txt();
  t(s.includes('Deutsch: 2. Februar 2027') && !s.includes('US-Ausgabe'), 'deutsch: Kommt bald nur deutsch');
  // 7) "Habe ich" im deutschen Modus: keine US-Bilder, deutsche ISBN
  await p.evaluate(async () => { for (const id in S.c) delete S.c[id]; await H.addser('abs-superman'); });
  t(await p.evaluate(() => { const c = Object.values(S.c)[0]; return c && c.lang === 'de' && !c.img && c.isbn === '9783741645310'; }), 'Habe ich: deutscher Band 1 mit ISBN, ohne US-Bild');
  await p.evaluate(() => H.quick(serKey(Object.values(S.c)[0]) + '|2'));
  t(await p.evaluate(() => Object.values(S.c).some(c => +c.n === 2 && c.isbn === '9783741645327')), 'Band 2 bekommt die deutsche ISBN');
  // 8) Filmplakat: Wikipedia-Artikel ohne Bild → Suche
  BOOKS.__wp = {}; BOOKS.__wps = [{ title: 'Thor (film)', description: '2011 American superhero film', thumbnail: { source: 'https://upload.wikimedia.org/thor.jpg' } }];
  t(await p.evaluate(async () => { WPM = null; return await wpFind(FILMM['mcu-thor']); }) === 'https://upload.wikimedia.org/thor.jpg', 'Plakat: Artikel ohne Bild, dann Suche');
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close();
})();
