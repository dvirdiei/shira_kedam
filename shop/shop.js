/* ===== החנות של קדם: סל קניות, חלון שמלה, כפתור סל ומגירת סל =====
   הנתונים מגיעים מ-shop/products.js. הסל נשמר בדפדפן של הקונה (localStorage),
   כי זו שמירה הכרחית לפעולת החנות ואינה תלויה באישור ה-Cookies. */
(function () {
  'use strict';

  var S = window.KEDAM_SHOP;
  if (!S) return;

  var CART_KEY = 'kd_cart';

  // ---------- עזרים ----------
  function product(id) {
    for (var i = 0; i < S.products.length; i++) if (S.products[i].id === id) return S.products[i];
    return null;
  }
  function money(n) { return S.currency + Number(n || 0).toLocaleString('he-IL'); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function track(label, once) {
    if (window.KedamTracker && KedamTracker.event) KedamTracker.event(label, once);
  }

  // ---------- הסל ----------
  var memoryCart = [];
  var listeners = [];

  function read() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return memoryCart.slice(); }
  }
  function write(list) {
    memoryCart = list.slice();
    try { localStorage.setItem(CART_KEY, JSON.stringify(list)); } catch (e) {}
    listeners.forEach(function (fn) { fn(); });
  }
  function stockOf(id, size) {
    var p = product(id);
    return p && p.stock ? (p.stock[size] || 0) : 0;
  }

  var Cart = {
    // שורות הסל עם פרטי השמלה. שורות של שמלות שכבר לא קיימות מסוננות החוצה
    lines: function () {
      return read().map(function (it) {
        var p = product(it && it.id);
        var qty = Math.floor(Number(it && it.qty));
        if (!p || S.sizes.indexOf(it.size) === -1 || !(qty > 0)) return null;   // רק מידות מוכרות וכמות תקינה
        return { id: it.id, size: it.size, qty: qty, product: p, total: p.price * qty };
      }).filter(Boolean);
    },
    qtyOf: function (id, size) {
      var l = read().filter(function (it) { return it.id === id && it.size === size; })[0];
      return l ? l.qty : 0;
    },
    // מחזיר false אם אין מספיק במלאי
    add: function (id, size, qty) {
      qty = Math.max(1, qty || 1);
      var list = read();
      var line = list.filter(function (it) { return it.id === id && it.size === size; })[0];
      var next = (line ? line.qty : 0) + qty;
      if (next > stockOf(id, size)) return false;
      if (line) line.qty = next; else list.push({ id: id, size: size, qty: qty });
      write(list);
      return true;
    },
    setQty: function (id, size, qty) {
      qty = Math.max(0, Math.min(qty, stockOf(id, size)));
      var list = read().map(function (it) {
        if (it.id === id && it.size === size) it.qty = qty;
        return it;
      }).filter(function (it) { return it.qty > 0; });
      write(list);
    },
    remove: function (id, size) { Cart.setQty(id, size, 0); },
    clear: function () { write([]); },
    count: function () { return Cart.lines().reduce(function (s, l) { return s + l.qty; }, 0); },
    subtotal: function () { return Cart.lines().reduce(function (s, l) { return s + l.total; }, 0); },
    onChange: function (fn) { listeners.push(fn); }
  };

  window.KedamShop = { data: S, product: product, money: money, esc: esc, cart: Cart };

  // דף שריון ההזמנה משתמש רק בסל, בלי הכפתור, המגירה וחלון השמלה
  if (document.documentElement.hasAttribute('data-checkout')) return;

  // ---------- חלון / מגירה: פתיחה, סגירה ומלכודת מיקוד ----------
  var lastFocus = null;
  function openLayer(layer, focusEl) {
    lastFocus = document.activeElement;
    layer.hidden = false;
    document.documentElement.classList.add('modal-open');
    requestAnimationFrame(function () { layer.classList.add('is-open'); if (focusEl) focusEl.focus(); });
  }
  function closeLayer(layer, keepFocus) {
    if (layer.hidden) return;
    layer.classList.remove('is-open');
    setTimeout(function () { layer.hidden = true; }, 320);
    if (!document.querySelector('.pm.is-open, .cd-wrap.is-open')) document.documentElement.classList.remove('modal-open');
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ---------- חלון שמלה ----------
  var pm = el('div', 'pm');
  pm.hidden = true;
  pm.setAttribute('role', 'dialog');
  pm.setAttribute('aria-modal', 'true');
  pm.setAttribute('aria-labelledby', 'pm-title');
  pm.innerHTML =
    '<div class="pm-box">' +
      '<div class="pm-handle" aria-hidden="true"></div>' +
      '<button class="pm-close" type="button" aria-label="סגירה">×</button>' +
      '<div class="pm-gallery">' +
        '<div class="pm-track" tabindex="0" aria-label="תמונות השמלה"></div>' +
        '<div class="pm-thumbs" role="group" aria-label="בחירת תמונה"></div>' +
      '</div>' +
      '<div class="pm-info">' +
        '<div class="eyebrow">קולקציית קדם</div>' +
        '<h3 id="pm-title"></h3>' +
        '<div class="pm-price"></div>' +
        '<div class="pm-picker">' +
          '<div class="pm-label">בחירת מידה</div>' +
          '<div class="pm-sizes" role="radiogroup" aria-label="מידה"></div>' +
          '<div class="pm-label">כמות</div>' +
          '<div class="cd-qty pm-qty" role="group" aria-label="כמות">' +
            '<button type="button" data-q="1" aria-label="הוספת יחידה">+</button><output>1</output><button type="button" data-q="-1" aria-label="הורדת יחידה">−</button>' +
          '</div>' +
        '</div>' +
        '<div class="pm-check" role="status" aria-live="polite" hidden>' +
          '<svg class="pm-stitch" viewBox="0 0 180 48" aria-hidden="true">' +
            '<path class="st-line" d="M10 30 C 42 12, 74 40, 108 24 S 150 22, 160 18"/>' +
            '<g class="st-needle"><line x1="160" y1="4" x2="160" y2="30"/><ellipse cx="160" cy="8" rx="1.6" ry="3"/></g>' +
          '</svg>' +
          '<p class="pm-check-txt"></p>' +
          '<div class="pm-check-bar"><i></i></div>' +
        '</div>' +
        '<p class="pm-msg" aria-live="polite"></p>' +
        '<div class="pm-cta"><button class="kb fill pm-add" type="button">הוספה לסל</button></div>' +
      '</div>' +
    '</div>';

  var pmTrack = pm.querySelector('.pm-track');
  var pmThumbs = pm.querySelector('.pm-thumbs');
  var pmSizes = pm.querySelector('.pm-sizes');
  var pmMsg = pm.querySelector('.pm-msg');
  var pmQty = pm.querySelector('.pm-qty');
  var pmPicker = pm.querySelector('.pm-picker');
  var pmCheck = pm.querySelector('.pm-check');
  var pmCheckTxt = pm.querySelector('.pm-check-txt');
  var pmAdd = pm.querySelector('.pm-add');
  var current = null, chosenSize = null, qty = 1, slideObserver = null;

  // כמות: מתחילה ב-1, ולא עוברת את מה שנשאר במלאי (פחות מה שכבר בסל)
  function maxQty() {
    if (!current || !chosenSize) return 1;
    return Math.max(1, (current.stock[chosenSize] || 0) - Cart.qtyOf(current.id, chosenSize));
  }
  function setQty(n) {
    qty = Math.max(1, Math.min(n, maxQty()));
    pmQty.querySelector('output').textContent = qty;
    pmQty.querySelector('[data-q="1"]').disabled = qty >= maxQty();
    pmQty.querySelector('[data-q="-1"]').disabled = qty <= 1;
  }
  pmQty.addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]');
    if (b) setQty(qty + Number(b.getAttribute('data-q')));
  });

  function setActiveThumb(i) {
    pmThumbs.querySelectorAll('button').forEach(function (b, j) {
      b.classList.toggle('on', i === j);
      b.setAttribute('aria-current', i === j ? 'true' : 'false');
    });
  }

  function renderProduct(p) {
    current = p;
    chosenSize = null;
    pm.querySelector('#pm-title').textContent = p.name;
    pm.querySelector('.pm-price').textContent = money(p.price);
    pmMsg.textContent = '';
    setQty(1);
    pm.querySelector('.pm-box').scrollTop = 0;

    pmTrack.innerHTML = p.images.map(function (src, i) {
      return '<figure class="pm-slide"><img src="' + esc(src) + '" alt="' + esc(p.name) + ', תמונה ' + (i + 1) + '"' + (i ? ' loading="lazy"' : '') + '></figure>';
    }).join('');
    pmThumbs.innerHTML = p.images.map(function (src, i) {
      return '<button type="button" aria-label="תמונה ' + (i + 1) + '"><img src="' + esc(src) + '" alt=""></button>';
    }).join('');
    pmTrack.scrollLeft = 0;
    setActiveThumb(0);

    var slides = pmTrack.querySelectorAll('.pm-slide');
    pmThumbs.querySelectorAll('button').forEach(function (b, i) {
      b.addEventListener('click', function () {
        slides[i].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
        setActiveThumb(i);
      });
    });
    if (slideObserver) slideObserver.disconnect();
    if ('IntersectionObserver' in window) {
      slideObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) setActiveThumb(Array.prototype.indexOf.call(slides, en.target));
        });
      }, { root: pmTrack, threshold: 0.6 });
      slides.forEach(function (s) { slideObserver.observe(s); });
    }

  }

  function renderSizes(p) {
    chosenSize = null;
    setQty(1);
    pmSizes.innerHTML = S.sizes.map(function (sz) {
      var left = p.stock[sz] || 0;
      return '<button type="button" class="pm-size" role="radio" aria-checked="false" data-size="' + sz + '"' + (left ? '' : ' disabled') + '>' +
        '<b>' + sz + '</b><small>' + (left ? 'נשארו ' + left : 'אזל') + '</small></button>';
    }).join('');
    pmSizes.querySelectorAll('.pm-size').forEach(function (b) {
      b.addEventListener('click', function () {
        chosenSize = b.getAttribute('data-size');
        pmSizes.querySelectorAll('.pm-size').forEach(function (o) {
          o.classList.toggle('on', o === b);
          o.setAttribute('aria-checked', o === b ? 'true' : 'false');
        });
        pmMsg.textContent = '';
        setQty(1);
      });
    });
  }

  pm.querySelector('.pm-add').addEventListener('click', function () {
    if (!current) return;
    if (!chosenSize) { pmMsg.textContent = 'נא לבחור מידה'; return; }
    if (!Cart.add(current.id, chosenSize, qty)) {
      pmMsg.textContent = 'כל היחידות במידה הזו כבר בסל';
      return;
    }
    track('הוספה לסל: ' + current.name + ' ' + chosenSize + (qty > 1 ? ' ×' + qty : ''), false);
    closeLayer(pm, true);
    openCart();
  });
  pm.querySelector('.pm-close').addEventListener('click', function () { closeLayer(pm); });
  (function () {
    var handle = pm.querySelector('.pm-handle'), box = pm.querySelector('.pm-box'), y0 = null, dy = 0;
    handle.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; dy = 0; box.style.transition = 'none'; }, { passive: true });
    handle.addEventListener('touchmove', function (e) {
      if (y0 == null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      box.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    handle.addEventListener('touchend', function () {
      box.style.transition = ''; box.style.transform = '';
      if (dy > 90) closeLayer(pm);
      y0 = null;
    });
  })();
  pm.addEventListener('click', function (e) { if (e.target === pm) closeLayer(pm); });

  // ---------- בדיקת מלאי עדכני בפתיחת שמלה ----------
  var CHECK = {
    minMs: 3000,   // מסך הטעינה מוצג לפחות כך, כדי שהמלאי העדכני יגיע לפני בחירת מידה
    messages: ['בודקות מה נשאר על המדף…', 'סופרות את המידות…', 'מוודאות שהשמלה מחכה לך…', 'עוד רגע קט…'],
    offline: 'לא הצלחנו לבדוק מלאי עדכני כרגע. הזמינות תאומת בשריון ההזמנה.'
  };
  var checkToken = 0, msgTimer = null;

  function startCheck() {
    pmPicker.hidden = true;
    pmCheck.hidden = false;
    pmAdd.disabled = true;
    pmAdd.textContent = 'בודקות מלאי…';
    pmMsg.textContent = '';
    var bar = pmCheck.querySelector('.pm-check-bar');
    bar.innerHTML = '<i style="animation-duration:' + CHECK.minMs + 'ms"></i>';
    var i = 0;
    pmCheckTxt.textContent = CHECK.messages[0];
    clearInterval(msgTimer);
    msgTimer = setInterval(function () {
      i = Math.min(i + 1, CHECK.messages.length - 1);
      pmCheckTxt.classList.add('fade');
      setTimeout(function () { pmCheckTxt.textContent = CHECK.messages[i]; pmCheckTxt.classList.remove('fade'); }, 220);
      if (i === CHECK.messages.length - 1) clearInterval(msgTimer);
    }, Math.max(900, CHECK.minMs / CHECK.messages.length));
  }
  function endCheck(note) {
    clearInterval(msgTimer);
    pmCheck.hidden = true;
    pmPicker.hidden = false;
    pmAdd.disabled = false;
    pmAdd.textContent = 'הוספה לסל';
    pmMsg.textContent = note || '';
  }

  // פתיחה דרך "שער": הקשת של כרטיס השמלה נשארת במקומה, הפתח שלה מתרחב עד שהוא ממלא את המסך,
  // וחלון השמלה מתגלה מבפנים, כמו כניסה אל תוך השמלה
  function gateIn(sourceEl) {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var pic = sourceEl && sourceEl.querySelector('.pic');
    if (reduce || !pic || !pm.animate) return;
    var r = pic.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    if (!r.width || r.bottom < 0 || r.top > vh) return;                      // הכרטיס לא על המסך
    var top = Math.max(0, r.top), bottom = Math.min(vh, r.bottom);
    var arch = Math.min(r.width / 2, 200);
    var from = 'inset(' + top + 'px ' + (vw - r.right) + 'px ' + (vh - bottom) + 'px ' + r.left + 'px round ' + arch + 'px ' + arch + 'px 16px 16px)';
    var to = 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)';
    pm.classList.add('pm-gate');
    var gate = pm.animate([{ clipPath: from }, { clipPath: to }], { duration: 720, easing: 'cubic-bezier(.65,0,.35,1)' });
    pm.querySelector('.pm-box').animate(
      [{ transform: 'scale(1.08)', opacity: .6 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 720, easing: 'cubic-bezier(.65,0,.35,1)' });
    gate.onfinish = gate.oncancel = function () { pm.classList.remove('pm-gate'); };
  }

  function openProduct(id, sourceEl) {
    var p = product(id);
    if (!p) return;
    renderProduct(p);
    openLayer(pm, pm.querySelector('.pm-close'));
    gateIn(sourceEl);
    if (!window.KedamAPI) { renderSizes(p); return; }

    var token = ++checkToken;
    startCheck();
    var minWait = new Promise(function (r) { setTimeout(r, CHECK.minMs); });
    var fresh = KedamAPI.fetchInventory(true).then(function () { return true; }, function () { return false; });
    Promise.all([fresh, minWait]).then(function (res) {
      if (token !== checkToken) return;     // נפתחה בינתיים שמלה אחרת
      var latest = product(id);
      pm.querySelector('.pm-price').textContent = money(latest.price);
      renderSizes(latest);
      endCheck(res[0] ? '' : CHECK.offline);
    });
  }

  // ---------- כפתור הסל ----------
  var fab = el('button', 'cart-fab',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
    '<span class="cart-count" aria-hidden="true">0</span>');
  fab.type = 'button';

  // ---------- מגירת הסל ----------
  var cd = el('div', 'cd-wrap');
  cd.hidden = true;
  cd.innerHTML =
    '<div class="cd-overlay"></div>' +
    '<aside class="cd" role="dialog" aria-modal="true" aria-labelledby="cd-title">' +
      '<div class="cd-head"><h3 id="cd-title">הסל שלך</h3><button class="cd-close" type="button" aria-label="סגירת הסל">×</button></div>' +
      '<div class="cd-body"></div>' +
      '<div class="cd-foot"></div>' +
    '</aside>';
  var cdBody = cd.querySelector('.cd-body');
  var cdFoot = cd.querySelector('.cd-foot');

  function renderCart() {
    var lines = Cart.lines();
    var n = Cart.count();
    fab.querySelector('.cart-count').textContent = n;
    fab.classList.toggle('has-items', n > 0);
    fab.setAttribute('aria-label', 'הסל שלי, ' + n + ' פריטים');

    if (!lines.length) {
      cdBody.innerHTML = '<div class="cd-empty"><p>הסל ריק כרגע</p><button type="button" class="kb line" data-cd-shop>לקולקציה</button></div>';
      cdFoot.innerHTML = '';
      return;
    }
    cdBody.innerHTML = '<ul class="cd-list">' + lines.map(function (l) {
      var max = l.product.stock[l.size] || 0;
      return '<li class="cd-item" data-id="' + l.id + '" data-size="' + l.size + '">' +
        '<img src="' + esc(l.product.images[0]) + '" alt="">' +
        '<div class="cd-item-info"><b>' + esc(l.product.name) + '</b><span>מידה ' + l.size + ' · ' + money(l.product.price) + '</span>' +
          '<div class="cd-qty" role="group" aria-label="כמות">' +
            '<button type="button" data-step="1" aria-label="הוספת יחידה"' + (l.qty >= max ? ' disabled' : '') + '>+</button>' +
            '<output>' + l.qty + '</output>' +
            '<button type="button" data-step="-1" aria-label="הורדת יחידה">−</button>' +
          '</div></div>' +
        '<div class="cd-item-end"><span>' + money(l.total) + '</span><button type="button" class="cd-remove">הסרה</button></div>' +
      '</li>';
    }).join('') + '</ul>';
    cdFoot.innerHTML =
      '<div class="cd-sum"><span>סכום ביניים</span><b>' + money(Cart.subtotal()) + '</b></div>' +
      '<p class="cd-note">דמי המשלוח יחושבו בשלב הבא</p>' +
      '<a class="kb fill cd-go" href="checkout.html">לשריון הזמנה</a>' +
      '<button type="button" class="cd-more" data-cd-close>המשך קניות</button>';
  }

  cd.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('.cd-overlay') || t.closest('.cd-close') || t.closest('[data-cd-close]')) return closeCart();
    if (t.closest('[data-cd-shop]')) {
      closeCart();
      var c = document.getElementById('collection');
      if (c) c.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (t.closest('.cd-go')) { track('מעבר לשריון הזמנה', false); return; }
    var item = t.closest('.cd-item');
    if (!item) return;
    var id = item.getAttribute('data-id'), size = item.getAttribute('data-size');
    var step = t.closest('[data-step]');
    if (step) Cart.setQty(id, size, Cart.qtyOf(id, size) + Number(step.getAttribute('data-step')));
    if (t.closest('.cd-remove')) Cart.remove(id, size);
  });

  function openCart() {
    renderCart();
    document.documentElement.classList.add('cart-open');
    openLayer(cd, cd.querySelector('.cd-close'));
    track('פתיחת סל', true);
  }
  function closeCart() {
    document.documentElement.classList.remove('cart-open');
    closeLayer(cd);
  }
  fab.addEventListener('click', openCart);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!cd.hidden) closeCart();
    else if (!pm.hidden) closeLayer(pm);
  });

  Cart.onChange(renderCart);
  // הסל מתעדכן גם אם שונה בלשונית אחרת
  window.addEventListener('storage', function (e) { if (e.key === CART_KEY) renderCart(); });

  // כרטיסי הקולקציה: מחיר מהנתונים, ושמלה שסומנה "לא" ב"מוצג באתר" מוסתרת
  function syncCards() {
    document.querySelectorAll('[data-price-for]').forEach(function (e) {
      var p = product(e.getAttribute('data-price-for'));
      if (p) e.textContent = money(p.price);
    });
    document.querySelectorAll('[data-product]').forEach(function (card) {
      var p = product(card.getAttribute('data-product'));
      card.hidden = !!(p && p.visible === false);
    });
  }

  // ---------- חיבור לדף ----------
  function init() {
    document.body.appendChild(fab);
    document.body.appendChild(cd);
    document.body.appendChild(pm);
    renderCart();

    syncCards();
    document.addEventListener('kedam:inventory', function () { syncCards(); renderCart(); });
    document.querySelectorAll('[data-product]').forEach(function (card) {
      card.addEventListener('click', function (e) {
        e.preventDefault();
        openProduct(card.getAttribute('data-product'), card);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
