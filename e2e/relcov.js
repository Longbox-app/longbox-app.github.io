// Cover bei "Kommt bald" und gespiegelte Cover in der Sammlung. node e2e/relcov.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  await ctx.route('https://cv.test.invalid/**', r => r.fulfill({ status: 404, body: '' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    BIX = { 'abs-batman': 'cv/ab.jpg', 'abs-batman#1@de': 'cv/ab1de.jpg', 'mid-spider': 'cv/ms.jpg' }; BIXR = { 'cv/ab.jpg': 'https://ol/ab.jpg', 'cv/ab1de.jpg': 'https://portal.dnb.de/opac/mvb/cover?isbn=111', 'cv/ms.jpg': 'https://wiki/ms.jpg' }; bixm();
    NEU = { it: [{ t: 'Absolute Batman', n: 0, isbn: '9783741654893', d: '2027-02', v: 'Panini', p: 'dc', s: 'abs-batman' }] };
    const src = h => { const d = document.createElement('div'); d.innerHTML = h; const i = d.querySelector('img'); return i ? [i.getAttribute('src'), i.dataset.b || ''] : null; };
    return {
      de: src(relCov({ k: 'abs-batman', n: 8, d: '2027-02-02', l: 'de' }, 104, 156)),
      de2: src(relCov({ k: 'abs-batman', n: 9, d: '2027-04-20', l: 'de' }, 104, 156)),
      us: src(relCov({ k: 'mid-spider', n: 3, d: '2026-12-16', l: 'us' }, 104, 156)),
      own: src(cCov({ s: 'abs-batman', n: 1, lang: 'de', img: 'https://portal.dnb.de/opac/mvb/cover?isbn=111' }, 104, 156))
    };
  });
  t(r.de && /9783741654893/.test(r.de[0]) && /cv\/ab1de\.jpg|9783741645297/.test(r.de[1]), 'deutscher Band: ISBN aus neu.json, Reihen-Cover als Ersatz ' + JSON.stringify(r.de));
  t(r.de2 && /cv\/ab1de\.jpg|9783741645297/.test(r.de2[0]), 'ohne ISBN: Reihen-Cover statt gezeichnet ' + JSON.stringify(r.de2));
  t(r.us && r.us[0] === 'cv/ms.jpg' && /wiki/.test(r.us[1]), 'US-Heft: Reihen-Cover mit Original als Ersatz ' + JSON.stringify(r.us));
  t(r.own && r.own[0] === 'cv/ab1de.jpg' && /isbn=111/.test(r.own[1]), 'eigener Comic nimmt die gespiegelte Kopie ' + JSON.stringify(r.own));
  // Ersatzkette beim Ladefehler
  const chain = await p.evaluate(async () => { const d = document.createElement('div'); d.innerHTML = cov({ t: 'X', img: 'https://cv.test.invalid/a.jpg', img2: 'https://cv.test.invalid/b.jpg|data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' }, 50, 75); document.body.appendChild(d); await new Promise(r => setTimeout(r, 1500)); const i = d.querySelector('img'); return i ? i.getAttribute('src').slice(0, 10) : 'weg'; });
  t(chain === 'data:image', 'Ersatzkette lädt das dritte Bild: ' + chain);
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
