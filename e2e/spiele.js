// Spiele-Vorschläge mit Metacritic und Film-Bewertungen (Rotten Tomatoes, Metacritic). node e2e/spiele.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const txt = () => p.evaluate(() => document.querySelector('main') ? document.querySelector('main').innerText : document.body.innerText);
  await p.goto(URL); await p.waitForTimeout(500);
  // Katalog stimmig
  t(await p.evaluate(() => K.GAME.every(g => g.mc > 0 && g.mc <= 100 && g.fl.every(f => FILMM[f]) && g.ch.every(c => K.CH[c]))), 'Spiele: Wertung, Filme und Figuren gültig');
  t(await p.evaluate(() => Object.keys(K.R).every(id => FILMM[id] && !upcoming(FILMM[id]))), 'Bewertungen nur für erschienene Filme');
  // Ohne Daten: beste Spiele in Entdecken
  await tap('[data-a="tab"][data-v="ent"]');
  let s = await txt();
  t(/SPIELE MIT SUPERHELDEN/i.test(s) && /Arkham City/.test(s), 'Entdecken ohne Daten: beste Spiele');
  t(await p.locator('.gt .mc').count() > 0, 'Metacritic-Wertung an jedem Spiel');
  // Viele Marvel-Filme gemocht
  await p.evaluate(() => { for (const id of ['mcu-avengers', 'mcu-gotg', 'mcu-gotg-2', 'mcu-endgame', 'mcu-ragnarok']) S.m[id] = { st: 'seen', stars: 5, at: Date.now() }; save(); render(); });
  s = await txt();
  t(/SPIELE FÜR DICH/i.test(s), 'Abschnitt Spiele für dich');
  const recs = await p.evaluate(() => { const [ss, fs] = mySeeds(); return gRecs(ss, fs).map(x => [x.g.id, x.why]); });
  t(recs[0] && recs[0][0] === 'g-gotg', 'Guardians-Spiel ganz vorn: ' + JSON.stringify(recs.slice(0, 3)));
  t(recs.filter(r => /^g-(spidey|midnight|mua3|wolverine|rivals|mvc|lego-avengers|avengers)/.test(r[0])).length >= 3, 'weitere Marvel-Spiele vorgeschlagen');
  t(recs.some(r => /Du magst Marvel-Filme|Weil du/.test(r[1])), 'Begründung angezeigt');
  t(!recs.some(r => /^g-(arkham|jedi|kotor)/.test(r[0])), 'keine DC/Star-Wars-Spiele nur wegen Marvel');
  // Spielseite
  await tap('[data-a="gm"][data-v="g-gotg"]');
  s = await txt();
  t(/METACRITIC 80/i.test(s) && /Für PS, Xbox, PC, Switch/.test(s), 'Spielseite mit Wertung und Plattformen');
  t(/DAZU PASSEN/i.test(s) && /Guardians of the Galaxy Vol. 3/.test(s), 'Spielseite: passende Filme');
  t(/ÄHNLICHE SPIELE/i.test(s), 'Spielseite: ähnliche Spiele');
  await tap('[data-a="gst"][data-v="done"]');
  t(await p.evaluate(() => S.gm['g-gotg'].st === 'done' && keysOf()['g/g-gotg']), 'Gespielt gespeichert und abgeglichen (g/)');
  await tap('[data-a="back"]'); await p.waitForTimeout(100);
  t(await p.evaluate(() => { const [ss, fs] = mySeeds(); return !gRecs(ss, fs).some(x => x.g.id === 'g-gotg'); }), 'Gespieltes wird nicht mehr vorgeschlagen');
  // Filmseite: Bewertungen und Spiele dazu
  await p.evaluate(() => { U.tab = 'film'; U.st = [{ k: 'fl', id: 'mcu-spider-hc' }]; render(); });
  s = await txt();
  t(/92 %/.test(s) && /Rotten Tomatoes/.test(s) && /Metacritic/.test(s) && /\b73\b/.test(s), 'Filmseite: Rotten Tomatoes 92 % und Metacritic 73');
  t(/SPIELE DAZU/i.test(s) && /Marvel's Spider-Man/.test(s), 'Filmseite: Spiele dazu');
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'mcu-loki' }]; render(); });
  t(/ersten Staffel/.test(await txt()), 'Serie: Hinweis erste Staffel');
  await p.evaluate(() => { const f = K.FILM.find(f => upcoming(f)); U.st = [{ k: 'fl', id: f.id }]; render(); });
  t(!/Rotten Tomatoes/.test(await txt()), 'kommender Film ohne Bewertung');
  // Filmliste zeigt RT kurz
  await p.evaluate(() => { U.st = []; U.fw = 'marvel'; render(); });
  t(/94 % RT/.test(await txt()), 'Filmliste: kurzer RT-Wert');
  // Figur-Seite
  await p.evaluate(() => { U.tab = 'ent'; U.st = [{ k: 'ch', id: 'batman' }]; render(); });
  s = await txt();
  t(/SPIELE MIT BATMAN/i.test(s) && /Arkham City/.test(s), 'Figur-Seite: Spiele mit Batman');
  // 320 px
  await p.setViewportSize({ width: 320, height: 700 });
  for (const st of [[], [{ k: 'gm', id: 'g-spidey-2' }], [{ k: 'fl', id: 'mcu-gotg' }]]) { await p.evaluate(st => { U.tab = 'ent'; U.st = st; render(); }, st); t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'kein Querscrollen 320 px ' + JSON.stringify(st)); }
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
