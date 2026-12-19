/* Zeno admin - demo, client-side only */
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

  /* ---------- Gate ---------- */
  const gate = $('#gate');
  const panel = $('#panel');
  const status = $('#gateStatus');
  const unlock = () => {
    gate.hidden = true;
    panel.hidden = false;
    sessionStorage.setItem('zeno-admin-unlocked', '1');
    buildEditor();
  };
  $('#gateForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('#passcode').value === passcode()) {
      status.textContent = '';
      unlock();
    } else {
      status.textContent = 'Wrong passcode. Try again.';
      $('#passcode').value = '';
    }
  });
  if (sessionStorage.getItem('zeno-admin-unlocked') === '1') unlock();

  /* ---------- Editor ---------- */
  const editor = $('#editor');
  const fields = [
    ['price', 'Price (₹)', 'number'],
    ['size', 'Size', 'text'],
    ['kcal', 'Calories', 'number'],
    ['protein', 'Protein (g)', 'number'],
    ['desc', 'Description', 'textarea'],
    ['ingredients', 'Ingredients (comma separated)', 'text'],
    ['allergens', 'Allergens (comma separated)', 'text']
  ];

  const buildEditor = () => {
    const overrides = loadOverrides();
    editor.innerHTML = base.map((p, i) => {
      const o = overrides.find((x) => x.name === p.name) || {};
      const v = { ...p, ...o };
      return `
        <article class="admin-card" data-index="${i}" data-name="${p.name}">
          <header>
            <span class="admin-card__cat">${p.category}</span>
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

  $('#saveBtn').addEventListener('click', () => {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(collect()));
    $('#saveStatus').textContent = 'Saved. Open the site to see the changes.';
    setTimeout(() => { $('#saveStatus').textContent = ''; }, 3000);
  });

  $('#resetBtn').addEventListener('click', () => {
    localStorage.removeItem(PRODUCTS_KEY);
    buildEditor();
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
