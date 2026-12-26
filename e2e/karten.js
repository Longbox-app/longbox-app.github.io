// Karten: Scannen (Kamera und Galerie, echte Texterkennung auf gezeichneten Karten), Suche, Sammlung, Bearbeiten.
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
CARDS.pkmSets = { base1: { id: 'base1', name: 'Basis-Set', releaseDate: '1999-01-09' }, 'sv03.5': { id: 'sv03.5', name: '151', releaseDate: '2023-09-22' } };
// Karten zeichnen (Text wie auf echten Karten, damit die Texterkennung arbeiten muss)
const DRAW = `(g) => {
  const c = document.createElement('canvas'); c.width = 630; c.height = 880; const x = c.getContext('2d');
  const F = { pkm: '#f2cf3c', mtg: '#4a3426', ygo: '#b3793a' }[g];
  x.fillStyle = F; x.fillRect(0, 0, 630, 880); x.fillStyle = '#fbf8ef'; x.fillRect(28, 28, 574, 824);
  x.fillStyle = '#7aa0c8'; x.fillRect(48, 110, 534, 380);
  x.fillStyle = '#111'; const T = (s, px, X, Y, b) => { x.font = (b ? 'bold ' : '') + px + 'px Arial, sans-serif'; x.fillText(s, X, Y); };
  if (g === 'pkm') { T('Basis', 18, 50, 62); T('Glurak', 40, 120, 80, 1); T('120 KP', 30, 450, 80, 1); T('Feuerwirbel', 26, 70, 560, 1); T('100', 26, 520, 560, 1); T('Lege 2 Energiekarten ab.', 20, 70, 600); T('Schwäche     Resistenz     Rückzugskosten', 18, 60, 760); T('Illus. Mitsuhiro Arita', 15, 60, 820); T('4/102', 18, 520, 820, 1); }
  if (g === 'mtg') { T('Shivan-Drache', 38, 50, 82, 1); T('Kreatur — Drache', 26, 50, 535, 1); T('Fliegend', 22, 60, 590); T('Feuerodem: +1/+0 bis zum Ende des Zuges.', 20, 60, 630); T('5/5', 30, 520, 800, 1); T('155/249 R', 16, 50, 805); T('M10 • DE  Illus. Donato Giancola', 16, 50, 830); }
  if (g === 'ygo') { T('Dunkler Magier', 40, 50, 82, 1); T('1. Auflage', 16, 50, 515); T('LOB-DE005', 18, 470, 515, 1); T('[Hexer/Normal]', 22, 50, 560, 1); T('Der ultimative Magier in Bezug auf Angriff und Verteidigung.', 17, 50, 600); T('ANG/2500  VER/2100', 22, 330, 800, 1); }
  return c;
}`;
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]|Estimating resolution|Image too small|Line cannot be recognized|Empty page/i.test(m.text())) errs.push(m.text()); });
  // Kamera-Attrappe: zeigt window.__card (gezeichnete Karte) mittig im Querformat
  await p.addInitScript(fn => {
    const draw = eval(fn);
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
      setInterval(() => { x.fillStyle = '#6b5b4b'; x.fillRect(0, 0, 1920, 1080); if (window.__card) { const k = draw(window.__card); x.drawImage(k, (1920 - 720) / 2, 40, 720, 1006); } }, 100);
      return c.captureStream(10);
    };
  }, DRAW);
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const openLast = async () => { await p.evaluate(() => { U.st = [{ k: 'kc', id: U.kdone[U.kdone.length - 1] }]; render(); }); await p.waitForTimeout(150); };
  const txt = () => p.locator('main').innerText();
  const until = (fn, ms = 60000) => p.waitForFunction(fn, null, { timeout: ms }).catch(() => {});
  await p.goto(URL); await p.waitForTimeout(500);

  // Reiter
  t(await p.locator('nav.bot button').count() === 5, 'fünf Reiter unten');
  t((await p.locator('nav.bot button').last().innerText()).includes('Karten'), 'Karten ist der letzte Reiter');
  t(await p.locator('nav.bot button').first().evaluate(n => n.classList.contains('on')), 'Start bleibt Sammlung (Comics)');
  await tap('[data-a="tab"][data-v="kart"]');
  t((await txt()).includes('Deine Karten') && (await txt()).includes('Erste Karte scannen'), 'leerer Zustand Karten');

  // 1) Pokémon mit der Kamera: Name und 4/102 gelesen, genau ein Treffer → Formular
  await tap('header [data-a="scan"]');
  t((await txt()).includes('Karte scannen'), 'Scan-Knopf oben öffnet im Karten-Reiter den Kartenscan');
  await p.waitForTimeout(600);
  const camOk = () => p.evaluate(() => { const v = document.querySelector('#kcv'); return !!(v && v.isConnected && v.srcObject && v.srcObject.active && v.videoWidth > 0 && !v.paused); });
  t(await camOk(), 'Kamerabild läuft');
  await tap('[data-a="kg"][data-v="mtg"]'); await p.waitForTimeout(300);
  t(await camOk(), 'nach Wechsel auf Magic läuft das Kamerabild weiter (nicht schwarz)');
  await tap('[data-a="kg"][data-v="pkm"]'); await p.evaluate(() => render()); await p.waitForTimeout(300);
  t(await camOk(), 'nach Wechsel auf Pokémon und Neuzeichnen läuft das Kamerabild weiter');
  await tap('[data-a="kg"][data-v=""]');
  // Automatisch: Karte hinlegen, wird erkannt und gleich hinzugefügt (Anzeige im Kamerabild)
  await p.evaluate(() => { window.__card = 'pkm'; });
  await until(() => Object.values(S.k).some(k => k.n === 'Glurak'), 90000);
  await p.waitForTimeout(300);
  let s = await p.locator('#kvo').innerText();
  t(/Erkannt und hinzugefügt/.test(s) && s.includes('Glurak') && s.includes('Basis-Set'), 'Pokémon automatisch erkannt und hinzugefügt: ' + s);
  t(await p.evaluate(() => { const k = Object.values(S.k).find(k => k.n === 'Glurak'); return k && k.mp === 320 && k.set === 'Basis-Set'; }), 'Marktwert und Set gespeichert');
  t(!!(await p.locator('.kdb').count()), 'Leiste "hinzugefügt"');
  // × = falsch: raus und neu scannen
  await tap('#kvo [data-a="kvx"]');
  t(await p.evaluate(() => !Object.values(S.k).length), '× nimmt die Karte wieder raus');
  await until(() => Object.values(S.k).some(k => k.n === 'Glurak'), 90000);
  t(await p.evaluate(() => Object.values(S.k).length === 1 && kQty(Object.values(S.k)[0]) === 1), 'neu gescannt, einmal drin');
  await tap('#kvo [data-a="kvok"]');
  t(await p.locator('#kvo .kvb').count() === 0, 'Haken: Anzeige weg');
  await p.evaluate(() => { const k = Object.values(S.k)[0]; k.cond = 'EX'; save(); U.kdone = [k.id]; });
  await openLast();
  s = await txt();
  t(s.includes('Glurak') && s.includes('Excellent') && s.includes('Nr. 4'), 'Karte gespeichert und angezeigt');
  await p.evaluate(() => { window.__card = null; });

  // 2) Magic aus der Galerie: Set-Code und Nummer → direkt die deutsche Karte
  await tap('[data-a="tab"][data-v="kart"]'); await tap('[data-a="kscan"]');
  const png = async g => Buffer.from(await p.evaluate(([fn, g]) => eval(fn)(g).toDataURL('image/png').split(',')[1], [DRAW, g]), 'base64');
  await p.setInputFiles('#kfile', { name: 'karte.png', mimeType: 'image/png', buffer: await png('mtg') });
  await until(() => cur() && cur().k === 'kform', 90000);
  s = await txt();
  t(s.includes('Shivan-Drache') && s.includes('Magic 2010') && s.includes('2009'), 'Magic erkannt: Shivan-Drache, Magic 2010, 2009');
  t(await p.locator('[data-k="lang"]').inputValue() === 'de', 'Sprache Deutsch aus "M10 • DE"');
  await p.selectOption('[data-k="ver"]', 'Foil'); await p.fill('[data-k="qty"]', '2');
  await tap('.sbar [data-a="ksave"]'); await openLast();
  t((await txt()).includes('Shivan-Drache') && (await txt()).includes('Foil'), 'Magic gespeichert (Foil)');

  // 3) Yu-Gi-Oh! aus der Galerie: Set-Code LOB-DE005, deutscher Name, 1. Auflage
  await tap('[data-a="tab"][data-v="kart"]'); await tap('[data-a="kscan"]');
  await p.setInputFiles('#kfile', { name: 'karte.png', mimeType: 'image/png', buffer: await png('ygo') });
  await until(() => cur() && cur().k === 'kform', 90000);
  s = await txt();
  t(s.includes('Dunkler Magier') && s.includes('Legend of Blue Eyes White Dragon') && s.includes('2002'), 'Yu-Gi-Oh! erkannt: Dunkler Magier, LOB, 2002');
  t(await p.locator('[data-k="first"]').isChecked(), '1. Auflage gelesen');
  t(await p.locator('[data-k="ver"]').inputValue() === 'Ultra Rare', 'Seltenheit als Version');
  await tap('.sbar [data-a="ksave"]');
  t(await p.evaluate(() => Object.values(S.k).some(k => k.g === 'ygo' && /^data:image/.test(k.img) && k.sc === 'LOB-DE005')), 'Yu-Gi-Oh!-Bild klein gespeichert, Code LOB-DE005');

  // 4) Namen eintippen ohne Nummer: Liste, zweite Version wählen
  await tap('[data-a="tab"][data-v="kart"]'); await tap('[data-a="ksearch"]');
  await p.fill('#krn', 'Glurak'); await tap('[data-a="krg"][data-v="pkm"]'); await tap('[data-a="kre"]');
  await until(() => U.kr && !U.kr.busy);
  t(await p.locator('[data-a="kpick"]').count() === 2, 'Suche zeigt beide Glurak-Karten');
  t((await p.locator('[data-a="kpick"]').first().innerText()).includes('151'), 'neueste zuerst');
  await tap('[data-a="kpick"]'); await tap('.sbar [data-a="ksave"]');
  t(await p.evaluate(() => cur().k === 'kres' && document.activeElement && document.activeElement.id === 'krn' && $('#krn').value === ''), 'nach dem Speichern leere Suche für die nächste Karte');
  await openLast();
  t((await txt()).includes('Glurak-ex'), 'Glurak-ex gespeichert');

  // 5) Gleiche Karte noch einmal → Anzahl statt doppelt
  await tap('[data-a="tab"][data-v="kart"]'); await tap('[data-a="ksearch"]');
  await p.fill('#krn', 'Glurak'); await p.fill('#krnr', '4/102'); await tap('[data-a="krg"][data-v="pkm"]'); await tap('[data-a="kre"]');
  await until(() => U.kr && !U.kr.busy);
  await tap('[data-a="kpick"]'); await p.selectOption('[data-k="cond"]', 'EX'); await tap('.sbar [data-a="ksave"]'); await openLast();
  t(await p.evaluate(() => Object.values(S.k).filter(k => k.ref === 'base1-4').length === 1 && Object.values(S.k).find(k => k.ref === 'base1-4').qty === 2), 'zweites Glurak erhöht die Anzahl ' + JSON.stringify(await p.evaluate(() => Object.values(S.k).filter(k => k.ref === 'base1-4').map(({img, vars, ...k}) => k))));
  await tap('[data-a="kqty"][data-v="1"]');
  t((await txt()).includes('zusammen 960,00 €'), 'Anzahl +1 und Gesamtwert');

  // 6) Sammlung: Kategorien, Chips, Suche, Sortierung
  await tap('[data-a="tab"][data-v="kart"]');
  s = await txt();
  t(/7 Karten · Wert ca\. 978,00 €/.test(s.replace(/ /g, ' ')), 'Zähler und Gesamtwert: ' + s.slice(0, 80));
  t(s.includes('Basis-Set') && s.includes('Magic 2010') && s.includes('Legend of Blue Eyes White Dragon') && s.includes('151'), 'nach Spiel und Set gruppiert');
  await tap('[data-a="kg2"][data-v="mtg"]');
  t(await p.locator('#kl .kt').count() === 1, 'Filter Magic');
  await tap('[data-a="kg2"][data-v=""]');
  await p.fill('#kq', 'magier'); await p.waitForTimeout(100);
  t(await p.locator('#kl .kt').count() === 1, 'Suche');
  await p.fill('#kq', ''); await p.dispatchEvent('#kq', 'input');
  await tap('[data-a="ks"][data-v="val"]');
  t((await p.locator('#kl .kt').first().innerText()).includes('Glurak'), 'nach Wert sortiert');

  // 7) Bearbeiten, Löschen, Rückgängig
  await tap('#kl .kt'); await tap('[data-a="kedit"]'); await p.fill('[data-k="grd"]', 'PSA 9'); await tap('.sbar [data-a="ksave"]');
  t((await txt()).includes('PSA 9'), 'Bewertung gespeichert');
  await tap('[data-a="kedit"]'); await tap('[data-a="kdel"]');
  const n0 = await p.evaluate(() => Object.keys(S.k).length); await tap('[data-a="undo"]');
  t(await p.evaluate(() => Object.keys(S.k).length) === n0 + 1, 'Löschen rückgängig');

  // 8) Nicht gefunden, offline
  await tap('[data-a="tab"][data-v="kart"]'); await tap('[data-a="ksearch"]'); await p.fill('#krn', 'Xyzzy'); await tap('[data-a="kre"]'); await until(() => U.kr && !U.kr.busy);
  t((await txt()).includes('Keine Karte gefunden'), 'nicht gefunden: Hinweis');
  // Abgleich: Karten sind eigene Einträge k/<id>
  t(await p.evaluate(() => Object.keys(keysOf()).filter(k => k.startsWith('k/')).length === Object.keys(S.k).length), 'Karten werden abgeglichen (k/)');

  // 9) 320 px: nichts ragt heraus, Leiste passt
  await p.setViewportSize({ width: 320, height: 640 });
  for (const v of ['kart', 'samm', 'film']) { await tap(`[data-a="tab"][data-v="${v}"]`); t(await p.evaluate(() => document.documentElement.scrollWidth <= 320), 'kein Querscrollen 320 px: ' + v); }
  t(await p.evaluate(() => [...document.querySelectorAll('nav.bot span')].every(s => s.scrollWidth <= s.parentElement.clientWidth + 1)), 'Reiter-Namen passen bei 320 px');
  await p.setViewportSize({ width: 390, height: 844 });
  // alle Knöpfe im Karten-Reiter einmal
  await tap('[data-a="tab"][data-v="kart"]');
  for (const a of ['ks', 'kg2']) for (const b of await p.locator(`[data-a="${a}"]`).all()) { await b.click(); await p.waitForTimeout(60); }

  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
