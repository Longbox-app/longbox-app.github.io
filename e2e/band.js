// Cover für Band 2 und folgende, Bilder blitzen beim Neuzeichnen nicht. node e2e/band.js
const { chromium } = require('playwright');
const { serve, URL, BOOKS } = require('./srv');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FEHLER:', m); } };
BOOKS.__olsearch = [{ title: 'Absolute Superman Vol. 1: The Last Dust of Krypton', cover_i: 101, publisher: ['DC Comics'], author_name: ['Jason Aaron'] }, { title: 'Absolute Superman Vol. 2: The Lazarus Planet', cover_i: 202, publisher: ['DC Comics'], author_name: ['Jason Aaron'] }, { title: 'Absolute Evil (Book Seven)', cover_i: 666, publisher: ['DC Comics'], author_name: ['Lizeta Vrana'] }];
BOOKS.__itunes = { 'Batman v Superman: Dawn of Justice': [{ trackName: 'Batman v Superman: Dawn of Justice', releaseDate: '2016-03-24T08:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/bvs/100x100bb.jpg' }],  'Absolute Flash vol. 2': [{ trackName: 'Absolute Flash Vol. 2', artistName: 'Jeff Lemire', genres: ['Comics & Graphic Novels', 'Books'], artworkUrl100: 'https://is1-ssl.mzstatic.com/x/100x100bb.jpg' }] };
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await serve(ctx);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|40[04]/i.test(m.text())) errs.push(m.text()); });
  await p.goto(URL); await p.waitForTimeout(500);
  await p.evaluate(() => { for (const n of [1, 2]) { const f = newF({ s: 'abs-superman', n, pub: 'dc', lang: 'en' }); S.c[f.id] = f; } U.st = [{ k: 'kat', id: 'abs-superman' }]; render(); });
  await p.waitForTimeout(1500); await p.evaluate(() => render()); await p.waitForTimeout(300);
  const src = await p.evaluate(() => [...document.querySelectorAll('.cov img')].map(i => i.src).join(' '));
  t(/202-M/.test(src), 'Band 2: eigenes Cover (Vol. 2) ' + src);
  t(/101-M/.test(src), 'Band 1 weiter mit Vol. 1');
  t(await p.evaluate(() => JSON.parse(localStorage.getItem('longbox-covers3'))['abs-superman#2'].u.includes('202')), 'Band 2 im Gerät gemerkt');
  // Zweiter Weg Apple Books, wenn Open Library nichts hat
  await p.evaluate(() => { const f = newF({ s: 'abs-flash', n: 2, pub: 'dc', lang: 'en' }); S.c[f.id] = f; U.st = [{ k: 'cm', id: f.id }]; render(); });
  await p.waitForTimeout(1500);
  t(await p.evaluate(() => [...document.querySelectorAll('.cov img')].some(i => /mzstatic.*600x600bb/.test(i.src))), 'Band 2 ohne Open Library: Cover von Apple Books');
  // Deutsche Ausgabe: Panini-Band 2 über die Nationalbibliothek, nicht das US-Cover
  BOOKS.__dnbtit = [{ title: 'Absolute Wonder Woman. 1, Das letzte Amazonenkind', publisher: 'Stuttgart : Panini', isbn: '978-3-7416-1111-1 Broschur : EUR 22.00' }, { title: 'Absolute Wonder Woman. 2, Wildes Land', publisher: 'Stuttgart : Panini', isbn: '978-3-7416-2222-2' }];
  BOOKS.__olsearch.push({ title: 'Absolute Wonder Woman Vol. 2: Ascent', cover_i: 909, publisher: ['DC Comics'], author_name: ['Kelly Thompson'] });
  await p.evaluate(() => { const f = newF({ s: 'abs-ww', n: 2, pub: 'dc' }); S.c[f.id] = f; U.st = [{ k: 'cm', id: f.id }]; render(); });
  await p.waitForTimeout(1500); await p.evaluate(() => render());
  let ds = await p.evaluate(() => [...document.querySelectorAll('.cov img')].map(i => i.src).join(' '));
  t(/portal\.dnb\.de.*isbn=9783741622222/.test(ds) && !/909-M/.test(ds), 'Deutscher Band 2: Panini-Cover statt US Vol. 2 ' + ds);
  await p.evaluate(() => { const f = newF({ s: 'abs-ww', n: 3, pub: 'dc' }); S.c[f.id] = f; U.st = [{ k: 'cm', id: f.id }]; render(); });
  await p.waitForTimeout(1500); await p.evaluate(() => render());
  t(await p.evaluate(() => !document.querySelector('.hero .cov img, main > .cov img') && !JSON.parse(localStorage.getItem('longbox-covers3'))['abs-ww#3@de'].u), 'Deutscher Band 3 ohne Eintrag: gezeichnet, kein US-Cover');
  // Fremdes Buch mit gleichem Titel (Marvins Bildschirmfoto): kein Cover
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-ev' }]; render(); }); await p.waitForTimeout(1500); await p.evaluate(() => render());
  t(await p.evaluate(() => !document.querySelector('.soft .cov img')), 'Absolute Evil: Roman einer anderen Autorin wird nicht genommen');
  // Filmplakate auf der Comic-Seite ("Auf dem Bildschirm"), auch wenn der Browser die iTunes-Abfrage sperrt (JSONP)
  BOOKS.__itnocors = 1;
  await p.evaluate(() => { localStorage.removeItem('longbox-cv-it2'); const C = JSON.parse(localStorage.getItem('longbox-covers3')); C['f:bvs'] = { u: '', t: Date.now() }; localStorage.setItem('longbox-covers3', JSON.stringify(C)); SCOV = null; U.st = [{ k: 'kat', id: 'abs-ev' }]; render(); });
  await p.waitForTimeout(2000);
  const fid = await p.evaluate(() => K.FILM.find(f => /Dawn of Justice/.test(f.n)).id);
  t(await p.evaluate(fid => [...document.querySelectorAll('.fl .cov img')].some(i => /bvs\/600x600bb/.test(i.src)) && /bvs/.test(JSON.parse(localStorage.getItem('longbox-covers3'))['f:' + fid].u), fid), 'Comic-Seite: Filmplakat trotz gesperrter Abfrage, alter leerer Treffer vergessen');
  BOOKS.__itnocors = 0;
  // Nicht neu laden beim Neuzeichnen
  await p.evaluate(() => { U.st = [{ k: 'kat', id: 'abs-superman' }]; render(); }); await p.waitForTimeout(500);
  t(await p.evaluate(() => { const a = [...document.querySelectorAll('.cov img')]; window.__old = a; render(); const b = [...document.querySelectorAll('.cov img')]; return a.length >= 2 && a.every(x => b.includes(x)); }), 'Bilder bleiben beim Neuzeichnen dieselben (kein weißes Aufblitzen)');
  t(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  console.log(ok + ' ok, ' + bad + ' Fehler');
  await br.close(); process.exit(bad ? 1 : 0);
})();
