// Barcode-Scan wie auf dem Handy: Kamera-Attrappe zeigt einen schiefen, leicht unscharfen ISBN-Barcode.
// Google Books antwortet wie in echt ohne Schlüssel mit 429, die Daten kommen von DNB bzw. lobid.
// node e2e/scan.js
const { chromium } = require('playwright');
const { serve, BOOKS, URL } = require('./srv');
const { bits, drawFn } = require('./ean');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS.__gb429 = 1;
// Titelformen wie im DNB-Katalog (oai_dc)
BOOKS['9783741645310'] = { dnb: { title: 'Absolute Superman. 1, Der letzte Staub von Krypton / Autor: Jason Aaron ; Zeichner: Rafa Sandoval ; Übersetzung: Christian Heiß', creator: ['Aaron, Jason [Verfasser]', 'Sandoval, Rafa [Illustrator]'], publisher: 'Stuttgart : Panini Verlags GmbH', date: '2025' } };
BOOKS['9783741650000'] = { lobid: { title: 'Captain America', otherTitleInformation: ['Unsere geheimen Kriege'], contribution: [{ agent: { label: 'Zdarsky, Chip' } }, { agent: { label: 'Schiti, Valerio' } }], publication: [{ publishedBy: ['Panini'], startDate: '2026' }], isPartOf: [{ numbering: '1' }] } };
BOOKS['9783741699990'] = { dnb: { title: 'Absolute Batman. 1, Der Zoo / Scott Snyder', creator: ['Snyder, Scott'], publisher: 'Panini', date: '2025' } };
BOOKS['9783741636554'] = { dnb: { title: 'Captain America. 1, Der Anschlag / J. Michael Straczynski', creator: ['Straczynski, J. Michael'], publisher: 'Panini', date: '2024' } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'warning') console.log('WARN', m.text()); }); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|429/i.test(m.text())) errs.push(m.text()); });
  // Kamera-Attrappe: 1280x720, Barcode um 7 Grad gedreht, unscharf, mit Rauschen und Schrift wie auf der Rückseite
  await p.addInitScript(fn => {
    const draw = eval(fn);
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d');
      const tick = () => {
        x.filter = 'none'; x.fillStyle = '#c9c2b8'; x.fillRect(0, 0, 1280, 720);
        x.fillStyle = '#f4f1ea'; x.fillRect(300, 120, 680, 480);
        if (window.__ean) {
          const b = draw(window.__ean, 3);
          x.save(); x.translate(640, 380); x.rotate(0.12); x.filter = 'blur(1.1px)'; x.drawImage(b, -b.width / 2, -b.height / 2); x.restore();
          x.filter = 'none'; x.fillStyle = '#111'; x.font = '22px sans-serif'; x.fillText('ISBN 978-3-7416-…', 520, 250);
        }
        const d = x.getImageData(0, 0, 1280, 720); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 30; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0);
      };
      tick(); setInterval(tick, 100);
      return c.captureStream(10);
    };
  }, drawFn);
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const txt = () => p.locator('main').innerText();
  const n = () => p.evaluate(() => Object.keys(S.c).length);
  await p.goto(URL); await p.waitForTimeout(500);

  // 1) Absolute Superman: Kamera erkennt den Code, DNB liefert die Daten, Comic ist sofort eingetragen
  await tap('[data-a="scan"]');
  await p.evaluate(b => { window.__ean = b; }, bits('9783741645310'));
  await p.waitForFunction(() => Object.keys(S.c).length === 1, null, { timeout: 20000 }).catch(() => {});
  let c = await p.evaluate(() => Object.values(S.c)[0]);
  if (!c) console.log('DEBUG', await p.evaluate(() => [document.querySelector('#scst') && document.querySelector('#scst').textContent, JSON.stringify(U.st), !!SC]));
  t(c && c.isbn === '9783741645310', 'Kamera liest schiefen, unscharfen Barcode');
  t(c && c.s === 'abs-superman' && c.n === 1, 'Absolute Superman Band 1 aus DNB-Titel ' + JSON.stringify(c));
  t(c && c.verlag === 'Panini Verlags GmbH' && /Jason Aaron/.test(c.au), 'Verlag und Autor aus DNB');
  t(c && /portal\.dnb\.de\/opac\/mvb\/cover\?isbn=9783741645310/.test(c.img), 'Cover über DNB/VLB');
  t((await txt()).toUpperCase().includes('ABSOLUTE SUPERMAN'), 'Comic-Seite offen: ' + (await txt()).slice(0, 200) + JSON.stringify(await p.evaluate(() => U.st)));
  t(/Eingetragen/.test(await p.locator('.toast').innerText()), 'Hinweis Eingetragen');
  await p.evaluate(() => { window.__ean = null; });
  // Rückgängig
  await tap('[data-a="undo"]');
  t(await n() === 0, 'Rückgängig nimmt den Scan zurück');

  // 2) Zdarsky: nur lobid kennt ihn, Reihe über Autor zugeordnet
  await tap('[data-a="scan"]');
  await p.evaluate(b => { window.__ean = b; }, bits('9783741650000'));
  await p.waitForFunction(() => Object.keys(S.c).length === 1, null, { timeout: 20000 }).catch(() => {});
  c = await p.evaluate(() => Object.values(S.c)[0]);
  t(c && c.s === 'cap-zdarsky' && c.n === 1, 'Captain America (Zdarsky) Band 1 aus lobid');
  await p.evaluate(() => { window.__ean = null; });

  // 3) Captain America von Straczynski: gleicher Reihenname, anderer Autor → keine falsche Zdarsky-Reihe
  await tap('[data-a="scan"]'); await p.fill('#scn', '9783741636554'); await tap('[data-a="scnum"]'); await p.waitForTimeout(500);
  c = await p.evaluate(() => Object.values(S.c).find(c => c.isbn === '9783741636554'));
  t(c && c.n === 1 && /Straczynski/.test(c.au), 'Straczynski eingetragen');

  // 4) Foto vom Barcode (Galerie), gedreht
  await tap('[data-a="scan"]');
  const png = await p.evaluate(([fn, b]) => { const c0 = eval(fn)(b, 3), c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 700); x.translate(450, 350); x.rotate(-0.15); x.drawImage(c0, -c0.width / 2, -c0.height / 2); return c.toDataURL('image/png').split(',')[1]; }, [drawFn, bits('9783741645310')]);
  await p.setInputFiles('#scf', { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForFunction(() => Object.values(S.c).some(c => c.isbn === '9783741645310'), null, { timeout: 20000 }).catch(() => {});
  t(await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741645310' && c.s === 'abs-superman')), 'Foto vom Barcode');

  // 5) Doppelt
  await tap('[data-a="scan"]'); await p.fill('#scn', '9783741645310'); await tap('[data-a="scnum"]'); await p.waitForTimeout(300);
  t((await p.locator('.toast').innerText()).includes('Den hast du schon') && await n() === 3, 'doppelter Scan nicht doppelt gespeichert');

  // 6) Nicht gefunden: Formular, Reihe per Vorschlag, Speichern-Knopf immer sichtbar
  await tap('[data-a="scan"]'); await p.fill('#scn', '9783741601111'); await tap('[data-a="scnum"]'); await p.waitForTimeout(400);
  t((await txt()).includes('in keiner Buchdatenbank gefunden'), 'unbekannt: Hinweis');
  const sb = await p.locator('.sbar button').boundingBox();
  t(sb && sb.y + sb.height <= 844 - 60, 'Speichern-Knopf sichtbar über der Leiste');
  await p.fill('#fsn', 'absolute fl'); await p.waitForTimeout(100);
  t(await p.locator('[data-a="fpick"]').count() >= 1, 'Vorschläge beim Tippen');
  await tap('[data-a="fpick"]');
  t((await txt()).includes('Erkannt: Absolute Flash'), 'Vorschlag gewählt');
  await p.fill('[data-f="n"]', '1'); await tap('.sbar [data-a="fsave"]');
  t(await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741601111' && c.s === 'abs-flash' && c.n === 1)), 'gespeichert mit ISBN');

  // 7) ganz ohne Netz
  BOOKS.__down = 1; await tap('[data-a="scan"]'); await p.fill('#scn', '9783741602222'); await tap('[data-a="scnum"]'); await p.waitForTimeout(400); BOOKS.__down = 0;
  t((await txt()).includes('Buchdatenbank') || (await txt()).includes('Keine Verbindung'), 'ohne Netz: Formular mit Hinweis');

  // 8) Browser darf DNB/lobid nicht abfragen (CORS): der eigene Server springt ein
  BOOKS.__cors = 1; BOOKS.__srv = 0; await p.evaluate(() => { window.LONGBOX_CONFIG = { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_x' }; });
  await tap('[data-a="scan"]'); await p.fill('#scn', '9783741699990'); await tap('[data-a="scnum"]'); await p.waitForTimeout(1500); BOOKS.__cors = 0;
  t(BOOKS.__srv >= 1 && await p.evaluate(() => Object.values(S.c).some(c => c.isbn === '9783741699990' && c.s === 'abs-batman' && c.n === 1)), 'gesperrter Browser: über den Server gefunden und eingetragen');
  // 9) nichts gefunden: Hinweis nennt Nummer und Datenbanken
  await tap('[data-a="scan"]'); await p.fill('#scn', '9783741603333'); await tap('[data-a="scnum"]'); await p.waitForTimeout(600);
  let tx = await txt();
  t(tx.includes('Gelesen: ISBN 9783741603333') && tx.includes('Nationalbibliothek: kennt sie nicht'), 'nicht gefunden: Nummer und Datenbanken genannt');
  t(!/Gekauft/.test(tx), 'kein Gekauft im Formular');
  // 10) US-Heft (UPC von Marvel)
  await tap('[data-a="back"]'); await tap('[data-a="scan"]'); await p.fill('#scn', '759606201233'); await tap('[data-a="scnum"]'); await p.waitForTimeout(400);
  tx = await txt();
  t(tx.includes('US-Heft von Marvel') && await p.evaluate(() => U.f && U.f.pub === 'marvel' && U.f.lang === 'en'), 'US-Barcode: Marvel erkannt, Englisch');
  // 11) Comic-Seite ohne Gekauft
  const any = await p.evaluate(() => Object.keys(S.c)[0]);
  await p.evaluate(id => { U.st = [{ k: 'cm', id }]; render(); }, any);
  t(!/Gekauft/.test(await txt()), 'Comic-Seite ohne Gekauft');

  t(!errs.length, 'keine JS-Fehler: ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
