// Filmplakate über Wikipedia, neue Verlage, Reihen verfolgen und "Kommt bald". node e2e/bald.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const W1 = 'https://upload.wikimedia.org/wikipedia/en/0/02/Iron_Man_(2008_film)_poster.jpg', W2 = 'https://upload.wikimedia.org/wikipedia/en/9/95/Thor_(film)_poster.jpg', W3 = 'https://upload.wikimedia.org/wikipedia/en/x/neu.jpg';
BOOKS.__wp = { 'Iron Man (2008 film)': W1, 'Thor (2011 film)': W2 };
BOOKS.__wpr = { 'Thor (film)': 'Thor (2011 film)' };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const txt = () => p.locator('main').innerText();
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(250); };
  await p.goto(URL); await p.waitForTimeout(500);

  // 1) Plakate über Wikipedia, alle bekannten Filme in wenigen Abfragen
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'mcu-iron-man' }]; render(); });
  await p.waitForTimeout(1500); await p.evaluate(() => render()); await p.waitForTimeout(200);
  t(await p.evaluate(w => (document.querySelector('.hero>.cov img') || {}).src === w, W1), 'Filmseite: Plakat aus Wikipedia');
  await p.evaluate(() => { U.st = []; U.tab = 'film'; render(); }); await p.waitForTimeout(2500);
  t(BOOKS.__wpq - (BOOKS.__wpsn || 0) <= 7, 'alle Filme mit höchstens 7 Sammel-Abfragen (' + (BOOKS.__wpq - (BOOKS.__wpsn || 0)) + ')');
  t(await p.evaluate(w => serImg('f:mcu-thor') === w, W2), 'Weiterleitung (Thor (film) → Thor (2011 film)) aufgelöst');
  t(await p.evaluate(() => Object.keys(WPT).every(id => FILMM[id])), 'alle Wikipedia-Titel gehören zu Filmen im Katalog');
  t(await p.evaluate(() => K.FILM.filter(f => !WPT[f.id]).map(f => f.id).every(id => /2028|ghost-rider|bp-3|dd-ba-3|^ani-/.test(id) || id === 'mcu-xmen-2028')), 'fast alle Filme haben einen Wikipedia-Titel');
  // neuer Film ohne Eintrag: Suche, Beschreibung muss passen
  BOOKS.__wps = [{ title: 'Neuer Film', description: '2019 American film', thumbnail: { source: 'https://upload.wikimedia.org/x/alt.jpg' } }, { title: 'Neuer Film (2027 film)', description: 'Upcoming 2027 American superhero film', thumbnail: { source: W3 } }];
  t(await p.evaluate(async w => (await wpFind({ id: 'x-neu', n: 'Neuer Film', d: '2027-05-01', t: 'f' })) === w, W3), 'neuer Film: Suche nimmt den Treffer mit passendem Jahr');
  t(/Neuer Film 2027 film/.test(BOOKS.__wpsq || ''), 'Suche mit Jahr und "film"');
  // Wikipedia nicht erreichbar: iTunes wie bisher
  BOOKS.__wpdown = 1; BOOKS.__itunes = { 'Iron Man 2': [{ trackName: 'Iron Man 2', releaseDate: '2010-04-29T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/im2/100x100bb.jpg' }] };
  t(await p.evaluate(async () => { WPM = null; return /im2\/600x600bb/.test(await fpFind(FILMM['mcu-iron-man-2'])); }), 'ohne Wikipedia: Plakat über iTunes');
  BOOKS.__wpdown = 0;

  // 2) Neue Verlage und Reihen
  t(await p.evaluate(() => serMatch('Teenage Mutant Ninja Turtles Splitter Collection 14') === 'tmnt-coll' || (serMatch('Teenage Mutant Ninja Turtles Splitter Collection 14') || {}).id === 'tmnt-coll'), 'TMNT Splitter Collection erkannt');
  t(await p.evaluate(() => { const m = serMatch('G.I. Joe Band 2'); return (m && (m.id || m)) === 'gij-sky'; }), 'G.I. Joe erkannt');
  t(await p.evaluate(() => { const m = serMatch('Rook: Exodus 1'); return (m && (m.id || m)) === 'rook-exodus'; }), 'Rook: Exodus (Ghost Machine) erkannt');
  t(await p.evaluate(() => pubName('ghost') === 'Ghost Machine' && pubName('idw') === 'IDW' && pubName('sky') === 'Skybound'), 'Verlage Ghost Machine, IDW, Skybound');
  await p.evaluate(() => { U.st = [{ k: 'ch', id: 'tmnt' }]; render(); }); await p.waitForTimeout(200);
  t((await txt()).includes('Last Ronin'), 'Figur TMNT mit Einstieg');

  // 3) Reihe verfolgen, Kommt bald
  await p.evaluate(() => { for (let n = 1; n <= 7; n++) { const f = newF({ s: 'abs-batman', n, pub: 'dc', lang: 'de' }); S.c[f.id] = f; } U.st = [{ k: 'ser', id: 'abs-batman' }]; render(); });
  BOOKS.__dnbtit = [{ title: 'Absolute Batman. 10, Krieg', publisher: 'Stuttgart : Panini Verlags GmbH', isbn: '978-3-7411-9999-1', date: '2027' }, { title: 'Absolute Batman. 3', publisher: 'Panini', isbn: '9783741100003', date: '2025' }];
  t((await txt()).includes('Neue Bände verfolgen'), 'Reihe: Knopf "Neue Bände verfolgen"');
  await tap('[data-a="fol"]'); await p.waitForTimeout(1200);
  t(await p.evaluate(() => S.set.fol.includes('abs-batman')), 'Reihe wird verfolgt');
  t(new RegExp('jhr=' + new Date().getFullYear()).test(BOOKS.__dnblast || ''), 'Nationalbibliothek: nur dieses und nächstes Jahr');
  let s = await txt();
  t(s.includes('Du verfolgst neue Bände') && s.includes('Kommt bald'), 'Reihe zeigt Kommt bald');
  t(s.includes('Band 8') && s.includes('2. Februar 2027') && s.includes('Band 9'), 'deutscher Termin aus dem Katalog: Band 8 am 2. Februar 2027');
  t(s.includes('Band 10') && s.includes('2027 angekündigt') && s.includes('Panini'), 'Band 10 aus der Nationalbibliothek (angekündigt, Panini)');
  t(!/Band 3\b[^\n]*angekündigt/.test(s), 'alter Band 3 (2025) nicht als neu');
  t(!s.includes('US-Ausgabe'), 'deutsche Ausgaben: keine US-Termine');
  await tap('[data-a="relw"]');
  t(await p.evaluate(() => S.w.some(w => w.s === 'abs-batman' && +w.n === 8 && w.date === '2027-02-02')), 'Band 8 auf der Wunschliste mit Termin');
  t((await txt()).includes('Auf der Wunschliste'), 'Zeile zeigt "Auf der Wunschliste"');
  // Band 8 gekauft: verschwindet
  await p.evaluate(() => { const f = newF({ s: 'abs-batman', n: 8, pub: 'dc', lang: 'de' }); S.c[f.id] = f; render(); });
  t(!/Band 8\b/.test((await p.locator('.sec', { hasText: 'Kommt bald' }).innerText())), 'gekaufter Band verschwindet aus Kommt bald');
  // Entdecken
  await p.evaluate(() => { U.st = []; U.tab = 'ent'; render(); }); await p.waitForTimeout(300);
  s = await txt();
  t(s.includes('Kommt bald') && s.includes('Absolute Batman 9') && s.includes('Deutsch: 20. April 2027'), 'Entdecken: Kommt bald mit deutschem Termin');
  t(await p.evaluate(() => { const L = relList(); return L.every((x, i) => !i || (L[i - 1].d || L[i - 1].y + '-12-31') <= (x.d || x.y + '-12-31')); }), 'nach Termin sortiert');
  // Katalog-Reihe ohne eigene Bände verfolgen
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-ww' }]; render(); });
  await tap('[data-a="fol"]'); await p.waitForTimeout(800);
  s = await txt();
  t(s.includes('Band 7') && s.includes('16. März 2027'), 'Katalogseite: Kommt bald für Absolute Wonder Woman');
  // nicht mehr verfolgen
  await tap('[data-a="fol"]');
  t(!(await txt()).includes('Kommt bald') && !(await p.evaluate(() => S.set.fol.includes('abs-ww'))), 'nicht mehr verfolgen');
  // Abgleich: fol liegt in set
  t(await p.evaluate(() => JSON.stringify(S.set).includes('abs-batman')), 'verfolgte Reihen werden mit set abgeglichen');
  // leerer Hinweis ohne verfolgte Reihen
  await p.evaluate(() => { S.set.fol = []; U.st = []; U.tab = 'ent'; render(); });
  t((await txt()).includes('Neue Bände nicht verpassen'), 'Hinweis, wenn nichts verfolgt wird');
  await p.setViewportSize({ width: 320, height: 700 });
  await p.evaluate(() => { S.set.fol = ['abs-batman']; U.st = [{ k: 'ser', id: 'abs-batman' }]; render(); });
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), '320 px ohne Querscrollen');
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close();
})();
