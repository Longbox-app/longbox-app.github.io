// Übersichtsblätter aller Katalog-Cover (so wie die App sie zeigt) zum Ansehen: node tools/coverblatt.js [Ausgabeordner]
// Je Reihe: US-Cover und deutscher Band 1. Rot "FEHLT" = kein Bild. Bilder aus der eigenen Kopie cv/ (bilder.json m).
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..') + '/', OUT = process.argv[2] || '/tmp/coverblatt';
global.window = {}; require(R + 'katalog.js'); const K = window.KAT;
const J = JSON.parse(fs.readFileSync(R + 'bilder.json', 'utf8')), B = J.b, M = J.m || {}, D = JSON.parse(fs.readFileSync(R + 'de.json', 'utf8'));
const de1 = {}; for (const s of D.s) if (s.sid) { const A = s.b.filter(b => b.c); const b = A.find(b => b.n === 1) || (!s.b.some(b => b.n) && A.sort((a, b) => String(a.d).localeCompare(String(b.d)))[0]); if (b && !de1[s.sid]) de1[s.sid] = b.c; }
const src = k => { const f = M[k]; return f && fs.existsSync(R + f) ? 'file://' + R + f : ''; };
fs.mkdirSync(OUT, { recursive: true });
let h = '<body style="margin:0;background:#fff;font:10px sans-serif;display:flex;flex-wrap:wrap">';
const cell = (k, lab, ok) => `<div style="width:96px;margin:2px"><div style="width:96px;height:140px;background:#eee;display:flex;align-items:center;justify-content:center">${ok ? `<img src="${ok}" style="max-width:96px;max-height:140px">` : '<b style="color:#c00">FEHLT</b>'}</div><div style="height:26px;overflow:hidden">${lab}</div></div>`;
const rows = [];
for (const s of K.SER) {
  const us = B[s.id] ? src(s.id) || B[s.id] : (K.CV[s.id] ? 'CV ' + K.CV[s.id] : '');
  const dk = s.id + '#1@de', de = B['nde:' + s.id] ? 'nde' : B[dk] ? src(dk) || B[dk] : K.CV[dk] ? 'CV' : de1[s.id] || '';
  rows.push([s, us, de]);
  h += cell(s.id, s.id + ' US', /^(file|http)/.test(us) ? us : '') + cell(dk, s.id + ' DE' + (de === 'nde' ? ' (nur EN)' : ''), /^(file|http)/.test(de) ? de : '');
}
fs.writeFileSync(OUT + '/blatt.html', h + '</body>');
fs.writeFileSync(OUT + '/fehlt.txt', rows.filter(r => !r[1] || !r[2]).map(r => r[0].id + ' | ' + r[0].n + ' | ' + (!r[1] ? 'US fehlt ' : '') + (!r[2] ? 'DE Band 1 fehlt' : '')).join('\n') + '\n');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('file://' + OUT + '/blatt.html'); await p.waitForTimeout(1500);
  const H = await p.evaluate(() => document.body.scrollHeight); await p.setViewportSize({ width: 1400, height: H });
  let i = 0; for (let y = 0; y < H; y += 1300, i++) await p.screenshot({ path: OUT + '/blatt' + i + '.png', clip: { x: 0, y, width: 1400, height: Math.min(1300, H - y) } });
  console.log(i + ' Blätter in ' + OUT + ', fehlend: ' + fs.readFileSync(OUT + '/fehlt.txt', 'utf8').trim().split('\n').filter(Boolean).length);
  await b.close();
})();
