// Neuerscheinungen auf Deutsch aus der Nationalbibliothek (MARC21: 263 = geplanter Termin, 020 = ISBN, 245 = Titel, 264 = Verlag/Jahr).
// Schreibt neu.json ({at, it: [{t, n, isbn, d, v, p, s}], log}). Läuft in der GitHub-Aufgabe nach tools/bilder.mjs.
import fs from 'node:fs';
import vm from 'node:vm';
const ROOT = new URL('..', import.meta.url).pathname;
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(ROOT + 'katalog.js', 'utf8'), ctx);
const K = ctx.window.KAT;
const UA = { 'User-Agent': 'LongboxNeu/1.0 (https://longbox-app.github.io)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const LOG = [];
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.text(); if (r.status < 500 && r.status !== 429) { LOG.push('HTTP ' + r.status + ' ' + url.slice(0, 120)); return ''; } } catch (e) { }
    await sleep(2000 * (i + 1));
  }
  LOG.push('keine Antwort ' + url.slice(0, 120)); return '';
}
const un = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
function records(xml) {
  return [...xml.matchAll(/<record[^>]*type="Bibliographic"[^>]*>([\s\S]*?)<\/record>/g)].map(m => {
    const df = {};
    for (const d of m[1].matchAll(/<datafield tag="(\d{3})"[^>]*>([\s\S]*?)<\/datafield>/g)) {
      const sf = {}; for (const x of d[2].matchAll(/<subfield code="(.)">([\s\S]*?)<\/subfield>/g)) (sf[x[1]] = sf[x[1]] || []).push(un(x[2]).trim());
      (df[d[1]] = df[d[1]] || []).push(sf);
    }
    const f = (tag, c) => ((df[tag] || [])[0] || {})[c] ? df[tag][0][c][0] : '';
    const isbn = (df['020'] || []).map(x => ((x.a || [''])[0].match(/97[89][\d-]{10,16}/) || [''])[0].replace(/-/g, '')).find(i => /^97[89]\d{10}$/.test(i)) || '';
    return { isbn, t: [f('245', 'a'), f('245', 'n'), f('245', 'p')].filter(Boolean).join(' ').replace(/\s*[:/;]\s*$/, ''), sub: f('245', 'b'),
      v: f('264', 'b') || f('260', 'b'), y: f('264', 'c') || f('260', 'c'), d263: f('263', 'a'), ser: f('490', 'a'), sv: f('490', 'v') };
  });
}
// Zuordnung zu Verlagen der App
const KW = [
  ['dc', /\b(batman|superman|wonder woman|justice league|flash|green lantern|green arrow|aquaman|joker|harley quinn|catwoman|nightwing|robin|supergirl|shazam|absolute|dc )/],
  ['marvel', /\b(marvel|spider|x men|x-men|avengers|hulk|thor|captain america|iron man|deadpool|wolverine|venom|daredevil|fantastic four|black panther|loki|guardians|ultimate|moon knight|punisher|doctor strange|thunderbolts)/],
  ['starwars', /\bstar wars\b/],
  ['sky', /\b(transformers|g i joe|gi joe|void rivals|energon)/],
  ['idw', /\b(teenage mutant|ninja turtles|tmnt|last ronin)/],
  ['ghost', /\b(geiger|junkyard joe|rook|redcoat|hyde street|rocketfellers|ghost machine)/]
];
const CHN = new Set(Object.values(K.CH).map(c => norm(c[0])));
const SERN = K.SER.map(s => ({ s, ns: [s.n.replace(/\s*\(.*\)/, ''), ...s.al].map(norm).filter(n => n.length >= 6 && !CHN.has(n)) }));
function classify(r) {
  const t = norm(r.t + ' ' + r.sub + ' ' + r.ser);
  let hit = null, best = 0;
  for (const x of SERN) for (const n of x.ns) if (n.length > best && (t.startsWith(n) || t.includes(' ' + n))) { hit = x; best = n.length; }
  if (hit) return { p: hit.s.pub, s: hit.s.id };
  for (const [p, re] of KW) if (re.test(t)) return { p, s: '' };
  return null;
}
function dateOf(r) {
  const m = String(r.d263 || '').match(/^(20\d\d)(\d\d)(\d\d)?/);
  if (m) return m[1] + '-' + m[2] + (m[3] ? '-' + m[3] : '');
  return '';
}
const now = new Date(), Y = now.getFullYear(), from = new Date(now - 60 * 864e5).toISOString().slice(0, 7), to = new Date(+now + 240 * 864e5).toISOString().slice(0, 7);
const VL = ['Panini', 'Splitter', 'Cross Cult', 'Carlsen', 'Skinless Crow', 'Dantes'];
const out = new Map(); let seen = 0, with263 = 0;
for (const v of VL) for (const y of [Y, Y + 1]) {
  for (let start = 1; start <= 4001; start += 100) {
    const q = 'vlg="' + v + '" and jhr=' + y;
    const xml = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml&maximumRecords=100&startRecord=' + start + '&query=' + encodeURIComponent(q));
    const R = records(xml || ''); seen += R.length;
    for (const r of R) {
      if (!r.isbn || out.has(r.isbn)) continue;
      const d = dateOf(r); if (d) with263++;
      if (!d || d.slice(0, 7) < from || d.slice(0, 7) > to) continue;
      const c = classify(r); if (!c && (v === 'Panini' || v === 'Carlsen')) continue; // Carlsen: sonst vor allem Kinderbücher (Pixi)
      if (/\b(pixi|malbuch|stickerbuch|sticker|kalender|ausmalbuch|bilderbuch|wimmel)/i.test(r.t)) continue;
      const nm = (r.t.match(/(?:band|bd\.?)\s*(\d{1,3})/i) || r.t.match(/\b(\d{1,3})\s*$/) || [])[1] || (String(r.sv).match(/\d{1,3}/) || [])[0] || '';
      out.set(r.isbn, { t: r.t.replace(/\s*\.\s*(\d+)$/, ' $1'), n: +nm || 0, isbn: r.isbn, d, v: v, p: c ? c.p : 'andere', s: c ? c.s : '' });
    }
    const tot = +((xml || '').match(/<numberOfRecords>(\d+)<\/numberOfRecords>/) || [])[1] || 0;
    if (start + 100 > tot) { LOG.push(q + ': ' + tot + ' Treffer'); break; }
    await sleep(400);
  }
}
const it = [...out.values()].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.t < b.t ? -1 : 1);
LOG.push('gelesen ' + seen + ', mit Termin ' + with263 + ', im Zeitraum ' + from + ' bis ' + to + ': ' + it.length);
fs.writeFileSync(ROOT + 'neu.json', JSON.stringify({ at: now.toISOString().slice(0, 10), it, log: LOG }) + '\n');
console.log(LOG.join('\n'));
