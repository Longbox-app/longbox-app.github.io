// Passend zur Zeit: Comics zu Kinostarts und Feiertagen. node e2e/zeit.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch(); const errs = [];
  async function at(day) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.clock.setFixedTime(new Date(day + 'T10:00:00'));
    await serve(ctx, {});
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForTimeout(700);
    await p.evaluate(() => { U.tab = 'ent'; U.ev = ''; render(); }); await p.waitForTimeout(300);
    const s = await p.locator('main').innerText(); const ez = await p.evaluate(() => [easter(2026), easter(2027), easter(2030)]);
    const nz = await p.locator('.zeit').count(); await ctx.close(); return { s, ez, nz };
  }
  let r = await at('2026-12-20');
  t(/Comics zu Weihnachten/.test(r.s) && /Klaus/.test(r.s) && /Deadpool's Secret Secret Santa/.test(r.s) && /Batman: Noël/.test(r.s), 'Weihnachten mit Klaus, Deadpool, Batman Noël');
  t(r.ez.join() === '2026-04-05,2027-03-28,2030-04-21', 'Ostertermine ' + r.ez);
  r = await at('2027-01-03'); t(/Neues Jahr, neuer Anfang/.test(r.s) && !/Comics zu Weihnachten/.test(r.s), 'Neujahr über den Jahreswechsel');
  r = await at('2027-03-20'); t(/Zu Ostern/.test(r.s) && /Usagi/.test(r.s), 'Ostern 2027');
  r = await at('2026-03-20'); t(!/Zu Ostern/.test(r.s), 'Ostern 2026 noch nicht am 20. März');
  r = await at('2027-02-10'); t(/Zum Valentinstag/.test(r.s), 'Valentinstag');
  r = await at('2027-05-04'); t(/Möge die Macht/.test(r.s), 'Star-Wars-Tag');
  r = await at('2027-10-20'); t(/Gruselig zu Halloween/.test(r.s) && /Werewolf by Night/.test(r.s), 'Halloween');
  r = await at('2027-07-15'); t(r.nz === 0 || !/Comics zu|Zu Ostern|Halloween|Valentinstag/.test(r.s), 'im Sommer kein Feiertag');
  r = await at('2027-12-01');
  t(/Vor dem Start lesen: Avengers: Secret Wars/.test(r.s) && /Die Vorlage/.test(r.s) && /Kino in 15 Tagen/.test(r.s), 'Vor dem Kinostart: Secret Wars mit Vorlage');
  t(/Comics zu Weihnachten/.test(r.s), 'gleichzeitig Weihnachten');
  r = await at('2027-12-20'); t(/Gerade gestartet: Avengers: Secret Wars/.test(r.s), 'nach dem Start');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
