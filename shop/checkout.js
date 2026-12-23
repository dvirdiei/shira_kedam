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
          '<label class="co-hp" aria-hidden="true">אתר<input type="text" name="website" tabindex="-1" autocomplete="off"></label>' +
          '<div class="co-busy" role="status" aria-live="polite" hidden>' +
            '<svg class="pm-stitch" viewBox="0 0 180 48" aria-hidden="true"><path class="st-line" d="M10 30 C 42 12, 74 40, 108 24 S 150 22, 160 18"/>' +
            '<g class="st-needle"><line x1="160" y1="4" x2="160" y2="30"/><ellipse cx="160" cy="8" rx="1.6" ry="3"/></g></svg>' +
            '<p class="co-busy-txt"></p>' +
          '</div>' +
        '</form>' +
        '<aside class="co-card co-summary">' + renderSummary(firstShip) + '</aside>' +
      '</div>';

    var form = root.querySelector('form');
    var F = form.elements;
    var formShownAt = Date.now();   // זמן מילוי הטופס נשלח לשרת (מלכודת נגד בוטים)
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
      if (!window.KedamAPI) { msg.textContent = 'לא הצלחנו לשריין כרגע, נסי שוב בעוד רגע'; return; }

      // לשרת נשלחים רק הפריטים והפרטים. המחיר והמלאי נבדקים ומחושבים בשרת
      var payload = {
        items:   lines.map(function (l) { return { id: l.id, size: l.size, qty: l.qty }; }),
        name:    v('name'),
        phone:   phone,
        ship:    ship.id,
        pay:     pay.id,
        address: { city: v('city'), street: v('street'), apt: v('apt'), zip: v('zip') },
        notes:   v('notes'),
        uid:     window.KedamTracker && KedamTracker.visitorId ? KedamTracker.visitorId() : '',
        website: F.website ? F.website.value : '',
        elapsed: Date.now() - formShownAt
      };

      var btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      msg.textContent = '';
      busy(true);

      KedamAPI.reserve(payload).then(function (res) {
        busy(false);
        if (res.ok) {
          if (window.KedamTracker) KedamTracker.event('שלחה הזמנה ' + res.orderId, false);
          Cart.clear();
          playSent(res.orderId, function () {
          root.innerHTML = '<div class="co-card co-done"><h2>תודה, ההזמנה שוריינה</h2>' +
            '<p class="co-num">מספר הזמנה: <b>' + esc(res.orderId) + '</b></p>' +
            '<p>סה"כ לתשלום: ' + money(res.total) + ' · תשלום ב' + esc(pay.label) + '</p>' +
            '<p>השמלות שמורות עבורך. נחזור אלייך בהקדם לתיאום התשלום והמשלוח.</p>' +
            '<a class="kb line" href="index.html">חזרה לאתר</a></div>';
          window.scrollTo(0, 0);
          });
          return;
        }
        btn.disabled = false;
        if (res.error === 'stock') {
          // המלאי כבר התעדכן מהתשובה. מתאימים את הסל ומסבירים מה השתנה
          var notes = (res.problems || []).map(function (pr) {
            var p = shop.product(pr.id);
            Cart.setQty(pr.id, pr.size, pr.available);
            var nm = p ? p.name : pr.id;
            return pr.available
              ? nm + ' במידה ' + pr.size + ': נשארו רק ' + pr.available + ', עדכנו את הכמות בסל'
              : nm + ' במידה ' + pr.size + ': אזלה בינתיים, הוסרה מהסל';
          });
          if (!Cart.lines().length) { renderEmpty(); return; }
          syncShipping();
          msg.textContent = notes.join('. ') + '. אפשר לשריין שוב.';
          return;
        }
        msg.textContent = ({
          invalid: 'חלק מהפרטים לא תקינים. נא לבדוק את השם, הטלפון והכתובת ולנסות שוב.',
          busy: 'יש עומס רגעי. נסי שוב בעוד כמה שניות.',
          too_many: 'הכמות בשריון אחד גדולה מדי. להזמנה גדולה כתבי לנו דרך צור קשר.',
          too_fast: 'נא לעבור על הפרטים ולנסות שוב בעוד רגע.',
          rate_limited: 'נשלחו כבר כמה שריונים מהמספר הזה בשעה האחרונה. לשריון נוסף כתבי לנו דרך צור קשר.'
        })[res.error] || 'לא הצלחנו לשריין כרגע. הסל שלך נשמר, נסי שוב בעוד רגע.';
      });
    });

    // אנימציה אחרי שריון מוצלח: מכתב עם מספר ההזמנה נכנס למעטפה, נחתם ועף. רק אז מופיע אישור השריון
    function playSent(orderId, done) {
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      var el = document.createElement('div');
      el.className = 'kd-send' + (reduce ? ' calm' : '');   // Reduce Motion: גרסה שקטה, בלי תנועה
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML =
        '<div class="kd-env" aria-hidden="true">' +
          '<div class="kd-env-back"></div>' +
          '<div class="kd-letter"><b>' + esc(orderId) + '</b><i></i><i></i><i></i></div>' +
          '<div class="kd-env-pocket"></div>' +
          '<div class="kd-env-flap open"></div>' +
          '<div class="kd-env-flap close"></div>' +
          '<div class="kd-env-seal">ק</div>' +
        '</div>' +
        '<p class="kd-send-txt">שולחות את ההזמנה…</p>';
      document.body.appendChild(el);
      var txt = el.querySelector('.kd-send-txt');
      setTimeout(function () {
        txt.style.opacity = '0';
        setTimeout(function () { txt.textContent = 'ההזמנה בדרך אלינו ✓'; txt.style.opacity = '1'; }, 250);
      }, 1700);
      setTimeout(function () {
        done();                                   // אישור השריון נבנה מאחורי השכבה
        el.classList.add('out');
        setTimeout(function () { el.remove(); }, 380);
      }, 2700);
    }

    // מסך המתנה בזמן השריון, באותו עיצוב כמו בדיקת המלאי בחלון השמלה
    function busy(on) {
      var el = form.querySelector('.co-busy');
      el.hidden = !on;
      if (on) el.querySelector('.co-busy-txt').textContent = 'שומרות לך את השמלות…';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderForm);
  else renderForm();
})();
