/* Zeno backend - Node built-ins only */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const PORT = Number(process.env.PORT) || 8787;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'zeno-admin';
const SESSION_TTL = 1000 * 60 * 60 * 8;
const BODY_LIMIT = 1024 * 1024;

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(PRODUCTS_FILE)) {
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({ products: [], updatedAt: null }, null, 2));
}

/* ---------- Sessions & rate limit ---------- */
const sessions = new Map();
const attempts = new Map();

const readProducts = () => {
  try { return JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8')); }
  catch { return { products: [], updatedAt: null }; }
};
const writeProducts = (products) => {
  const payload = { products, updatedAt: new Date().toISOString() };
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(payload, null, 2));
  return payload;
};

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();
const passwordOk = (given) => crypto.timingSafeEqual(hash(given), hash(ADMIN_PASSWORD));

const parseCookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => {
  const i = c.indexOf('=');
  return i < 0 ? [c.trim(), ''] : [c.slice(0, i).trim(), c.slice(i + 1).trim()];
}));

const getSession = (req) => {
  const token = parseCookies(req).zeno_session;
  if (!token) return null;
  const s = sessions.get(token);
  if (!s || s.expires < Date.now()) { sessions.delete(token); return null; }
  return token;
};

const isSecure = (req) => req.headers['x-forwarded-proto'] === 'https';
const sessionCookie = (req, token) =>
  `zeno_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL / 1000}${isSecure(req) ? '; Secure' : ''}`;

const rateLimited = (ip) => {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now - entry.first > 10 * 60 * 1000) {
    attempts.set(ip, { count: 1, first: now });
    return false;
  }
  entry.count += 1;
  return entry.count > 5;
};

/* ---------- HTTP helpers ---------- */
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://maps.google.com https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"
};

const sendJson = (res, status, data, extra = {}) => {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...securityHeaders, ...extra });
  res.end(body);
};

const readBody = (req) => new Promise((resolve, reject) => {
  let size = 0;
  const chunks = [];
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > BODY_LIMIT) { reject(new Error('too large')); req.destroy(); return; }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (!chunks.length) return resolve(null);
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
    catch { reject(new Error('invalid json')); }
  });
  req.on('error', reject);
});

const sameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
};

/* ---------- Static files ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const BLOCKED = ['server', '.git', 'node_modules', '.local'];

const serveStatic = (req, res, pathname) => {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const relToRoot = path.relative(ROOT, file);
  if (relToRoot.startsWith('..') || path.isAbsolute(relToRoot) || BLOCKED.some((b) => relToRoot.split(path.sep).includes(b))) {
    return sendJson(res, 403, { error: 'forbidden' });
  }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return sendJson(res, 404, { error: 'not found' });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      ...securityHeaders
    });
    fs.createReadStream(file).pipe(res);
  });
};

/* ---------- Server ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;
  const method = req.method;

  try {
    if (pathname === '/api/session' && method === 'GET') {
      return sendJson(res, 200, { authenticated: Boolean(getSession(req)) });
    }

    if (pathname === '/api/login' && method === 'POST') {
      if (!sameOrigin(req)) return sendJson(res, 403, { error: 'bad origin' });
      const ip = req.socket.remoteAddress || 'unknown';
      if (rateLimited(ip)) return sendJson(res, 429, { error: 'too many attempts, try again later' });
      const body = await readBody(req);
      if (!body || typeof body.password !== 'string' || !passwordOk(body.password)) {
        return sendJson(res, 401, { error: 'wrong passcode' });
      }
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { expires: Date.now() + SESSION_TTL });
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, token) });
    }

    if (pathname === '/api/logout' && method === 'POST') {
      const token = getSession(req);
      if (token) sessions.delete(token);
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'zeno_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }

    if (pathname === '/api/products' && method === 'GET') {
      const data = readProducts();
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/products' && method === 'PUT') {
      if (!sameOrigin(req)) return sendJson(res, 403, { error: 'bad origin' });
      if (!getSession(req)) return sendJson(res, 401, { error: 'login required' });
      const body = await readBody(req);
      if (!body || !Array.isArray(body.products)) return sendJson(res, 400, { error: 'products array required' });
      const clean = body.products.filter((p) => p && typeof p.name === 'string').map((p) => ({
        ...p,
        name: String(p.name).slice(0, 80),
        price: Number(p.price) || 0,
        ingredients: Array.isArray(p.ingredients) ? p.ingredients.map(String).slice(0, 20) : [],
        allergens: Array.isArray(p.allergens) ? p.allergens.map(String).slice(0, 12) : []
      }));
      const saved = writeProducts(clean);
      return sendJson(res, 200, { ok: true, count: saved.products.length, updatedAt: saved.updatedAt });
    }

    if (pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'unknown endpoint' });

    if (method === 'GET' || method === 'HEAD') return serveStatic(req, res, pathname);
    return sendJson(res, 405, { error: 'method not allowed' });
  } catch (err) {
    return sendJson(res, err.message === 'too large' ? 413 : 400, { error: err.message || 'bad request' });
  }
});

server.listen(PORT, () => {
  console.log(`Zeno server running at http://localhost:${PORT}`);
  console.log(`Admin: http://localhost:${PORT}/admin.html`);
});
