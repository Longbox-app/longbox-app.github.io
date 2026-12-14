// Longbox: Buchdaten zu einer ISBN abfragen, ohne Browser-Sperren (CORS).
// Supabase > Edge Functions > Name "isbn", "Verify JWT" AUS (die App schickt nur den öffentlichen Schlüssel).
// Fragt nur feste Adressen ab (keine fremden URLs), die ISBN muss aus 10 oder 13 Ziffern bestehen.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const UA = { 'User-Agent': 'Longbox/1 (Comic-Sammlung)' };
async function get(url: string, json: boolean) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch(url, { headers: UA, signal: ac.signal });
    if (!r.ok) return null;
    return json ? await r.json() : await r.text();
  } catch { return null; } finally { clearTimeout(t); }
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // Amazon-Kurzlink auflösen: nur amzn.eu, amzn.to, a.co und Weiterleitungen zu amazon.*
  const amz = new URL(req.url).searchParams.get('amz');
  if (amz) {
    const ok = (h: string) => /^(amzn\.(eu|to)|a\.co|(www\.)?amazon\.[a-z.]{2,8})$/i.test(h);
    let u: URL;
    try { u = new URL(amz); } catch { return new Response(JSON.stringify({ error: 'bad_url' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } }); }
    for (let i = 0; i < 6; i++) {
      if (u.protocol !== 'https:' || !ok(u.hostname)) return new Response(JSON.stringify({ error: 'bad_url' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (/amazon\./i.test(u.hostname)) break;
      const r = await fetch(u.href, { redirect: 'manual', headers: UA }).catch(() => null);
      const loc = r && r.headers.get('location'); await r?.body?.cancel();
      if (!loc) break;
      u = new URL(loc, u);
    }
    return new Response(JSON.stringify({ url: /amazon\./i.test(u.hostname) ? u.href : '' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
  // Titelsuche in der Nationalbibliothek (Cover deutscher Bände, angekündigte Bände): nur tit="…", optional mit zwei Erscheinungsjahren,
  // höchstens 80 Zeichen Titel, nur Buchstaben, Ziffern und wenige Zeichen
  const q = new URL(req.url).searchParams.get('q');
  if (q !== null) {
    const m = q.match(/^tit="([\p{L}\p{N} .,:'&!?–-]{2,80})"( and \(jhr=(20\d\d) or jhr=(20\d\d)\))?$/u);
    if (!m) return new Response(JSON.stringify({ error: 'bad_q' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    const dnb = await get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=oai_dc&maximumRecords=50&query=' + encodeURIComponent('tit="' + m[1] + '"' + (m[2] ? ' and (jhr=' + m[3] + ' or jhr=' + m[4] + ')' : '')), false);
    return new Response(JSON.stringify({ dnb }), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' } });
  }
  const isbn = (new URL(req.url).searchParams.get('isbn') || '').replace(/[^0-9X]/gi, '');
  if (!/^(\d{13}|\d{9}[\dX])$/i.test(isbn)) return new Response(JSON.stringify({ error: 'bad_isbn' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
  const [dnb, lobid, gb, ol] = await Promise.all([
    get('https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=oai_dc&maximumRecords=1&query=num%3D' + isbn, false),
    get('https://lobid.org/resources/search?format=json&size=1&q=isbn%3A' + isbn, true),
    get('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn, true),
    get('https://openlibrary.org/api/books?bibkeys=ISBN:' + isbn + '&format=json&jscmd=data', true),
  ]);
  return new Response(JSON.stringify({ dnb, lobid, gb, ol }), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' } });
});
