/**
 * CINEMORA — TMDB proxy (Vercel serverless function).
 *
 * Keeps the TMDB credential on the server so no key ever reaches the browser.
 * Set TMDB_ACCESS_TOKEN (v4 read token) or TMDB_API_KEY in the hosting project's
 * environment variables. When the variable is absent the endpoint answers 503
 * and the front end falls back to its bundled sample catalogue.
 */

const ALLOWED_PREFIXES = [
  /^\/configuration(\/|$)/,
  /^\/genre(\/|$)/,
  /^\/discover(\/|$)/,
  /^\/search(\/|$)/,
  /^\/trending(\/|$)/,
  /^\/movie(\/|$)/,
  /^\/tv(\/|$)/,
  /^\/person(\/|$)/,
  /^\/collection(\/|$)/,
  /^\/find(\/|$)/,
];

const TMDB_BASE = 'https://api.themoviedb.org/3';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ status_message: 'Method not allowed.' });
    return;
  }

  const token = process.env.TMDB_ACCESS_TOKEN || process.env.TMDB_API_KEY || '';
  if (!token) {
    res.status(503).json({ status_message: 'TMDB is not configured on this deployment.' });
    return;
  }

  const raw = String(req.query.path || '/');
  const path = raw.startsWith('/') ? raw : `/${raw}`;

  if (path.includes('..') || path.startsWith('//') || !ALLOWED_PREFIXES.some((re) => re.test(path))) {
    res.status(400).json({ status_message: 'Unsupported TMDB path.' });
    return;
  }

  const url = new URL(`${TMDB_BASE}${path}`);
  for (const [key, value] of Object.entries(req.query)) {
    if (key === 'path') continue;
    url.searchParams.set(key, Array.isArray(value) ? String(value[0]) : String(value));
  }
  if (!url.searchParams.has('language')) url.searchParams.set('language', 'en-US');

  const headers = { accept: 'application/json' };
  if (token.startsWith('eyJ')) headers.Authorization = `Bearer ${token}`;
  else url.searchParams.set('api_key', token);

  try {
    const upstream = await fetch(url, { headers });
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader(
      'cache-control',
      upstream.ok ? 'public, max-age=60, s-maxage=900, stale-while-revalidate=86400' : 'no-store',
    );
    res.send(body);
  } catch {
    res.status(502).json({ status_message: 'Could not reach TMDB.' });
  }
}
