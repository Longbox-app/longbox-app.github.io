// Liefert Longbox-Dateien per Playwright-route (kein echter Server). opts.mock: Supabase-Attrappe statt echter Bibliothek.
// Buchdatenbanken (Google Books, Open Library) werden immer nachgebaut: BOOKS[isbn] = {title, subtitle, authors, publisher, pageCount, thumbnail}.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { traineddata: 'application/octet-stream', mjs: 'text/javascript', task: 'application/octet-stream', jpg: 'image/jpeg', html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', wasm: 'application/wasm', woff2: 'font/woff2' };
const DB = { users: {}, rows: [], t: 0, fail: 0, offline: 0 };
const BOOKS = {};
const CARDS = { mtg: [], ygo: [], ygoSets: [], pkm: [], pkmSets: {}, log: [] };
function tick() { DB.t = Math.max(DB.t + 1, Date.now()); return new Date(DB.t).toISOString(); }
async function serve(ctx, opts = {}) {
  await ctx.addInitScript(() => { window.__itgap = 0; window.__norand = 1; });
  await ctx.route('https://www.googleapis.com/**', r => {
    const isbn = (new URL(r.request().url()).searchParams.get('q') || '').replace('isbn:', ''), b = BOOKS[isbn];
    if (BOOKS.__down || BOOKS.__cors) return r.abort();
    if (BOOKS.__gb429 || (b && b.only && b.only !== 'gb')) return r.fulfill({ status: 429, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"code":429}}' });
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b && b.title ? { totalItems: 1, items: [{ volumeInfo: { title: b.title, subtitle: b.subtitle, authors: b.authors, publisher: b.publisher, pageCount: b.pageCount, language: 'de', imageLinks: b.thumbnail ? { thumbnail: b.thumbnail } : undefined } }] } : { totalItems: 0 }) });
  });
  // Deutsche Nationalbibliothek (SRU, oai_dc) und lobid: BOOKS[isbn].dnb = {title, creator: [...], publisher, date}
  await ctx.route('https://services.dnb.de/**', r => {
    if (BOOKS.__down || BOOKS.__cors) return r.abort();
    const qq = decodeURIComponent(new URL(r.request().url()).searchParams.get('query') || '');
    if (/^tit=/.test(qq)) { BOOKS.__dnbq = (BOOKS.__dnbq || 0) + 1; BOOKS.__dnblast = (BOOKS.__dnblast || '') + ' ' + qq; const L = BOOKS.__dnbtit || []; return r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: `<?xml version="1.0" encoding="UTF-8"?><searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><records>${L.map(b => `<record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${b.title.replace(/&/g, '&amp;')}</dc:title><dc:publisher>${b.publisher || ''}</dc:publisher><dc:identifier>${b.isbn}</dc:identifier>${b.date ? `<dc:date>${b.date}</dc:date>` : ''}</dc></recordData></record>`).join('')}</records></searchRetrieveResponse>` }); }
    const isbn = (decodeURIComponent(new URL(r.request().url()).searchParams.get('query') || '').match(/\d{13}/) || [''])[0], b = BOOKS[isbn] && BOOKS[isbn].dnb;
    const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const rec = b ? `<record><recordSchema>oai_dc</recordSchema><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(b.title)}</dc:title>${(b.creator || []).map(c => `<dc:creator>${x(c)}</dc:creator>`).join('')}<dc:publisher>${x(b.publisher || '')}</dc:publisher><dc:date>${b.date || ''}</dc:date><dc:language>ger</dc:language><dc:identifier>${isbn}</dc:identifier></dc></recordData></record>` : '';
    r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: `<?xml version="1.0" encoding="UTF-8"?><searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version><numberOfRecords>${b ? 1 : 0}</numberOfRecords><records>${rec}</records></searchRetrieveResponse>` });
  });
  await ctx.route('https://lobid.org/**', r => {
    if (BOOKS.__down || BOOKS.__nolobid || BOOKS.__cors) return r.abort();
    const qq = decodeURIComponent(new URL(r.request().url()).searchParams.get('q') || '');
    if (/^title:/.test(qq)) { BOOKS.__lobidq = (BOOKS.__lobidq || 0) + 1; const L = BOOKS.__lobidtit || []; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ totalItems: L.length, member: L }) }); }
    const isbn = (decodeURIComponent(new URL(r.request().url()).searchParams.get('q') || '').match(/\d{13}/) || [''])[0], b = BOOKS[isbn] && BOOKS[isbn].lobid;
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ totalItems: b ? 1 : 0, member: b ? [b] : [] }) });
  });
  await ctx.route('https://portal.dnb.de/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#a33"/></svg>' }));
  // Kartendatenbanken (Antwortformen wie bei Scryfall, YGOPRODeck, TCGdex)
  const J = (r, o, st = 200) => r.fulfill({ status: st, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
  for (const h of ['https://cards.scryfall.io/**', 'https://assets.tcgdex.net/**', 'https://images.ygoprodeck.com/**']) await ctx.route(h, r => r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG }));
  await ctx.route('https://api.scryfall.com/**', r => {
    if (CARDS.__down) return r.abort(); CARDS.log.push(r.request().url());
    const u = new URL(r.request().url()), M = CARDS.mtg;
    const m = u.pathname.match(/^\/cards\/([a-z0-9]+)\/([0-9a-z]+)(?:\/([a-z]{2}))?$/);
    if (m) { const c = M.find(c => c.set === m[1] && c.collector_number === m[2] && (!m[3] || c.lang === m[3])); return c ? J(r, Object.assign({ object: 'card' }, c)) : J(r, { object: 'error', status: 404 }, 404); }
    if (/^\/cards\/[0-9a-f-]{36}$/.test(u.pathname)) { const c = M.find(c => '/cards/' + c.id === u.pathname); return c ? J(r, c) : J(r, { object: 'error' }, 404); }
    if (u.pathname === '/cards/search') { const q = (u.searchParams.get('q') || '').replace(/"/g, '').toLowerCase(); const L = M.filter(c => (c.printed_name || '').toLowerCase().includes(q) || c.name.toLowerCase().includes(q)); return L.length ? J(r, { object: 'list', data: L }) : J(r, { object: 'error', status: 404 }, 404); }
    if (u.pathname === '/cards/named') return J(r, { object: 'error' }, 404);
    J(r, { object: 'error' }, 404);
  });
  await ctx.route('https://db.ygoprodeck.com/**', r => {
    if (CARDS.__down) return r.abort(); CARDS.log.push(r.request().url());
    const u = new URL(r.request().url()), Y = CARDS.ygo, de = u.searchParams.get('language') === 'de';
    if (u.pathname.endsWith('cardsets.php')) return J(r, CARDS.ygoSets);
    if (u.pathname.endsWith('cardsetsinfo.php')) { const code = u.searchParams.get('setcode'); for (const c of Y) for (const st of c.card_sets) if (st.set_code === code) return J(r, { id: c.id, name: c.name, set_name: st.set_name, set_code: code, set_rarity: st.set_rarity, set_price: '1.00' }); return J(r, { error: 'No card matching your query was found in the database.' }, 400); }
    if (u.pathname.endsWith('cardinfo.php')) {
      const id = u.searchParams.get('id'), fn = (u.searchParams.get('fname') || '').toLowerCase();
      let L = id ? Y.filter(c => id.split(',').includes(String(c.id))) : Y.filter(c => (de ? c.de : c.name).toLowerCase().includes(fn));
      if (!L.length) return J(r, { error: 'No card matching your query was found in the database.' }, 400);
      return J(r, { data: L.map(c => de ? { id: c.id, name: c.de, type: c.type, race: c.race, card_images: c.card_images, card_prices: c.card_prices } : (({ de, ...x }) => x)(c)) });
    }
    J(r, {}, 400);
  });
  await ctx.route('https://api.tcgdex.net/**', r => {
    if (CARDS.__down) return r.abort(); CARDS.log.push(r.request().url());
    const u = new URL(r.request().url()), m = u.pathname.match(/^\/v2\/([a-z]{2})\/(cards|sets)(?:\/(.+))?$/), P = CARDS.pkm;
    if (!m) return J(r, {}, 404);
    const [, lang, kind, id] = m;
    if (kind === 'sets') { const st = CARDS.pkmSets[decodeURIComponent(id)]; return st ? J(r, st) : J(r, {}, 404); }
    if (id) { const c = P.find(c => c.lang === lang && c.id === decodeURIComponent(id)); return c ? J(r, c) : J(r, { error: 'not found' }, 404); }
    const n = (u.searchParams.get('name') || '').toLowerCase();
    J(r, P.filter(c => c.lang === lang && c.name.toLowerCase().includes(n)).map(c => ({ id: c.id, localId: c.localId, name: c.name, image: c.image })));
  });
  // Filmplakate (iTunes-Suche): BOOKS.__itunes = {Suchbegriff: [results]}
  await ctx.route('https://itunes.apple.com/**', r => { const u = new URL(r.request().url()); BOOKS.__itq = (BOOKS.__itq || 0) + 1; const j = JSON.stringify({ results: (BOOKS.__itunes || {})[u.searchParams.get('term')] || [] }), cb = u.searchParams.get('callback');
    // BOOKS.__itnocors: ohne CORS-Kopfzeile wie im echten Browser möglich, dann hilft nur JSONP
    if (cb) return r.fulfill({ status: 200, contentType: 'text/javascript', body: cb + '(' + j + ');' });
    r.fulfill({ status: 200, contentType: 'application/json', headers: BOOKS.__itnocors ? {} : { 'access-control-allow-origin': '*' }, body: j }); });
  // Wikipedia: BOOKS.__wp = {Artikeltitel: Bild-URL}, BOOKS.__wpr = {von: nach} (Weiterleitungen), BOOKS.__wps = Suchtreffer [{title, description, thumbnail}]
  await ctx.route('https://en.wikipedia.org/**', r => {
    if (BOOKS.__down || BOOKS.__wpdown) return r.abort();
    const u = new URL(r.request().url()); BOOKS.__wpq = (BOOKS.__wpq || 0) + 1;
    const W = BOOKS.__wp || {}, RR = BOOKS.__wpr || {};
    let q;
    if (u.searchParams.get('generator') === 'search') { BOOKS.__wpsq = u.searchParams.get('gsrsearch'); BOOKS.__wpsn = (BOOKS.__wpsn || 0) + 1; q = { pages: (BOOKS.__wps || []).map((p, i) => Object.assign({ index: i + 1 }, p)) }; }
    else { const T = (u.searchParams.get('titles') || '').split('|'); const red = T.filter(t => RR[t]).map(t => ({ from: t, to: RR[t] })); q = { redirects: red, pages: T.map(t => RR[t] || t).map(t => W[t] ? { title: t, thumbnail: { source: W[t] } } : { title: t }) }; }
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: q }) });
  });
  await ctx.route('https://upload.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#6a3"/></svg>' }));
  await ctx.route('https://is1-ssl.mzstatic.com/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#c83"/></svg>' }));
  // Cover-Suche (Open Library search.json): BOOKS.__olsearch = [{title, cover_i, author_name}]
  await ctx.route('https://covers.openlibrary.org/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#38c"/></svg>' }));
  await ctx.route('https://openlibrary.org/**', r => { if (BOOKS.__down || BOOKS.__cors) return r.abort(); if (r.request().url().includes('/search.json')) { BOOKS.__olq = (BOOKS.__olq || 0) + 1; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ docs: BOOKS.__olsearch || [] }) }); } r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); });
  await ctx.route('https://books.google.com/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#333"/></svg>' }));
  await ctx.route('http://mock.test/**', async r => {
    const p = new URL(r.request().url()).pathname.slice(1), b = JSON.parse(r.request().postData() || '{}');
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (DB.offline) return r.abort();
    if (p === 'signup') { if (DB.users[b.email]) return j({ error: { message: 'User already registered' } }); DB.users[b.email] = { pw: b.password, id: 'u-' + Object.keys(DB.users).length, ok: 1 }; return j({}); }
    if (p === 'login') { const u = DB.users[b.email]; if (!u || u.pw !== b.password) return j({ error: { message: 'Invalid login credentials' } }); return j({ session: { user: { id: u.id, email: b.email } } }); }
    if (p === 'rpc') {
      (DB.rpcs = DB.rpcs || []).push(b.name);
      if (b.name === 'longbox_beliebt') return j({ data: DB.pop || [], error: null });
      if (b.name === 'longbox_send_feedback') { DB.fb = DB.fb || []; if (!DB.fb.some(x => x.client_id === b.args.p_client_id)) DB.fb.push({ id: DB.fb.length + 1, client_id: b.args.p_client_id, kind: b.args.p_kind, text: b.args.p_text, email: b.uid ? 'marvin@test' : null, status: 'neu', created_at: '2027-01-02T10:00:00Z' }); return j({ data: null, error: null }); }
      if (b.name === 'is_admin') return j({ data: !!b.uid && b.uid === DB.admin, error: null });
    }
    if (p === 'select' && b.t === 'longbox_feedback') return j(b.uid && b.uid === DB.admin ? { data: (DB.fb || []).slice().reverse(), error: null } : { data: [], error: null });
    if (p === 'fbupd') { const x = (DB.fb || []).find(y => y.id === b.id); if (x) Object.assign(x, b.set); return j({ error: null }); }
    if (p === 'fbdel') { DB.fb = (DB.fb || []).filter(y => y.id !== b.id); return j({ error: null }); }
    if (!b.uid) return j({ data: null, error: { message: 'JWT' } });
    if (DB.fail) return j({ data: null, error: { message: 'permission denied' } });
    if (DB.noTable) return j({ data: null, error: { message: 'relation "public.longbox_records" does not exist' } });
    if (p === 'select') { const rs = DB.rows.filter(x => x.user_id === b.uid && (!b.gt || x.updated_at > b.gt)).sort((a, c) => a.updated_at < c.updated_at ? -1 : 1).slice(b.a, b.b + 1); return j({ data: rs.map(({ user_id, ...x }) => x), error: null }); }
    if (p === 'upsert') { const out = []; for (const row of b.rows) { let x = DB.rows.find(y => y.user_id === b.uid && y.k === row.k); if (!x) DB.rows.push(x = { user_id: b.uid, k: row.k }); Object.assign(x, row, { updated_at: tick() }); out.push({ k: x.k, updated_at: x.updated_at }); } return j({ data: out, error: null }); }
    j({});
  });
  await ctx.route('http://longbox.test/**', r => {
    const p = new URL(r.request().url()).pathname.replace(/^\/+/, '') || 'index.html';
    if (p === 'config.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: opts.mock ? 'window.LONGBOX_CONFIG={supabaseUrl:"http://mock.test",supabaseKey:"x"};' : 'window.LONGBOX_CONFIG={};' });
    if (opts.mock && p === 'vendor/supabase.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'mock-supabase.js')) });
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[p.split('.').pop()] || 'application/octet-stream' });
  });
  // Echte bilder.json aus dem Repo nicht in Tests verwenden (bix.js setzt eine eigene)
  await ctx.route('**/bilder.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ b: opts.bix || {} }) }));
  await ctx.route('**/neu.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(BOOKS.__neu || { at: '2026-12-14', it: [] }) }));
  await ctx.route('**/de.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(opts.de || { at: '2026-12-14', s: [] }) }));
  await ctx.route('**/info.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(opts.info || { at: '2026-12-14', v: 1, i: {}, n: {} }) }));

  // nach mock.test registriert, damit diese Route Vorrang hat
  // Eigene Server-Abfrage (Edge Function isbn): kommt an DNB und lobid heran, auch wenn der Browser gesperrt ist
  await ctx.route('**/functions/v1/isbn**', r => {
    const amz = new URL(r.request().url()).searchParams.get('amz');
    if (amz) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ url: (BOOKS.__amz || {})[amz] || '' }) });
    BOOKS.__srv = (BOOKS.__srv || 0) + 1;
    if (BOOKS.__down || BOOKS.__nosrv) return r.abort();
    const isbn = new URL(r.request().url()).searchParams.get('isbn'), b = BOOKS[isbn] || {}, x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const d = b.dnb, dnb = d ? `<?xml version="1.0"?><searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><records><record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(d.title)}</dc:title>${(d.creator || []).map(c => `<dc:creator>${x(c)}</dc:creator>`).join('')}<dc:publisher>${x(d.publisher || '')}</dc:publisher><dc:date>${d.date || ''}</dc:date><dc:language>ger</dc:language></dc></recordData></record></records></searchRetrieveResponse>` : '<searchRetrieveResponse/>';
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ dnb, lobid: { member: b.lobid ? [b.lobid] : [] }, gb: { totalItems: 0 }, ol: {} }) });
  });
}
module.exports = { serve, DB, BOOKS, CARDS, URL: 'http://longbox.test/' };
