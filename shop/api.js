/* ===== קובץ החיבור לשרת: המקום היחיד שבו האתר מדבר עם השרת =====
   שלב א': שרת Apps Script שקורא את לשונית "מלאי" בגיליון.
   במעבר לשרת אחר בעתיד, מחליפים רק את הקובץ הזה.

   איך זה עובד:
   1. הדף עולה מיד עם הנתונים האחרונים שידועים (shop/products.js, או מה שנשמר בדפדפן בביקור קודם).
   2. ברקע נשאל השרת מה המלאי, והנתונים מתעדכנים בשקט.
   3. כשפותחים שמלה, נשאל שוב לקבלת מלאי עדכני לאותו רגע. */
(function () {
  'use strict';

  var S = window.KEDAM_SHOP;
  if (!S) return;

  var API = {
    url: 'https://script.google.com/macros/s/AKfycbzbs4Jc_5S5YJWCqGEg3WuFU1C7DEJ7RxM_mXBg3sJVSZ51fjiwv5ztcAfeQ_asXw1sRw/exec',
    timeoutMs: 25000,          // אחרי זמן זה בלי תשובה, ממשיכים עם המלאי האחרון שידוע
    reserveTimeoutMs: 35000,   // שריון: השרת נועל, בודק, כותב ושולח מייל, ולכן מקבל יותר זמן
    cacheKey: 'kd_inventory'   // המלאי האחרון שהתקבל, שמור בדפדפן לביקור הבא
  };

  // דרכי משלוח ומחיריהן מגיעים מהשרת (שם נקבע גם המחיר הסופי)
  function applyShipping(list) {
    if (Array.isArray(list) && list.length) S.shipping = list;
  }

  // עדכון נתוני החנות לפי תשובת השרת. שמלה שלא קיימת באתר (אין לה כרטיס) נשארת בחוץ בינתיים
  function apply(list) {
    if (!Array.isArray(list)) return;
    list.forEach(function (item) {
      var p = S.products.filter(function (x) { return x.id === item.id; })[0];
      if (!p) return;
      if (item.name) p.name = item.name;
      if (item.price > 0) p.price = item.price;
      if (item.stock) p.stock = item.stock;
      if (item.images && item.images.length) p.images = item.images;
      p.visible = item.visible !== false;
    });
  }

  function saveCache(list) {
    try { localStorage.setItem(API.cacheKey, JSON.stringify({ at: Date.now(), products: list, shipping: S.shipping })); } catch (e) {}
  }
  function loadCache() {
    try {
      var c = JSON.parse(localStorage.getItem(API.cacheKey) || 'null');
      if (c && c.products) apply(c.products);
      if (c && c.shipping) applyShipping(c.shipping);
    } catch (e) {}
  }

  var inflight = null;
  // fresh = true: לעקוף את הזיכרון הקצר של השרת, לקבלת המלאי של הרגע הזה
  function fetchInventory(fresh) {
    if (inflight && !fresh) return inflight;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, API.timeoutMs);
    var req = fetch(API.url + '?action=inventory' + (fresh ? '&fresh=1' : ''), {
      method: 'GET',
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'server_error');
        applyShipping(res.shipping);
        apply(res.products);
        saveCache(res.products);
        document.dispatchEvent(new CustomEvent('kedam:inventory', { detail: { fresh: !!fresh } }));
        return res.products;
      })
      .finally(function () { clearTimeout(timer); if (inflight === req) inflight = null; });
    if (!fresh) inflight = req;
    return req;
  }

  // מיד עם הטעינה: המלאי מהביקור הקודם, ואז בקשה ברקע
  loadCache();
  fetchInventory(false).catch(function () {});

  /* שריון הזמנה. מחזיר את תשובת השרת:
     { ok: true, orderId, total }  ההזמנה נרשמה והמלאי ירד
     { ok: false, error: 'stock', problems: [{ id, size, requested, available }] }  חלק מהפריטים כבר לא במלאי
     { ok: false, error: 'invalid' | 'busy' | 'rate_limited' | 'network' } */
  function isTestMode() { return /[?&]kdtest=1(&|$)/.test(location.search); }

  function reserve(order) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, API.reserveTimeoutMs);
    return fetch(API.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // בקשה פשוטה, בלי בדיקת CORS מקדימה
      // מצב בדיקה: פתיחת הדף עם ?kdtest=1 בודקת הכול בשרת, בלי לכתוב, בלי להוריד מלאי ובלי מייל
      body: JSON.stringify(Object.assign({ action: 'reserve', test: isTestMode() }, order)),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.products) {
          applyShipping(res.shipping);
          apply(res.products);
          saveCache(res.products);
          document.dispatchEvent(new CustomEvent('kedam:inventory', { detail: { fresh: true } }));
        }
        return res || { ok: false, error: 'network' };
      })
      .catch(function () { return { ok: false, error: 'network' }; })
      .finally(function () { clearTimeout(timer); });
  }

  window.KedamAPI = { fetchInventory: fetchInventory, reserve: reserve, isTestMode: isTestMode, timeoutMs: API.timeoutMs };
})();
