'use strict';
const crypto = require('crypto');
const { getStore } = require('@netlify/blobs');

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'zeno-admin';
const SECRET = process.env.SESSION_SECRET || ADMIN_PASSWORD;
const TTL_MS = 8 * 60 * 60 * 1000;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const passwordOk = (given) => crypto.timingSafeEqual(sha(given), sha(ADMIN_PASSWORD));

const sign = (payload) => crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
const createToken = () => {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
};
const verifyToken = (token) => {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch { return false; }
};

const parseCookies = (header) => Object.fromEntries((header || '').split(';').filter(Boolean).map((c) => {
  const i = c.indexOf('=');
  return i < 0 ? [c.trim(), ''] : [c.slice(0, i).trim(), c.slice(i + 1).trim()];
}));

const isAuthed = (event) => verifyToken(parseCookies(event.headers.cookie).zeno_session);
const sessionCookie = (token) => `zeno_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL_MS / 1000}`;
const clearCookie = 'zeno_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0';

const json = (statusCode, data, headers = {}) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  },
  body: JSON.stringify(data)
});

const sameOrigin = (event) => {
  const origin = event.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === event.headers.host; } catch { return false; }
};

const rateLimited = async (event) => {
  const ip = event.headers['x-nf-client-connection-ip'] || (event.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const store = getStore('zeno');
  const key = `rate:${ip}`;
  const now = Date.now();
  const entry = await store.get(key, { type: 'json' }).catch(() => null);
  const recent = (entry && Array.isArray(entry.hits) ? entry.hits : []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  await store.setJSON(key, { hits: recent }).catch(() => {});
  return recent.length > 5;
};

module.exports = { getStore, passwordOk, createToken, verifyToken, isAuthed, sessionCookie, clearCookie, json, sameOrigin, rateLimited };
