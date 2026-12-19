'use strict';
const { passwordOk, createToken, sessionCookie, json, sameOrigin, rateLimited } = require('../lib/auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method not allowed' });
  if (!sameOrigin(event)) return json(403, { error: 'bad origin' });
  if (await rateLimited(event)) return json(429, { error: 'too many attempts, try again later' });

  let body;
  try { body = JSON.parse(event.body || 'null'); } catch { return json(400, { error: 'invalid json' }); }
  if (!body || typeof body.password !== 'string' || !passwordOk(body.password)) {
    return json(401, { error: 'wrong passcode' });
  }
  return json(200, { ok: true }, { 'Set-Cookie': sessionCookie(createToken()) });
};
