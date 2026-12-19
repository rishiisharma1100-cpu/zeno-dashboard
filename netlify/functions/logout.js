'use strict';
const { clearCookie, json } = require('../lib/auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method not allowed' });
  return json(200, { ok: true }, { 'Set-Cookie': clearCookie });
};
