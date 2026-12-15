// Neuerscheinungen, Leseordnungen, Klassiker. node e2e/neu.js
const { chromium } = require('playwright'); const { serve, BOOKS } = require('./srv.js');
let ok = 0, bad = 0; const t = (c, m) => { if (c) { ok++; console.log('ok', m); } else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await serve(ctx);
  BOOKS.__neu = { at: '2026-12-14', it: [
    { t: 'Absolute Batman Bd 9', n: 9, isbn: '9783741600101', d: '2027-02', v: 'Panini', p: 'dc', s: 'abs-batman' },
    { t: 'Ultimate Spider-Man 5', n: 5, isbn: '9783741600102', d: '2027-01', v: 'Panini', p: 'marvel', s: 'ult-spider' },
    { t: 'Geiger 3', n: 3, isbn: '9783986660103', d: '2027-03', v: 'Cross Cult', p: 'ghost', s: 'geiger' },
    { t: 'Ein Indie-Comic', n: 0, isbn: '9783958390104', d: '2027-01', v: 'Splitter', p: 'andere', s: '' }] };
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://longbox.test/index.html'); await p.waitForTimeout(700);
  const txt = () => p.locator('main').innerText();
  await p.click('[data-a="tab"][data-v="ent"]'); await p.waitForTimeout(200);
  t((await txt()).includes('Die Klassiker'), 'Klassiker in Entdecken');
  t((await txt()).includes('Leseordnungen'), 'Leseordnungen in Entdecken');
  await p.click('[data-a="ev"][data-v="neu"]'); await p.waitForTimeout(500);
  let s = await txt();
  t(s.includes('Absolute Batman · Band 9') && s.includes('Geiger · Band 3') && s.includes('Ein Indie-Comic'), 'Neuerscheinungen gelistet');
  t(s.includes('Februar 2027') && s.includes('Januar 2027'), 'nach Monat gruppiert');
  t(s.indexOf('Januar 2027') < s.indexOf('Februar 2027'), 'Reihenfolge nach Termin');
  t(s.includes('Absolute Batman · Band 8'), 'Termine aus dem Katalog (RL) dabei');
  await p.click('[data-a="nf"][data-v="ghost"]'); await p.waitForTimeout(150); s = await txt();
  t(s.includes('Geiger') && !s.includes('Absolute Batman'), 'Filter Ghost Machine');
  await p.click('[data-a="nf"][data-v="dc"]'); await p.waitForTimeout(150); s = await txt();
  t(s.includes('Absolute Batman') && !s.includes('Ultimate Spider-Man'), 'Filter DC');
  await p.locator('.fl', { hasText: 'Absolute Batman · Band 9' }).locator('[data-a="nw"]').click(); await p.waitForTimeout(150);
  t(await p.evaluate(() => S.w.some(w => w.s === 'abs-batman' && w.n === 9 && /ISBN 9783741600101/.test(w.note))), 'Merken landet auf der Wunschliste');
  t((await p.locator('.fl', { hasText: 'Absolute Batman · Band 9' }).innerText()).includes('Gemerkt'), 'als gemerkt angezeigt');
  await p.click('[data-a="ev"][data-v=""]'); await p.waitForTimeout(150);
  await p.click('[data-a="lo"]'); await p.waitForTimeout(150);
  t((await txt()).includes('DC Absolute Universe') && (await txt()).includes('Energon Universe'), 'Liste der Leseordnungen');
  await p.click('[data-a="loe"][data-v="civilwar"]'); await p.waitForTimeout(150);
  t((await txt()).includes('0 von 5 gelesen'), 'Leseordnung Civil War');
  await p.click('[data-a="lock"][data-v="civilwar|1"]'); await p.waitForTimeout(100);
  t((await txt()).includes('1 von 5 gelesen') && await p.evaluate(() => S.set.lo.civilwar.includes(1)), 'abhaken');
  await p.click('[data-a="lock"][data-v="civilwar|1"]'); await p.waitForTimeout(100);
  t((await txt()).includes('0 von 5 gelesen'), 'Haken wieder weg');
  await p.evaluate(() => { S.c.x1 = { id: 'x1', s: 'civil-war', n: 1, st: 'd', lang: 'de', added: Date.now() }; render(); });
  t((await txt()).includes('1 von 5 gelesen'), 'gelesener Comic aus der Sammlung zählt automatisch');
  await p.click('[data-a="back"]'); await p.click('[data-a="back"]'); await p.waitForTimeout(100);
  await p.click('[data-a="kla"]'); await p.waitForTimeout(150);
  s = await txt(); t(s.includes('Die Klassiker') && s.includes('Wolverine (Claremont/Miller)') && s.includes('Planet Hulk'), 'Klassiker-Seite mit Wolverine und Planet Hulk');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 700 });
    for (const v of [() => { U.st = []; U.tab = 'ent'; U.ev = 'neu'; render(); }, () => { U.st = [{ k: 'loe', id: 'krakoa' }]; render(); }, () => { U.st = [{ k: 'kla' }]; render(); }]) {
      await p.evaluate(v); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); t(over <= 0, 'kein Querscrollen bei ' + w + ' px (' + over + ')'); } }
  t(!errs.length, 'JS-Fehler: ' + errs.join(' | '));
  console.log(`${ok} ok, ${bad} Fehler`); await b.close();
})();
