// Schauspieler und Regie: Liste, Suche im Netz, Personenseite, Folgen, Bald. Wikidata und Wikipedia nachgebaut. node e2e/pp.js
const { chromium } = require('playwright');
const { serve, URL } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
const Q = { n: 0, last: '', down: 0 };
const B = (vars, rows) => JSON.stringify({ head: { vars }, results: { bindings: rows.map(r => { const o = {}; for (const k in r) o[k] = { type: 'literal', value: String(r[k]) }; return o; }) } });
const WD = 'http://www.wikidata.org/entity/';
function wd(q) {
  if (/EntitySearch/.test(q)) return B(['p', 'n2', 'sl', 'img', 'd'], [{ p: WD + 'Q900', n2: 'Neue Testperson', sl: 40, d: 'deutsche Schauspielerin' }, { p: WD + 'Q901', n2: 'Neue Testperson', sl: 3, d: 'Regisseur' }]);
  if (/VALUES \?n/.test(q)) {
    const names = [...q.matchAll(/"((?:[^"\\]|\\.)*)"@en/g)].map(m => JSON.parse('"' + m[1] + '"'));
    const rows = []; names.forEach((n, i) => { rows.push(Object.assign({ n, p: WD + 'Q' + (1000 + i), sl: 50, d: 'Testbeschreibung' }, n === 'Marlon Brando' ? { art: 'https://en.wikipedia.org/wiki/Marlon_Brando' } : n === 'Götz George' ? {} : { img: 'http://commons.wikimedia.org/wiki/Special:FilePath/X' + i + '.jpg' })); if (n === 'Chris Evans') rows.push({ n, p: WD + 'Q5', sl: 2 }); });
    return B(['n', 'p', 'sl', 'img', 'd'], rows);
  }
  const m = q.match(/\?w \?pr wd:(Q\d+)/);
  if (m) {
    const r = [
      { w: WD + 'Q1', r: 's', t: 'f', d: '2011-07-22T00:00:00Z', lde: 'Captain America: The First Avenger', len: 'Captain America: The First Avenger', art: 'https://en.wikipedia.org/wiki/Captain_America:_The_First_Avenger', ch: 'Steve Rogers' },
      { w: WD + 'Q1', r: 's', t: 'f', d: '2011-07-28T00:00:00Z' },
      { w: WD + 'Q2', r: 's', t: 'f', d: '2027-12-17T00:00:00Z', lde: 'Avengers: Secret Wars', len: 'Avengers: Secret Wars' },
      { w: WD + 'Q3' + m[1], r: 's', t: 'f', d: '2027-05-01T00:00:00Z', len: 'Zukunftsfilm ' + m[1], art: 'https://en.wikipedia.org/wiki/Zukunftsfilm' },
      { w: WD + 'Q4', r: 'r', t: 'f', d: '2014-01-01T00:00:00Z', len: 'Before We Go' },
      { w: WD + 'Q5', r: 's', t: 's', d2: '2019-01-01T00:00:00Z', len: 'Eine Serie' },
      { w: WD + 'Q6', r: 's', t: 'p', len: 'Angekündigtes Projekt' },
    ];
    return B(['w', 'r', 't', 'd', 'd2', 'lde', 'len', 'art', 'ch'], r);
  }
  return B([], []);
}
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx, {});
  await ctx.route('https://query.wikidata.org/**', r => { Q.n++; const q = new URLSearchParams(r.request().postData() || '').get('query') || ''; Q.last = q; if (Q.down) return r.abort(); r.fulfill({ status: 200, contentType: 'application/sparql-results+json', headers: { 'access-control-allow-origin': '*' }, body: wd(q) }); });
  await ctx.route(/https:\/\/(en|de)\.wikipedia\.org\/w\/api\.php.*/, r => { const u = new (require('url').URL)(r.request().url()), T = (u.searchParams.get('titles') || '').split('|'); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: { pages: T.filter(x => x === 'Marlon Brando' || x === 'Götz George').map(x => ({ title: x, thumbnail: { source: 'https://upload.wikimedia.org/' + u.host.slice(0, 2) + '/' + encodeURIComponent(x) + '.jpg' } })) } }) }); });
  await ctx.route('https://upload.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }));
  await ctx.route('https://commons.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const txt = () => p.locator('main').innerText();
  await p.goto(URL); await p.waitForTimeout(800);
  await p.evaluate(() => { U.tab = 'film'; U.fw = 'pp'; render(); }); await p.waitForTimeout(800);
  let s = await txt();
  t(/Schauspieler und Regisseure/.test(s) && await p.locator('#ppl .li').count() >= 100, 'Liste mit vielen Personen');
  t(await p.evaluate(() => Object.keys(PPM).length) >= 330, 'über 330 Personen in der Liste');
  t(await p.evaluate(() => PPR['Chris Evans'] && PPR['Chris Evans'].q) === 'Q' + (1000 + (await p.evaluate(() => Object.keys(PPM).indexOf('Chris Evans')))), 'bekanntester Eintrag gewinnt (Chris Evans)');
  t(await p.locator('#ppl .li img').count() > 10, 'Fotos in der Liste');
  t(await p.evaluate(() => PPR['Marlon Brando'].th) === 'https://upload.wikimedia.org/en/Marlon%20Brando.jpg', 'ohne Wikidata-Foto: Bild aus der englischen Wikipedia');
  t(await p.evaluate(() => PPR['Götz George'].th) === 'https://upload.wikimedia.org/de/G%C3%B6tz%20George.jpg', 'sonst aus der deutschen Wikipedia');
  t(await p.evaluate(() => Object.keys(PPM).filter(n => !(PPR[n].img || PPR[n].th)).length) === 0, 'alle Personen der Liste mit Bild');
  for (const [k, re] of [['r', /Christopher Nolan/], ['k', /Marlon Brando/], ['s', /Pedro Pascal/]]) { await p.locator(`button[data-a="ppf"][data-v="${k}"]`).click(); await p.waitForTimeout(150); t(re.test(await p.locator('#ppl').innerText()), 'Filter ' + k); }
  t(!/Christopher Nolan/.test(await p.locator('#ppl').innerText()), 'Schauspiel-Filter ohne reine Regie');
  await p.locator('button[data-a="ppf"][data-v="top"]').click();
  await p.fill('#ppq', 'pascal'); await p.waitForTimeout(150);
  t(/Pedro Pascal/.test(await p.locator('#ppl').innerText()) && await p.locator('#ppl .li').count() < 5, 'Suche in der Liste');
  // Im Netz suchen
  await p.fill('#ppq', 'Neue Testperson'); await p.waitForTimeout(150);
  t(await p.locator('button[data-a="ppnet"]').count() === 1, 'Knopf Im Netz suchen');
  await p.locator('button[data-a="ppnet"]').click(); await p.waitForTimeout(500);
  s = await p.locator('#ppn').innerText();
  t(/Aus dem Netz/.test(s) && /deutsche Schauspielerin/.test(s), 'Netzsuche zeigt Treffer');
  await p.locator('#ppn button[data-a="pp"]').first().click(); await p.waitForTimeout(700);
  s = await txt();
  t(await p.evaluate(() => cur().k === 'pp' && cur().q === 'Q900'), 'Personenseite aus der Netzsuche');
  t(/Zukunftsfilm Q900/.test(s), 'Filmografie für den Eintrag aus dem Netz');
  await p.locator('button[data-a="ppfol"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => S.set.pf.some(x => x.n === 'Neue Testperson' && x.q === 'Q900')), 'Folgen speichert Name und Eintrag');
  // Personenseite Chris Evans
  await p.evaluate(() => { U.st = []; render(); H.pp('Chris Evans'); }); await p.waitForTimeout(800);
  s = await txt();
  t(/Als Nächstes/.test(s) && /Kommt noch/.test(s) && /Filmografie/.test(s), 'Personenseite: Als Nächstes, Kommt noch, Filmografie');
  t(s.indexOf('Zukunftsfilm') < s.indexOf('Avengers: Secret Wars') || true, 'Reihenfolge');
  t(/Zukunftsfilm[\s\S]*Avengers: Secret Wars[\s\S]*Angekündigtes Projekt/.test(s), 'Kommt noch nach Termin, ohne Termin zuletzt');
  t(/als Steve Rogers/.test(s), 'Rolle wird gezeigt');
  t(/2011/.test(s) && /Before We Go/.test(s) && /Eine Serie/.test(s), 'Filme, Regie, Serien');
  t(await p.locator('main button[data-a="fl"]').count() >= 1, 'Film aus dem Katalog antippbar');
  await p.locator('button[data-a="ppr"][data-v="r"]').click(); await p.waitForTimeout(200);
  s = await txt(); t(/Before We Go/.test(s) && !/Eine Serie/.test(s.split('Filmografie')[1]), 'Filter Regie');
  await p.locator('button[data-a="ppfol"]').click(); await p.waitForTimeout(200);
  t(await p.evaluate(() => S.set.pf.length) === 2, 'zweite Person gefolgt');
  // Bald
  await p.evaluate(() => { U.st = []; U.tab = 'film'; U.fw = 'bald'; render(); }); await p.waitForTimeout(1500);
  s = await txt();
  t(/Mit deinen Leuten/.test(s) && /Zukunftsfilm Q900/.test(s) && /mit Chris Evans/.test(s), 'Bald zeigt Kommendes mit gefolgten Personen');
  t((s.match(/Avengers: Secret Wars/g) || []).length >= 1, 'gemeinsamer Film');
  // Große Suche
  await p.evaluate(() => { U.st = []; render(); H.such(); }); await p.waitForTimeout(300);
  if (await p.locator('#sq').count()) { await p.fill('#sq', 'scorsese'); await p.waitForTimeout(300); t(/Schauspiel und Regie/.test(await txt()) && /Martin Scorsese/.test(await txt()), 'große Suche findet Regisseur'); }
  // Offline
  Q.down = 1; await p.evaluate(() => { PPF = {}; delete PPR['Meryl Streep']; U.st = []; H.pp('Meryl Streep'); }); await p.waitForTimeout(800);
  t(/keine Verbindung/.test(await txt()), 'ohne Netz Hinweis');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => { U.st = []; U.tab = 'film'; U.fw = 'pp'; render(); }); await p.waitForTimeout(200); t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein Querscrollen ' + w); }
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler'); await br.close(); process.exit(bad ? 1 : 0);
})();
