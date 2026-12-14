// Suche über alles. node e2e/such.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS['9783741612345'] = { title: 'Saga 1', publisher: 'Cross Cult', authors: ['Brian K. Vaughan'] };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { const f = newF({ s: 'abs-batman', n: 2, pub: 'dc', lang: 'de', au: 'Scott Snyder' }); S.c[f.id] = f; S.w.push({ id: 'w1', s: 'abs-flash', pub: 'dc', n: 1, date: '', note: '', at: 1 }); S.k = S.k || {}; S.k.k1 = { id: 'k1', g: 'pkm', n: 'Glurak', set: 'Base Set', nr: '4', qty: 1 }; render(); });
  t(await p.locator('header [data-a="such"]').count() === 1, 'Lupe oben');
  await p.locator('header [data-a="such"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => document.activeElement && document.activeElement.id === 'sq'), 'Suchfeld hat den Fokus');
  t((await txt()).includes('Tippe einen Titel'), 'Hinweis ohne Eingabe');
  const typ = async q => { await p.fill('#sq', q); await p.waitForTimeout(150); return txt(); };
  let s = await typ('batman');
  t(s.includes('In deiner Sammlung') && s.includes('Absolute Batman 2'), 'Sammlung: Absolute Batman 2');
  t(s.includes('Comics') && s.includes('Batman: Das erste Jahr'), 'Katalog: Batman-Reihen');
  t(s.includes('Figuren') && s.includes('Filme und Serien') && s.includes('The Batman') && s.includes('Spiele') && s.includes('Arkham'), 'Figur, Filme, Spiele');
  s = await typ('iron man');
  t(s.includes('Iron Man 3') && s.indexOf('Iron Man\n') < s.indexOf('Iron Man 3'), 'Filme: genauer Treffer zuerst');
  s = await typ('winter soldier');
  t(s.includes('The Return of the First Avenger'), 'Film über englischen Titel gefunden');
  s = await typ('turtles');
  t(s.includes('Last Ronin') && s.includes('Mutant Mayhem'), 'TMNT-Comics und -Filme');
  s = await typ('snyder');
  t(s.includes('Absolute Batman'), 'Suche nach Autor');
  s = await typ('glurak');
  t(s.includes('Karten') && s.includes('Glurak'), 'Karten');
  s = await typ('flash');
  t(s.includes('Wunschliste') && s.includes('Absolute Flash 1'), 'Wunschliste');
  s = await typ('xyzqq');
  t(s.includes('Nichts gefunden') && s.includes('bei deutschen Comics suchen'), 'nichts gefunden: Weitersuchen');
  // Tippen tauscht nur die Treffer, das Feld bleibt (Tastatur bleibt offen)
  t(await p.evaluate(() => { const a = document.getElementById('sq'); return a === document.activeElement; }), 'Feld bleibt beim Tippen fokussiert');
  // Treffer öffnen
  await typ('the batman'); await p.locator('#sr [data-a="fl"]').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st[U.st.length - 1].k === 'fl'), 'Film-Treffer öffnet die Filmseite');
  await p.locator('header [data-a="back"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st[U.st.length - 1].k === 'such' && document.getElementById('sq').value === 'the batman'), 'Zurück: Suche mit Begriff');
  // Nationalbibliothek
  BOOKS.__dnbtit = [{ title: 'Saga. 1', publisher: 'Ludwigsburg : Cross Cult', isbn: '978-3-7416-1234-5', date: '2013' }, { title: 'Saga. 2', publisher: 'Cross Cult', isbn: '9783741612352', date: '2014' }];
  await typ('Saga'); await p.locator('[data-a="sdnb"]').click(); await p.waitForTimeout(800);
  s = await txt();
  t(s.includes('Deutsche Ausgaben') && s.includes('Saga 2') && s.includes('Cross Cult'), 'deutsche Ausgaben aus der Nationalbibliothek');
  await p.locator('[data-a="sdadd"]', { hasText: 'Saga 1' }).click(); await p.waitForTimeout(1500);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741612345')), 'Treffer wird eingetragen');
  // 320 px
  await p.setViewportSize({ width: 320, height: 700 });
  await p.evaluate(() => { U.st = [{ k: 'such' }]; U.sq = 'spider'; render(); });
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), '320 px ohne Querscrollen');
  t(await p.evaluate(() => { const r = document.querySelector('header .logo').getBoundingClientRect(); return r.left > 100 && r.right < 220; }), 'Logo bleibt mittig');
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close();
})();
