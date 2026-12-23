/* ===== דף שריון ההזמנה: סיכום הסל, פרטי משלוח, בחירת אופן תשלום ושליחת ההזמנה =====
   ההזמנה נשלחת לטופס ההזמנות (ההגדרות שלו ב-analytics/tracker.js), נפרד מטופס הפניות של צור קשר. */
(function () {
  'use strict';

  var root = document.getElementById('co-root');
  var shop = window.KedamShop;
  if (!root || !shop) return;
  var S = shop.data, Cart = shop.cart, money = shop.money, esc = shop.esc;

  function shippingById(id) {
    return S.shipping.filter(function (s) { return s.id === id; })[0] || S.shipping[0];
  }
  function orderNumber() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'KD-' + p(d.getMonth() + 1) + p(d.getDate()) + '-' + Math.floor(100 + Math.random() * 900);
  }

  function renderEmpty() {
    root.innerHTML = '<div class="co-card co-empty"><p>הסל ריק כרגע</p><a class="kb fill" href="index.html#collection">לקולקציה</a></div>';
  }

  function renderSummary(shipId) {
    var ship = shippingById(shipId);
    var sub = Cart.subtotal();
    return '<h2>ההזמנה שלך</h2><ul class="co-lines">' + Cart.lines().map(function (l) {
      return '<li class="co-line"><img src="' + esc(l.product.images[0]) + '" alt="">' +
        '<div><b>' + esc(l.product.name) + '</b><span>מידה ' + l.size + ' · כמות ' + l.qty + '</span></div>' +
        '<span>' + money(l.total) + '</span></li>';
    }).join('') + '</ul>' +
    '<div class="co-totals">' +
      '<div><span>סכום ביניים</span><span>' + money(sub) + '</span></div>' +
      '<div><span>' + esc(ship.label) + '</span><span>' + (ship.price ? money(ship.price) : 'ללא עלות') + '</span></div>' +
      '<div class="co-total"><span>סה"כ לתשלום</span><b>' + money(sub + ship.price) + '</b></div>' +
    '</div>';
  }

  function field(name, label, type, attrs) {
    return '<label class="kd-field"><input type="' + type + '" name="' + name + '" ' + (attrs || '') + '><span>' + label + '</span></label>';
  }

  function renderForm() {
    if (!Cart.lines().length) return renderEmpty();
    var firstShip = S.shipping[0].id;

    root.innerHTML =
      '<div class="co-grid">' +
        '<form class="co-card co-form" novalidate>' +
          '<h2>פרטים למשלוח</h2>' +
          '<div class="co-row">' +
            field('name', 'שם מלא', 'text', 'required autocomplete="name"') +
            field('phone', 'טלפון', 'tel', 'required autocomplete="tel" inputmode="tel" placeholder="050-0000000"') +
          '</div>' +
          '<fieldset class="co-fieldset"><legend>אופן קבלת ההזמנה</legend>' +
            S.shipping.map(function (s) {
              return '<label class="co-opt"><span><input type="radio" name="ship" value="' + s.id + '"' + (s.id === firstShip ? ' checked' : '') + '>' + esc(s.label) + '</span>' +
                '<span>' + (s.price ? money(s.price) : 'ללא עלות') + '</span></label>';
            }).join('') +
          '</fieldset>' +
          '<div class="co-address">' +
            '<div class="co-row">' +
              field('city', 'עיר', 'text', 'autocomplete="address-level2" data-addr') +
              field('street', 'רחוב ומספר בית', 'text', 'autocomplete="address-line1" data-addr') +
            '</div>' +
            '<div class="co-row" style="margin-top:18px">' +
              field('apt', 'דירה / קומה', 'text', 'autocomplete="address-line2"') +
              field('zip', 'מיקוד', 'text', 'inputmode="numeric" autocomplete="postal-code"') +
            '</div>' +
            '<p class="co-zip-help">לא בטוחה מה המיקוד? <a href="https://doar.israelpost.co.il/locatezip" target="_blank" rel="noopener">איתור מיקוד באתר דואר ישראל</a></p>' +
          '</div>' +
          '<label class="kd-field"><textarea name="notes" placeholder="קוד לבניין, שעות נוחות וכו\'"></textarea><span>הערות למשלוח</span></label>' +
          '<fieldset class="co-fieldset"><legend>אופן התשלום</legend>' +
            S.payments.map(function (p, i) {
              return '<label class="co-opt"><span><input type="radio" name="pay" value="' + p.id + '"' + (i ? '' : ' checked') + '>' + esc(p.label) + '</span></label>';
            }).join('') +
          '</fieldset>' +
          '<p class="cd-note">שריון ההזמנה אינו חיוב. נחזור אלייך לתיאום התשלום והמשלוח.</p>' +
          '<p class="co-msg" aria-live="polite"></p>' +
          '<button class="kb fill" type="submit">שריון ההזמנה</button>' +
        '</form>' +
        '<aside class="co-card co-summary">' + renderSummary(firstShip) + '</aside>' +
      '</div>';

    var form = root.querySelector('form');
    var F = form.elements;
    var summary = root.querySelector('.co-summary');
    var address = root.querySelector('.co-address');
    var msg = root.querySelector('.co-msg');

    function syncShipping() {
      var ship = shippingById(F.ship.value);
      address.hidden = !ship.needsAddress;
      summary.innerHTML = renderSummary(ship.id);
    }
    form.addEventListener('change', function (e) { if (e.target.name === 'ship') syncShipping(); });
    syncShipping();
    // מחירים עדכניים מהשרת: מעדכנים את הסיכום
    document.addEventListener('kedam:inventory', function () { if (root.contains(form)) syncShipping(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ship = shippingById(F.ship.value);
      var pay = S.payments.filter(function (p) { return p.id === F.pay.value; })[0] || S.payments[0];
      var norm = window.KedamTracker ? KedamTracker.normalizePhone : function (v) { return String(v || '').replace(/\D/g, ''); };
      var phone = norm(F.phone.value);
      var v = function (n) { return F[n].value.trim(); };

      var missing = null;
      if (!v('name')) missing = F.name;
      else if (!/^0\d{8,9}$/.test(phone)) missing = F.phone;
      else if (ship.needsAddress && !v('city')) missing = F.city;
      else if (ship.needsAddress && !v('street')) missing = F.street;
      if (missing) {
        msg.textContent = missing === F.phone ? 'נא להזין מספר טלפון תקין (למשל 050-1234567)' : 'נא למלא את כל השדות המסומנים';
        missing.focus();
        return;
      }

      var lines = Cart.lines();
      if (!lines.length) return renderEmpty();
      var num = orderNumber();
      var total = Cart.subtotal() + ship.price;
      var addr = ship.needsAddress
        ? [v('street'), v('apt'), v('city'), v('zip')].filter(Boolean).join(', ')
        : '';
      // שורה אחת להזמנה. השמלות והמידות באותו סדר, כדי שיהיה קל לקרוא אותן זו מול זו
      var order = {
        id:        num,
        name:      v('name'),
        phone:     phone,
        order:     lines.map(function (l) { return l.product.name + ' ×' + l.qty; }).join(', '),
        size:      lines.map(function (l) { return l.size; }).join(', '),
        pay:       total,
        address:   ship.label + (ship.price ? ' (' + money(ship.price) + ')' : '') + (addr ? ': ' + addr : ''),
        payMethod: pay.label,
        notes:     v('notes')
      };

      var btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      msg.textContent = 'משריינת את ההזמנה...';

      var send = window.KedamTracker
        ? KedamTracker.sendOrder(order)
        : Promise.reject(new Error('no tracker'));

      send.then(function () {
        if (window.KedamTracker) KedamTracker.event('שלחה הזמנה ' + num, false);
        Cart.clear();
        root.innerHTML = '<div class="co-card co-done"><h2>תודה, ההזמנה שוריינה</h2>' +
          '<p class="co-num">מספר הזמנה: <b>' + num + '</b></p>' +
          '<p>סה"כ לתשלום: ' + money(total) + ' · תשלום ב' + esc(pay.label) + '</p>' +
          '<p>השמלות שמורות עבורך. נחזור אלייך בהקדם לתיאום התשלום והמשלוח.</p>' +
          '<a class="kb line" href="index.html">חזרה לאתר</a></div>';
        window.scrollTo(0, 0);
      }).catch(function () {
        btn.disabled = false;
        msg.textContent = 'אירעה שגיאה בשליחה, נסי שוב בעוד רגע';
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderForm);
  else renderForm();
})();
