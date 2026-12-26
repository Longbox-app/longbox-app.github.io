// Deutsche Ausgaben aus de.json (alle Bände, Varianten zusammengefasst, Habe ich, Liste, Suche, Englisch-Hinweise). node e2e/de.js
const { chromium } = require('playwright');
const fs = require('fs');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const DE = JSON.parse(fs.readFileSync(__dirname + '/../de.json', 'utf8'));
// Cover für Absolute Superman Band 2 wie vom Server geprüft
for (const x of DE.s) if (x.sid === 'abs-superman') for (const b of x.b) if (b.n === 2 && !b.x) b.c = 'https://cv.test.invalid/as2.jpg';
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { de: DE, bix: { 'chainkata': 'https://cv.test.invalid/ms.jpg', 'nde:chainkata': 1 } });
  await ctx.route('https://cv.test.invalid/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(200); };
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(800);
  t(await p.evaluate(() => !!(DEJ && DEJ.s && DEJ.s.length > 100)), 'de.json beim Start geladen');

  // Katalogseite: alle deutschen Bände
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-superman' }]; render(); }); await p.waitForTimeout(300);
  let s = await txt();
  t(s.includes('Auf Deutsch erschienen'), 'Katalogseite zeigt "Auf Deutsch erschienen"');
  const tiles = await p.locator('.cgrid .tile .tn').allInnerTexts();
  t(['Band 1', 'Band 2', 'Band 3', 'Band 4', 'Band 5'].every(b => tiles.includes(b)), 'Bände 1 bis 5 da: ' + tiles.join(','));
  t(tiles.filter(x => x === 'Band 1').length === 1, 'Varianten zu einer Kachel zusammengefasst');
  t(/Variante/.test(s), 'Varianten werden genannt');
  t(await p.locator('.cgrid img[src="https://cv.test.invalid/as2.jpg"]').count() === 1, 'geprüftes Cover vom Server für Band 2');
  t(await p.evaluate(() => /portal\.dnb\.de.*isbn=9783/.test(document.querySelector('.cgrid .tile img').getAttribute('src') || '') || /cv\.test/.test(document.querySelector('.cgrid .tile img').getAttribute('src'))), 'Band ohne geprüftes Cover nimmt die Nationalbibliothek');
  t(await p.evaluate(() => (document.querySelector('.cgrid .tile img').dataset.b || '').includes('amazon')), 'Amazon als Ersatz');
  // Habe ich bei Band 3
  const b3 = p.locator('.cgrid .tile', { hasText: 'Band 3' }).first();
  await b3.locator('[data-a="deadd"]').click(); await p.waitForTimeout(300);
  const c3 = await p.evaluate(() => Object.values(S.c).find(c => c.s === 'abs-superman' && +c.n === 3));
  t(c3 && c3.lang === 'de' && /^9783/.test(c3.isbn) && c3.img, 'Band 3 eingetragen mit ISBN und Cover ' + JSON.stringify(c3 && { n: c3.n, isbn: c3.isbn, lang: c3.lang }));
  // Jetzt eigene Reihe: alle deutschen Bände, Band 3 = Hast du
  s = await txt();
  t(s.includes('Alle deutschen Bände'), 'eigene Reihe zeigt alle deutschen Bände');
  t(await p.locator('.cgrid .tile', { hasText: 'Band 3' }).locator('text=Hast du').count() >= 1, 'Band 3 steht als "Hast du"');
  // quick nimmt ISBN aus de.json
  await p.evaluate(() => { const g = Object.values(groups()).find(x => x.s === 'abs-superman'); H.quick(g.k + '|4'); }); await p.waitForTimeout(200);
  t(await p.evaluate(() => /^9783/.test((Object.values(S.c).find(c => c.s === 'abs-superman' && +c.n === 4) || {}).isbn || '')), '"Band 4 habe ich" trägt die deutsche ISBN ein');

  // Nur auf Englisch
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'chainkata' }]; render(); }); await p.waitForTimeout(300);
  s = await txt();
  t(s.includes('Bisher nur auf Englisch'), 'Hinweis "Bisher nur auf Englisch"');
  t(await p.locator('.hero .enb').first().innerText().catch(() => '') === 'Englisches Cover', 'großes Cover mit "Englisches Cover" markiert');
  await tap('[data-a="addser"]');
  t(await p.evaluate(() => (Object.values(S.c).find(c => c.s === 'chainkata') || {}).lang === 'en'), 'Habe ich trägt sie als englische Ausgabe ein');
  t(await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = cov({ t: 'x', sid: 'chainkata' }, 104, 156); return (d.querySelector('.enb') || {}).textContent; }) === 'EN', 'kleines Cover mit "EN" markiert');
  t(await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = cov({ t: 'x', sid: 'abs-superman' }, 104, 156); return !d.querySelector('.enb'); }), 'deutsches Cover ohne EN');

  // Entdecken: Liste aller deutschen Ausgaben
  await p.evaluate(() => { U.st = []; U.tab = 'ent'; render(); }); await p.waitForTimeout(300);
  t(await p.locator('[data-a="dea"]').count() === 1, 'Entdecken: "Alle deutschen Ausgaben"');
  await tap('[data-a="dea"]');
  s = await txt();
  t(/\d+ Reihen, \d+ Bände/.test(s), 'Liste mit Anzahl');
  const n0 = await p.locator('#dal [data-a="des"]').count();
  await p.fill('#daq', 'aquaman'); await p.waitForTimeout(200);
  const n1 = await p.locator('#dal [data-a="des"]').count();
  t(n1 > 0 && n1 < n0 && (await p.locator('#dal').innerText()).toLowerCase().includes('aquaman'), 'Suche in der Liste: ' + n1);
  t(await p.evaluate(() => document.activeElement && document.activeElement.id === 'daq'), 'Tastatur bleibt beim Tippen offen');
  await p.fill('#daq', ''); await tap('[data-a="daf"][data-v="starwars"]');
  t(await p.evaluate(() => deaList().every(x => x.p === 'starwars')), 'Filter Star Wars');
  await tap('[data-a="daf"][data-v=""]');
  // Reihe ohne Katalog-Eintrag öffnen
  await p.fill('#daq', 'aquaman'); await p.waitForTimeout(200);
  await tap('#dal [data-a="des"]');
  s = await txt();
  t(s.includes('Deutsche Ausgabe') && s.includes('Auf Deutsch erschienen'), 'Seite einer deutschen Reihe');
  const before = await p.evaluate(() => Object.keys(S.c).length);
  await tap('.cgrid [data-a="deadd"]');
  t(await p.evaluate(n => Object.keys(S.c).length === n + 1 && Object.values(S.c).some(c => /aquaman/i.test(c.sn) && c.lang === 'de'), before), 'Habe ich in einer Reihe ohne Katalog-Eintrag');

  // Suche findet deutsche Ausgaben
  await p.evaluate(() => { U.st = [{ k: 'such' }]; U.sq = ''; render(); }); await p.waitForTimeout(200);
  await p.fill('#sq', 'Avengers Forever'); await p.waitForTimeout(200);
  await p.fill('#sq', 'Aquaman Andromeda'); await p.waitForTimeout(200);
  { const r = await p.locator('#sr').innerText(); t(r.includes('Deutsche Ausgaben') || /Aquaman: Andromeda/.test(r), 'Suche findet Aquaman Andromeda (deutsche Ausgabe oder Katalog)'); }

  // 320 px ohne Querscrollen
  await p.setViewportSize({ width: 320, height: 700 });
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-batman' }]; render(); }); await p.waitForTimeout(300);
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 321), 'kein Querscrollen bei 320 px');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
