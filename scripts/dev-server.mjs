#!/usr/bin/env node
/**
 * CINEMORA — local development server.
 *
 * Serves the static site and mounts the very same handler from api/tmdb.js at
 * /api/tmdb, so the local preview behaves like the Vercel deployment: the TMDB
 * credential stays server-side and the browser only ever talks to /api/tmdb.
 *
 *   TMDB_ACCESS_TOKEN=... node scripts/dev-server.mjs
 *   PORT=3001 node scripts/dev-server.mjs
 *
 * Without a credential the proxy answers 503 and the app falls back to the
 * bundled sample catalogue, exactly as it does in production.
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import tmdbHandler from '../api/tmdb.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const isInsideRoot = (path) => path === ROOT || path.startsWith(ROOT + sep);

async function serveStatic(res, pathname, method) {
  const decoded = decodeURIComponent(pathname);
  const relative = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  let filePath = resolve(join(ROOT, relative));

  if (!isInsideRoot(filePath)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
  } catch {
    // Fall through to the SPA shell for unknown paths (hash routing still works).
    filePath = join(ROOT, 'index.html');
  }

  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
      'content-length': body.length,
    });
    res.end(method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

/** Minimal req/res shims so api/tmdb.js runs unchanged outside Vercel. */
async function serveTmdb(req, res, url) {
  const query = Object.fromEntries(
    [...url.searchParams.entries()].map(([key, value]) => [key, value]),
  );

  const shimReq = { method: req.method, query };
  const shimRes = {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    send(body) {
      res.writeHead(this.statusCode, { 'cache-control': 'no-store', ...this.headers });
      res.end(body);
    },
    json(payload) {
      this.setHeader('content-type', 'application/json; charset=utf-8');
      this.send(JSON.stringify(payload));
    },
  };

  await tmdbHandler(shimReq, shimRes);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/api/tmdb') return await serveTmdb(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed');
      return;
    }
    await serveStatic(res, url.pathname, req.method);
  } catch (err) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`Server error: ${err.message}`);
  }
});

server.listen(PORT, HOST, () => {
  const configured = Boolean(process.env.TMDB_ACCESS_TOKEN || process.env.TMDB_API_KEY);
  console.log(`CINEMORA dev server on http://${HOST}:${PORT}`);
  console.log(`  /api/tmdb → ${configured ? 'live (credential found)' : 'unconfigured, app will use sample mode'}`);
});
