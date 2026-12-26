// Video-Scan: viele Karten nacheinander (Kamera-Attrappe und Video aus der Galerie, echte Texterkennung). node e2e/kvid.js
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
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, { mock: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(fn => {
    const draw = eval(fn);
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
      setInterval(() => { x.fillStyle = window.__bg || '#6b5b4b'; x.fillRect(0, 0, 1920, 1080); if (window.__hand) { x.fillStyle = '#d9a37f'; x.beginPath(); x.ellipse(960, 700, 420, 260, .4, 0, 7); x.fill(); } if (window.__card) { const k = draw(window.__card); x.drawImage(k, (1920 - 720) / 2, 40, 720, 1006); } }, 100);
      return c.captureStream(10);
    };
  }, DRAW);
  const txt = () => p.locator('main').innerText();
  const until = (fn, ms = 90000) => p.waitForFunction(fn, null, { timeout: ms }).catch(() => {});
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { U.tab = 'kart'; render(); H.kscan(); }); await p.waitForTimeout(400);
  t(await p.locator('button[data-a="kvid"]').count() === 1, 'Knopf "Viele Karten am Stück" im Scan');
  await p.locator('button[data-a="kvid"]').click(); await p.waitForTimeout(1500);
  t(/Viele Karten am Stück/.test(await txt()) && await p.locator('#kcv').count() === 1, 'Video-Ansicht mit Kamera');
  t(/Bereit/.test(await p.locator('#kst').innerText()), 'bereit');
  const put = async (c, ms) => { await p.evaluate(c => { window.__card = c; }, c); await p.waitForTimeout(ms); };
  // Keine Karte: Licht ändert sich, Hand im Bild → nichts aufnehmen
  await p.evaluate(() => { window.__bg = '#8d7b69'; }); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__hand = 1; }); await p.waitForTimeout(1500); await p.evaluate(() => { window.__hand = 0; window.__bg = ''; }); await p.waitForTimeout(1500);
  t(await p.evaluate(() => KV.items.length) === 0, 'ohne Karte nichts gescannt: ' + await p.evaluate(() => KV.items.length));
  await put('mtg', 2000);
  t(await p.evaluate(() => KV.items.length) === 1, 'erste Karte aufgenommen');
  await until(() => KV.items[0].st === 'ok', 30000);
  const ov = await p.locator('#kvo').innerText();
  t(/Erkannt/.test(ov) && /Shivan-Drache/.test(ov) && /Magic/.test(ov) && await p.locator('#kvo .kvb.ok').count() === 1, 'grüne Anzeige mit Name und Spiel: ' + ov);
  // × = ganz raus und neu scannen (Karte liegt noch: wird wieder aufgenommen)
  await p.locator('#kvo [data-a="kvx"]').click(); await p.waitForTimeout(150);
  t(await p.evaluate(() => KV.items.length) === 0, '× entfernt die Karte ganz');
  await p.waitForTimeout(2000);
  t(await p.evaluate(() => KV.items.length) === 1, 'neu gescannt');
  await until(() => KV.items[0].st === 'ok', 30000);
  // Haken = stimmt, Anzeige weg
  await p.locator('#kvo [data-a="kvok"]').click(); await p.waitForTimeout(150);
  t(await p.locator('#kvo .kvb').count() === 0 && await p.evaluate(() => KV.items[0].on), 'Haken bestätigt, Anzeige weg');
  await put('mtg', 1500); t(await p.evaluate(() => KV.items.length) === 1, 'liegen lassen zählt nicht doppelt');
  await put(null, 1500); await put('ygo', 2000); await put(null, 1500); await put('mtg', 2000); await put(null, 1200);
  t(await p.evaluate(() => KV.items.length) === 3, 'drei Karten (zweites Exemplar zählt): ' + await p.evaluate(() => KV.items.length));
  await until(() => KV.items.every(x => x.st === 'ok' || x.st === 'nf'));
  const names = await p.evaluate(() => KV.items.map(x => x.st === 'ok' ? x.res[x.pick].n : '-'));
  t(names.join('|') === 'Shivan-Drache|Dunkler Magier|Shivan-Drache', 'erkannt: ' + names.join('|'));
  let s = await txt();
  t(/3 Karten aufgenommen/.test(s) && /3 Karten hinzufügen/.test(s), 'Liste und Knopf');
  // Eine weglassen, dann hinzufügen
  await p.locator('#kvl button[data-a="kvx"]').nth(1).click(); await p.waitForTimeout(150);
  t(/2 Karten hinzufügen/.test(await txt()), 'mit × weglassen');
  await p.locator('button[data-a="kvadd"]').click(); await p.waitForTimeout(800);
  const K = await p.evaluate(() => Object.values(S.k).map(k => k.n + ':' + kQty(k)));
  t(K.length === 1 && K[0] === 'Shivan-Drache:2', 'hinzugefügt: Shivan-Drache zweimal ' + K.join(','));
  t(await p.evaluate(() => KV.items.length) === 1, 'weggelassene bleibt in der Liste');
  // Video aus der Galerie: Frames zeichnen, mit ffmpeg zu WebM
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv'));
  const seq = [null, null, 'pkm', 'pkm', 'pkm', null, null, 'ygo', 'ygo', 'ygo', null, null]; // je 0,5 s
  for (let i = 0; i < seq.length; i++) {
    const b64 = await p.evaluate(([fn, g]) => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d'); x.fillStyle = '#6b5b4b'; x.fillRect(0, 0, 960, 540); if (g) x.drawImage(eval(fn)(g), (960 - 360) / 2, 20, 360, 503); return c.toDataURL('image/png').split(',')[1]; }, [DRAW, seq[i]]);
    fs.writeFileSync(path.join(dir, 'f' + String(i).padStart(3, '0') + '.png'), Buffer.from(b64, 'base64'));
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '2', '-i', path.join(dir, 'f%03d.png'), '-r', '10', '-c:v', 'libvpx', '-b:v', '3M', '-pix_fmt', 'yuv420p', path.join(dir, 'v.webm')]);
  await p.setInputFiles('#kvfile', { name: 'karten.webm', mimeType: 'video/webm', buffer: fs.readFileSync(path.join(dir, 'v.webm')) });
  await until(() => /im Video gefunden|keine Karte gefunden|nicht öffnen/.test(document.querySelector('#kst').textContent), 60000);
  t(/2 Karten im Video gefunden/.test(await p.locator('#kst').innerText()), 'Video: ' + await p.locator('#kst').innerText());
  await until(() => KV.items.every(x => x.st === 'ok' || x.st === 'nf'));
  const n2 = await p.evaluate(() => KV.items.filter(x => x.on).map(x => x.st === 'ok' ? x.res[x.pick].n : '-'));
  t(n2.join('|') === 'Glurak|Dunkler Magier', 'Video erkannt: ' + n2.join('|') + ' ' + JSON.stringify(await p.evaluate(() => KV.items.map(x => x.q && [x.q.name, x.q.alt, x.q.nr]))));
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150); t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
