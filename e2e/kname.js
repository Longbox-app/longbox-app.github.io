// Karte per Name hinzufügen, danach gleich nächster Name oben. node e2e/kname.js
// Scryfall, YGOPRODeck und TCGdex nachgebaut (srv.js). node e2e/karten.js
const { chromium } = require('playwright');
const { serve, CARDS, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
CARDS.mtg.push(
  { id: '0b1d8c3e-0000-4000-8000-000000000155', lang: 'de', set: 'm10', collector_number: '155', name: 'Shivan Dragon', printed_name: 'Shivan-Drache', set_name: 'Magic 2010', released_at: '2009-07-17', rarity: 'rare', finishes: ['nonfoil', 'foil'], prices: { eur: '1.20', eur_foil: '6.00' }, type_line: 'Creature — Dragon', printed_type_line: 'Kreatur — Drache', image_uris: { normal: 'https://cards.scryfall.io/normal/front/sd.jpg' }, scryfall_uri: 'https://scryfall.com/card/m10/155/de' },
  { id: '0b1d8c3e-0000-4000-8000-000000000156', lang: 'en', set: 'm10', collector_number: '155', name: 'Shivan Dragon', set_name: 'Magic 2010', released_at: '2009-07-17', rarity: 'rare', finishes: ['nonfoil', 'foil'], prices: { eur: '0.90' }, type_line: 'Creature — Dragon', image_uris: { normal: 'https://cards.scryfall.io/normal/front/sd-en.jpg' } },
  { id: '0b1d8c3e-0000-4000-8000-000000000157', lang: 'de', set: 'lea', collector_number: '174', name: 'Shivan Dragon', printed_name: 'Shivan-Drache', set_name: 'Limited Edition Alpha', released_at: '1993-08-05', rarity: 'rare', finishes: ['nonfoil'], prices: { eur: '900.00' }, type_line: 'Creature — Dragon', image_uris: { normal: 'https://cards.scryfall.io/normal/front/sd-a.jpg' } });
CARDS.ygo.push({ id: 46986414, name: 'Dark Magician', de: 'Dunkler Magier', type: 'Normal Monster', race: 'Spellcaster', card_sets: [{ set_name: 'Legend of Blue Eyes White Dragon', set_code: 'LOB-EN005', set_rarity: 'Ultra Rare' }, { set_name: 'Starter Deck: Yugi', set_code: 'SDY-006', set_rarity: 'Ultra Rare' }], card_images: [{ image_url_small: 'https://images.ygoprodeck.com/images/cards_small/46986414.jpg' }], card_prices: [{ cardmarket_price: '1.50' }] });
CARDS.ygoSets.push({ set_name: 'Legend of Blue Eyes White Dragon', set_code: 'LOB', tcg_date: '2002-03-08' }, { set_name: 'Starter Deck: Yugi', set_code: 'SDY', tcg_date: '2002-03-29' });
CARDS.pkm.push(
  { lang: 'de', id: 'base1-4', localId: '4', name: 'Glurak', image: 'https://assets.tcgdex.net/de/base/base1/4', category: 'Pokemon', hp: 120, rarity: 'Selten', set: { id: 'base1', name: 'Basis-Set', cardCount: { official: 102, total: 102 } }, variants: { normal: false, reverse: false, holo: true, firstEdition: true }, pricing: { cardmarket: { avg: 290, trend: 320 } } },
  { lang: 'de', id: 'sv03.5-006', localId: '006', name: 'Glurak-ex', image: 'https://assets.tcgdex.net/de/sv/sv03.5/006', category: 'Pokemon', hp: 330, rarity: 'Doppelselten', set: { id: 'sv03.5', name: '151', cardCount: { official: 165, total: 207 } }, variants: { normal: false, reverse: false, holo: true }, pricing: { cardmarket: { trend: 4.5 } } });
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { U.tab = 'kart'; render(); H.ksearch(); }); await p.waitForTimeout(300);
  await p.fill('#krn', 'Glurak'); await p.press('#krn', 'Enter'); await p.waitForFunction(() => U.kr && !U.kr.busy && U.kr.res.length, null, { timeout: 20000 });
  await p.evaluate(() => scrollTo(0, 2000));
  await p.locator('[data-a="kquick"]').first().click(); await p.waitForTimeout(600);
  t(await p.evaluate(() => scrollY) === 0, 'oben');
  t(await p.evaluate(() => document.activeElement && document.activeElement.id === 'krn' && document.activeElement.value === ''), 'Namensfeld leer und aktiv');
  t(/Hinzugefügt: .*Nächste Karte/.test(await p.locator('main').innerText()), 'Hinweis');
  t(/1 hinzugefügt/.test(await p.locator('main').innerText()), 'Leiste 1 hinzugefügt');
  await p.keyboard.type('Dunkler Magier'); await p.keyboard.press('Enter'); await p.waitForFunction(() => U.kr && !U.kr.busy && U.kr.res.length, null, { timeout: 20000 });
  await p.locator('[data-a="kquick"]').first().click(); await p.waitForTimeout(600);
  t(await p.evaluate(() => Object.keys(S.k).length) === 2 && /2 hinzugefügt/.test(await p.locator('main').innerText()), 'zweite Karte direkt');
  t(await p.evaluate(() => document.activeElement.id === 'krn'), 'wieder Fokus');
  t(!errs.length, 'keine JS-Fehler ' + errs.join('|'));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
