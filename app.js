/* Zeno dashboard */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  $('#year').textContent = new Date().getFullYear();

  /* ---------- Header ---------- */
  const topbar = $('#topbar');
  const onScroll = () => topbar.classList.toggle('is-scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = $('#burger');
  const topnav = $('#topnav');
  burger.addEventListener('click', () => {
    const open = topnav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
  });
  $$('#topnav a').forEach((a) => a.addEventListener('click', () => {
    topnav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
  }));

  /* ---------- Promo carousel ---------- */
  const promoTrack = $('#promoTrack');
  const promos = $$('.promo', promoTrack);
  const dots = $('#promoDots');
  let promoIndex = 0;
  promos.forEach((_, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `Offer ${i + 1}`);
    b.addEventListener('click', () => goPromo(i));
    dots.appendChild(b);
  });
  const goPromo = (i) => {
    promoIndex = (i + promos.length) % promos.length;
    promoTrack.style.transform = `translateX(-${promoIndex * 100}%)`;
    $$('button', dots).forEach((d, k) => d.classList.toggle('is-on', k === promoIndex));
  };
  goPromo(0);
  $('#promoPrev').addEventListener('click', () => goPromo(promoIndex - 1));
  $('#promoNext').addEventListener('click', () => goPromo(promoIndex + 1));
  let promoTimer = setInterval(() => goPromo(promoIndex + 1), 6000);
  const resetPromoTimer = () => { clearInterval(promoTimer); promoTimer = setInterval(() => goPromo(promoIndex + 1), 6000); };
  [promoTrack, dots, $('#promoPrev'), $('#promoNext')].forEach((el) =>
    el.addEventListener('pointerenter', () => clearInterval(promoTimer)));
  [promoTrack, dots].forEach((el) =>
    el.addEventListener('pointerleave', resetPromoTimer));

  /* ---------- Products ---------- */
  const products = window.ZENO_PRODUCTS;

// Admin edits (same browser) override the defaults.
try {
  const saved = JSON.parse(localStorage.getItem('zeno-products-v1') || 'null');
  if (Array.isArray(saved)) {
    saved.forEach((o) => {
      const p = products.find((x) => x.name === o.name);
      if (p) Object.assign(p, o);
    });
  }
} catch {}

  const menuTrack = $('#menuTrack');
  const cart = [];
  const money = (n) => '₹' + n.toFixed(2).replace(/\.00$/, '');

  /* ---------- 3D models ---------- */
  const chipSpots = [[-26, -8], [8, -16], [26, 6], [-8, 14], [-32, 8], [2, 0], [20, -4]];

  const rows = (n) => Array.from({ length: n }, (_, i) => `<i style="--k:${(i / (n - 1)).toFixed(3)}"></i>`).join('');

  const cupModel = (p, big = false) => `
    <div class="model model--cup${big ? ' model--big' : ''}" style="--c1:${p.p1};--c2:${p.p2}" aria-hidden="true">
      <div class="model__cup">
        <div class="model__glass">${rows(22)}</div>
        <div class="model__liquid">${rows(16)}</div>
        <div class="model__surface"></div>
        <div class="model__rim"></div>
        <div class="model__dome"></div>
        <div class="model__straw"></div>
        <div class="model__badge">Z</div>
        <div class="model__drops"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="model__shadow"></div>
    </div>`;

  const cookieModel = (p, big = false) => `
    <div class="model model--cookie${big ? ' model--big' : ''}" style="--c1:${p.p1};--c2:${p.p2}" aria-hidden="true">
      <div class="cookie">
        <span class="cookie__side"></span>
        <span class="cookie__top"></span>
        ${chipSpots.map(([x, y], i) => `<i class="cookie__chip" style="--x:${x}px;--y:${y}px;--s:${0.75 + (i % 3) * 0.2}"></i>`).join('')}
        <span class="cookie__crumb" style="--x:-42px;--y:14px"></span>
        <span class="cookie__crumb" style="--x:40px;--y:-6px"></span>
      </div>
      <div class="model__shadow"></div>
    </div>`;

  const bowlToppings = [
    ['-26px', '-6px', '12px', '#c92a4e'], ['-6px', '-12px', '10px', '#7c1f43'],
    ['16px', '-8px', '11px', '#e04a6b'], ['32px', '4px', '9px', '#8e2750'],
    ['-14px', '8px', '9px', '#d64d74'], ['12px', '12px', '8px', '#a02c55']
  ];

  const bowlModel = (p, big = false) => `
    <div class="model model--bowl${big ? ' model--big' : ''}" style="--c1:${p.p1};--c2:${p.p2}" aria-hidden="true">
      <div class="bowl">
        <div class="bowl__rows">${rows(18)}</div>
        <div class="bowl__fill">
          ${bowlToppings.map(([x, y, s, c]) => `<i class="bowl__berry" style="--x:${x};--y:${y};--s:${s};--bc:${c}"></i>`).join('')}
          <i class="bowl__leaf"></i>
        </div>
        <div class="bowl__rim"></div>
        <div class="bowl__spoon"></div>
      </div>
      <div class="model__shadow"></div>
    </div>`;

  const merchModel = (p, big = false) => {
    const cls = `model model--merch${big ? ' model--big' : ''}`;
    const style = `style="--c1:${p.p1};--c2:${p.p2}"`;
    if (p.art === 'tote') {
      return `<div class="${cls}" ${style} aria-hidden="true">
        <div class="tote">
          <span class="tote__side"></span>
          <span class="tote__body"><b>zeno</b></span>
          <span class="tote__handle"></span>
        </div>
        <div class="model__shadow"></div>
      </div>`;
    }
    if (p.art === 'bottle') {
      return `<div class="${cls}" ${style} aria-hidden="true">
        <div class="bottle">
          <span class="bottle__cap"></span>
          <span class="bottle__neck"></span>
          <span class="bottle__body"></span>
          <span class="bottle__label">ZENO</span>
        </div>
        <div class="model__shadow"></div>
      </div>`;
    }
    return `<div class="${cls}" ${style} aria-hidden="true">
      <div class="tumbler">
        <span class="tumbler__lid"></span>
        <span class="tumbler__body"></span>
        <span class="tumbler__straw"></span>
        <span class="tumbler__badge">Z</span>
      </div>
      <div class="model__shadow"></div>
    </div>`;
  };

  const model3D = (p, big = false) => {
    switch (p.kind) {
      case 'cookie': return cookieModel(p, big);
      case 'bowl': return bowlModel(p, big);
      case 'merch':
      case 'home': return merchModel(p, big);
      default: return cupModel(p, big);
    }
  };

  let activeCategory = 'all';

  const renderProducts = (filter = '') => {
    const q = filter.trim().toLowerCase();
    const list = products.filter((p) =>
      (activeCategory === 'all' || p.category === activeCategory) &&
      (q === '' || p.name.toLowerCase().includes(q) || p.ingredients.some((x) => x.toLowerCase().includes(q))));
    menuTrack.innerHTML = list.length ? list.map((p) => `
      <article class="product">
        <div class="product__art" style="background: linear-gradient(160deg, ${p.p1}33, ${p.p2}22)">
          <span class="product__badge" title="Vegetarian"></span>
          ${model3D(p)}
        </div>
        <h3>${p.name}</h3>
        <p class="product__meta">${p.category} · ${p.size}${p.kcal ? ` · ${p.kcal} kcal` : ''}</p>
        <button class="product__more" data-detail="${products.indexOf(p)}">Ingredients &amp; details →</button>
        <div class="product__row">
          <span class="product__price">${money(p.price)}</span>
          <button class="product__add" data-add="${products.indexOf(p)}">Add</button>
        </div>
      </article>`).join('')
      : `<p class="bag-empty">Nothing matches ${q ? `“${esc(filter)}”` : 'this category'} yet.</p>`;
  };
  renderProducts();

  $$('.curation').forEach((c) => c.addEventListener('click', () => {
    activeCategory = c.dataset.filter || 'all';
    $$('.curation').forEach((x) => x.classList.toggle('is-on', x === c));
    renderProducts($('#searchInput').value);
  }));

  // When the Zeno backend is serving the site, load the live catalogue.
  fetch('/api/products', { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok && (res.headers.get('content-type') || '').includes('application/json') ? res.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.products) || !data.products.length) return;
      products.length = 0;
      products.push(...data.products);
      renderProducts($('#searchInput').value);
    })
    .catch(() => {});

  $('#searchInput').addEventListener('input', (e) => renderProducts(e.target.value));

  $('#menuPrev').addEventListener('click', () => menuTrack.scrollBy({ left: -300, behavior: 'smooth' }));
  $('#menuNext').addEventListener('click', () => menuTrack.scrollBy({ left: 300, behavior: 'smooth' }));

  /* ---------- Cart ---------- */
  const bagPanel = $('#bagPanel');
  const bagList = $('#bagList');
  const bagTotal = $('#bagTotal');
  const cartCount = $('#cartCount');

  const renderBag = () => {
    cartCount.textContent = cart.reduce((n, i) => n + i.qty, 0);
    cartCount.classList.toggle('is-on', cart.length > 0);
    if (!cart.length) {
      bagList.innerHTML = '<li class="bag-empty">Your bag is empty. Add a smoothie to get started.</li>';
    } else {
      bagList.innerHTML = cart.map((item, i) => `
        <li class="bag-item">
          <div><strong>${esc(item.name)}</strong><small>${money(item.price)} · qty ${item.qty}</small></div>
          <button data-remove="${i}" aria-label="Remove ${esc(item.name)}">×</button>
        </li>`).join('');
    }
    bagTotal.textContent = money(cart.reduce((n, i) => n + i.price * i.qty, 0));
  };
  renderBag();

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const p = products[Number(btn.dataset.add)];
    const found = cart.find((c) => c.name === p.name);
    if (found) found.qty += 1; else cart.push({ name: p.name, price: p.price, qty: 1 });
    renderBag();
    toast(`${p.name} added to your bag`);
    if ($('#productModal.is-open')) closeProduct();
  });

  /* ---------- Product detail ---------- */
  const productModal = $('#productModal');
  const productDetail = $('#productDetail');
  const openProduct = (i) => {
    const p = products[i];
    productDetail.innerHTML = `
      <div class="product-detail__art" style="background: linear-gradient(160deg, ${p.p1}33, ${p.p2}22)">
        ${model3D(p, true)}
      </div>
      <div>
        <p class="kicker">${p.category}</p>
        <h3 class="product-detail__title" id="productTitle">${p.name}</h3>
        <p class="product-detail__price">${money(p.price)}</p>
        <p class="product-detail__desc">${p.desc}</p>
        <div class="product-detail__facts">
          ${(p.facts || [
            { k: 'kcal', v: String(p.kcal) },
            { k: 'serving', v: p.size },
            { k: 'protein', v: `${p.protein} g` }
          ]).map((f) => `<div class="fact"><strong>${f.v}</strong><small>${f.k}</small></div>`).join('')}
        </div>
        <h4>Ingredients</h4>
        <div class="chips">${p.ingredients.map((x) => `<span>${x}</span>`).join('')}</div>
        <h4>Allergens</h4>
        <div class="chips">${p.allergens.map((x) => `<span>${x}</span>`).join('')}</div>
        <button class="btn btn--dark" style="margin-top:20px" data-add="${i}">Add to bag · ${money(p.price)}</button>
      </div>`;
    productModal.classList.add('is-open');
    productModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
  };
  const closeProduct = () => {
    productModal.classList.remove('is-open');
    productModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
  };
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-detail]');
    if (d) openProduct(Number(d.dataset.detail));
  });
  $$('[data-close-product]').forEach((el) => el.addEventListener('click', closeProduct));

  bagList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    cart.splice(Number(btn.dataset.remove), 1);
    renderBag();
  });

  const openBag = () => {
    bagPanel.classList.add('is-open');
    bagPanel.setAttribute('aria-hidden', 'false');
  };
  const closeBag = () => {
    bagPanel.classList.remove('is-open');
    bagPanel.setAttribute('aria-hidden', 'true');
  };
  $('#bagBtn').addEventListener('click', openBag);
  $('#bagClose').addEventListener('click', closeBag);
  $('#checkoutBtn').addEventListener('click', () => {
    if (!cart.length) return toast('Your bag is empty');
    toast('Order placed — this is a demo, no payment taken');
    cart.length = 0;
    renderBag();
    closeBag();
  });

  /* ---------- Sign-in modal ---------- */
  const modal = $('#signinModal');
  const openModal = () => {
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    setTimeout(() => $('input', modal)?.focus(), 250);
  };
  const closeModal = () => {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
  };
  $('#signinBtn').addEventListener('click', openModal);
  $('#profileBtn').addEventListener('click', openModal);
  $$('[data-close]', modal).forEach((el) => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); closeBag(); closeProduct(); } });

  $('#signinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = e.target.email.value.trim();
    const pass = e.target.password.value;
    const status = $('#signinStatus');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'Please enter a valid email.'; return; }
    if (pass.length < 6) { status.textContent = 'Password needs at least 6 characters.'; return; }
    status.textContent = 'Signed in! Welcome to Zeno Rewards.';
    e.target.reset();
  });

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }
  $$('[data-toast]').forEach((el) => el.addEventListener('click', () => toast(el.dataset.toast)));

  /* ---------- Cookies ---------- */
  const cookies = $('#cookies');
  setTimeout(() => cookies.classList.add('is-on'), 900);
  const dismissCookies = (msg, accepted) => {
    cookies.classList.remove('is-on');
    try { localStorage.setItem('zeno-cookies', accepted ? 'accepted' : 'rejected'); } catch {}
    toast(msg);
  };
  $('#acceptCookies').addEventListener('click', () => dismissCookies('All cookies accepted', true));
  $('#rejectCookies').addEventListener('click', () => dismissCookies('Optional cookies rejected', false));
  try { if (localStorage.getItem('zeno-cookies')) cookies.classList.remove('is-on'); } catch {}

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.1 });
  $$('[data-reveal]').forEach((el) => io.observe(el));
})();
