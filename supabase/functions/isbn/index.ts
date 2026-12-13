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
