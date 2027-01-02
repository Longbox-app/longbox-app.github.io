// Beliebt bei allen, Verbesserungen senden und ansehen, App teilen, Herz-Umschalter, Manga-Bände, Infotext, Verfolgen
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv.js');
(async () => {
  let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER', m); } };
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  DB.pop = [{ s: 'chiikawa', likes: 9, have: 3 }, { s: 'berserk', likes: 1, have: 1 }];
  await serve(ctx, { mock: 1, info: { at: '2027-01-02', v: 1, i: { 'one-piece': { t: 'One Piece ist eine Manga-Serie. Ruffy will König der Piraten werden.', u: 'https://de.wikipedia.org/wiki/One_Piece' } }, n: {} } });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(800);
  // Beliebt
  await p.evaluate(() => { H.tab('ent'); }); await p.locator('[data-a="ev"][data-v="manga"]').click(); await p.waitForTimeout(400);
  t(await p.evaluate(() => popScore('chiikawa')) === 21, 'Beliebt-Zahlen geladen');
  t(await p.locator('.sec h2', { hasText: 'Beliebt bei Longbox-Nutzern' }).count() === 1, 'Reihe Beliebt bei Longbox-Nutzern');
  await p.locator('[data-a="mgs"][data-v="all"]').first().click().catch(() => p.evaluate(() => H.mgs('all')));
  await p.waitForTimeout(200);
  t(await p.evaluate(() => document.querySelector('.mgw .tile') && document.querySelector('.mgw .tile').dataset.v) === 'chiikawa', 'Beliebt sortiert nach Nutzern');
  await p.evaluate(() => { U.mgs = ''; render(); });
  // Läuft gerade + Verfolgen
  t(await p.locator('.sec h2', { hasText: 'Läuft gerade' }).count() === 1, 'Reihe Läuft gerade');
  await p.locator('.mgfb').first().click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => (S.set.fol || []).length) === 1, 'Verfolgen per Knopf');
  t(await p.locator('.sec h2', { hasText: 'Deine Manga' }).count() === 1, 'Deine Manga erscheint');
  // Katalogseite One Piece: Infotext, Bände eintragen
  await p.evaluate(() => go({ k: 'kat', id: 'one-piece' })); await p.waitForTimeout(300);
  t(await p.locator('.info', { hasText: 'Ruffy' }).count() === 1, 'Infotext Worum geht’s');
  t(await p.locator('.vgr .vb').count() === 12, '12 Bände zum Antippen');
  await p.locator('.vgr .vb', { hasText: /^3$/ }).click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'one-piece' && c.n === 3 && c.lang === 'de')), 'Band 3 eingetragen (deutsch)');
  t(await p.locator('.vgr .vb.on').count() === 1, 'Band 3 markiert');
  await p.locator('.vgr .vb.on').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => U.st[U.st.length - 1].k === 'cm'), 'markierter Band öffnet den Comic');
  await p.evaluate(() => back()); await p.waitForTimeout(200);
  await p.locator('.vgr .vb', { hasText: /^7$/ }).click(); await p.waitForTimeout(150);
  await p.locator('[data-a="vmore"]').click(); await p.waitForTimeout(150);
  t(await p.locator('.vgr .vb').count() === 24, 'Mehr Bände');
  // Herz: an und wieder aus
  await p.evaluate(() => go({ k: 'kat', id: 'berserk' })); await p.waitForTimeout(200);
  await p.locator('.ibtn').first().click(); await p.waitForTimeout(150);
  t(await p.evaluate(() => S.w.filter(w => w.s === 'berserk').length) === 1, 'Herz setzt Wunsch');
  await p.locator('.ibtn').first().click(); await p.waitForTimeout(150);
  t(await p.evaluate(() => S.w.filter(w => w.s === 'berserk').length) === 0, 'Herz nimmt Wunsch wieder weg');
  // Herz in der eigenen Reihe (nächster Band)
  await p.evaluate(() => { const g = Object.values(groups()).find(x => x.s === 'one-piece'); go({ k: 'ser', id: g.k }); }); await p.waitForTimeout(200);
  await p.locator('.ibtn').first().click(); await p.waitForTimeout(150);
  const w1 = await p.evaluate(() => S.w.filter(w => w.s === 'one-piece').length);
  await p.locator('.ibtn').first().click(); await p.waitForTimeout(150);
  t(w1 === 1 && await p.evaluate(() => S.w.filter(w => w.s === 'one-piece').length) === 0, 'Herz in der Reihe an und aus');
  // Verbesserung ohne Konto
  await p.evaluate(() => { U.st = []; go({ k: 'menu' }); }); await p.waitForTimeout(200);
  t(await p.locator('[data-a="appshare"]').count() === 1, 'Knopf App an Freunde schicken');
  await p.evaluate(() => { window.__sh = null; navigator.share = d => { window.__sh = d; return Promise.resolve(); }; });
  await p.locator('[data-a="appshare"]').click(); await p.waitForTimeout(100);
  t(await p.evaluate(() => window.__sh && window.__sh.url) === 'https://longbox-app.github.io/', 'Teilen mit Link');
  await p.locator('[data-a="fb"]').click(); await p.waitForTimeout(200);
  await p.locator('[data-a="fbk"][data-v="Fehler"]').click();
  await p.fill('#fbt', 'Cover von Band 2 fehlt'); await p.locator('[data-a="fbsend"]').click(); await p.waitForTimeout(500);
  t((DB.fb || []).length === 1 && DB.fb[0].kind === 'Fehler' && DB.fb[0].email === null, 'Vorschlag ohne Konto gesendet');
  t(await p.evaluate(() => fbQ().length) === 0, 'Warteschlange leer');
  // offline: wird gemerkt und später gesendet
  DB.offline = 1; await p.fill('#fbt', 'Bitte Lorcana'); await p.locator('[data-a="fbsend"]').click(); await p.waitForTimeout(400);
  t(await p.evaluate(() => fbQ().length) === 1, 'offline vorgemerkt');
  DB.offline = 0; await p.evaluate(() => fbFlush()); await p.waitForTimeout(400);
  t(DB.fb.length === 2 && await p.evaluate(() => fbQ().length) === 0, 'später gesendet');
  // Admin
  DB.users['marvin@test'] = { pw: 'geheim123', id: 'u-adm', ok: 1 }; DB.admin = 'u-adm';
  await p.evaluate(() => sb.auth.signInWithPassword({ email: 'marvin@test', password: 'geheim123' })); await p.waitForTimeout(800);
  await p.evaluate(() => { U.st = []; go({ k: 'menu' }); }); await p.waitForTimeout(300);
  t(await p.locator('[data-a="fba"]').count() === 1, 'Admin sieht Alle Vorschläge ansehen');
  await p.locator('[data-a="fba"]').first().click(); await p.waitForTimeout(500);
  t(await p.locator('.card', { hasText: 'Bitte Lorcana' }).count() === 1, 'Admin-Liste zeigt Vorschläge');
  await p.locator('[data-a="fbdone"]').first().click(); await p.waitForTimeout(300);
  t(DB.fb.filter(x => x.status === 'erledigt').length === 1, 'Erledigt gesetzt');
  t(await p.locator('[data-a="fbdone"]').count() === 1, 'Erledigtes verschwindet aus Neu');
  p.once('dialog', d => d.accept()); await p.locator('[data-a="fbdel"]').first().click(); await p.waitForTimeout(300);
  t(DB.fb.length === 1, 'Löschen');
  // Kein deutsches Cover: englisch oder japanisch (Einstellung)
  const jp = await p.evaluate(() => { BIX['naruto'] = 'https://x.test/us.jpg'; BIX['jp:naruto'] = 'https://x.test/jp.jpg'; delete BIX['naruto#1@de']; S.set.ed = 'de';
    const a = bixGet('naruto#1@de'); S.set.cvf = 'jp'; const b = bixGet('naruto#1@de'); delete BIX['naruto']; S.set.cvf = 'en'; const c = bixGet('naruto#1@de'); return [a, b, c].join(' '); });
  t(jp === 'https://x.test/us.jpg https://x.test/jp.jpg https://x.test/jp.jpg', 'Ersatz-Cover englisch/japanisch: ' + jp);
  await p.evaluate(() => { U.st = []; go({ k: 'menu' }); }); await p.locator('[data-a="scvf"][data-v="jp"]').click();
  t(await p.evaluate(() => S.set.cvf) === 'jp', 'Einstellung Original (Japan)');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => { U.st = []; go({ k: 'fb' }); });
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await b.close(); process.exit(bad ? 1 : 0);
})();
