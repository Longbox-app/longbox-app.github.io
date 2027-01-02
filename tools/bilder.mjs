// Sucht Cover und Plakate auf dem GitHub-Server (dort sperrt kein Browser die Abfragen) und schreibt bilder.json:
// Schlüssel wie in der App (f:<film>, g:<spiel>, <reihe> = US Band 1, <reihe>#<n> = US Band n, <reihe>#<n>@de = deutscher Band n) → Bild-URL.
// Nur Bilder, die wirklich laden, kommen hinein. Gefundenes bleibt, Fehlendes wird bei jedem Lauf neu gesucht.
// Aufruf: node tools/bilder.mjs (läuft wöchentlich und nach Katalog-Änderungen als GitHub-Aufgabe .github/workflows/bilder.yml)
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname;
const UA = { 'User-Agent': 'LongboxBilder/1.0 (https://longbox-app.github.io)' };
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(ROOT + 'katalog.js', 'utf8'), ctx);
const K = ctx.window.KAT;
const html = fs.readFileSync(ROOT + 'index.html', 'utf8');
const grab = name => { const m = html.match(new RegExp('const ' + name + ' = (\\{[^\\n]*\\});')); return m ? vm.runInNewContext('(' + m[1] + ')') : {}; };
const WPT = grab('WPT'), FEN = grab('FEN'), GST = grab('GST'), GWP = grab('GWP');

const OUT = ROOT + 'bilder.json';
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const B = Object.assign({}, old.b || {}), MISS = [];
// Gesperrte Bildadressen: leere Platzhalter (von tools/spiegel.mjs erkannt) und von Hand als falsch markierte (katalog.js CVX)
const XBAD = new Set(old.x || []);
// Reihen mit allgemeinem Namen (Lauf eines Autors "Captain America (Chip Zdarsky)" oder Figurenname): nur mit passendem Autor
const CHN = new Set(Object.values(K.CH).map(c => c[0].toLowerCase()));
const generic = s => /\(/.test(s.n) || CHN.has(s.n.toLowerCase());
const isCh = n => CHN.has(String(n).toLowerCase());
// Version 2: Wikipedia-Treffer bei Comics und alles zu allgemeinen Reihen neu suchen (Marvin: falsches Cover bei Captain America)
if ((old.v || 1) < 2) for (const k of Object.keys(B)) {
  if (/^(f|g|nde):/.test(k)) continue;
  const sid = k.split(/[#@]/)[0], s = K.SER.find(x => x.id === sid);
  if (/wikimedia\.org/.test(B[k]) || (s && generic(s))) delete B[k];
}
// Version 3 (23.12.2026, Marvin: "Batman: Endgame zeigt ein Eishockey-Buch", Zdarsky Band 2/3 ohne Cover):
// alle automatisch gefundenen Comic-Cover verwerfen und mit strengen Regeln neu suchen (nur Comic-Verlage, Google/Apple nur Comics).
// Von Hand geprüfte (CV) und die aus de.json kommen in diesem Lauf sowieso wieder.
if ((old.v || 1) < 3) for (const k of Object.keys(B)) if (!/^(f|g):/.test(k)) delete B[k];
// Verlage von Comics: deutsch (DNB/lobid) und US (Open Library)
const DEPUB = /panini|splitter|cross ?cult|carlsen|egmont|ehapa|dino|schreiber|skinless|dantes|hachette|altraverse|all verlag|toonfish|comicplus|salleck|bahoe|reprodukt|avant|ullstein|kult ?comics|popcom|manga cult|piredda|mycomics|eidalon|weissblech|finix|zwerchfell|epsilon|hethke|tokyopop|kaz[eé]|crunchyroll/i;
const DEISBN = /^978(3741|3957|3862|3866|3833|3899|3987|3962|3958|3966|3959|3551|3770|3756|3736|3939|3945|3964|3949|3910|3903|3946)/;
const USPUB = /marvel|\bdc\b|dc comics|vertigo|wildstorm|image|dark horse|idw|boom|skybound|dynamite|titan|top shelf|oni|fantagraphics|aftershock|ghost machine|lucasfilm|del rey|abrams|pantheon|drawn|kodansha|viz|first second|mad cave|valiant|archie|zenescope|vault|black mask|humanoids|ahoy|awa|scout|source point|massive|tokyopop|yen press|seven seas|darkhorse|square enix|vertical|ghost ship|j-novel|udon/i;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, type = 'json', tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) { await sleep(3000 * (i + 1)); continue; }
      if (!r.ok) return null;
      return type === 'json' ? await r.json() : await r.text();
    } catch (e) { await sleep(1500 * (i + 1)); }
  }
  return null;
}
async function imgOk(url) {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000), redirect: 'follow' });
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return false;
    const n = (await r.arrayBuffer()).byteLength;
    return n > 1500;
  } catch (e) { return false; }
}
// Zeitgrenze: danach keine neuen Suchen mehr, damit die Ergebnisse immer gespeichert werden (GitHub bricht sonst nach der Job-Zeit ab)
const T0 = Date.now(), DEAD = T0 + 38 * 60e3, LOG = [];
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const x = items[i++]; if (Date.now() > DEAD) { LOG.push('Zeit abgelaufen bei ' + (x && (x.id || x[0] || x))); i = items.length; break; } try { await f(x); } catch (e) { console.log('Fehler', x && (x.id || x), e.message); } } })); }
function volOf(text) {
  const s = String(text || '');
  let m = s.match(/(?:band|bd\.?|vol\.?|volume|nr\.?|no\.?|teil|book|#)\s*(\d{1,3})\b/i);
  if (m) return +m[1];
  m = s.match(/^\s*[.;,:]?\s*(\d{1,3})\b/) || s.match(/\s(\d{1,3})\s*(?:[:\-–(]|$)/);
  return m && +m[1] < 400 ? +m[1] : 0;
}

/* ---------- Filme: Wikipedia, sonst iTunes ---------- */
const WPA = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages|description&piprop=thumbnail&pithumbsize=500&pilicense=any';
// Einzelabfrage (REST), falls der Block nichts lieferte
async function wpSum(title) {
  const j = await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')) + '?redirect=true');
  const im = j && (j.thumbnail || j.originalimage); if (!im) return '';
  return String(im.source).replace(/\/(\d+)px-/, (a, w) => +w < 500 ? '/500px-' : a);
}
async function films() {
  const T = [...new Set(Object.values(WPT))], wp = {};
  for (let i = 0; i < T.length; i += 20) {
    const ts = T.slice(i, i + 20), mp = {}, img = {};
    let cont = '';
    for (let k = 0; k < 5; k++) {
      const j = await get(WPA + '&redirects=1&pilimit=50&titles=' + encodeURIComponent(ts.join('|')) + cont);
      if (!j) { console.log('Wikipedia-Block ohne Antwort', i); break; }
      const q = j.query || {};
      (q.normalized || []).concat(q.redirects || []).forEach(x => { mp[x.from] = x.to; });
      (q.pages || []).forEach(p => { if (p.thumbnail) img[p.title] = p.thumbnail.source; });
      if (!j.continue) break;
      cont = Object.entries(j.continue).map(([a, b]) => '&' + a + '=' + encodeURIComponent(b)).join('');
    }
    ts.forEach(t => { let r = t; for (let k = 0; k < 3 && mp[r]; k++) r = mp[r]; wp[t] = img[r] || ''; });
    await sleep(500);
  }
  console.log('Wikipedia-Plakate aus Blöcken:', Object.values(wp).filter(Boolean).length, 'von', T.length);
  await pool(K.FILM, 4, async f => {
    const key = 'f:' + f.id; if (B[key]) return;
    const y = f.d.slice(0, 4), serie = f.t === 's';
    let u = WPT[f.id] ? wp[WPT[f.id]] : '';
    if (!u && WPT[f.id]) u = await wpSum(WPT[f.id]);
    if (!u) {
      const ani = /^anime/.test(f.u), nm = FEN[f.id] || f.n.replace(/\s*\(.*\)/, '');
      const q = nm + (ani ? (serie ? ' anime television series' : ' ' + y + ' anime film') : serie ? ' TV series' : ' ' + y + ' film');
      const j = await get(WPA + '&generator=search&gsrlimit=6&gsrsearch=' + encodeURIComponent(q));
      const P = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
      const w0 = norm(nm).split(' ')[0];
      const hit = P.find(p => p.thumbnail && (serie ? /series|miniseries|show/i : new RegExp('\\b' + y + '\\b.*film|film.*\\b' + y + '\\b', 'i')).test(p.description || '') && (!ani || (/anime|animated|animation/i.test(p.description || '') && norm(p.title).startsWith(w0))));
      if (hit) u = hit.thumbnail.source;
    }
    if (!u) {
      for (const term of [FEN[f.id], f.n.replace(/\s*\(.*\)/, '')].filter(Boolean)) {
        const j = await get('https://itunes.apple.com/search?country=de&limit=15&term=' + encodeURIComponent(term) + (serie ? '&media=tvShow&entity=tvSeason' : '&media=movie&entity=movie'));
        const W = [f.n, FEN[f.id]].filter(Boolean).map(n => norm(n.replace(/\s*\((?!staffel)[^)]*\)/i, ''))).filter(w => w.length >= 3);
        const hit = ((j && j.results) || []).find(r => { const n = norm(r.trackName || r.collectionName || ''); const ry = +(r.releaseDate || '').slice(0, 4); return r.artworkUrl100 && W.some(w => n === w || n.includes(w)) && (!ry || Math.abs(ry - +y) <= 1 || serie); });
        if (hit) { u = hit.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.'); break; }
        await sleep(3200);
      }
    }
    if (u && await imgOk(u)) B[key] = u; else MISS.push(key + ' ' + f.n);
  });
}

// Filmklassiker zur Jahreszeit (katalog.js FK): Plakat über Wikipedia-Suche "<Originaltitel> <Jahr> film", sonst iTunes
const fkKey = x => 'fk:' + (x[1] + ' ' + x[2]).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function fkFilms() {
  const L = [], seen = new Set();
  for (const f of Object.values(K.FK || {})) for (const x of f.L) { const k = fkKey(x); if (!seen.has(k)) { seen.add(k); L.push(x); } }
  await pool(L, 3, async x => {
    const key = fkKey(x); if (B[key]) return;
    const y = String(x[2]); let u = '';
    for (const q of [x[1] + ' ' + y + ' film', x[1] + ' film']) {
      const j = await get(WPA + '&generator=search&gsrlimit=6&gsrsearch=' + encodeURIComponent(q));
      const P = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
      const hit = P.find(p => p.thumbnail && new RegExp('\\b' + y + '\\b').test(p.description || '') && /film|movie|sketch|television/i.test(p.description || ''));
      if (hit) { u = hit.thumbnail.source; break; }
    }
    if (!u) {
      const j = await get('https://itunes.apple.com/search?country=de&media=movie&entity=movie&limit=15&term=' + encodeURIComponent(x[1]));
      const W = [x[0], x[1]].map(n => norm(n)).filter(w => w.length >= 2);
      const hit = ((j && j.results) || []).find(r => { const n = norm(r.trackName || ''); const ry = +(r.releaseDate || '').slice(0, 4); return r.artworkUrl100 && W.some(w => n === w || n.startsWith(w)) && (!ry || Math.abs(ry - +y) <= 1); });
      if (hit) u = hit.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.');
      await sleep(3200);
    }
    if (u && await imgOk(u)) B[key] = u; else MISS.push(key + ' ' + x[0]);
  });
}

/* ---------- Spiele: Steam ---------- */
async function games() {
  await pool(Object.entries(GST), 6, async ([id, app]) => {
    const key = 'g:' + id; if (B[key]) return;
    for (const u of ['https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/' + app + '/header.jpg', 'https://cdn.akamai.steamstatic.com/steam/apps/' + app + '/header.jpg']) if (await imgOk(u)) { B[key] = u; return; }
    MISS.push(key);
  });
  // Spiele ohne Steam-Fassung: Titelbild aus der englischen Wikipedia (GWP: Spiel-id → Artikel)
  for (const [id, t] of Object.entries(GWP)) { const key = 'g:' + id; if (B[key]) continue; const u = await wpSum(t); if (u && await imgOk(u)) B[key] = u; else MISS.push(key); }
}

/* ---------- Comics: Open Library (US) und Nationalbibliothek/lobid (deutsch) ---------- */
const last = a => norm(a).split(' ').pop();
const isLatin = t => /^[\x20-\x7e’]+$/.test(t);
const enNames = s => [...new Set([s.n.replace(/\s*\(.*\)/, ''), ...s.al.filter(a => a.length >= 5 && isLatin(a) && !isCh(a))])];
async function olFind(name, au) {
  const nn = norm(name);
  const j = await get('https://openlibrary.org/search.json?limit=40&fields=title,subtitle,cover_i,author_name,first_publish_year,publisher&title=' + encodeURIComponent(name));
  await sleep(700);
  // Titel muss passen, ein Katalog-Autor dabei sein und ein Comic-Verlag (sonst kam z. B. ein Eishockey-Buch "Endgame")
  const D = ((j && j.docs) || []).filter(d => d.cover_i && norm(d.title).includes(nn) && (!au.length || (d.author_name || []).some(a => au.includes(last(a)))) && ((d.publisher || []).some(p => USPUB.test(p)) || (au.length > 1 && (d.author_name || []).filter(a => au.includes(last(a))).length > 1)));
  const by = {};
  for (const d of D) {
    const t = [d.title, d.subtitle].filter(Boolean).join(': '), at = t.toLowerCase().indexOf(name.toLowerCase());
    let v = volOf(at >= 0 ? t.slice(at + name.length) : t); if (!v && !/\b(vol(ume)?|book|band)\b/i.test(t)) v = 1;
    if (v && v <= 12 && !by[v]) by[v] = 'https://covers.openlibrary.org/b/id/' + d.cover_i + '-M.jpg';
  }
  return by;
}
// Wikipedia-Artikel zur Comic-Reihe/Geschichte: Artikelbild ist meist das Cover
async function wpComic(s) {
  if (generic(s)) return '';
  for (const name of enNames(s)) {
    const j = await get(WPA + '&generator=search&gsrlimit=6&gsrsearch=' + encodeURIComponent(name + ' comic'));
    const P = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index), nn = norm(name);
    const hit = P.find(p => p.thumbnail && (norm(p.title) === nn || norm(p.title) === nn + ' comics') && !isCh(p.title) && /comic|graphic novel|storyline|limited series|crossover|manga/i.test(p.description || '') && !/film|television|video game|character\b/i.test(p.description || ''));
    if (hit) return hit.thumbnail.source;
    await sleep(300);
  }
  return '';
}
// Apple Books (E-Books der Sammelbände), Autor muss passen
async function appleBook(s, n) {
  const au = s.au.map(last);
  for (const name of enNames(s).slice(0, 1)) {
    const j = await get('https://itunes.apple.com/search?media=ebook&limit=25&country=us&term=' + encodeURIComponent(name + (n > 1 ? ' vol. ' + n : '')));
    await sleep(3200);
    const nn = norm(name);
    const hit = ((j && j.results) || []).find(r => {
      const t = r.trackName || '', nt = norm(t); if (!r.artworkUrl100 || !nt.includes(nn)) return false;
      if (au.length && !au.some(a => norm(r.artistName || '').includes(a))) return false;
      if (!(r.genres || []).some(g => /comic|graphic novel|manga/i.test(g))) return false;
      const v = volOf(t.slice(Math.max(0, t.toLowerCase().indexOf(name.toLowerCase())) + name.length));
      return n === 1 ? (!v || v === 1) : v === n;
    });
    if (hit) return hit.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.');
  }
  return '';
}
async function usCovers(s) {
  const au = s.au.map(last);
  if (B[s.id] && (B[s.id + '#2'] || s.f.includes('1'))) return;
  const by = {};
  for (const name of enNames(s)) { const b = await olFind(name, au); for (const k in b) if (!by[k]) by[k] = b[k]; if (by[1] && by[2]) break; }
  if (!B[s.id] && by[1] && await imgOk(by[1] + '?default=false')) B[s.id] = by[1];
  if (!B[s.id]) { const u = await wpComic(s); if (u && await imgOk(u)) B[s.id] = u; }
  if (!B[s.id]) { const u = await appleBook(s, 1); if (u && await imgOk(u)) B[s.id] = u; }
  if (!B[s.id]) MISS.push(s.id + ' (US) ' + s.n);
  for (let n = 2; n <= 12; n++) { const k = s.id + '#' + n; if (!B[k] && by[n] && await imgOk(by[n] + '?default=false')) B[k] = by[n]; }
}
function dcRecords(xml) {
  return [...xml.matchAll(/<recordData>([\s\S]*?)<\/recordData>/g)].map(m => {
    const g = t => [...m[1].matchAll(new RegExp('<dc:' + t + '[^>]*>([\\s\\S]*?)</dc:' + t + '>', 'g'))].map(x => x[1].replace(/&amp;/g, '&').trim());
    return { title: g('title')[0] || '', cr: g('creator').concat(g('contributor')).join(' '), pub: g('publisher').join(' '), date: g('date').join(' '), isbn: g('identifier').map(i => ((i.match(/97[89][\d-]{10,16}/) || [''])[0]).replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)) || '' };
  });
}
// Titel passt, wenn der Reihenname am Anfang steht oder nach einem Sammel-Präfix ("Marvel Must-Have: Civil War")
const PREW = new Set(['batman', 'superman', 'wonder woman', 'justice league', 'jla', 'flash', 'green lantern', 'green arrow', 'spider man', 'x men', 'avengers', 'hulk', 'thor', 'daredevil', 'wolverine', 'deadpool', 'venom', 'star wars', 'marvel events', 'dc must have', 'iron man', 'captain america', 'fantastic four', 'doctor strange', 'joker', 'catwoman', 'supergirl', 'black panther']);
function deVol(t, names) {
  const nt = norm(t);
  for (const name of names) {
    const nn = norm(name); if (nn.length < 4) continue;
    const at = nt.indexOf(nn); if (at < 0) continue;
    const pre = nt.slice(0, at).trim();
    // Erlaubt vor dem Namen: Sammel-Präfix ("Marvel Must-Have") oder Figur/Reihe ("Batman: Das lange Halloween", "Star Wars: Thrawn")
    if (pre && !(pre.split(' ').length <= 3 && (/(^| )(marvel|dc|panini|must have|exklusiv|deluxe|collection|paperback|hardcover|sonderband|black label|graphic novel)( (der|die|das|the))?$/.test(pre) || PREW.has(pre)))) continue;
    const i = t.toLowerCase().indexOf(name.toLowerCase()), rest = i >= 0 ? t.slice(i + name.length) : nt.slice(at + nn.length);
    const v = volOf(rest) || (norm(rest) === '' ? 1 : 0);
    return { ok: 1, v };
  }
  return { ok: 0, v: 0 };
}
// Google Books direkt über die Cover-Adresse (ohne Such-Schnittstelle, die vom Server aus 429 liefert).
// Fehlt das Cover, liefert Google ein Platzhalterbild: einmal mit einer Unsinns-ISBN holen und vergleichen.
let GBPH = null;
async function gbBytes(u) { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000), redirect: 'follow' }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null; return Buffer.from(await r.arrayBuffer()); } catch (e) { return null; } }
const gbUrl = i => 'https://books.google.com/books/content?vid=ISBN' + i + '&printsec=frontcover&img=1&zoom=1&fife=w480';
async function gbDirect(i) {
  if (GBPH === null) { const p = await gbBytes(gbUrl('9780000000002')); GBPH = p ? p : false; }
  const b = await gbBytes(gbUrl(i)); if (!b || b.length < 1500) return '';
  if (GBPH && b.length === GBPH.length && b.equals(GBPH)) return '';
  return gbUrl(i);
}
// Google Books: Titelbild zu einer ISBN (nur wenn Google eins hat; bei 429 für den Rest des Laufs aus)
let GBOFF = 0;
async function gbImg(i) { const u = await gbApi(i); return u || gbDirect(i); }
async function gbApi(i) {
  if (GBOFF > 2) return '';
  try {
    const r = await fetch('https://www.googleapis.com/books/v1/volumes?q=isbn:' + i, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { GBOFF++; return ''; }
    if (!r.ok) return '';
    const j = await r.json(), il = (((j.items || [])[0] || {}).volumeInfo || {}).imageLinks;
    const u = il && (il.thumbnail || il.smallThumbnail); if (!u) return '';
    return u.replace(/^http:/, 'https:').replace(/&edge=curl/, '').replace(/zoom=\d/, 'zoom=1');
  } catch (e) { return ''; }
}
// Alle Quellen zu einer ISBN der Reihe nach, das erste Bild, das wirklich lädt
async function isbnCover(i) {
  const L = /^9783/.test(i) ? deUrls(i) : ['https://images.penguinrandomhouse.com/cover/' + i, 'https://covers.openlibrary.org/b/isbn/' + i + '-L.jpg?default=false'];
  for (const u of L) if (await imgOk(u)) return u;
  const g = await gbImg(i); if (g && await imgOk(g)) return g;
  if (!/^9783/.test(i)) { const a = isbn10(i) ? 'https://images-na.ssl-images-amazon.com/images/P/' + isbn10(i) + '.01.LZZZZZZZ.jpg' : ''; if (a && await imgOk(a)) return a; }
  return '';
}
// Cover-Adressen zu einer ISBN (wie tools/de.mjs): Nationalbibliothek, Amazon (ISBN-10), Open Library
const isbn10 = i => { if (!/^978\d{10}$/.test(i)) return ''; const c = i.slice(3, 12); let t = 0; for (let k = 0; k < 9; k++) t += (10 - k) * +c[k]; const d = (11 - t % 11) % 11; return c + (d === 10 ? 'X' : d); };
const deUrls = i => ['https://portal.dnb.de/opac/mvb/cover?isbn=' + i, ...(isbn10(i) ? ['https://images-na.ssl-images-amazon.com/images/P/' + isbn10(i) + '.01.LZZZZZZZ.jpg'] : []), 'https://covers.openlibrary.org/b/isbn/' + i + '-L.jpg?default=false'];
// Alle deutschen Ausgaben (de.json, vorher von tools/de.mjs geschrieben): geprüfte Cover der Katalog-Reihen übernehmen, Hauptausgabe vor Varianten
function fromDe() {
  let D = null; try { D = JSON.parse(fs.readFileSync(ROOT + 'de.json', 'utf8')); } catch (e) { return; }
  let n = 0;
  for (const x of D.s || []) {
    if (!x.sid) continue;
    const by = {};
    for (const b of x.b) if (b.n && b.c) (by[b.n] = by[b.n] || []).push(b);
    // Reihe ohne Bandnummern (Einzelband, Sammelband): älteste Ausgabe mit Cover als Band 1
    if (!x.b.some(b => b.n)) { const L = x.b.filter(b => b.c && !b.x).sort((a, b) => String(a.d || '9999').localeCompare(String(b.d || '9999'))); if (L.length && !by[1]) by[1] = [L[0]]; }
    for (const [v, L] of Object.entries(by)) {
      const key = x.sid + '#' + v + '@de'; if ((K.CV || {})[key]) continue; // de.json geht vor geratenen Treffern
      L.sort((a, b) => (!!a.x - !!b.x) || (/^9783741/.test(b.isbn) - /^9783741/.test(a.isbn)));
      B[key] = L[0].c; n++; delete B['nde:' + x.sid];
    }
  }
  LOG.push('Aus de.json übernommen: ' + n + ' deutsche Cover');
}
async function deCovers(s) {
  if (B[s.id + '#1@de'] || B['nde:' + s.id]) return;
  const gen = generic(s), AU = s.au.map(last), auOk = txt => !AU.length || AU.some(a => norm(txt).includes(a));
  const names = [...new Set([s.n.replace(/\s*\(.*\)/, ''), ...s.al.filter(a => a.length >= 5 && !isCh(a))])], C = {};
  for (const [k, i] of Object.entries(K.DEI || {})) if (k.startsWith(s.id + '#')) C[+k.split('#')[1]] = [{ isbn: i, sc: 9 }];
  let any = false;
  for (const name of names.slice(0, 3)) {
    const xml = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=oai_dc&maximumRecords=100&query=' + encodeURIComponent('tit="' + name.replace(/"/g, '') + '"'), 'text');
    for (const r of dcRecords(xml || '')) {
      const t = r.title.replace(/\s+\/\s+.*$/, ''); if (!r.isbn) continue;
      if (gen && !auOk(r.cr + ' ' + r.title)) continue;
      if (!DEPUB.test(r.pub) && !DEISBN.test(r.isbn)) continue; // nur Comic-Verlage
      const m = deVol(t, names); if (!m.ok) continue;
      any = true;
      if (m.v > 40) continue;
      // Ohne Bandnummer (deutscher Untertitel, Einzelband): Kandidat für Band 1, aber hinter nummerierten Treffern; älteste Ausgabe zuerst
      (C[m.v || 1] = C[m.v || 1] || []).push({ isbn: r.isbn, sc: (/panini/i.test(r.pub) ? 2 : 0) + (/^9783/.test(r.isbn) ? 1 : 0) - (m.v ? 0 : 3), d: r.date });
    }
    const lj = await get('https://lobid.org/resources/search?format=json&size=100&q=' + encodeURIComponent('title:"' + name.replace(/"/g, '') + '"'));
    for (const v of (lj && lj.member) || []) {
      const t = [v.title, ...(v.otherTitleInformation || [])].join(': ');
      const isbn = (v.isbn || []).map(i => String(i).replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)); if (!isbn) continue;
      const m = deVol(t, names); if (!m.ok) continue;
      if (gen && !auOk(JSON.stringify(v.contribution || '') + ' ' + (v.responsibilityStatement || ''))) continue;
      if (!DEPUB.test(JSON.stringify(v.publication || '')) && !DEISBN.test(isbn)) continue; // nur Comic-Verlage
      any = true;
      const part = (v.isPartOf || [])[0], n0 = +(part && part.numbering) || m.v, n = n0 || 1; if (n > 40) continue;
      const pub = ((v.publication || [])[0] || {}).publishedBy || [];
      (C[n] = C[n] || []).push({ isbn, sc: (/panini/i.test(pub.join(' ')) ? 2 : 0) + (/^9783/.test(isbn) ? 1 : 0) - (n0 ? 0 : 3), d: ((v.publication || [])[0] || {}).startDate || '' });
    }
    if (C[1]) break;
  }
  for (const [n, L] of Object.entries(C)) {
    const key = s.id + '#' + n + '@de'; if (B[key]) continue;
    const seen = new Set();
    for (const h of L.sort((a, b) => b.sc - a.sc || String(a.d || '9999').localeCompare(String(b.d || '9999')))) {
      if (seen.has(h.isbn)) continue; seen.add(h.isbn);
      const ok = await isbnCover(h.isbn);
      if (ok) { B[key] = ok; break; }
      if (seen.size >= 3) break;
    }
  }
  if (!any) B['nde:' + s.id] = 1; else delete B['nde:' + s.id]; // nde = gibt es nicht auf Deutsch
  if (!B[s.id + '#1@de'] && any) MISS.push(s.id + ' (deutsch Band 1) ' + s.n);
}
// Von Hand geprüfte Cover (katalog.js CV: Schlüssel → ISBN oder Bildadresse), gehen immer vor
async function curated() {
  for (const [k, v] of Object.entries(K.CV || {})) {
    let hit = '';
    if (/^https?:/.test(v)) { if (await imgOk(v)) hit = v; } else hit = await isbnCover(v);
    if (hit) B[k] = hit; else LOG.push('Von Hand eingetragenes Cover lädt nicht: ' + k + ' ' + v);
  }
}
// Gesucht am (Reihe → Datum): Reihen ohne Treffer werden erst nach 4 Tagen wieder gesucht, sonst
// verbraucht jeder Lauf seine Zeit mit denselben erfolglosen Suchen und kommt nie bis ans Ende des Katalogs
const TV = 2; // bei geänderten Suchregeln hochzählen: dann wird alles Unfertige sofort neu gesucht
const TRY = Object.assign({}, (old.v === 3 && old.tv === TV && old.t) || {}), TODAY = new Date().toISOString().slice(0, 10);
const daysAgo = d => d ? (Date.parse(TODAY) - Date.parse(d)) / 864e5 : 999;
const done = s => !!B[s.id] && (!!B[s.id + '#1@de'] || !!B['nde:' + s.id]);

// Originalcover der Manga (Japan/Korea) aus der englischen Wikipedia (dort meist das Cover von Band 1 der Originalausgabe),
// Schlüssel jp:<reihe>. Marvin 02.01.2027: ohne deutsches Cover wahlweise englisch oder japanisch zeigen.
async function jpCovers() {
  const L = K.SER.filter(s => s.pub === 'manga' && !B['jp:' + s.id] && daysAgo(TRY['jp:' + s.id]) >= 7);
  await pool(L, 4, async s => {
    const ns = new Set(enNames(s).map(norm));
    for (const name of enNames(s).slice(0, 2)) {
      const j = await get(WPA + '&generator=search&gsrlimit=6&gsrsearch=' + encodeURIComponent(name + ' manga'));
      const P = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
      const hit = P.find(p => p.thumbnail && ns.has(norm(p.title.replace(/\s*\((manga|manhwa|webtoon|comics?)\)$/i, ''))) && /manga|manhwa|webtoon|manhua/i.test(p.description || '') && !/film|video game|character|anime television|tv series|novel series|light novel/i.test(p.description || ''));
      if (hit) { const u = hit.thumbnail.source; if (await imgOk(u)) { B['jp:' + s.id] = u; break; } }
      await sleep(300);
    }
    TRY['jp:' + s.id] = TODAY;
  });
  LOG.push('Originalcover Manga: ' + K.SER.filter(s => s.pub === 'manga' && B['jp:' + s.id]).length + ' von ' + K.SER.filter(s => s.pub === 'manga').length);
}
async function comics() {
  await curated();
  fromDe();
  // Zuerst nie gesuchte Reihen, dann die am längsten nicht gesuchten; fertige und kürzlich erfolglose überspringen
  const L = K.SER.filter(s => !done(s) && daysAgo(TRY[s.id]) >= 4).sort((a, b) => daysAgo(TRY[b.id]) - daysAgo(TRY[a.id]));
  LOG.push('Comic-Reihen zu suchen: ' + L.length + ' (fertig ' + K.SER.filter(done).length + ', kürzlich ohne Treffer ' + K.SER.filter(s => !done(s) && daysAgo(TRY[s.id]) < 4).length + ')');
  await pool(L, 5, async s => { await usCovers(s); await deCovers(s); TRY[s.id] = TODAY; });
}

const t0 = T0, sec = () => ((Date.now() - t0) / 1000) | 0;
await films(); LOG.push('Filme fertig nach ' + sec() + ' s'); console.log(LOG.at(-1));
await fkFilms(); LOG.push('Filmklassiker fertig nach ' + sec() + ' s'); console.log(LOG.at(-1));
await games(); LOG.push('Spiele fertig nach ' + sec() + ' s');
await jpCovers(); LOG.push('Manga-Originalcover fertig nach ' + sec() + ' s'); console.log(LOG.at(-1));
await comics(); LOG.push('Comics fertig nach ' + sec() + ' s'); console.log(LOG.join('\n'));
const sorted = Object.fromEntries(Object.entries(B).sort((a, b) => a[0] < b[0] ? -1 : 1));
// Gesperrte und von Hand als falsch markierte Bilder nie übernehmen
for (const [k, u] of Object.entries(K.CVX || {})) if (B[k] === u || u === '*') delete B[k];
for (const [k, u] of Object.entries(B)) if (XBAD.has(u)) delete B[k];
for (const k of Object.keys(sorted)) if (!(k in B)) delete sorted[k];
const same = JSON.stringify(sorted) === JSON.stringify(old.b || {}) && old.v === 3;
fs.writeFileSync(OUT, JSON.stringify({ v: 3, at: same ? old.at : new Date().toISOString().slice(0, 10), x: [...XBAD].sort(), tv: TV, t: TRY, b: sorted }, null, 0) + '\n');
fs.writeFileSync(ROOT + 'bilder-fehlen.txt', LOG.join('\n') + '\n\nOhne Bild (Stand ' + new Date().toISOString().slice(0, 10) + '):\n' + MISS.sort().join('\n') + '\n');
const n = k => Object.keys(sorted).filter(x => k(x)).length;
console.log('Filme', n(x => x.startsWith('f:')), 'von', K.FILM.length, '| Spiele', n(x => x.startsWith('g:')), '| US-Cover', n(x => !x.includes(':') && !x.includes('@')), '| deutsche Cover', n(x => x.endsWith('@de')), '| fehlen', MISS.length);
