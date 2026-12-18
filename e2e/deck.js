// Magic: Decks bauen, Kombos, Budget, Farben, im Hinzufügen bleiben. node e2e/deck.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const C = (name, ci, type, cmc, eur, rank, extra = {}) => Object.assign({ object: 'card', id: 'id-' + name.toLowerCase().replace(/[^a-z]/g, ''), name, color_identity: ci.split('').filter(Boolean), colors: ci.split('').filter(Boolean), type_line: type, cmc, edhrec_rank: rank, legalities: { commander: 'legal' }, prices: { eur: eur == null ? null : String(eur) }, image_uris: { small: 'https://cards.scryfall.io/s/' + name.replace(/\W/g, '') + '.jpg' } }, extra);
const DB = [
  C('Krenko, Mob Boss', 'R', 'Legendary Creature — Goblin Warrior', 4, 2.5, 300),
  C('Lightning Bolt', 'R', 'Instant', 1, 1.2, 50), C('Goblin Guide', 'R', 'Creature — Goblin Scout', 1, 3, 900),
  C('Sol Ring', '', 'Artifact', 1, 1.5, 1), C('Skirk Prospector', 'R', 'Creature — Goblin', 1, 0.3, 2000),
  C('Goblin Bombardment', 'R', 'Enchantment', 2, 15, 400), C('Impact Tremors', 'R', 'Enchantment', 2, 2, 600),
  C('Mountain', 'R', 'Basic Land — Mountain', 0, 0.1, 99999), C('Llanowar Elves', 'G', 'Creature — Elf Druid', 1, 0.5, 80),
  C('Purphoros, God of the Forge', 'R', 'Legendary Enchantment Creature — God', 4, 8, 700), C('Rogue\'s Passage', '', 'Land', 0, 0.5, 100),
  ...Array.from({ length: 80 }, (_, i) => C('Red Card ' + (i + 1), 'R', i % 2 ? 'Creature — Goblin' : 'Sorcery', (i % 5) + 1, 0.4 + (i % 7), 1000 + i))
];
const byName = n => DB.find(c => c.name.toLowerCase() === String(n).toLowerCase());
const byId = id => DB.find(c => c.id === id);
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  let spell = 0, edh = 0;
  await ctx.route('https://api.scryfall.com/cards/collection', async r => { const b = JSON.parse(r.request().postData()); const data = b.identifiers.map(x => x.id ? byId(x.id) : byName(x.name)).filter(Boolean); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data }) }); });
  await ctx.route(/api\.scryfall\.com\/cards\/search\?order=edhrec/, r => { const q = decodeURIComponent(new globalThis.URL(r.request().url()).searchParams.get('q')); const data = /is:commander/.test(q) ? [byName('Purphoros, God of the Forge')] : DB.filter(c => !/Land/.test(c.type_line) && c.color_identity.every(x => 'R'.includes(x))); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data, has_more: false }) }); });
  await ctx.route('https://json.edhrec.com/**', r => { edh++; const L = ['Impact Tremors', 'Goblin Bombardment', 'Skirk Prospector', 'Sol Ring', 'Lightning Bolt', ...DB.slice(11, 50).map(c => c.name)]; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ container: { json_dict: { cardlists: [{ header: 'High Synergy', cardviews: L.map((n, i) => ({ name: n, synergy: 0.5 - i / 100, inclusion: 1000 - i, potential_decks: 2000 })) }] } } }) }); });
  await ctx.route('https://backend.commanderspellbook.com/**', r => { spell++; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ results: { included: [{ id: '1-2', uses: [{ card: { name: 'Krenko, Mob Boss' } }, { card: { name: 'Skirk Prospector' } }], produces: [{ feature: { name: 'Infinite colorless mana' } }], description: '' }], almostIncluded: [{ id: '3-4', uses: [{ card: { name: 'Krenko, Mob Boss' } }, { card: { name: 'Goblin Bombardment' } }], produces: [{ feature: { name: 'Infinite damage' } }] }] } }) }); });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(200); };
  await p.goto(URL); await p.waitForTimeout(700);
  await p.evaluate(names => { for (const [n, de, q] of names) { const id = uid(); S.k[id] = { id, g: 'mtg', ref: 'id-' + n.toLowerCase().replace(/[^a-z]/g, ''), n: de, en: n, qty: q, lang: 'de', cond: 'NM', ver: 'Normal', added: Date.now() }; } save(); U.tab = 'kart'; U.st = []; render(); },
    [['Krenko, Mob Boss', 'Krenko, Mob-Boss', 1], ['Lightning Bolt', 'Blitzschlag', 4], ['Goblin Guide', 'Goblin-Führer', 2], ['Sol Ring', 'Sol-Ring', 1], ['Skirk Prospector', 'Skirk-Schürfer', 1], ['Mountain', 'Gebirge', 10], ['Llanowar Elves', 'Elfen von Llanowar', 1], ['Rogue\'s Passage', 'Schurkenpfad', 1]]);
  t(await p.locator('[data-a="mdeck"]').count() === 1, 'Karten-Reiter: Knopf Decks bauen');
  await tap('[data-a="mdeck"]');
  await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 15000 });
  let s = await p.evaluate(() => document.body.innerText);
  t(/Vorschläge/.test(s) && /Krenko, Mob-Boss/.test(s), 'Commander-Vorschlag mit eigenem Kommandeur (deutscher Name)');
  const d0 = await p.evaluate(() => U.md.decks[0]);
  t(d0.cmd.n === 'Krenko, Mob Boss' && !d0.cmdBuy, 'eigene legendäre Kreatur zuerst');
  t(d0.deck.some(x => x.m.n === 'Lightning Bolt') && !d0.deck.some(x => x.m.n === 'Llanowar Elves'), 'nur Karten in der Farbidentität');
  t(d0.cost <= 50 && d0.buy.length > 0, 'Kaufen im Budget 50 €: ' + d0.cost);
  t(d0.buy[0].m.n === 'Impact Tremors' || d0.buy.some(x => x.m.n === 'Impact Tremors'), 'EDHREC-Empfehlung wird gekauft');
  t(d0.lands.some(x => x.m.n === "Rogue's Passage") && d0.basics[0][0] === 'R', 'eigene Länder plus Gebirge');
  t(d0.deck.length + d0.buy.length + d0.lands.length + d0.basics.reduce((a, b) => a + b[1], 0) + 1 + d0.need === 100, '100 Karten (mit Kommandeur)');
  t(edh >= 1 && spell === 1, 'EDHREC und Commander Spellbook gefragt');
  t(/Hast du schon komplett/.test(s) && /Unendlich farbloses Mana/.test(s), 'Kombo komplett, übersetzt');
  t(/Dir fehlt nur eine Karte/.test(s) && /fehlt: Goblin Bombardment/.test(s), 'Kombo mit einer fehlenden Karte');
  // Budget 0: nichts kaufen
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/deck1.png', fullPage: true });
  await tap('[data-a="mdb"][data-v="0"]'); await p.waitForFunction(() => U.md && !U.md.busy && U.md.decks, null, { timeout: 15000 });
  t(await p.evaluate(() => U.md.decks.every(d => !d.buy.length && (!d.cmdBuy))), 'Nur meine Karten: nichts zu kaufen');
  t(await p.evaluate(() => S.set.mtg.bud === 0), 'Budget gespeichert');
  // Farben: Rot, 60 Karten
  await tap('[data-a="mdb"][data-v="20"]'); await tap('[data-a="mdc"][data-v="R"]'); await tap('[data-a="mdf"][data-v="60"]');
  await p.waitForFunction(() => U.md && !U.md.busy && U.md.decks, null, { timeout: 15000 });
  const d1 = await p.evaluate(() => U.md.decks[0]);
  t(d1.fmt === '60' && d1.ci === 'R' && d1.deck.find(x => x.m.n === 'Lightning Bolt').q === 4, '60 Karten Rot, 4× Blitzschlag');
  t(d1.cost <= 20 && d1.deck.reduce((a, x) => a + x.q, 0) + d1.buy.reduce((a, x) => a + x.q, 0) + d1.need === 36, '36 Zauber, Budget 20 €');
  t(/Rot (Aggro|Midrange|Rampe|Kontrolle)/.test(await p.evaluate(() => document.body.innerText)), 'Name mit Spielweise');
  await tap('[data-a="mdo"]');
  s = await p.evaluate(() => document.body.innerText);
  t(/Kaufen \(\d+\)/.test(s) && /Hast du/.test(s) && /Gebirge/.test(s), 'Deck-Seite: Kaufen, Hast du, Länder');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/deck2.png', fullPage: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await tap('[data-a="mdcopy"]');
  const clip = await p.evaluate(() => navigator.clipboard ? navigator.clipboard.readText() : U.mdtxt);
  t(/^\d+ \S/.test(clip) && !/Lightning Bolt/.test(clip), 'Einkaufsliste kopiert, ohne eigene Karten');
  await p.setViewportSize({ width: 320, height: 700 }); await p.evaluate(() => { U.st = [{ k: 'mdeck' }]; render(); }); await p.waitForTimeout(300);
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), '320 px ohne Querscrollen');
  // offline-Fehler zeigt Hinweis
  await p.evaluate(() => { localStorage.removeItem('longbox-mtgd'); MD = null; U.md = null; S.set.mtg.fmt = 'cmd'; });
  await ctx.unroute('https://api.scryfall.com/cards/collection'); await ctx.route('https://api.scryfall.com/cards/collection', r => r.abort());
  await ctx.unroute('https://backend.commanderspellbook.com/**'); await ctx.route('https://backend.commanderspellbook.com/**', r => r.abort());
  await p.evaluate(() => render()); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 15000 });
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
