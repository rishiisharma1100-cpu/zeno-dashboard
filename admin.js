/* Zeno admin - server-backed when the Node backend is running, browser demo otherwise */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const PASS_KEY = 'zeno-admin-pass';
  const PRODUCTS_KEY = 'zeno-products-v1';
  const passcode = () => localStorage.getItem(PASS_KEY) || 'zeno-admin';
  const base = window.ZENO_PRODUCTS || [];
  const loadOverrides = () => {
    try { return JSON.parse(localStorage.getItem(PRODUCTS_KEY) || 'null') || []; } catch { return []; }
  };

  /* ---------- Detect the backend ---------- */
  let serverMode = false;
  let authenticated = false;
  const ready = fetch('/api/session', { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok && (res.headers.get('content-type') || '').includes('application/json') ? res.json() : null))
    .then((data) => { serverMode = Boolean(data); authenticated = Boolean(data && data.authenticated); })
    .catch(() => {});

  const gate = $('#gate');
  const panel = $('#panel');
  const status = $('#gateStatus');
  const editor = $('#editor');
  let source = base;

  const fields = [
    ['price', 'Price (₹)', 'number'],
    ['size', 'Size', 'text'],
    ['kcal', 'Calories', 'number'],
    ['protein', 'Protein (g)', 'number'],
    ['desc', 'Description', 'textarea'],
    ['ingredients', 'Ingredients (comma separated)', 'text'],
    ['allergens', 'Allergens (comma separated)', 'text']
  ];

  const buildEditor = (list) => {
    const overrides = serverMode ? [] : loadOverrides();
    editor.innerHTML = list.map((p, i) => {
      const o = overrides.find((x) => x.name === p.name) || {};
      const v = { ...p, ...o };
      return `
        <article class="admin-card" data-index="${i}" data-name="${p.name}">
          <header>
            <span class="admin-card__cat">${p.category || 'Item'}</span>
            <h3>${p.name}</h3>
          </header>
          ${fields.map(([key, label, type]) => type === 'textarea'
            ? `<label>${label}<textarea data-field="${key}" rows="2">${v[key] ?? ''}</textarea></label>`
            : `<label>${label}<input data-field="${key}" type="${type}" value="${Array.isArray(v[key]) ? v[key].join(', ') : (v[key] ?? '')}" /></label>`).join('')}
        </article>`;
    }).join('');
  };

  const collect = () => $$('.admin-card').map((card) => {
    const o = { name: card.dataset.name };
    $$('[data-field]', card).forEach((el) => {
      const key = el.dataset.field;
      if (key === 'ingredients' || key === 'allergens') {
        o[key] = el.value.split(',').map((x) => x.trim()).filter(Boolean);
      } else if (el.type === 'number') {
        o[key] = Number(el.value) || 0;
      } else {
        o[key] = el.value;
      }
    });
    return o;
  });

  const unlock = async () => {
    await ready;
    if (serverMode) {
      const res = await fetch('/api/products', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.products) && data.products.length) source = data.products;
      }
    } else {
      sessionStorage.setItem('zeno-admin-unlocked', '1');
    }
    gate.hidden = true;
    panel.hidden = false;
    $('.admin__note', gate).innerHTML = serverMode
      ? 'Server mode — changes are saved for everyone.'
      : 'Demo admin — runs in this browser only. Default passcode: <code>zeno-admin</code>';
    buildEditor(source);
  };

  $('#gateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await ready;
    const value = $('#passcode').value;
    if (serverMode) {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: value })
      });
      if (res.ok) { status.textContent = ''; await unlock(); }
      else { status.textContent = 'Wrong passcode. Try again.'; $('#passcode').value = ''; }
    } else if (value === passcode()) {
      status.textContent = '';
      await unlock();
    } else {
      status.textContent = 'Wrong passcode. Try again.';
      $('#passcode').value = '';
    }
  });

  ready.then(() => {
    if (serverMode && authenticated) unlock();
    else if (!serverMode && sessionStorage.getItem('zeno-admin-unlocked') === '1') unlock();
  });

  /* ---------- Save / export / reset ---------- */
  $('#saveBtn').addEventListener('click', async () => {
    const list = collect();
    if (serverMode) {
      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: list })
      });
      const data = await res.json().catch(() => ({}));
      $('#saveStatus').textContent = res.ok ? `Saved on the server (${data.count} items).` : `Could not save: ${data.error || res.status}`;
    } else {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(list));
      $('#saveStatus').textContent = 'Saved in this browser. Open the site to see the changes.';
    }
    setTimeout(() => { $('#saveStatus').textContent = ''; }, 3200);
  });

  $('#resetBtn').addEventListener('click', async () => {
    if (serverMode) {
      await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: [] })
      });
      source = base;
    } else {
      localStorage.removeItem(PRODUCTS_KEY);
    }
    buildEditor(source);
    $('#saveStatus').textContent = 'Defaults restored.';
  });

  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(collect(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'zeno-products.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
})();
