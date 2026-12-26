// Preise für deutsche Karten: Preis der englischen Ausgabe (Scryfall, TCGdex), auch nachträglich. node e2e/kpreis.js
const { chromium } = require('playwright');
const { serve, CARDS, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
CARDS.mtg.push(
  { id: 'aaaaaaaa-0000-4000-8000-000000000844', lang: 'de', set: 'msc', collector_number: '844', name: 'Wasp, Janet Van Dyne', printed_name: 'Wasp, Janet Van Dyne', set_name: 'Marvel Super Heroes', released_at: '2026-06-26', rarity: 'uncommon', finishes: ['nonfoil', 'foil'], prices: { eur: null, eur_foil: null }, type_line: 'Legendary Creature' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000845', lang: 'en', set: 'msc', collector_number: '844', name: 'Wasp, Janet Van Dyne', set_name: 'Marvel Super Heroes', released_at: '2026-06-26', rarity: 'uncommon', finishes: ['nonfoil', 'foil'], prices: { eur: '0.35', eur_foil: '1.10' }, type_line: 'Legendary Creature' });
CARDS.pkm.push(
  { lang: 'de', id: 'sv01-001', localId: '001', name: 'Bisasam', category: 'Pokemon', rarity: 'Häufig', set: { id: 'sv01', name: 'Karmesin & Purpur', cardCount: { official: 198 } }, variants: { normal: true } },
  { lang: 'en', id: 'sv01-001', localId: '001', name: 'Bulbasaur', category: 'Pokemon', rarity: 'Common', set: { id: 'sv01', name: 'Scarlet & Violet', cardCount: { official: 198 } }, variants: { normal: true }, pricing: { cardmarket: { trend: 0.08, avg: 0.07 } } });
CARDS.pkmSets.sv01 = { id: 'sv01', name: 'Karmesin & Purpur', releaseDate: '2023-03-31' };
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => ({ m: (await mtgFind({ name: 'Wasp', lang: 'de' })).map(k => [k.lang, k.mp, k.mpe]), s: (await mtgFind({ sc: 'MSC', nr: '844', lang: 'de' }))[0], pk: await pkmDetail('de', 'sv01-001') }));
  t(r.m.some(x => x[0] === 'de' && x[1] === 0.35 && x[2] === 1), 'Magic deutsch: Preis der englischen Ausgabe ' + JSON.stringify(r.m));
  t(r.s.mp === 0.35 && r.s.mpf === 1.1, 'Magic per Set und Nummer');
  t(r.pk.mp === 0.08 && r.pk.mpe === 1 && r.pk.n === 'Bisasam', 'Pokémon deutsch: Preis der englischen Karte');
  // Vorhandene Karten ohne Preis: beim Öffnen des Karten-Reiters nachtragen
  await p.evaluate(() => {
    S.k.a = { id: 'a', g: 'mtg', ref: 'aaaaaaaa-0000-4000-8000-000000000844', n: 'Wasp, Janet Van Dyne', lang: 'de', sc: 'MSC', nr: '844', ver: 'Normal', qty: 1, cond: 'NM', mp: 0 };
    S.k.b = { id: 'b', g: 'pkm', ref: 'sv01-001', n: 'Bisasam', lang: 'de', sc: 'sv01', nr: '001', ver: 'Normal', qty: 1, cond: 'NM', mp: 0 };
    save(); U.tab = 'kart'; U.st = []; render();
  });
  await p.waitForFunction(() => S.k.a.mp && S.k.b.mp, null, { timeout: 15000 }).catch(() => {});
  t(await p.evaluate(() => S.k.a.mp === 0.35 && S.k.b.mp === 0.08), 'nachgetragen: ' + await p.evaluate(() => [S.k.a.mp, S.k.b.mp]));
  await p.evaluate(() => { U.st = [{ k: 'kc', id: 'a' }]; render(); });
  t(/englischen Ausgabe/.test(await p.locator('main').innerText()), 'Hinweis in der Karte');
  t(!errs.length, 'keine JS-Fehler ' + errs.join('|'));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
