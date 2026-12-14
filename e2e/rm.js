// Entfernen: Comic, ganze Reihe, mehrere Reihen, Karte, jeweils mit Rückgängig. node e2e/rm.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  let answer = true; p.on('dialog', d => answer ? d.accept() : d.dismiss());
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const n = () => p.evaluate(() => Object.keys(S.c).length);
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const mk = (s, nn) => { const f = newF({ s, n: nn, pub: SERM[s].pub }); f.added = Date.now() + nn; S.c[f.id] = f; };
    [1, 2, 3].forEach(i => mk('abs-batman', i)); [1, 2].forEach(i => mk('abs-superman', i)); mk('cap-zdarsky', 1);
    S.k.k1 = { id: 'k1', g: 'pkm', n: 'Glurak', qty: 1, added: 1 }; save(); U.st = []; U.tab = 'samm'; render();
  });
  t(await n() === 6, '6 Comics angelegt');
  // 1) einzelner Comic über die Comic-Seite
  await p.evaluate(() => { const c = Object.values(S.c).find(c => c.s === 'abs-batman' && c.n === 3); U.st = [{ k: 'cm', id: c.id }]; render(); });
  answer = false; await tap('[data-a="rmc"]'); t(await n() === 6, 'Abbrechen entfernt nichts'); answer = true;
  await tap('[data-a="rmc"]'); t(await n() === 5, 'Comic entfernt');
  t(await p.locator('[data-a="undo"]').count() === 1, 'Rückgängig angeboten');
  await tap('[data-a="undo"]'); t(await n() === 6, 'Rückgängig stellt ihn wieder her');
  // 2) ganze Reihe
  await p.evaluate(() => { U.st = [{ k: 'ser', id: serKey(Object.values(S.c).find(c => c.s === 'abs-superman')) }]; render(); });
  await tap('[data-a="rmser"]'); t(await n() === 4 && await p.evaluate(() => !Object.values(S.c).some(c => c.s === 'abs-superman')), 'Reihe entfernt');
  await tap('[data-a="undo"]'); t(await n() === 6, 'Reihe zurück');
  // 3) mehrere Reihen in der Sammlung
  await p.evaluate(() => { U.st = []; U.tab = 'samm'; render(); });
  await tap('[data-a="selm"]');
  t(await p.locator('[data-a="selg"]').count() === 3, 'Auswahl-Modus: drei Reihen');
  await p.locator('[data-a="selg"]').nth(0).click(); await p.locator('[data-a="selg"]').nth(1).click(); await p.waitForTimeout(100);
  t(/2 Reihen entfernen/.test(await p.locator('[data-a="rmsel"]').innerText()), 'Knopf zeigt Anzahl');
  await tap('[data-a="rmsel"]'); const left = await n();
  t(left < 6 && left > 0, 'zwei Reihen entfernt, Rest bleibt: ' + left);
  await tap('[data-a="undo"]'); t(await n() === 6, 'alle zurück');
  await tap('[data-a="selm"]'); await tap('[data-a="selall"]'); await tap('[data-a="rmsel"]'); t(await n() === 0, 'Alle auswählen entfernt alles');
  await tap('[data-a="undo"]'); t(await n() === 6, 'und zurück');
  await tap('[data-a="selm"]'); await tap('[data-a="tab"][data-v="film"]'); t(await p.evaluate(() => !U.selM), 'Reiterwechsel beendet Auswahl');
  // 4) Karte
  await p.evaluate(() => { U.tab = 'kart'; U.st = [{ k: 'kc', id: 'k1' }]; render(); });
  await tap('[data-a="rmk"]'); t(await p.evaluate(() => !S.k.k1), 'Karte entfernt');
  await tap('[data-a="undo"]'); t(await p.evaluate(() => !!S.k.k1), 'Karte zurück');
  await p.setViewportSize({ width: 320, height: 700 }); await p.evaluate(() => { U.tab = 'samm'; U.st = []; U.selM = true; render(); });
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'Auswahl ohne Querscrollen 320 px');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
