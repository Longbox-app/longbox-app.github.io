// Abwechselnde Vorschläge und Klassiker. node e2e/mix.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500); await p.evaluate(() => { window.__norand = 0; });
  // Katalogseite Batman: Das erste Jahr
  const ids = () => p.evaluate(() => [...document.querySelectorAll('.sec')].filter(s => /^(Könnte dir gefallen|Ähnlich)/.test(s.innerText)).map(s => [...s.querySelectorAll('[data-a="kat"]')].map(b => b.dataset.v).join())[0] || '');
  await p.evaluate(() => { U.tab = 'ent'; U.st = [{ k: 'kat', id: 'bm-year-one' }]; render(); });
  const a = await ids(); t(a.split(',').length >= 6, 'Vorschläge da: ' + a);
  t(a === await ids(), 'gleiche Vorschläge beim Neuzeichnen');
  const seen = new Set(a.split(','));
  for (let i = 0; i < 4; i++) { await p.locator('[data-a="rmix"]').first().click(); await p.waitForTimeout(150); (await ids()).split(',').forEach(x => seen.add(x)); }
  t(seen.size >= a.split(',').length + 4, '"Andere zeigen" bringt neue: ' + seen.size);
  const top = await p.evaluate(() => recs([['bm-year-one', 1, 'x']], [], 8).every(x => x.v > 0.9));
  t(top, 'nur passende Vorschläge');
  // nach langer Pause neue Auswahl
  const b0 = await ids();
  await p.evaluate(() => { RHID = Date.now() - 30 * 60e3; document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(150); t(b0 !== await ids(), 'nach 20 Minuten Pause andere Vorschläge');
  // Klassiker
  await p.evaluate(() => { U.st = [{ k: 'kla' }]; render(); });
  const txt = await p.evaluate(() => document.body.innerText);
  for (const n of ['Old Man Logan', 'Marvels', 'Batman: Unter der roten Haube', 'Identity Crisis', 'Preacher', 'Maus', 'Punisher: Willkommen zurück, Frank', 'Green Arrow: Das erste Jahr']) t(txt.includes(n), 'Klassiker ' + n);
  t(/von [2-9]\d\d hast du/.test(txt), 'über 200 Klassiker');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
