// Liefert Longbox-Dateien per Playwright-route (kein echter Server). opts.mock: Supabase-Attrappe statt echter Bibliothek.
// Buchdatenbanken (Google Books, Open Library) werden immer nachgebaut: BOOKS[isbn] = {title, subtitle, authors, publisher, pageCount, thumbnail}.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', wasm: 'application/wasm', woff2: 'font/woff2' };
const DB = { users: {}, rows: [], t: 0, fail: 0, offline: 0 };
const BOOKS = {};
function tick() { DB.t = Math.max(DB.t + 1, Date.now()); return new Date(DB.t).toISOString(); }
async function serve(ctx, opts = {}) {
  await ctx.route('https://www.googleapis.com/**', r => {
    const isbn = (new URL(r.request().url()).searchParams.get('q') || '').replace('isbn:', ''), b = BOOKS[isbn];
    if (BOOKS.__down) return r.abort();
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b ? { totalItems: 1, items: [{ volumeInfo: { title: b.title, subtitle: b.subtitle, authors: b.authors, publisher: b.publisher, pageCount: b.pageCount, language: 'de', imageLinks: b.thumbnail ? { thumbnail: b.thumbnail } : undefined } }] } : { totalItems: 0 }) });
  });
  await ctx.route('https://openlibrary.org/**', r => { if (BOOKS.__down) return r.abort(); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); });
  await ctx.route('https://books.google.com/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="192"><rect width="128" height="192" fill="#333"/></svg>' }));
  await ctx.route('http://mock.test/**', async r => {
    const p = new URL(r.request().url()).pathname.slice(1), b = JSON.parse(r.request().postData() || '{}');
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (DB.offline) return r.abort();
    if (p === 'signup') { if (DB.users[b.email]) return j({ error: { message: 'User already registered' } }); DB.users[b.email] = { pw: b.password, id: 'u-' + Object.keys(DB.users).length, ok: 1 }; return j({}); }
    if (p === 'login') { const u = DB.users[b.email]; if (!u || u.pw !== b.password) return j({ error: { message: 'Invalid login credentials' } }); return j({ session: { user: { id: u.id, email: b.email } } }); }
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
}
module.exports = { serve, DB, BOOKS, URL: 'http://longbox.test/' };
