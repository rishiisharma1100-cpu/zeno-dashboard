'use strict';
const { getStore, isAuthed, sameOrigin, json } = require('../lib/auth');

exports.handler = async (event) => {
  const store = getStore('zeno');

  if (event.httpMethod === 'GET') {
    const data = await store.get('catalogue', { type: 'json' }).catch(() => null);
    return json(200, data || { products: [], updatedAt: null });
  }

  if (event.httpMethod === 'PUT') {
    if (!sameOrigin(event)) return json(403, { error: 'bad origin' });
    if (!isAuthed(event)) return json(401, { error: 'login required' });

    let body;
    try { body = JSON.parse(event.body || 'null'); } catch { return json(400, { error: 'invalid json' }); }
    if (!body || !Array.isArray(body.products)) return json(400, { error: 'products array required' });

    const clean = body.products
      .filter((p) => p && typeof p.name === 'string')
      .map((p) => ({
        ...p,
        name: String(p.name).slice(0, 80),
        price: Number(p.price) || 0,
        ingredients: Array.isArray(p.ingredients) ? p.ingredients.map(String).slice(0, 20) : [],
        allergens: Array.isArray(p.allergens) ? p.allergens.map(String).slice(0, 12) : []
      }));

    const payload = { products: clean, updatedAt: new Date().toISOString() };
    await store.setJSON('catalogue', payload);
    return json(200, { ok: true, count: clean.length, updatedAt: payload.updatedAt });
  }

  return json(405, { error: 'method not allowed' });
};
