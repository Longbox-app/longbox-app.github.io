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
const WPT = grab('WPT'), FEN = grab('FEN'), GST = grab('GST');

const OUT = ROOT + 'bilder.json';
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const B = Object.assign({}, old.b || {}), MISS = [];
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
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const x = items[i++]; try { await f(x); } catch (e) { console.log('Fehler', x && (x.id || x), e.message); } } })); }
function volOf(text) {
  const s = String(text || '');
  let m = s.match(/(?:band|bd\.?|vol\.?|volume|nr\.?|no\.?|teil|book|#)\s*(\d{1,3})\b/i);
  if (m) return +m[1];
  m = s.match(/^\s*[.;,:]?\s*(\d{1,3})\b/) || s.match(/\s(\d{1,3})\s*(?:[:\-–(]|$)/);
  return m && +m[1] < 400 ? +m[1] : 0;
}

/* ---------- Filme: Wikipedia, sonst iTunes ---------- */
const WPA = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages|description&piprop=thumbnail&pithumbsize=500&pilicense=any';
async function films() {
  const T = [...new Set(Object.values(WPT))], wp = {};
  for (let i = 0; i < T.length; i += 50) {
    const ts = T.slice(i, i + 50), j = await get(WPA + '&redirects=1&pilimit=50&titles=' + encodeURIComponent(ts.join('|')));
    const q = (j && j.query) || {}, mp = {}, img = {};
    (q.normalized || []).concat(q.redirects || []).forEach(x => { mp[x.from] = x.to; });
    (q.pages || []).forEach(p => { if (p.thumbnail) img[p.title] = p.thumbnail.source; });
    ts.forEach(t => { let r = t; for (let k = 0; k < 3 && mp[r]; k++) r = mp[r]; wp[t] = img[r] || ''; });
  }
  await pool(K.FILM, 4, async f => {
    const key = 'f:' + f.id; if (B[key]) return;
    const y = f.d.slice(0, 4), serie = f.t === 's';
    let u = WPT[f.id] ? wp[WPT[f.id]] : '';
    if (!u) {
      const q = (FEN[f.id] || f.n.replace(/\s*\(.*\)/, '')) + (serie ? ' TV series' : ' ' + y + ' film');
      const j = await get(WPA + '&generator=search&gsrlimit=6&gsrsearch=' + encodeURIComponent(q));
      const P = ((j && j.query && j.query.pages) || []).sort((a, b) => a.index - b.index);
      const hit = P.find(p => p.thumbnail && (serie ? /series|miniseries|show/i : new RegExp('\\b' + y + '\\b.*film|film.*\\b' + y + '\\b', 'i')).test(p.description || ''));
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

/* ---------- Spiele: Steam ---------- */
async function games() {
  await pool(Object.entries(GST), 6, async ([id, app]) => {
    const key = 'g:' + id; if (B[key]) return;
    for (const u of ['https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/' + app + '/header.jpg', 'https://cdn.akamai.steamstatic.com/steam/apps/' + app + '/header.jpg']) if (await imgOk(u)) { B[key] = u; return; }
    MISS.push(key);
  });
}

/* ---------- Comics: Open Library (US) und Nationalbibliothek/lobid (deutsch) ---------- */
const last = a => norm(a).split(' ').pop();
async function usCovers(s) {
  const name = s.n.replace(/\s*\(.*\)/, ''), nn = norm(name), au = s.au.map(last);
  if (B[s.id] && B[s.id + '#2']) return;
  const j = await get('https://openlibrary.org/search.json?limit=40&fields=title,subtitle,cover_i,author_name,first_publish_year&title=' + encodeURIComponent(name));
  const D = ((j && j.docs) || []).filter(d => d.cover_i && norm(d.title).startsWith(nn) && (!au.length || (d.author_name || []).some(a => au.includes(last(a)))));
  const by = {};
  for (const d of D) {
    const t = [d.title, d.subtitle].filter(Boolean).join(': ');
    let v = volOf(t.slice(name.length)); if (!v && !/\b(vol(ume)?|book|band)\b/i.test(t)) v = 1;
    if (v && v <= 12 && !by[v]) by[v] = 'https://covers.openlibrary.org/b/id/' + d.cover_i + '-M.jpg';
  }
  if (!B[s.id]) { if (by[1] && await imgOk(by[1] + '?default=false')) B[s.id] = by[1]; else MISS.push(s.id + ' (US) ' + s.n); }
  for (let n = 2; n <= 12; n++) { const k = s.id + '#' + n; if (!B[k] && by[n] && await imgOk(by[n] + '?default=false')) B[k] = by[n]; }
}
function dcRecords(xml) {
  return [...xml.matchAll(/<recordData>([\s\S]*?)<\/recordData>/g)].map(m => {
    const g = t => [...m[1].matchAll(new RegExp('<dc:' + t + '[^>]*>([\\s\\S]*?)</dc:' + t + '>', 'g'))].map(x => x[1].replace(/&amp;/g, '&').trim());
    return { title: g('title')[0] || '', pub: g('publisher').join(' '), date: g('date').join(' '), isbn: g('identifier').map(i => ((i.match(/97[89][\d-]{10,16}/) || [''])[0]).replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)) || '' };
  });
}
async function deCovers(s) {
  const name = s.n.replace(/\s*\(.*\)/, ''), nn = norm(name), C = {};
  for (const [k, i] of Object.entries(K.DEI || {})) if (k.startsWith(s.id + '#')) C[+k.split('#')[1]] = [{ isbn: i, sc: 9 }];
  const xml = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=oai_dc&maximumRecords=100&query=' + encodeURIComponent('tit="' + name.replace(/"/g, '') + '"'), 'text');
  let any = false;
  for (const r of dcRecords(xml || '')) {
    const t = r.title.replace(/\s+\/\s+.*$/, ''); if (!norm(t).startsWith(nn) || !r.isbn) continue;
    any = true;
    const v = volOf(t.slice(name.length)) || (norm(t) === nn ? 1 : 0); if (!v || v > 40) continue;
    (C[v] = C[v] || []).push({ isbn: r.isbn, sc: (/panini/i.test(r.pub) ? 2 : 0) + (/^9783/.test(r.isbn) ? 1 : 0) });
  }
  const lj = await get('https://lobid.org/resources/search?format=json&size=100&q=' + encodeURIComponent('title:"' + name.replace(/"/g, '') + '"'));
  for (const v of (lj && lj.member) || []) {
    const t = [v.title, ...(v.otherTitleInformation || [])].join(': '); if (!norm(t).startsWith(nn)) continue;
    const isbn = (v.isbn || []).map(i => String(i).replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)); if (!isbn) continue;
    any = true;
    const part = (v.isPartOf || [])[0], n = +(part && part.numbering) || volOf(t.slice(name.length)) || (norm(v.title) === nn ? 1 : 0); if (!n || n > 40) continue;
    const pub = ((v.publication || [])[0] || {}).publishedBy || [];
    (C[n] = C[n] || []).push({ isbn, sc: (/panini/i.test(pub.join(' ')) ? 2 : 0) + (/^9783/.test(isbn) ? 1 : 0) });
  }
  for (const [n, L] of Object.entries(C)) {
    const key = s.id + '#' + n + '@de'; if (B[key]) continue;
    const seen = new Set();
    for (const h of L.sort((a, b) => b.sc - a.sc)) {
      if (seen.has(h.isbn)) continue; seen.add(h.isbn);
      const u = 'https://portal.dnb.de/opac/mvb/cover?isbn=' + h.isbn;
      if (await imgOk(u)) { B[key] = u; break; }
      if (seen.size >= 3) break;
    }
  }
  if (!any) B['nde:' + s.id] = 1; else delete B['nde:' + s.id]; // nde = gibt es nicht auf Deutsch
  if (!B[s.id + '#1@de'] && any) MISS.push(s.id + ' (deutsch Band 1) ' + s.n);
}
async function comics() {
  await pool(K.SER, 3, async s => { await usCovers(s); await deCovers(s); });
}

const t0 = Date.now();
await films(); console.log('Filme fertig', ((Date.now() - t0) / 1000) | 0, 's');
await games(); console.log('Spiele fertig');
await comics(); console.log('Comics fertig', ((Date.now() - t0) / 1000) | 0, 's');
const sorted = Object.fromEntries(Object.entries(B).sort((a, b) => a[0] < b[0] ? -1 : 1));
const same = JSON.stringify(sorted) === JSON.stringify(old.b || {});
fs.writeFileSync(OUT, JSON.stringify({ at: same ? old.at : new Date().toISOString().slice(0, 10), b: sorted }, null, 0) + '\n');
fs.writeFileSync(ROOT + 'bilder-fehlen.txt', 'Ohne Bild (Stand ' + new Date().toISOString().slice(0, 10) + '):\n' + MISS.sort().join('\n') + '\n');
const n = k => Object.keys(sorted).filter(x => k(x)).length;
console.log('Filme', n(x => x.startsWith('f:')), 'von', K.FILM.length, '| Spiele', n(x => x.startsWith('g:')), '| US-Cover', n(x => !x.includes(':') && !x.includes('@')), '| deutsche Cover', n(x => x.endsWith('@de')), '| fehlen', MISS.length);
