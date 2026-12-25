// Alle Bände auf der Comic-Seite, Bandseite, Autoren, Film-Genres. node e2e/vol.js
const { chromium } = require('playwright');
const fs = require('fs');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const DE = JSON.parse(fs.readFileSync(__dirname + '/../de.json', 'utf8'));
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { de: DE, bix: { 'abs-batman#1': 'https://cv.test.invalid/b1.jpg', 'abs-batman#2': 'https://cv.test.invalid/b2.jpg', 'abs-batman#3': 'https://cv.test.invalid/b3.jpg' } });
  await ctx.route('https://cv.test.invalid/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(800);
  // Deutscher Band 1 von Absolute Wonder Woman in der Sammlung
  await p.evaluate(() => { const c = newF({ s: 'abs-ww', n: 1, lang: 'de', pub: 'dc', added: Date.now() }); S.c[c.id] = c; save(); U.tab = 'samm'; U.st = [{ k: 'cm', id: c.id }]; render(); });
  await p.waitForTimeout(400);
  let s = await txt();
  t(s.includes('Alle Bände'), 'Comic-Seite zeigt "Alle Bände"');
  const n = await p.locator('#vols .tile').count();
  t(n >= 3, 'mehrere Bände in der Leiste: ' + n);
  t(await p.locator('#vols .tile.vcur').count() === 1, 'aktueller Band markiert');
  t(await p.locator('#vols .tile img, #vols .tile .cov').count() >= n, 'jeder Band mit Cover');
  // Band 2 antippen
  await p.locator('#vols .tile[data-a="bd"]').first().click(); await p.waitForTimeout(300);
  s = await txt();
  t(await p.evaluate(() => cur().k === 'bd'), 'Bandseite offen');
  t(/Habe ich/.test(s) && /Wunschliste/.test(s) && /ISBN/.test(s), 'Bandseite: Habe ich, Wunschliste, ISBN');
  await p.locator('button[data-a="bdw"]').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => S.w.some(w => w.s === 'abs-ww' && w.n === 2)), 'Wunschliste übernimmt Band 2');
  await p.locator('button[data-a="bdadd"]').first().click(); await p.waitForTimeout(300);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'abs-ww' && +c.n === 2 && c.isbn)), 'Habe ich trägt Band 2 mit ISBN ein');
  t(await p.evaluate(() => S.w.find(w => w.s === 'abs-ww' && w.n === 2).got), 'Wunsch abgehakt');
  // Vor/zurück
  t(await p.locator('main button[data-a="cm"], main button[data-a="bd"]').count() > 2, 'Navigation zu Nachbarbänden');
  // Englische Reihe: Bände aus Server-Covern
  await p.evaluate(() => { const c = newF({ s: 'abs-batman', n: 1, lang: 'en', pub: 'dc', added: Date.now() }); S.c[c.id] = c; save(); U.st = [{ k: 'cm', id: c.id }]; render(); });
  await p.waitForTimeout(400);
  const tn = await p.locator('#vols .tile .tn').allInnerTexts();
  t(tn.includes('Band 3'), 'englische Reihe: Band 3 in der Leiste: ' + tn.join(','));
  await p.locator('#vols .tile[data-v="us:abs-batman#3"]').click(); await p.waitForTimeout(300);
  t(/Englische Ausgabe/.test(await txt()), 'Bandseite englisch');
  await p.locator('button[data-a="bdadd"]').click(); await p.waitForTimeout(300);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'abs-batman' && c.n === 3 && c.lang === 'en')), 'englischer Band 3 eingetragen');
  // Katalogseite: deutsche Kachel antippbar
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-superman' }]; render(); }); await p.waitForTimeout(300);
  await p.locator('.cgrid .tile button[data-a="bd"]').first().click(); await p.waitForTimeout(300);
  t(await p.evaluate(() => cur().k === 'bd'), 'Kachel in "Auf Deutsch erschienen" öffnet die Bandseite');

  // Autoren
  await p.evaluate(() => { U.tab = 'ent'; U.st = []; render(); }); await p.waitForTimeout(300);
  t((await txt()).includes('Autoren und Zeichner'), 'Entdecken: Reihe Autoren und Zeichner');
  await p.locator('button[data-a="aus"]').click(); await p.waitForTimeout(300);
  const first = await p.locator('#aul .li .grow .b').first().innerText();
  t(await p.evaluate(n => (AUM[n] || {}).f === 3, first), 'Berühmteste oben: ' + first);
  await p.fill('#auq', 'stokoe'); await p.waitForTimeout(200);
  t((await p.locator('#aul').innerText()).includes('James Stokoe'), 'Suche nach Name');
  await p.locator('#aul button[data-v="James Stokoe"]').click(); await p.waitForTimeout(300);
  s = await txt();
  t(s.includes('Half-Century War'), 'Autorenseite zeigt Werke');
  await p.locator('button[data-a="aufol"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => S.set.auf.includes('James Stokoe')), 'Folgen gespeichert');
  await p.evaluate(() => { U.st = [{ k: 'au' }]; U.auq = ''; render(); }); await p.waitForTimeout(200);
  await p.locator('button[data-a="auf"][data-v="mine"]').click(); await p.waitForTimeout(200);
  const mine = await p.locator('#aul').innerText();
  t(mine.includes('James Stokoe') && /Scott Snyder|Nick Dragotta|Jason Aaron/.test(mine), 'Deine: gefolgte und aus der Sammlung');
  await p.locator('button[data-a="auf"][data-v="kla"]').click(); await p.waitForTimeout(200);
  t(!(await p.locator('#aul').innerText()).includes('Tom King'), 'Klassiker ohne heutige');
  // Suche öffnet Autorenseite
  await p.evaluate(() => { U.st = [{ k: 'such' }]; render(); }); await p.fill('#sq', 'eisner'); await p.waitForTimeout(300);
  await p.locator('#sr button[data-a="aup"][data-v="Will Eisner"]').click(); await p.waitForTimeout(300);
  t((await txt()).includes('Ein Vertrag mit Gott'), 'Suche → Autorenseite Will Eisner');

  // Filme: Genres
  await p.evaluate(() => { U.tab = 'film'; U.st = []; U.fw = 'andere'; render(); }); await p.waitForTimeout(300);
  t(await p.locator('button[data-a="fg"]').count() > 4, 'Genre-Chips in Andere');
  await p.locator('button[data-a="fg"][data-v="Horror"]').click(); await p.waitForTimeout(300);
  s = await txt();
  t(s.includes('30 Days of Night') && !s.includes('Heartstopper'), 'Genre Horror filtert');
  await p.locator('button[data-a="fg"][data-v=""]').click(); await p.waitForTimeout(200);
  s = await txt();
  t(['Road to Perdition', 'Akira', 'Snowpiercer', 'Men in Black', 'Sweet Tooth'].every(x => s.includes(x)), 'neue Comic-Verfilmungen in Andere');
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'gz-minus' }]; render(); }); await p.waitForTimeout(300);
  t((await txt()).includes('Half-Century War'), 'Godzilla-Film zeigt neue Comic-Vorlage');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => { U.st = [{ k: 'au' }]; render(); }); await p.waitForTimeout(200); t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen bei ' + w); }
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
