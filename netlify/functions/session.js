'use strict';
const { isAuthed, json } = require('../lib/auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') return json(405, { error: 'method not allowed' });
  return json(200, { authenticated: isAuthed(event) });
};
