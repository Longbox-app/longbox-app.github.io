// Kurzer Infotext "Worum geht's" je Katalog-Reihe aus der deutschen Wikipedia (Marvin 02.01.2027: kleiner Mini-Einstieg,
// kein Buchrücken). Schreibt info.json {at, v, i: {reihe: {t, u}}, n: {reihe: Datum ohne Treffer}}.
// Nur Artikel, deren Titel genau der Reihe (oder einem Aliasnamen) entspricht und die ein Comic/Manga sind.
// Text = erster Satz der Einleitung plus die ersten Sätze des Abschnitts Handlung/Inhalt, höchstens etwa 420 Zeichen.
// Läuft in der GitHub-Aufgabe "Bilder holen"; vorhandene Texte bleiben, erfolglose Reihen werden nach 14 Tagen neu gesucht.
import fs from 'node:fs';
import vm from 'node:vm';
const ROOT = new URL('..', import.meta.url).pathname;
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(ROOT + 'katalog.js', 'utf8'), ctx);
const K = ctx.window.KAT;
const UA = { 'User-Agent': 'LongboxInfo/1.0 (https://longbox-app.github.io)' };
const API = process.env.WPAPI || 'https://de.wikipedia.org/w/api.php';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const KIND = /\b(manga|manhwa|manhua|webtoon|comic|comics|comicserie|comicreihe|comicheft|comicbuch|graphic novel|bande dessinee|comicroman|comicfigur|mangaserie|mangaka|superheld|zeichner)/;
async function j(params) {
  const u = API + '?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); if (r.status < 500 && r.status !== 429) return null; } catch (e) { }
    await sleep(1500 * (i + 1));
  }
  return null;
}
const base = t => norm(String(t).replace(/\s*\([^)]*\)\s*$/, '')).replace(/^(der|die|das|the) /, '');
export const names = s => [...new Set([s.n.replace(/\s*\(.*\)/, ''), ...s.al].map(n => norm(n).replace(/^(der|die|das|the) /, '')).filter(n => n.length >= 3))];
// Sätze trennen, ohne bei "Nr. 1", "u. a.", "z. B." oder Initialen zu schneiden
export function sentences(t) {
  const out = []; let cur = '';
  for (const part of String(t).split(/(?<=[.!?])\s+/)) {
    cur = cur ? cur + ' ' + part : part;
    if (/\b(?:[A-ZÄÖÜa-zäöü]|Nr|Bd|bzw|ca|Dr|St|vgl|usw|etc|z\.\s?B|u\.\s?a|d\.\s?h|jap|engl|span|frz|ital|kor|chin|geb|Jh|Mio|Mrd)\.$/.test(cur)) continue;
    out.push(cur.trim()); cur = '';
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
// Lautschrift und Originalschrift in Klammern raus, doppelte Leerzeichen weg
export const clean = t => String(t).replace(/\s*\([^()]*[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af][^()]*\)/g, '').replace(/\s*\((?:jap|japanisch|kor|koreanisch|chin|engl|englisch)\.?[^()]*\)/gi, '').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
const cut = (L, max) => { let t = ''; for (const x of L) { if ((t + ' ' + x).trim().length > max && t) break; t = (t + ' ' + x).trim(); } return t; };
export function pick(extract) {
  const parts = String(extract || '').split(/\n(?===+\s*[^=]+?\s*==+)/);
  const intro = clean(parts[0].replace(/\n+/g, ' '));
  const sec = parts.slice(1).find(p => /^==+\s*(Handlung|Inhalt|Story|Geschichte|Plot|Hintergrund und Handlung)\s*==+/i.test(p));
  const first = sentences(intro)[0] || '';
  if (!first) return '';
  let body = '';
  if (sec) { const txt = clean(sec.replace(/^==+[^=]+==+\s*/, '').split(/\n==+/)[0].replace(/\n+/g, ' ')); body = cut(sentences(txt), 330); }
  else body = cut(sentences(intro).slice(1), 260);
  let t = body ? first + ' ' + body : first;
  if (t.length > 460) t = cut(sentences(t), 440) || t.slice(0, 440);
  return t;
}
export async function infoFor(s) {
  const ns = new Set(names(s)), kind = s.pub === 'manga' ? 'Manga' : 'Comic';
  const au = s.au.map(a => norm(a).split(' ').pop()).filter(x => x.length >= 3);
  const cand = [];
  for (const q of [`"${s.n.replace(/\s*\(.*\)/, '')}" ${kind}`, ...(s.al[0] ? [`"${s.al[0]}" ${kind}`] : [])]) {
    const r = await j({ action: 'query', list: 'search', srsearch: q, srlimit: '6', srnamespace: '0' });
    for (const h of (r && r.query && r.query.search) || []) if (ns.has(base(h.title)) && !cand.includes(h.title)) cand.push(h.title);
    if (cand.length) break;
  }
  for (const title of cand.slice(0, 3)) {
    const r = await j({ action: 'query', prop: 'extracts', explaintext: '1', exsectionformat: 'wiki', redirects: '1', titles: title });
    const pg = r && r.query && r.query.pages && r.query.pages[0]; if (!pg || pg.missing || !pg.extract) continue;
    const intro = norm(pg.extract.split(/\n==/)[0]);
    if (/begriffsklarung|steht fur/.test(intro.slice(0, 200))) continue;
    if (!KIND.test(intro)) continue;
    // Allgemeine Namen (z. B. "Saga", "Monster") brauchen den Autor in der Einleitung
    if (names(s)[0].length < 8 && au.length && !au.some(a => intro.includes(a))) continue;
    const t = pick(pg.extract); if (t.length < 40) continue;
    return { t, u: 'https://de.wikipedia.org/wiki/' + encodeURIComponent(pg.title.replace(/ /g, '_')) };
  }
  return null;
}
if (process.argv[1] && process.argv[1].endsWith('info.mjs')) {
  const now = new Date(), today = now.toISOString().slice(0, 10), ago = new Date(now - 14 * 864e5).toISOString().slice(0, 10);
  let old = { i: {}, n: {} }; try { old = JSON.parse(fs.readFileSync(ROOT + 'info.json', 'utf8')); } catch (e) { }
  const I = old.i || {}, N = old.n || {};
  const todo = K.SER.filter(s => !I[s.id] && !(N[s.id] && N[s.id] > ago))
    .sort((a, b) => (!!N[a.id] - !!N[b.id]) || (b.f.includes('k') - a.f.includes('k')));
  const DL = Date.now() + 14 * 60e3; let i = 0, hit = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < todo.length && Date.now() < DL) { const s = todo[i++]; const r = await infoFor(s); if (r) { I[s.id] = r; delete N[s.id]; hit++; } else N[s.id] = today; await sleep(200); }
  }));
  for (const k of Object.keys(I)) if (!K.SER.some(s => s.id === k)) delete I[k];
  fs.writeFileSync(ROOT + 'info.json', JSON.stringify({ at: today, v: 1, i: I, n: N }) + '\n');
  console.log('Infotexte: geprüft ' + Math.min(i, todo.length) + ' von ' + todo.length + ', neu ' + hit + ', insgesamt ' + Object.keys(I).length + ' von ' + K.SER.length);
}
