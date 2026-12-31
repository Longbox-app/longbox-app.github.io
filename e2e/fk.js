// Filmklassiker zur Jahreszeit: Anzeige, Liste, Filter, Sortierung, Gesehen
const { chromium } = require('playwright'); const { serve, URL } = require('./srv.js');
(async () => {
  let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER', m); } };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await serve(ctx, { mock: 1 });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  for (const [d, want] of [['2026-12-31', 'Silvester'], ['2026-12-10', 'Weihnachts'], ['2026-10-15', 'Halloween'], ['2026-07-10', 'Sommer'], ['2027-03-20', 'Ostern'], ['2026-02-10', 'Liebesfilme'], ['2026-05-20', '']]) {
    await p.clock.setFixedTime(new Date(d + 'T10:00:00')); await p.goto(URL); await p.waitForTimeout(500);
    await p.evaluate(() => H.tab ? H.tab('ent') : 0).catch(() => {});
    const n = await p.evaluate(() => fkNow().map(k => K.FK[k].t).join('|'));
    t(want ? n.includes(want) : n === '', d + ' -> ' + n);
  }
  await p.clock.setFixedTime(new Date('2026-12-31T10:00:00')); await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { U.fw = 'andere'; go({ k: 'film' }); });
  t(await p.locator('.fkc').count() === 1, 'Karte in Filme');
  await p.locator('.fkc').click(); await p.waitForTimeout(200);
  t(await p.locator('h1').first().innerText() === 'Filme für Silvester und den Neuanfang', 'Titel');
  t(await p.locator('.fkl').count() === 17, 'alle 17');
  t(await p.locator('.fkb.imdb').count() === 17, 'IMDb je Film');
  await p.locator('[data-a="fks"][data-v="h"]').click(); t(await p.locator('.fkl').count() === 4, 'Geheimtipps');
  await p.locator('[data-a="fks"][data-v=""]').click();
  await p.locator('[data-a="fkr"][data-v="imdb"]').click();
  t((await p.locator('.fkl .b').first().innerText()).startsWith('Der Pate'), 'Sortierung IMDb');
  await p.locator('[data-a="fkgo"][data-v="hw"]').click(); t(await p.locator('.fkl').count() === 21, 'Wechsel Halloween');
  await p.locator('[data-a="fkm"]').first().click(); t(await p.locator('.fkb.on').count() === 1, 'Gesehen markiert');
  t(await p.evaluate(() => Object.keys(S.fk).length === 1 && 'fk' in keysOf()), 'gespeichert und Abgleich');
  await p.evaluate(() => { U.st = []; H.tab && H.tab('ent'); render(); });
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => go({ k: 'fk', id: 'xmas' }));
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  await p.screenshot({ path: process.env.SHOT || '/tmp/claude-0/s/228997200385/scratchpad/fk.png' });
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await b.close(); process.exit(bad ? 1 : 0);
})();
