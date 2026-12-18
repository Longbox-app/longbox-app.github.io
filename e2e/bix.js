// Bilderliste vom Server (bilder.json) geht vor der Suche auf dem Gerät. node e2e/bix.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const BJ = { at: '2026-12-14', b: { 'f:mcu-iron-man': 'https://upload.wikimedia.org/im.jpg', 'abs-batman': 'https://covers.openlibrary.org/b/id/9-M.jpg', 'abs-batman#2@de': 'https://portal.dnb.de/opac/mvb/cover?isbn=9783741645303', 'rook-exodus': 'https://covers.openlibrary.org/b/id/5-M.jpg', 'nde:rook-exodus': 1, 'g:g-arkham-city': 'https://upload.wikimedia.org/ac.jpg' }, m: { 'rook-exodus': 'cv/rook.jpg' } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  await ctx.route('**/bilder.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(BJ) }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  BOOKS.__wpq = 0; BOOKS.__dnbq = 0;
  await p.goto(URL); await p.waitForTimeout(800);
  t(await p.evaluate(() => Object.keys(BIX).length === 6), 'bilder.json geladen');
  t(await p.evaluate(() => serImg('f:mcu-iron-man') === 'https://upload.wikimedia.org/im.jpg'), 'Filmplakat aus der Liste');
  t(await p.evaluate(() => serImg('abs-batman#2@de').includes('9783741645303')), 'deutsches Cover aus der Liste');
  t(await p.evaluate(() => serImg('rook-exodus#1@de') === 'cv/rook.jpg'), 'nicht auf Deutsch erschienen: Band 1 mit US-Cover, gespiegelte Kopie');
  t(await p.evaluate(() => /data-b="https:\/\/covers.openlibrary.org\/b\/id\/5-M.jpg"/.test(cov({ t: 'Rook', sid: 'rook-exodus' }))), 'Original als Ersatz, falls die Kopie nicht lädt');
  t(await p.evaluate(() => serImg('abs-batman#1').includes('/9-M')), 'englischer Band 1 nimmt das Reihen-Cover');
  t(await p.evaluate(() => gImg(K.GAME.find(g => g.id === 'g-arkham-city')).img.includes('ac.jpg')), 'Spielbild aus der Liste');
  await p.evaluate(() => { U.st = [{ k: 'fl', id: 'mcu-iron-man' }]; render(); }); await p.waitForTimeout(300);
  t(await p.evaluate(() => (document.querySelector('.hero>.cov img') || {}).src === 'https://upload.wikimedia.org/im.jpg'), 'Filmseite zeigt das Plakat sofort');
  t(await p.evaluate(() => !SCQ.includes('f:mcu-iron-man')), 'keine Suche auf dem Gerät für Bilder aus der Liste');
  // Cover falsch? blendet das Bild aus
  t(await p.evaluate(() => !!document.querySelector('.hero .cvbad')), 'Knopf Cover falsch? da');
  p.once('dialog', d => d.accept());
  await p.click('.hero .cvbad'); await p.waitForTimeout(200);
  t(await p.evaluate(() => !document.querySelector('.hero>.cov img') && serImg('f:mcu-iron-man') === '' && !document.querySelector('.hero .cvbad')), 'Cover ausgeblendet, gezeichnet');
  await p.click('.toast button'); await p.waitForTimeout(200);
  t(await p.evaluate(() => !!document.querySelector('.hero>.cov img')), 'Rückgängig zeigt es wieder');
  // zweiter Start: aus dem Speicher, auch ohne Netz
  t(await p.evaluate(() => JSON.parse(localStorage.getItem('longbox-bix'))['f:mcu-iron-man'] === 'https://upload.wikimedia.org/im.jpg'), 'Liste auf dem Gerät gemerkt');
  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close();
})();
