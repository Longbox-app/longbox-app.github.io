// Cover-Foto ausschneiden (Modell auf dem Gerät) und erkennen. node e2e/foto.js [foto.jpg]
// Ohne Foto-Argument: nur das gezeichnete Cover auf gestreiftem Stoff und auf ruhigem Tisch.
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
const fs = require('fs');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
// Cover auf Untergrund zeichnen: Streifen (wie Bettwäsche) oder ruhig, leicht gedreht
const DRAW = `(o) => {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1100; const x = c.getContext('2d');
  x.fillStyle = '#e9dccb'; x.fillRect(0, 0, 1200, 1100);
  if (o.stripes) { x.save(); x.translate(600, 550); x.rotate(0.15); for (let i = -900; i < 900; i += 70) { x.fillStyle = '#5a2c3c'; x.fillRect(i, -900, 14, 1800); x.fillStyle = '#9a7a86'; x.fillRect(i + 22, -900, 8, 1800); x.fillStyle = '#2a1614'; x.fillRect(i + 36, -900, 5, 1800); } x.restore(); }
  x.save(); x.translate(600, 550); x.rotate(o.rot); x.translate(-300, -450);
  x.fillStyle = '#1d2a4a'; x.fillRect(0, 0, 600, 900);
  x.fillStyle = '#c9b9a0'; x.font = 'bold 72px Impact, Arial Black, sans-serif'; x.textAlign = 'left'; x.fillText('CAPTAIN', 200, 110); x.fillText('AMERICA', 200, 200);
  x.fillStyle = '#b8202a'; x.beginPath(); x.arc(300, 600, 180, 0, 7); x.fill(); x.fillStyle = '#eee'; x.beginPath(); x.arc(300, 600, 120, 0, 7); x.fill(); x.fillStyle = '#2b4c8c'; x.beginPath(); x.arc(300, 600, 70, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.fillRect(16, 60, 170, 40); x.fillStyle = '#111'; x.font = 'bold 26px Arial'; x.textAlign = 'left'; x.fillText('1   FEB 26', 26, 90);
  x.fillStyle = '#fff'; x.font = 'bold 22px Arial'; x.fillText('ZDARSKY', 22, 150); x.fillText('SCHITI', 22, 178);
  x.restore(); return c;
}`;
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]|gl_context|TensorFlow|inference_feedback|OpenGL|Image too small|cannot be recognized/i.test(m.text())) errs.push(m.text()); });
  await p.goto(URL); await p.waitForTimeout(500);
  // Bandnummer aus der Panini-Ecke
  t(await p.evaluate(() => coverGuess('MARVEL\n1 FEB 26\nCAPTAIN AMERICA ZDARSKY SCHITI').n) === 1, 'Band aus "1 FEB 26"');
  t(await p.evaluate(() => coverGuess('1 / MÄR 26 CAPTAIN AMERICA Zdarsky').n) === 1, 'Band aus "1 / MÄR 26"');
  const cases = [['Streifen', { stripes: 1, rot: 0.04 }], ['Tisch', { stripes: 0, rot: -0.06 }]];
  const real = process.argv[2] || '/tmp/claude-0/s/228997200385/scratchpad/ca/cap.jpg';
  const imgs = [];
  for (const [nm, o] of cases) imgs.push([nm, Buffer.from(await p.evaluate(([fn, o]) => eval(fn)(o).toDataURL('image/jpeg', 0.88).split(',')[1], [DRAW, o]), 'base64'), 600 / 1200]);
  if (fs.existsSync(real)) imgs.push(['Foto', fs.readFileSync(real), 0]); else console.log('(kein echtes Foto, übersprungen)');
  for (const [nm, buf, wfr] of imgs) {
    await p.evaluate(() => { U.st = []; U.f = null; U.fmsg = ''; render(); });
    await p.locator('[data-a="scan"]').first().click(); await p.waitForTimeout(200);
    await p.setInputFiles('#scc', { name: 'cover.jpg', mimeType: 'image/jpeg', buffer: buf });
    await p.waitForFunction(() => /^(Vom Cover|Auf dem Cover)/.test(U.fmsg || ''), null, { timeout: 120000 }).catch(() => {});
    const f = await p.evaluate(async () => { const f = U.f; if (!f || !f.img) return null; const im = new Image(); im.src = f.img; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
      // Randfarbe des Ausschnitts: der helle Untergrund (#e9dccb) darf am Rand kaum vorkommen
      let n = 0, lt = 0; for (let y = 0; y < c.height; y += 2) for (let X = 0; X < c.width; X += 2) { if (X > 6 && X < c.width - 7 && y > 6 && y < c.height - 7) continue; n++; const i = (y * c.width + X) * 4; if (d[i] > 200 && d[i + 1] > 190 && d[i + 2] > 170) lt++; }
      return { s: f.s, n: +f.n, cut: !!f.imgFull, w: im.width, h: im.height, light: lt / n, msg: U.fmsg }; });
    fs.writeFileSync('/tmp/claude-0/s/228997200385/scratchpad/ca/out_' + nm + '.json', JSON.stringify(f && { s: f.s, n: f.n, cut: f.cut, w: f.w, h: f.h }));
    t(f && f.s === 'cap-zdarsky', nm + ': Captain America (Zdarsky) erkannt ' + JSON.stringify(f && { s: f.s, msg: f.msg }));
    t(f && f.n === 1, nm + ': Band 1 ' + JSON.stringify(f && f.n) + (f && f.n !== 1 ? ' ' + JSON.stringify(await p.evaluate(() => window.__cvtx)) : ''));
    t(f && f.cut, nm + ': Cover ausgeschnitten');
    t(f && f.h / f.w > 1.35 && f.h / f.w < 1.65, nm + ': Hochformat wie ein Comic ' + JSON.stringify(f && [f.w, f.h]));
    if (nm !== 'Foto') t(f && f.light < 0.12, nm + ': kein Untergrund am Rand ' + JSON.stringify(f && f.light));
    if (nm === 'Tisch') { // ganzes Foto zurück und wieder speichern
      await p.locator('[data-a="cimgfull"]').click(); t(await p.evaluate(() => !U.f.imgFull && U.f.img.length > 0), 'Ganzes Foto nehmen');
      await p.locator('.sbar [data-a="fsave"]').click(); t(await p.evaluate(() => Object.values(S.c).some(c => c.s === 'cap-zdarsky' && c.img && !('imgFull' in c))), 'gespeichert ohne Zwischenbild');
    }
  }
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
