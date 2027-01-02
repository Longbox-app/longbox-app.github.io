// Anime-Reiter bei Filmen, Anime im Manga-Bereich, Anime-Spiele, neue Manga
const { chromium } = require('playwright'); const { serve, URL } = require('./srv.js');
(async () => {
  let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER', m); } };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await serve(ctx, { mock: 1 });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  t(await p.evaluate(() => K.FILM.filter(f => /^anime/.test(f.u)).length) > 150, 'über 150 Anime');
  t(await p.evaluate(() => K.FILM.filter(f => /^anime/.test(f.u)).every(f => f.from.every(x => SERM[x]))), 'Anime-Vorlagen existieren');
  t(await p.evaluate(() => K.SER.filter(s => s.pub === 'manga').length) > 390, 'über 390 Manga');
  t(await p.evaluate(() => K.GAME.filter(g => g.u === 'anime').every(g => g.fl.every(x => FILMM[x]))), 'Spiele verweisen auf echte Anime');
  await p.evaluate(() => H.tab('film')); await p.locator('[data-a="fw"][data-v="anime"]').click(); await p.waitForTimeout(300);
  t(await p.locator('.sec h2', { hasText: 'Anime-Serien' }).count() === 1 && await p.locator('.sec h2', { hasText: 'Anime-Filme' }).count() === 1, 'Reiter Anime mit Serien und Filmen');
  const ng = await p.locator('[data-a="fg"]').count(); t(ng > 4, 'Genre-Chips im Anime-Reiter ' + ng);
  await p.locator('[data-a="fg"][data-v="Sport"]').click(); await p.waitForTimeout(200);
  t(await p.locator('text=Haikyu!!').count() > 0, 'Genre Sport zeigt Haikyu');
  await p.evaluate(() => go({ k: 'kat', id: 'frieren' })); await p.waitForTimeout(300);
  t((await p.innerText('body')).includes('Auf dem Bildschirm'), 'Manga-Seite zeigt den Anime');
  await p.evaluate(() => go({ k: 'fl', id: 'ani-dbz' })); await p.waitForTimeout(300);
  t((await p.innerText('body')).includes('Dragon Ball FighterZ'), 'Anime-Seite zeigt Spiele dazu');
  await p.evaluate(() => { U.st = []; H.tab('ent'); }); await p.locator('[data-a="ev"][data-v="manga"]').click(); await p.waitForTimeout(300);
  t(await p.locator('.sec h2', { hasText: 'Als Anime' }).count() === 1, 'Manga-Bereich: Als Anime');
  t(await p.locator('.sec h2', { hasText: 'Spiele zu Manga und Anime' }).count() === 1, 'Manga-Bereich: Anime-Spiele');
  await p.locator('[data-a="mgani"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.tab === 'film' && U.fw === 'anime'), 'Link zu allen Anime');
  t(await p.evaluate(() => gRecs([['dragon-ball', 2, 'Dragon Ball']], [], 5).some(r => (r.g || r).id === 'g-kakarot' || JSON.stringify(r).includes('g-kakarot'))), 'Manga Dragon Ball schlägt Kakarot vor');
  await p.evaluate(() => { U.st = []; U.sq = ''; go({ k: 'such' }); }); await p.waitForTimeout(200);
  t(await p.locator('#sr [data-a="aup"]').count() >= 12, 'leere Suche zeigt Autoren und Zeichner');
  await p.locator('#sr [data-a="aup"]').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st.at(-1).k === 'aup'), 'Autor antippen öffnet die Autorenseite');
  await p.evaluate(() => go({ k: 'kat', id: 'frieren' })); await p.waitForTimeout(200);
  await p.locator('.hero .aul').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st.at(-1).k === 'aup' && U.st.at(-1).id === 'Kanehito Yamada'), 'Name unter dem Titel antippbar');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => render());
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await b.close(); process.exit(bad ? 1 : 0);
})();
