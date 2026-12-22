// Tiny static server for the app (no dependencies).
// - gzip/brotli compression (compressed copies kept in memory)
// - ETag + Cache-Control: Bible data is cached by the browser, the app shell revalidates
// usage: node tools/serve.mjs [--port 8080] [--host 127.0.0.1]
//        use --host 0.0.0.0 to open it from a phone on the same Wi-Fi
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, resolve, extname, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
import { createHash } from 'node:crypto';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const PORT = +(arg('port', process.env.PORT || 8080));
const HOST = arg('host', process.env.HOST || '127.0.0.1');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'app');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
const memo = new Map(); // path → { mtime, raw, gz, br, etag }

async function load(file) {
  const st = await stat(file);
  if (!st.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' });
  const m = memo.get(file);
  if (m && m.mtime === st.mtimeMs) return m;
  const raw = await readFile(file);
  const entry = { mtime: st.mtimeMs, raw, etag: '"' + createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"' };
  const type = TYPES[extname(file)] || '';
  if (/text|json|javascript|svg|manifest/.test(type) && raw.length > 512) {
    entry.gz = gzipSync(raw, { level: 9 });
    entry.br = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } });
  }
  memo.set(file, entry);
  return entry;
}

async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    const e = await load(file);
    const isData = path.startsWith('/data/');
    const headers = {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'ETag': e.etag,
      'Cache-Control': isData ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Vary': 'Accept-Encoding',
    };
    if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, headers).end(); return; }
    const ae = req.headers['accept-encoding'] || '';
    let body = e.raw;
    if (e.br && /\bbr\b/.test(ae)) { body = e.br; headers['Content-Encoding'] = 'br'; }
    else if (e.gz && /\bgzip\b/.test(ae)) { body = e.gz; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(err.code === 'ENOENT' ? 'Not found' : 'Server error');
  }
}

/** Start the server; resolves with the http.Server, rejects on e.g. EADDRINUSE. */
export function startServer({ port = PORT, host = HOST } = {}) {
  return new Promise((ok, fail) => {
    const srv = createServer(handle);
    srv.once('error', fail);
    srv.listen(port, host, () => { srv.off('error', fail); ok(srv); });
  });
}

// run directly: node tools/serve.mjs
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().then(() => {
    console.log(`Библия Верен · Интерлинеар → http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/`);
  }, err => { console.error(err.code === 'EADDRINUSE' ? `Порт ${PORT} е зает. Опитайте: node tools/serve.mjs --port 8081` : err.message); process.exit(1); });
}
