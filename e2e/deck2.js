// Magic: beliebte Decks nach Preis, ohne eigene Karten. node e2e/deck2.js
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
const CMDS = Array.from({ length: 20 }, (_, i) => C('Red Commander ' + (i + 1), 'R', 'Legendary Creature — Goblin', 3, 1 + i, 100 + i));
DB.push(...CMDS);
const CHEAP = Array.from({ length: 90 }, (_, i) => C('Cheap Red ' + (i + 1), 'R', i % 2 ? 'Creature — Goblin' : 'Instant', (i % 4) + 1, 0.1, 5000 + i));
DB.push(...CHEAP);
const byName = n => DB.find(c => c.name.toLowerCase() === String(n).toLowerCase());
const byId = id => DB.find(c => c.id === id);
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  let spell = 0, edh = 0;
  await ctx.route('https://api.scryfall.com/cards/collection', async r => { const b = JSON.parse(r.request().postData()); const data = b.identifiers.map(x => x.id ? byId(x.id) : byName(x.name)).filter(Boolean); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data }) }); });
  await ctx.route(/api\.scryfall\.com\/cards\/search\?order=edhrec/, r => { const q = decodeURIComponent(new globalThis.URL(r.request().url()).searchParams.get('q')); const data = /is:commander/.test(q) ? CMDS.filter(c => !/eur<=/.test(q) || c.prices.eur <= +q.match(/eur<=([\d.]+)/)[1]) : /eur<=/.test(q) ? DB.filter(c => !/Land|Legendary/.test(c.type_line) && c.color_identity.every(x => 'R'.includes(x)) && +c.prices.eur <= +q.match(/eur<=([\d.]+)/)[1]) : DB.filter(c => !/Land/.test(c.type_line) && !/^Cheap/.test(c.name) && c.color_identity.every(x => 'R'.includes(x))); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data, has_more: false }) }); });
  await ctx.route('https://json.edhrec.com/**', r => { edh++; const L = ['Impact Tremors', 'Goblin Bombardment', 'Skirk Prospector', 'Sol Ring', 'Lightning Bolt', ...DB.slice(11, 50).map(c => c.name)]; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ container: { json_dict: { cardlists: [{ header: 'High Synergy', cardviews: L.map((n, i) => ({ name: n, synergy: 0.5 - i / 100, inclusion: 1000 - i, potential_decks: 2000 })) }] } } }) }); });
  await ctx.route('https://backend.commanderspellbook.com/**', r => { spell++; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ results: { included: [{ id: '1-2', uses: [{ card: { name: 'Krenko, Mob Boss' } }, { card: { name: 'Skirk Prospector' } }], produces: [{ feature: { name: 'Infinite colorless mana' } }], description: '' }], almostIncluded: [{ id: '3-4', uses: [{ card: { name: 'Krenko, Mob Boss' } }, { card: { name: 'Goblin Bombardment' } }], produces: [{ feature: { name: 'Infinite damage' } }] }] } }) }); });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(200); };
  await p.goto(URL); await p.waitForTimeout(700);
  await p.evaluate(() => { U.tab = 'kart'; U.st = []; render(); });
  t(/Decks finden/.test(await p.locator('[data-a="mdeck"]').innerText()), 'ohne Magic-Karten: Knopf Decks finden');
  await tap('[data-a="mdeck"]');
  t(await p.locator('[data-a="mds"]').count() === 0, 'ohne Karten kein Umschalter');
  t(/Beliebte, gute Decks nach Preis/.test(await p.evaluate(() => document.body.innerText)), 'Text Beliebte Decks');
  await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  const d1 = await p.evaluate(() => U.md.decks.map(d => [d.cmd.n, d.cost, d.total, d.deck.length]));
  t(d1.length >= 3, 'mehrere Decks: ' + JSON.stringify(d1));
  t(d1.every(d => d[1] <= 100 && d[3] === 0), 'Standard bis 100 €, keine eigenen Karten');
  t(d1.every((d, i) => !i || d1[i - 1][1] <= d[1]), 'nach Preis sortiert');
  t(/für das ganze Deck/.test(await p.evaluate(() => document.body.innerText)), 'Preis in der Liste');
  await tap('[data-a="mdp"][data-v="30"]');
  await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  const d2 = await p.evaluate(() => U.md.decks.map(d => d.cost));
  t(d2.length && d2.every(c => c <= 30), 'bis 30 €: ' + JSON.stringify(d2));
  t(await p.evaluate(() => S.set.mtg.pb === 30), 'Preis gespeichert');
  await tap('[data-a="mdp"][data-v="-1"]'); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  const n1 = await p.evaluate(() => U.md.decks.map(d => d.cmd.n).join());
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
  await tap('[data-a="mdmix"]'); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  t(n1 !== await p.evaluate(() => U.md.decks.map(d => d.cmd.n).join()), 'Andere Decks: andere Kommandeure');
  await tap('[data-a="mdo"]');
  const tx = await p.evaluate(() => document.body.innerText);
  t(/Ganzes Deck für ca\./.test(tx) && /Karten \(\d+\)/.test(tx) && !/Hast du \(/.test(tx), 'Deckseite: Gesamtpreis, Kartenliste');
  await p.evaluate(() => back()); await p.waitForTimeout(200);
  await tap('[data-a="mdp"][data-v="30"]'); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  await tap('[data-a="mdf"][data-v="60"]'); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  t(await p.evaluate(() => U.md.decks.length > 0 && U.md.decks.every(d => d.total === 60 && d.cost <= 30)), '60 Karten bis 30 € ' + await p.evaluate(() => JSON.stringify(U.md.decks.map(d => [d.total, d.cost, d.need]))));
  // mit eigenen Karten: Umschalter, beide Modi
  await p.evaluate(() => { const id = uid(); S.k[id] = { id, g: 'mtg', n: 'Blitzschlag', en: 'Lightning Bolt', qty: 1, lang: 'de', cond: 'NM', ver: 'Normal', added: Date.now() }; S.set.mtg.src = 'me'; S.set.mtg.fmt = 'cmd'; U.md = null; save(); render(); });
  await p.waitForTimeout(300);
  t(await p.locator('[data-a="mds"]').count() === 2, 'mit Karten: Umschalter');
  t(/Budget für fehlende Karten/.test(await p.evaluate(() => document.body.innerText)), 'Aus meinen Karten wie bisher');
  await tap('[data-a="mds"][data-v="all"]'); await p.waitForFunction(() => U.md && !U.md.busy, null, { timeout: 30000 });
  t(await p.evaluate(() => /Preis für das ganze Deck/.test(document.body.innerText) && U.md.decks.every(d => d.all)), 'Beliebte Decks mit Karten');
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
  t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'kein Querscrollen bei 320 px');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
