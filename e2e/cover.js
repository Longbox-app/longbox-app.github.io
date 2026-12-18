// Cover fotografieren: Reihe und Band per Texterkennung auf dem Gerät. node e2e/cover.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
// Cover zeichnen: großer Titel, kleine Namen, Nummer, etwas schief und unscharf wie ein Handyfoto
const DRAW = `(o) => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1300; const x = c.getContext('2d');
  x.fillStyle = '#d8d2c4'; x.fillRect(0, 0, 900, 1300);
  x.save(); x.translate(450, 650); x.rotate(o.rot || 0.03); x.translate(-400, -600);
  x.fillStyle = o.bg; x.fillRect(0, 0, 800, 1200);
  x.fillStyle = '#556'; x.beginPath(); x.arc(400, 720, 260, 0, 7); x.fill();
  x.fillStyle = o.fg; x.textAlign = 'center';
  (o.lines || []).forEach(([s, px, y, b]) => { x.font = (b ? 'bold ' : '') + px + 'px Impact, Arial Black, sans-serif'; x.fillText(s, 400, y); });
  x.restore();
  const y = c.getContext('2d'); y.filter = 'blur(1.2px)'; y.drawImage(c, 0, 0); return c;
}`;
const COVERS = [
  ['abs-superman', 0, { bg: '#1d2a6b', fg: '#fff', lines: [['ABSOLUTE', 70, 110, 1], ['SUPERMAN', 150, 250, 1], ['JASON AARON  RAFA SANDOVAL', 30, 1120], ['PANINI COMICS', 26, 1165]] }],
  ['cap-zdarsky', 1, { bg: '#b8202a', fg: '#fff', lines: [['CAPTAIN', 120, 150, 1], ['AMERICA', 120, 280, 1], ['#1', 60, 380, 1], ['CHIP ZDARSKY · VALERIO SCHITI', 30, 1150]] }],
  ['abs-batman', 3, { bg: '#111', fg: '#eee', lines: [['ABSOLUTE', 60, 100, 1], ['BATMAN', 170, 260, 1], ['BAND 3', 50, 340, 1], ['SCOTT SNYDER  NICK DRAGOTTA', 30, 1150]] }],
];
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]|gl_context|TensorFlow|inference_feedback|OpenGL|Image too small|cannot be recognized/i.test(m.text())) errs.push(m.text()); });
  const tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(150); };
  const txt = () => p.evaluate(() => document.body.innerText);
  await p.goto(URL); await p.waitForTimeout(500);
  // Erkennung aus Text (ohne Bild)
  const g = await p.evaluate(() => [coverGuess('CAPTAIN AMERICA #4 Chip Zdarsky Valerio Schiti'), coverGuess('ABS0LUTE SUPERMAN Jason Aaron'), coverGuess('Captain America Straczynski')].map(x => [x.list.map(s => s.id).slice(0, 2), x.n]));
  t(g[0][0][0] === 'cap-zdarsky' && g[0][1] === 4, 'Text: Zdarsky-Captain-America, Band 4 ' + JSON.stringify(g[0]));
  t(g[1][0][0] === 'abs-superman', 'Text mit Lesefehler: Absolute Superman ' + JSON.stringify(g[1]));
  t(await p.evaluate(() => !coverGuess('Captain America Straczynski').sure), 'Text: fremder Autor, nur Vorschlag');
  for (const [id, n, o] of COVERS) {
    const png = Buffer.from(await p.evaluate(([fn, o]) => eval(fn)(o).toDataURL('image/jpeg', 0.85).split(',')[1], [DRAW, o]), 'base64');
    await p.evaluate(() => { U.fmsg = ''; });
    await tap('[data-a="scan"]');
    await p.setInputFiles('#scc', { name: 'cover.jpg', mimeType: 'image/jpeg', buffer: png });
    await p.waitForFunction(() => /^(Vom Cover|Auf dem Cover)/.test(U.fmsg || ''), null, { timeout: 90000 }).catch(() => {});
    const f = await p.evaluate(() => U.f && { s: U.f.s, n: +U.f.n, img: !!U.f.img, msg: U.fmsg });
    t(f && f.s === id && f.img, 'Cover ' + id + ' erkannt ' + JSON.stringify(f && { s: f.s, n: f.n, msg: f.msg }));
    t(f && f.n === n, 'Band ' + n + ' vom Cover ' + JSON.stringify(f && f.n));
    if (f && f.s === id) { await tap('.sbar [data-a="fsave"]'); t(await p.evaluate(id => Object.values(S.c).some(c => c.s === id && c.img), id), 'gespeichert mit Coverfoto: ' + id); }
    await p.evaluate(() => { U.st = []; U.f = null; render(); });
  }
  t(!/Gekauft/.test(await txt()), 'kein Gekauft');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
