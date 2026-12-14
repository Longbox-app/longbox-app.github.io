// Link einfügen: Comic oder Film aus einer Webadresse. node e2e/link.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS['9783741645310'] = { dnb: { title: 'Absolute Superman. 1, Der letzte Staub von Krypton / Jason Aaron', creator: ['Aaron, Jason'], publisher: 'Panini', date: '2025' } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const txt = () => p.evaluate(() => document.body.innerText);
  const go = async link => { await p.evaluate(() => { U.st = []; U.f = null; U.tab = 'samm'; render(); }); await tap('[data-a="scan"]'); await p.fill('#lkin', link); await tap('[data-a="lkgo"]'); await p.waitForTimeout(700); };
  await p.goto(URL); await p.waitForTimeout(500);
  // 1) Shop-Link mit ISBN (mit Bindestrichen)
  await go('Schau mal: https://www.paninishop.de/absolute-superman-1-hardcover-978-3-7416-4531-0 cool oder?');
  t(await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741645310' && c.s === 'abs-superman' && c.n === 1)), 'Shop-Link mit ISBN: eingetragen');
  // 2) Amazon mit ISBN-10 als Produktnummer: gleiche Ausgabe wird als vorhanden erkannt
  await go('https://www.amazon.de/Absolute-Superman-letzte-Staub-Krypton/dp/3741645313/ref=sr_1_1');
  t((await txt()).includes('Den hast du schon'), 'Amazon-Link: ISBN-10 erkannt (schon vorhanden)');
  // 3) Titel nur in der Adresse
  await go('https://www.comicshop.de/captain-america-chip-zdarsky-2-variant');
  let f = await p.evaluate(() => U.f && { s: U.f.s, n: +U.f.n, link: U.f.link, k: cur().k });
  t(f && f.k === 'form' && f.s === 'cap-zdarsky' && f.n === 2 && /comicshop/.test(f.link), 'Titel aus der Adresse: Captain America (Zdarsky) Band 2 ' + JSON.stringify(f));
  await tap('.sbar [data-a="fsave"]');
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'cap-zdarsky' && c.n === 2)), 'gespeichert');
  // 4) Film: Wikipedia und IMDb-artige Seite
  await go('https://en.wikipedia.org/wiki/Thunderbolts*_(film)');
  t(await p.evaluate(() => cur().k === 'fl' && cur().id === 'mcu-thunderbolts'), 'Wikipedia-Link: Film Thunderbolts* ' + JSON.stringify(await p.evaluate(() => cur())));
  await go('https://www.disneyplus.com/de-de/browse/entity-guardians-of-the-galaxy-vol-3');
  t(await p.evaluate(() => cur().k === 'fl' && cur().id === 'mcu-gotg-3'), 'Disney+-Link: Guardians Vol. 3 ' + JSON.stringify(await p.evaluate(() => cur())));
  await go('https://www.rottentomatoes.com/m/star_wars_episode_v_the_empire_strikes_back');
  t(await p.evaluate(() => cur().id === 'sw-5'), 'englischer Titel: Das Imperium schlägt zurück ' + JSON.stringify(await p.evaluate(() => cur())));
  // 5) nichts erkennbar
  await go('https://www.imdb.com/title/tt0000001/');
  t(/kein bekannter Titel|keinen Comic/.test(await txt()), 'IMDb ohne Titel: Hinweis');
  await go('hallo');
  t(/kein Link/.test(await txt()), 'kein Link: Hinweis');
  // 6) Eingabetaste
  await p.evaluate(() => { U.st = []; render(); }); await tap('[data-a="scan"]'); await p.fill('#lkin', 'https://de.wikipedia.org/wiki/Logan_–_The_Wolverine'); await p.press('#lkin', 'Enter'); await p.waitForTimeout(500);
  t(await p.evaluate(() => cur().id === 'fox-logan'), 'Eingabetaste: Logan ' + JSON.stringify(await p.evaluate(() => cur())));
  await p.setViewportSize({ width: 320, height: 700 }); await p.evaluate(() => { U.st = [{ k: 'scan' }]; render(); });
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'kein Querscrollen 320 px');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
