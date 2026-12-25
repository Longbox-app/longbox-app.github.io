// Spiegelt alle Bilder aus bilder.json in den Ordner cv/ (verkleinert, JPEG), damit die App sie von der eigenen Adresse lädt:
// Open Library und andere Bilddienste sind auf dem iPhone oft langsam oder antworten gar nicht (Marvin: Cover fehlen).
// Dateiname = Prüfsumme der Original-Adresse, schon vorhandene Dateien werden nicht neu geladen.
// Schreibt in bilder.json zusätzlich m: Schlüssel → "cv/<datei>.jpg". Aufruf: node tools/spiegel.mjs (nach tools/bilder.mjs)
import fs from 'node:fs';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname, DIR = ROOT + 'cv/', OUT = ROOT + 'bilder.json';
const UA = { 'User-Agent': 'LongboxBilder/1.0 (https://longbox-app.github.io)' };
const J = JSON.parse(fs.readFileSync(OUT, 'utf8')), B = J.b || {};
fs.mkdirSync(DIR, { recursive: true });
const DEAD = Date.now() + 15 * 60e3, M = {}, want = new Set();
let neu = 0, fail = 0, keep = 0; const ERR = [];
const fileOf = u => crypto.createHash('sha1').update(u).digest('hex').slice(0, 20) + '.jpg';
let wmNext = 0;
async function wmGate() { const t = Math.max(Date.now(), wmNext); wmNext = t + 1200; if (t > Date.now()) await new Promise(r => setTimeout(r, t - Date.now())); }
async function one(k, u) {
  const f = fileOf(u); want.add(f);
  if (fs.existsSync(DIR + f)) { M[k] = 'cv/' + f; keep++; return; }
  if (Date.now() > DEAD) return;
  const wm = /upload\.wikimedia\.org/.test(u);
  for (let i = 0; i < (wm ? 4 : 2); i++) {
    try {
      if (wm) await wmGate(); // Wikimedia antwortet bei vielen Anfragen mit 429: nacheinander, mit Abstand
      const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(25000) });
      if (!r.ok) { if (ERR.length < 15) ERR.push(k + ': HTTP ' + r.status + ' ' + u.slice(0, 80)); if (r.status < 500 && r.status !== 429) break; if (r.status === 429) await new Promise(r => setTimeout(r, 4000 * (i + 1))); continue; }
      const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 1200) break;
      const img = sharp(buf, { failOn: 'none' }), meta = await img.metadata();
      if (!meta.width || meta.width < 40) break;
      const w = k.startsWith('g:') ? 460 : 400;
      await img.rotate().resize({ width: w, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 78, mozjpeg: true }).toFile(DIR + f);
      M[k] = 'cv/' + f; neu++; return;
    } catch (e) { if (ERR.length < 15) ERR.push(k + ': ' + (e && e.message)); await new Promise(r => setTimeout(r, 1500)); }
  }
  fail++;
}
// Leere Platzhalter ("Kein Bild verfügbar" von Google und anderen: einfarbig grau, kaum Struktur) erkennen und entfernen.
// Die Adresse kommt in J.x (gesperrt), damit bilder.mjs, de.mjs und die App sie nie wieder nehmen.
const XB = new Set(J.x || []); let ph = 0; const PHL = [];
async function isPh(file) { try { const s = await sharp(file).stats(); return Math.max(...s.channels.slice(0, 3).map(c => c.stdev)) < 12; } catch (e) { return false; } }
const L = Object.entries(B).filter(([k, u]) => typeof u === 'string' && /^https:\/\//.test(u));
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length) { const [k, u] = L[i++]; await one(k, u); } }));
for (const [k, f] of Object.entries(M)) if (await isPh(ROOT + f)) { XB.add(B[k]); PHL.push(k); delete B[k]; delete M[k]; want.delete(f.slice(3)); ph++; }
J.x = [...XB].sort();
// Nicht mehr gebrauchte Dateien löschen
let del = 0; for (const f of fs.readdirSync(DIR)) if (!want.has(f)) { fs.unlinkSync(DIR + f); del++; }
J.m = M;
fs.writeFileSync(OUT, JSON.stringify(J) + '\n');
console.log(ERR.join('\n')); if (ph) console.log('Platzhalter entfernt (' + ph + '): ' + PHL.join(' '));
console.log('Gespiegelt: ' + neu + ' neu, ' + keep + ' vorhanden, ' + fail + ' nicht ladbar, ' + del + ' gelöscht');
