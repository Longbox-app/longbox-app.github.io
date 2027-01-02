// Alle deutschen Ausgaben von DC, Marvel, Star Wars und Skybound bei Panini (und anderen Verlagen) der letzten Jahre
// aus der Nationalbibliothek, dazu alles von Daniel Warren Johnson. Schreibt de.json:
// {at, s: [{k, t, p, sid, b: [{n, isbn, d, x}]}], log, raw}. x = Zusatz (Untertitel), d = Termin (YYYY-MM[-DD]) bzw. Jahr.
// Läuft in der GitHub-Aufgabe "Bilder holen". Cover kommen in der App direkt über portal.dnb.de/opac/mvb/cover?isbn=…
import fs from 'node:fs';
import vm from 'node:vm';
const ROOT = new URL('..', import.meta.url).pathname;
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(ROOT + 'katalog.js', 'utf8'), ctx);
const K = ctx.window.KAT;
const UA = { 'User-Agent': 'LongboxDe/1.0 (https://longbox-app.github.io)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const LOG = [], RAW = [];
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.text(); if (r.status < 500 && r.status !== 429) { LOG.push('HTTP ' + r.status + ' ' + url.slice(0, 120)); return ''; } } catch (e) { }
    await sleep(2000 * (i + 1));
  }
  LOG.push('keine Antwort ' + url.slice(0, 120)); return '';
}
// Nichtsortierzeichen (&#152;Der&#156;) und Entities entfernen
const un = t => t.replace(/&#15[26];|[\u0098\u009c]/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
export function records(xml) {
  return [...xml.matchAll(/<record[^>]*type="Bibliographic"[^>]*>([\s\S]*?)<\/record>/g)].map(m => {
    const df = {};
    for (const d of m[1].matchAll(/<datafield tag="(\d{3})"[^>]*>([\s\S]*?)<\/datafield>/g)) {
      const sf = {}; for (const x of d[2].matchAll(/<subfield code="(.)">([\s\S]*?)<\/subfield>/g)) (sf[x[1]] = sf[x[1]] || []).push(un(x[2]).trim());
      (df[d[1]] = df[d[1]] || []).push(sf);
    }
    const f = (tag, c, i = 0) => ((df[tag] || [])[i] || {})[c] ? df[tag][i][c].join(' ') : '';
    const isbn = (df['020'] || []).map(x => ((x.a || x[9] || [''])[0].match(/97[89][\d-]{10,16}/) || [''])[0].replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)) || '';
    // Bandzählung steht je nach Datensatz in 245 n, 490 v, 800/810/830 v, 773 g/q oder 250 a
    const vol = [f('245', 'n'), f('490', 'v'), f('830', 'v'), f('800', 'v'), f('810', 'v'), f('773', 'q'), f('773', 'g'), f('250', 'a')].join(' | ');
    return { df, isbn, a: f('245', 'a'), n: f('245', 'n'), p: f('245', 'p'), b: f('245', 'b'), vol,
      ser: f('490', 'a') || f('830', 'a') || f('800', 't') || f('773', 't'), v: f('264', 'b') || f('260', 'b'), y: f('264', 'c') || f('260', 'c'), d263: f('263', 'a'),
      per: [...(df['100'] || []), ...(df['700'] || [])].map(x => (x.a || [''])[0]).join('; ') };
  });
}
// Cover zu einer ISBN: Nationalbibliothek (MVB), sonst Amazon (ISBN-10, leeres Bild = 43 Byte), sonst Open Library
export const isbn10 = i => { if (!/^978\d{10}$/.test(i)) return ''; const c = i.slice(3, 12); let s = 0; for (let k = 0; k < 9; k++) s += (10 - k) * +c[k]; const d = (11 - s % 11) % 11; return c + (d === 10 ? 'X' : d); };
export const coverUrls = i => ['https://portal.dnb.de/opac/mvb/cover?isbn=' + i, ...(isbn10(i) ? ['https://images-na.ssl-images-amazon.com/images/P/' + isbn10(i) + '.01.LZZZZZZZ.jpg'] : []), 'https://covers.openlibrary.org/b/isbn/' + i + '-L.jpg?default=false'];
async function imgOk(url) {
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000), redirect: 'follow' }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return false; return (await r.arrayBuffer()).byteLength > 1500; } catch (e) { return false; }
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
// Google Books (ohne Schlüssel; bei wiederholtem 429 für den Rest des Laufs aus)
let GBOFF = 0; export const SRC = { dnb: 0, google: 0, amazon: 0, ol: 0 };
async function gbImg(i) { const u = await gbApi(i); return u || gbDirect(i); }
async function gbApi(i) {
  if (GBOFF > 2) return '';
  try {
    const r = await fetch('https://www.googleapis.com/books/v1/volumes?q=isbn:' + i, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { GBOFF++; return ''; }
    if (!r.ok) return '';
    const j = await r.json(), il = (((j.items || [])[0] || {}).volumeInfo || {}).imageLinks, u = il && (il.thumbnail || il.smallThumbnail);
    return u ? u.replace(/^http:/, 'https:').replace(/&edge=curl/, '').replace(/zoom=\d/, 'zoom=1') : '';
  } catch (e) { return ''; }
}
async function coverOf(i) {
  const [dnb, amz, ol] = coverUrls(i).length === 3 ? coverUrls(i) : [coverUrls(i)[0], '', coverUrls(i)[1]];
  if (await imgOk(dnb)) { SRC.dnb++; return dnb; }
  const g = await gbImg(i); if (g && await imgOk(g)) { SRC.google++; return g; }
  if (await imgOk(ol)) { SRC.ol++; return ol; }
  if (amz && await imgOk(amz)) { SRC.amazon++; return amz; }
  return '';
}
export function volNo(s) {
  const t = String(s || '');
  const m = t.match(/(?:band|bd\.?|teil|vol\.?|nr\.?|#)\s*(\d{1,3})\b/i) || t.match(/(?:^|[|;\s])(\d{1,3})(?:\s*$|\s*[|;])/);
  return m ? +m[1] : 0;
}
const KW = [
  ['dc', /\b(batman|superman|wonder woman|justice league|flash|green lantern|green arrow|aquaman|joker|harley quinn|catwoman|nightwing|robin|supergirl|shazam|absolute|dc |detective comics|suicide squad|black adam|peacemaker|titans|poison ivy|zatanna|constantine|swamp thing|sandman|watchmen)/],
  ['marvel', /\b(marvel|spider|x men|avengers|hulk|thor|captain america|captain marvel|iron man|deadpool|wolverine|venom|daredevil|fantastic four|black panther|loki|guardians|moon knight|punisher|doctor strange|thunderbolts|carnage|miles morales|gwen|ms marvel|scarlet witch|black widow|hawkeye|silver surfer|thanos|x force|new mutants|storm|magneto|cyclops|phoenix|eternals|elektra|ghost rider|blade|she hulk|ant man|namor|nick fury)/],
  ['starwars', /\bstar wars\b/],
  ['sky', /\b(transformers|g i joe|gi joe|void rivals|energon)/]
];
const BAD = /\b(pixi|malbuch|ausmal|sticker|kalender|bilderbuch|wimmel|kochbuch|lexikon|enzyklopadie|encyclopedia|artbook|the art of|making of|quiz|ratsel|lernen|erstleser|lesestart|puzzle|poster|postkarten|notizbuch|tagebuch)\b/;
const CHN = new Set(Object.values(K.CH).map(c => norm(c[0])));
// Katalog-Reihe nur, wenn der Titel mit ihrem Namen beginnt (vorher ordnete "Der Kult" NANA Batman zu)
const SERN = K.SER.map(s => ({ s, ns: [s.n.replace(/\s*\(.*\)/, ''), ...s.al].map(norm).filter(n => n.length >= 6 && !CHN.has(n)) }));
export function catOf(t) { let hit = null, best = 0; for (const x of SERN) for (const n of x.ns) if (n.length > best && (t === n || t.startsWith(n + ' '))) { hit = x.s; best = n.length; } return hit; }
export function pubOf(t) { for (const [p, re] of KW) if (re.test(t)) return p; return ''; }
function dateOf(r) { const m = String(r.d263 || '').match(/^(20\d\d)(\d\d)(\d\d)?/); if (m) return m[1] + '-' + m[2] + (m[3] ? '-' + m[3] : ''); const y = String(r.y).match(/(19|20)\d\d/); return y ? y[0] : ''; }
// Reihenname: Gesamttitel (490/830) bzw. 245 a ohne Bandangabe am Ende
export function serName(r) {
  let t = (r.ser || r.a || '').replace(/\s*[:/;.,]\s*$/, '');
  t = t.replace(/\s*[-–,;:]?\s*(?:band|bd\.?|teil|vol\.?|nr\.?|#)\s*\d{1,3}\s*$/i, '').replace(/\s+\d{1,3}\s*$/, '').trim();
  return t;
}
// Von Hand zugeordnete deutsche ISBNs (katalog.js DEI: "reihe#band" → ISBN), z. B. Zdarskys Captain America,
// das Panini erst als "Captain America", ab Band 4 als "Captain America (2. Serie)" führt
const DEIR = new Map(Object.entries(K.DEI || {}).map(([k, i]) => [String(i), k.split('#')]));
export function run(recs, { dwj = new Set() } = {}) {
  const S = new Map();
  for (const r of recs) {
    if (!r.isbn) continue;
    const dr = DEIR.get(r.isbn), dcs = dr && K.SER.find(x => x.id === dr[0]);
    if (dcs) {
      const k = 'katalog ' + dcs.id, s = S.get(k) || { k, t: dcs.n, p: dcs.pub, sid: dcs.id, b: [] }; S.set(k, s);
      if (!s.b.some(x => x.isbn === r.isbn)) s.b.push({ n: +dr[1] || 0, isbn: r.isbn, d: dateOf(r), x: '', v: '' });
      continue;
    }
    const name = serName(r); if (!name) continue;
    const nt = norm(name + ' ' + r.b + ' ' + r.p);
    if (BAD.test(nt) || /\(manga\)/i.test(name + ' ' + r.a)) continue;
    const isDwj = dwj.has(r.isbn) || /johnson, daniel warren/i.test(r.per);
    const cs = catOf(norm(name).replace(/^(der|die|das|the) /, '')), p = cs ? cs.pub : pubOf(nt) || (isDwj ? 'andere' : '');
    if (!p || !['dc', 'marvel', 'starwars', 'sky', 'andere', 'image', 'dh'].includes(p) || (p === 'andere' && !isDwj && !cs)) continue;
    const k = norm(name).replace(/^(der|die|das|the) /, '');
    const s = S.get(k) || { k, t: name, p, sid: cs ? cs.id : '', b: [] }; S.set(k, s);
    if (s.b.some(x => x.isbn === r.isbn)) continue;
    const x = [r.p, r.b].filter(Boolean).join(': ').replace(/\s*[:/;]\s*$/, '');
    s.b.push({ n: volNo(r.vol) || volNo(r.a.slice(name.length)) || 0, isbn: r.isbn, d: dateOf(r), x: x.slice(0, 90), v: (r.v || '').replace(/\s*[:;,]\s*$/, '').slice(0, 30) });
  }
  const out = [...S.values()].filter(s => s.b.length);
  for (const s of out) s.b.sort((a, b) => (a.n || 999) - (b.n || 999) || (a.d < b.d ? -1 : 1));
  return out.sort((a, b) => a.t.localeCompare(b.t, 'de'));
}

// Manga (02.01.2027, Marvin: deutsche Cover, die meisten Manga gibt es auf Deutsch): je Katalog-Manga eine Titelsuche,
// nur Manga-Verlage, Reihenname muss genau passen (kein "Perfect Edition", kein Artbook, keine Light Novel)
export const MGPUB = /carlsen|egmont|tokyopop|kaz[eé]|crunchyroll|altraverse|panini|manga cult|hayabusa|dokico|reprodukt|ehapa|planet manga|schreiber|cross cult|splitter|skinless|loewe|feest|delfinium|j-novel|papertoons|toon|manhwa/i;
const MGBAD = /\b(light novel|roman|artbook|art book|fanbook|guidebook|databook|anime comic|kochbuch|kalender|postkarten|notizbuch|malbuch|sticker|quiz|official|charakterbuch|character book|the art of)\b/;
export const mgNames = s => [...new Set([s.n.replace(/\s*\(.*\)/, ''), ...s.al].map(n => norm(n).replace(/^(der|die|das|the) /, '')).filter(n => n.length >= 3))];
export function runManga(bySid) {
  const out = [];
  for (const [sid, recs] of Object.entries(bySid)) {
    const s = K.SER.find(x => x.id === sid); if (!s) continue;
    const ns = new Set(mgNames(s)), b = [];
    for (const r of recs) {
      if (!r.isbn || b.some(x => x.isbn === r.isbn)) continue;
      if (!MGPUB.test(r.v || '')) continue;
      const name = serName(r), nn = norm(name).replace(/^(der|die|das|the) /, '');
      if (!ns.has(nn) || MGBAD.test(norm(name + ' ' + r.b + ' ' + r.p))) continue;
      const x = [r.p, r.b].filter(Boolean).join(': ').replace(/\s*[:/;]\s*$/, '');
      b.push({ n: volNo(r.vol) || volNo(r.a.slice(name.length)) || 0, isbn: r.isbn, d: dateOf(r), x: x.slice(0, 90), v: (r.v || '').replace(/\s*[:;,]\s*$/, '').slice(0, 30) });
    }
    if (!b.length) continue;
    b.sort((a, c) => (a.n || 999) - (c.n || 999) || (a.d < c.d ? -1 : 1));
    out.push({ k: 'manga ' + sid, t: s.n, p: 'manga', sid, b });
  }
  return out;
}
if (process.argv[1] && process.argv[1].endsWith('de.mjs')) {
  const now = new Date(), Y = now.getFullYear(), all = [], dwj = new Set();
  const Q = [];
  for (let y = Y - 3; y <= Y + 1; y++) Q.push('vlg="Panini" and jhr=' + y);
  Q.push('per="Johnson, Daniel Warren"');
  for (const q of Q) {
    for (let start = 1; start <= 6001; start += 100) {
      const xml = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml&maximumRecords=100&startRecord=' + start + '&query=' + encodeURIComponent(q));
      const R = records(xml || '');
      for (const r of R) { all.push(r); if (q.startsWith('per=')) dwj.add(r.isbn); }
      const tot = +((xml || '').match(/<numberOfRecords>(\d+)<\/numberOfRecords>/) || [])[1] || 0;
      if (start + 100 > tot) { LOG.push(q + ': ' + tot + ' Treffer'); break; }
      await sleep(350);
    }
  }
  const s = run(all, { dwj });
  // Manga je Reihe (höchstens 15 Min.)
  const MDL = Date.now() + 15 * 60e3, bySid = {}; let mq = 0, mr = 0;
  for (const ms of K.SER.filter(x => x.pub === 'manga')) {
    if (Date.now() > MDL) { LOG.push('Manga: Zeit abgelaufen nach ' + mq + ' Reihen'); break; }
    for (const nm of [ms.n.replace(/\s*\(.*\)/, ''), ...ms.al].filter(n => n.length >= 3).slice(0, 2)) {
      for (let start = 1; start <= 401; start += 100) {
        const xml = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml&maximumRecords=100&startRecord=' + start + '&query=' + encodeURIComponent('tit="' + nm.replace(/"/g, '') + '"'));
        const R = records(xml || ''); (bySid[ms.id] = bySid[ms.id] || []).push(...R); mr += R.length;
        const tot = +((xml || '').match(/<numberOfRecords>(\d+)<\/numberOfRecords>/) || [])[1] || 0;
        await sleep(300); if (start + 100 > tot) break;
      }
    }
    mq++;
  }
  const mg = runManga(bySid); s.push(...mg);
  LOG.push('Manga: ' + mq + ' Reihen abgefragt, ' + mr + ' Datensätze, ' + mg.length + ' Reihen auf Deutsch, ' + mg.reduce((a, x) => a + x.b.length, 0) + ' Bände');
  // Zur Kontrolle: Rohdaten einiger Bände (Felder mit Bandzählung), damit man nachbessern kann
  for (const r of all.filter(r => /absolute|spider-man/i.test(r.a)).slice(0, 6)) RAW.push({ isbn: r.isbn, a: r.a, n: r.n, p: r.p, b: r.b, vol: r.vol, ser: r.ser, tags: Object.keys(r.df).join(',') });
  const nb = s.reduce((a, x) => a + x.b.length, 0), nn = s.reduce((a, x) => a + x.b.filter(b => b.n).length, 0);
  LOG.push('gelesen ' + all.length + ', Reihen ' + s.length + ', Bände ' + nb + ', davon mit Nummer ' + nn + ', Katalog-Reihen ' + s.filter(x => x.sid).length);
  for (const x of s) for (const b of x.b) { if (!b.x) delete b.x; if (!b.v || /panini/i.test(b.v)) delete b.v; if (!b.n) { const m = String(b.x || '').match(/^(?:bd\.?|band)\s*(\d{1,3})\b/i); if (m) b.n = +m[1]; else delete b.n; } }
  // Cover je Band prüfen (Marvin: Cover sind das Wichtigste). Gefundenes aus dem letzten Lauf bleibt, Fehlendes höchstens alle 3 Tage neu.
  // cvv = Stand der Bildquellen: kommt eine neue Quelle dazu, wird alles ohne Cover sofort neu gesucht
  const CVV = 3; let old = {}, oldv = 0; try { const o = JSON.parse(fs.readFileSync(ROOT + 'de.json', 'utf8')); oldv = o.cvv || 1; for (const x of o.s || []) for (const b of x.b) if (b.c || b.cn) old[b.isbn] = { c: b.c, cn: oldv === CVV ? b.cn : '' }; } catch (e) { }
  const today = now.toISOString().slice(0, 10), ago3 = new Date(now - 3 * 864e5).toISOString().slice(0, 10), todo = [];
  let XB = new Set(); try { XB = new Set(JSON.parse(fs.readFileSync(ROOT + 'bilder.json', 'utf8')).x || []); } catch (e) { }
  for (const x of s) for (const b of x.b) { const o = old[b.isbn]; if (o && o.c && !XB.has(o.c)) b.c = o.c; else if (o && o.cn && o.cn > ago3) b.cn = o.cn; else todo.push(b); }
  const DL = Date.now() + 20 * 60e3; let i = 0, hit = 0;
  await Promise.all(Array.from({ length: 10 }, async () => { while (i < todo.length && Date.now() < DL) { const b = todo[i++]; const c = await coverOf(b.isbn); if (c && !XB.has(c)) { b.c = c; hit++; } else b.cn = today; } }));
  LOG.push('Quellen: ' + JSON.stringify(SRC) + (GBOFF > 2 ? ' (Google Books abgeschaltet, 429)' : ''));
  LOG.push('Cover geprüft ' + Math.min(i, todo.length) + ' von ' + todo.length + ', gefunden ' + hit + ', mit Cover insgesamt ' + s.reduce((a, x) => a + x.b.filter(b => b.c).length, 0));
  fs.writeFileSync(ROOT + 'de.json', JSON.stringify({ at: now.toISOString().slice(0, 10), cvv: CVV, s, log: LOG, raw: RAW }) + '\n');
  console.log(LOG.join('\n'));
}
