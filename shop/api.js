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
    cacheKey: 'kd_inventory'   // המלאי האחרון שהתקבל, שמור בדפדפן לביקור הבא
  };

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
    try { localStorage.setItem(API.cacheKey, JSON.stringify({ at: Date.now(), products: list })); } catch (e) {}
  }
  function loadCache() {
    try {
      var c = JSON.parse(localStorage.getItem(API.cacheKey) || 'null');
      if (c && c.products) apply(c.products);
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

  window.KedamAPI = { fetchInventory: fetchInventory, timeoutMs: API.timeoutMs };
})();
