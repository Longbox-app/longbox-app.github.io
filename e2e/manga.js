// Manga-Sektion in Entdecken: Reihen, Filter, Sortierung, Tippen öffnet Katalogseite
const { chromium } = require('playwright'); const { serve, URL } = require('./srv.js');
(async () => {
  let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER', m); } };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await serve(ctx, { mock: 1 });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  t(await p.evaluate(() => K.SER.filter(s => s.pub === 'manga').every(s => K.MG[s.id])), 'jede Manga-Reihe hat Genre-Daten');
  t(await p.evaluate(() => K.SER.filter(s => s.pub === 'manga').length) > 250, 'über 250 Manga');
  await p.evaluate(() => H.tab('ent')); await p.locator('[data-a="ev"][data-v="manga"]').click(); await p.waitForTimeout(200);
  t(await p.locator('.sec h2', { hasText: 'Die großen Klassiker' }).count() === 1, 'Klassiker-Reihe');
  t(await p.locator('.sec h2', { hasText: 'Für Erwachsene' }).count() === 1, 'Reihe Für Erwachsene');
  await p.locator('[data-a="mgd"][data-v="sj"]').click();
  const n1 = await p.locator('.mgw .tile').count(); t(n1 > 10, 'Shōjo-Raster ' + n1);
  await p.locator('[data-a="mgg"][data-v="Romantik"]').click();
  const n2 = await p.locator('.mgw .tile').count(); t(n2 > 0 && n2 < n1, 'Genre Romantik ' + n2);
  await p.locator('[data-a="mgs"][data-v="end"]').click();
  t(await p.evaluate(() => [...document.querySelectorAll('.mgw .tile')].every(e => SERM[e.dataset.v].f.includes('1'))), 'nur abgeschlossene');
  await p.locator('[data-a="mgx"]').click(); await p.locator('[data-a="mgo"][data-v="neu"]').click();
  const ys = await p.evaluate(() => [...document.querySelectorAll('.mgw .tile')].map(e => K.MG[e.dataset.v][2]));
  t(ys.length > 250 && ys.every((y, i) => !i || ys[i - 1] >= y), 'alle, nach Jahr sortiert');
  await p.locator('.mgw .tile').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st.length && U.st[U.st.length - 1].k === 'kat'), 'Kachel öffnet Katalogseite');
  await p.evaluate(() => { U.st = []; U.mgs = ''; U.mgo = ''; render(); });
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => render());
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  await p.screenshot({ path: '/tmp/claude-0/s/228997200385/scratchpad/manga.png' });
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await b.close(); process.exit(bad ? 1 : 0);
})();
