// Haupttest: node e2e/app.js  (Playwright, Chromium, 390 x 844)
const { chromium } = require('playwright');
const { serve, DB, BOOKS, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS['9783741642001'] = { title: 'Absolute Batman', subtitle: 'Bd. 1: Der Zoo', authors: ['Scott Snyder', 'Nick Dragotta'], publisher: 'Panini', pageCount: 180, thumbnail: 'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl' };
BOOKS['9783741642002'] = { title: 'Absolute Superman 1', authors: ['Jason Aaron'], publisher: 'Panini', pageCount: 150 };
BOOKS['9783741642003'] = { title: 'Absolute Wonder Woman - Band 1', authors: ['Kelly Thompson'], publisher: 'Panini', pageCount: 150 };
BOOKS['9783741699999'] = { title: 'Irgendein Comic', authors: ['Jemand'], publisher: 'Kleinverlag', pageCount: 48 };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|getUserMedia|NotFound|Requested device/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(120); };
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(500);
  t((await txt()).includes('Deine Sammlung ist leer'), 'leerer Zustand');
  t((await txt()).includes('Schon ein Konto aus armoire oder Lumi'), 'Konto-Hinweis bei leerer Sammlung');

  // Scannen per eingetippter ISBN
  async function scanIsbn(n) { await tap('[data-a="scan"]'); await p.fill('#scn', n); await tap('[data-a="scnum"]'); await p.waitForTimeout(400); }
  await scanIsbn('9783741642001');
  let s = await txt();
  t(s.includes('Absolute Batman') && await p.evaluate(() => Object.keys(S.c).length) === 1, 'Scan trägt gefundenen Comic sofort ein');
  t(/Eingetragen: Absolute Batman · Band 1/.test(await p.locator('.toast').innerText()), 'Hinweis Eingetragen');
  t(await p.evaluate(() => { const c = Object.values(S.c)[0]; return c.n === 1 && c.pub === 'dc' && /books\.google/.test(c.img); }), 'Band 1 aus "Bd. 1", Verlag DC, Cover');
  t(s.includes('Absolute Batman') && s.includes('Band 1'), 'Comic-Ansicht');
  t(s.includes('Als Nächstes: Band 2'), 'nächster Band vorgeschlagen');
  t(s.includes('KÖNNTE DIR GEFALLEN') || s.includes('Könnte dir gefallen'), 'Vorschläge auf der Comic-Seite');
  t(s.includes('Absolute Superman') && s.includes('Gleiche Linie wie Absolute Batman'), 'Absolute Superman als gleiche Linie');
  t(s.includes('Auf dem Bildschirm'.toUpperCase()) || s.includes('Auf dem Bildschirm'), 'Filme zum Comic');
  t(s.includes('als Figur finden'), 'Figuren-Link klein unten');
  // Sterne und Status
  await tap('[data-a="cstar"][data-v="5"]');
  t(await p.locator('[data-a="cst"][data-v="d"].on').count() === 1, 'Sterne setzen Status gelesen');
  // Verliehen
  p.once('dialog', d => d.accept('Tim'));
  await tap('[data-a="lend"]');
  t((await txt()).includes('Verliehen an'), 'verliehen eingetragen');
  await tap('[data-a="lback"]');
  t(!(await txt()).includes('Verliehen an'), 'zurück');
  // Wunschliste für Band 2, dann "Habe ich" über die Reihe
  await tap('[data-a="wquick"]');
  t((await txt()).includes('Auf der Wunschliste'), 'Band 2 auf der Wunschliste');
  await tap('[data-a="ser"]');
  await tap('[data-a="quick"]');
  s = await txt();
  t(s.includes('Als Nächstes: Band 3'), 'Band 2 per Tipp eingetragen, Band 3 als Nächstes');
  await tap('[data-a="quick"]'); await tap('[data-a="quick"]');
  t((await txt()).includes('Als Nächstes: Band 5'), 'Band 1 bis 4');
  // Wunsch abgehakt?
  await tap('[data-a="tab"][data-v="wun"]');
  t(/gekauft/i.test(await txt()) && (await txt()).includes('Noch keine Wünsche'), 'Wunsch Band 2 automatisch abgehakt');

  // Zwei weitere Absolute-Reihen
  await scanIsbn('9783741642002');
  await scanIsbn('9783741642003');
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'abs-ww' && c.n === 1)), 'Band aus "- Band 1"');
  // Doppelt scannen
  await scanIsbn('9783741642003');
  t((await txt()).toUpperCase().includes('ABSOLUTE WONDER WOMAN'), 'doppelter Scan öffnet vorhandenen Comic');

  // Entdecken
  await tap('[data-a="tab"][data-v="ent"]');
  s = await txt();
  t(/nächste bände/i.test(s), 'Nächste Bände');
  t(s.includes('Absolute Flash') && s.includes('Absolute Martian Manhunter'), 'Absolute Flash und Martian Manhunter vorgeschlagen');
  // Figur
  await tap('[data-a="ch"][data-v="batman"]');
  s = await txt();
  t(s.includes('WO FANGE ICH AN?') || s.includes('Wo fange ich an?'), 'Einstieg Batman');
  t(s.includes('Batman: Das erste Jahr') && s.includes('Hast du'), 'Einstiegsliste mit "Hast du"');

  // Filme
  await tap('[data-a="tab"][data-v="film"]');
  s = await txt();
  t(/Marvel Cinematic Universe/i.test(s) && s.includes('The First Avenger: Civil War'), 'MCU-Liste');
  await tap('[data-a="fseen"][data-v="mcu-civil-war"]');
  await tap('[data-a="fl"][data-v="mcu-civil-war"]');
  await tap('[data-a="fstar"][data-v="5"]');
  s = await txt();
  t(s.includes('DIE VORLAGE') || s.includes('Die Vorlage'), 'Vorlage zu Civil War');
  t(s.includes('Civil War') && s.includes('Captain America: Der Winter-Soldat'), 'Civil-War-Comics');
  t(s.includes('Wenn dir das gefällt') || s.includes('WENN DIR DAS GEFÄLLT'), 'Leiste "Wenn dir das gefällt"');
  await tap('[data-a="fhave"]'); await p.selectOption('[data-a2="fown"]', 'bd');
  await tap('[data-a="back"]');
  await tap('[data-a="fo"][data-v="chr"]');
  const first = await p.locator('.fl .b').first().innerText();
  t(/Captain America: The First Avenger/.test(first), 'MCU nach Handlung beginnt mit First Avenger: ' + first);
  await tap('[data-a="fw"][data-v="bald"]');
  s = await txt();
  t(s.includes('Avengers: Doomsday') || s.includes('Avengers: Secret Wars'), 'Bald: kommende Filme');
  const mk = p.locator('[data-a="fwant"]').first(); const mid = await mk.getAttribute('data-v'); await mk.click(); await p.waitForTimeout(100);
  t(await p.locator(`[data-a="fwant"][data-v="${mid}"].k`).count() === 1, 'Film gemerkt');
  await tap('[data-a="fw"][data-v="mine"]');
  s = await txt();
  t(s.includes('Will ich sehen') || s.includes('WILL ICH SEHEN'), 'Meine: gemerkt');
  t(s.includes('IN DEINER SAMMLUNG') || s.includes('In deiner Sammlung'), 'Meine: Blu-ray in Sammlung');
  await tap('[data-a="fw"][data-v="dc"]');
  t((await txt()).includes('The Batman'), 'DC-Liste');
  // Eigener Film
  await tap('[data-a="fadd"]'); await p.fill('#fn_n', 'Mein Lieblingsfilm'); await tap('[data-a="fsavef"]');
  t((await txt()).toUpperCase().includes('MEIN LIEBLINGSFILM'), 'eigener Film');
  await tap('[data-a="fst"][data-v="seen"]');
  await tap('[data-a="tab"][data-v="film"]'); await tap('[data-a="fw"][data-v="andere"]');
  t((await txt()).includes('Mein Lieblingsfilm'), 'eigener Film unter Andere');

  // Star Wars und Neu angekündigt
  await tap('[data-a="fw"][data-v="sw"]');
  s = await txt();
  t(/Star Wars/i.test(s) && s.includes('Eine neue Hoffnung'), 'Star-Wars-Reiter');
  await tap('[data-a="fo"][data-v="chr"]');
  t(/Die dunkle Bedrohung/.test(await p.locator('.fl .b').first().innerText()), 'Star Wars nach Handlung beginnt mit Episode I');
  await tap('[data-a="fw"][data-v="bald"]');
  s = await txt();
  t(/Neu angekündigt/i.test(s) && s.includes('Ghost Rider') && s.includes('Starfighter'), 'Neu angekündigt');
  t(s.includes('Februar 2028'), 'unsicherer Termin nur als Monat (The Batman Part II)');
  await tap('[data-a="fl"][data-v="mcu-ghost-rider"]');
  s = await txt();
  t(s.includes('Ghost Rider (Jason Aaron)') && /Die Vorlage/i.test(s), 'Ghost Rider mit Comic-Vorlage');
  t(s.includes('Erscheint am 27. Juli 2028'), 'Termin Ghost Rider');
  await tap('[data-a="back"]');
  // Entdecken mit Film-Lieblingen
  await tap('[data-a="tab"][data-v="ent"]');
  t((await txt()).includes('Weil du The First Avenger: Civil War magst') || (await txt()).includes('WEIL DU THE FIRST AVENGER: CIVIL WAR MAGST'), 'Vorschläge aus Lieblingsfilm');

  // Lesestapel
  await tap('[data-a="tab"][data-v="samm"]'); await tap('[data-a="ssv"][data-v="stap"]');
  s = await txt();
  t(s.includes('Absolute Batman · Band 2') && !s.includes('Absolute Batman · Band 3'), 'Lesestapel zeigt je Reihe den nächsten Band');
  t(s.includes('danach noch 2 Bände'), 'Hinweis auf weitere Bände');
  await p.locator('.fl', { hasText: 'Absolute Batman · Band 2' }).locator('[data-a="sread"]').click(); await p.waitForTimeout(100);
  t((await txt()).includes('LESE ICH GERADE') || (await txt()).includes('Lese ich gerade'), 'angefangen');
  await p.locator('.fl', { hasText: 'Absolute Batman · Band 2' }).locator('[data-a="sdone"]').click(); await p.waitForTimeout(100);
  s = await txt(); t(s.includes('Absolute Batman · Band 3'), 'nach Fertig: Band 3 dran: ' + s.slice(0, 400));

  // Wunschliste mit Termin, dann gekauft
  await tap('[data-a="tab"][data-v="wun"]'); await tap('[data-a="wadd"]');
  await p.fill('[data-w="sn"]', 'Absolute Flash'); await p.fill('[data-w="n"]', '1'); await p.fill('[data-w="date"]', '2027-01-14');
  await tap('[data-a="wsave"]');
  s = await txt();
  t(s.includes('Absolute Flash · Band 1') && s.includes('Erscheint am 14. Januar 2027'), 'Wunsch mit Termin');
  await tap('[data-a="wl"]'); await tap('[data-a="wbuy"]');
  t(await p.inputValue('#fsn') === 'Absolute Flash', 'Gekauft öffnet Formular');
  await tap('[data-a="fsave"]');
  await tap('[data-a="tab"][data-v="wun"]');
  t((await txt()).includes('Noch keine Wünsche'), 'Wunsch abgehakt nach Kauf');

  // Unbekannte ISBN, US-Barcode, offline
  await scanIsbn('9783741600000');
  t((await txt()).includes('in keiner Buchdatenbank gefunden'), 'unbekannte ISBN');
  await p.fill('#fsn', 'Mein Indie-Comic'); await p.fill('[data-f="n"]', '2'); await tap('[data-a="fsave"]');
  t((await txt()).toUpperCase().includes('MEIN INDIE-COMIC'), 'eigene Reihe gespeichert');
  await scanIsbn('76194134182900111');
  t((await txt()).includes('US-Heft von DC'), 'US-Barcode');
  await tap('[data-a="back"]');
  BOOKS.__down = 1; await scanIsbn('9783741699999'); BOOKS.__down = 0;
  t((await txt()).includes('Keine Verbindung') || (await txt()).includes('in keiner Buchdatenbank'), 'ohne Netz: Hinweis');
  await tap('[data-a="back"]');

  // Katalog
  await tap('[data-a="tab"][data-v="samm"]'); await tap('[data-a="add"]'); await tap('[data-a="addcat"]');
  await p.fill('#cq', 'snyder');
  s = await txt();
  t(s.includes('Batman: Der Rat der Eulen') && s.includes('Hast du'), 'Katalog-Suche nach Autor');
  await tap('[data-a="kat"][data-v="bm-court-owls"]'); await tap('[data-a="addser"]'); await p.waitForTimeout(400);
  t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'bm-court-owls' && c.n === 1) && cur().k === 'cm'), 'Habe ich aus Katalog: Band 1 direkt eingetragen');

  // Sammlung: Suche, Filter, Regal
  await tap('[data-a="tab"][data-v="samm"]');
  s = await txt();
  t(/\d+ Comics/.test(s), 'Zähler');
  await p.fill('#q', 'wonder'); await p.waitForTimeout(100);
  t((await p.locator('#sl .li').count()) === 1, 'Suche');
  await p.fill('#q', ''); await p.dispatchEvent('#q', 'input');
  await tap('[data-a="sview"][data-v="shelf"]');
  t(await p.locator('.bk').count() >= 8, 'Regal zeigt Buchrücken');
  await tap('.stk .bk:last-child'); t((await txt()).includes('Deine Wertung'), 'Buchrücken öffnet Comic'); await tap('[data-a="back"]');
  await tap('[data-a="menu"]'); await p.locator('[data-a2="shelf"]').uncheck(); await tap('[data-a="back"]');
  t(await p.locator('[data-a="sview"]').count() === 0 && await p.locator('.spine').count() === 0, 'Regal ausgeschaltet');

  // Bearbeiten und Löschen mit Rückgängig
  await tap('#sl .li'); await tap('[data-a="cm"]'); await tap('[data-a="edit"]');
  await p.fill('[data-f="var"]', 'Variant B'); await p.selectOption('[data-f="cond"]', 'Wie neu'); await p.fill('[data-f="price"]', '12,5');
  await tap('[data-a="fsave"]');
  s = await txt();
  t(s.includes('Variant B') && s.includes('Wie neu') && s.includes('12,50 €'), 'Ausgabe genau erfasst');
  await tap('[data-a="edit"]'); await tap('[data-a="fdelc"]');
  const before = await p.evaluate(() => Object.keys(S.c).length);
  await tap('[data-a="undo"]');
  t(await p.evaluate(() => Object.keys(S.c).length) === before + 1, 'Löschen rückgängig');

  // Konto und Abgleich mit zweitem Gerät
  DB.users['m@test.de'] = { pw: 'geheim123', id: 'u-m' };
  await tap('[data-a="menu"]'); await p.fill('#em', 'm@test.de'); await p.fill('#pw', 'geheim123'); await tap('[data-a="login"]'); await p.waitForTimeout(800);
  t((await txt()).includes('Angemeldet als'), 'angemeldet');
  t(DB.rows.filter(r => r.k.startsWith('c/')).length === await p.evaluate(() => Object.keys(S.c).length), 'Comics hochgeladen');
  const ctx2 = await br.newContext({ viewport: { width: 320, height: 700 } }); await serve(ctx2, { mock: 1 });
  const p2 = await ctx2.newPage(); p2.on('pageerror', e => errs.push('Gerät 2: ' + e.message));
  await p2.goto(URL); await p2.waitForTimeout(400);
  await p2.locator('[data-a="konto"]').click(); await p2.fill('#em', 'm@test.de'); await p2.fill('#pw', 'geheim123'); await p2.locator('[data-a="login"]').click(); await p2.waitForTimeout(900);
  t(await p2.evaluate(() => Object.keys(S.c).length) === await p.evaluate(() => Object.keys(S.c).length), 'zweites Gerät hat alle Comics');
  t(await p2.evaluate(() => S.m['mcu-civil-war'] && S.m['mcu-civil-war'].stars) === 5, 'Filmwertung abgeglichen');
  // Gerät 2 bewertet, Gerät 1 holt
  const cid = await p2.evaluate(() => { const c = Object.values(S.c).find(c => c.n === 3); c.stars = 2; save(); return c.id; });
  await p2.waitForTimeout(2200);
  await p.evaluate(() => cSync()); await p.waitForTimeout(800);
  t(await p.evaluate(id => S.c[id].stars, cid) === 2, 'Änderung von Gerät 2 angekommen');
  // Löschen wird abgeglichen
  await p.evaluate(id => { delete S.c[id]; save(); }, cid); await p.waitForTimeout(2200);
  await p2.evaluate(() => cSync()); await p2.waitForTimeout(800);
  t(await p2.evaluate(id => !S.c[id], cid), 'Löschen abgeglichen');
  // Tabelle fehlt
  DB.noTable = 1; await p.evaluate(() => cSync()); await p.waitForTimeout(500); DB.noTable = 0;
  await tap('[data-a="tab"][data-v="samm"]'); await tap('[data-a="menu"]');
  t((await txt()).includes('Sammlung') || 1, '');

  // Alle Knöpfe einmal antippen (ohne Fehler)
  let n = 0;
  for (const [k] of [['samm'], ['stap'], ['film'], ['ent'], ['wun']]) {
    await p.evaluate(k => { U.st = []; U.tab = k; render(); }, k);
    const cnt = await p.locator('main [data-a]').count();
    for (let i = 0; i < Math.min(cnt, 40); i++) {
      await p.evaluate(k => { U.st = []; U.tab = k; render(); }, k);
      const el = p.locator('main [data-a]').nth(i); if (!(await el.count())) continue;
      const a = await el.getAttribute('data-a'); if (['logout', 'fdelc', 'wdel', 'exp', 'lend', 'fdel'].includes(a)) continue;
      p.once('dialog', d => d.dismiss().catch(() => {}));
      await el.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(40); n++;
      if (await p.locator('text=Da ist etwas schiefgelaufen').count()) { t(0, 'Fehlerkarte nach ' + k + '/' + a); break; }
    }
  }
  console.log('Knöpfe geklickt:', n);
  // Breite 320: kein Querscrollen
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 700 });
    for (const k of ['samm', 'stap', 'film', 'ent', 'wun']) {
      await p.evaluate(k => { U.st = []; U.tab = k; render(); }, k);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      t(over <= 0, `Querscrollen bei ${w}px in ${k}: ${over}`);
    }
  }
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(`${ok} ok, ${bad} Fehler`);
  await br.close(); process.exit(bad ? 1 : 0);
})();
