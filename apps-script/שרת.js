/* ===== קדם · שרת לאתר (Web App) =====
   שלב 1: האתר שואל "מה המלאי?" ומקבל רק את לשונית "מלאי".
   שלב 2: שריון הזמנה. השרת נועל את המלאי, בודק, מוריד כמות, מחשב מחיר ורושם בלשונית "שריונים".
   שום מידע אחר מהגיליון (לקוחות, הזמנות, ביקורים) לא יוצא מכאן.

   הפעלה ראשונה: לבחור בעורך את setupInventory וללחוץ "הפעלה".
   נוצרת לשונית "מלאי" עם השמלות שיש היום באתר. מאותו רגע עורכים מחירים וכמויות רק שם. */

var INVENTORY = {
  sheetName: 'מלאי',
  cacheKey: 'kedem_inventory_v1',
  cacheSeconds: 20,                         // אחרי עריכה בגיליון, האתר רואה אותה תוך זמן זה לכל היותר
  sizePattern: /^(XXS|XS|S|M|L|XL|XXL)$/i,  // עמודות שכותרתן מידה
  headers: ['מזהה', 'שם', 'מחיר', 'XS', 'S', 'M', 'L', 'תמונות', 'מוצג באתר'],
  // הנתונים ההתחלתיים, כמו שהם היום באתר (shop/products.js)
  seed: [
    ['floral', 'שמלת פרחים', 690, 3, 7, 5, 2, 'shop/img/floral-1.jpg, shop/img/floral-2.jpg, shop/img/floral-3.jpg, shop/img/floral-4.jpg', 'כן'],
    ['sand',   'שמלת חול',   740, 1, 4, 9, 6, 'shop/img/sand-1.jpg, shop/img/sand-2.jpg, shop/img/sand-3.jpg, shop/img/sand-4.jpg', 'כן']
  ]
};

var SHOP = {
  ordersSheet: 'שריונים',
  shipping: {
    home:   { label: 'משלוח עד הבית', price: 30, needsAddress: true },
    pickup: { label: 'איסוף עצמי',    price: 0,  needsAddress: false }
  },
  payments: { bit: 'ביט', paybox: 'פייבוקס', self: 'תיאום תשלום עצמאי' },
  maxItemsPerOrder: 10,
  maxQtyPerLine: 50,          // יותר מזה בשורה אחת: השרת מחזיר שגיאה ברורה (לא חותך בשקט)
  maxOrdersPerPhonePerHour: 5,
  maxReservationsPerHour: 100,  // תקרה כללית לכל האתר. מעבר לה השרת עוצר ושולח לך מייל התראה (פעם בשעה)
  minFillMs: 2500,             // מילוי טופס מהר מזה = כנראה בוט
  orderHeaders: ['מספר הזמנה', 'תאריך', 'סטטוס', 'שם', 'טלפון', 'פריטים', 'מידות', 'סה"כ', 'קבלה', 'כתובת',
                 'תשלום מועדף', 'הערות', 'מזהה מבקרת', 'פריטים (מערכת)']
};

/** כניסה לשרת מהאתר: ?action=inventory */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'inventory';
  try {
    if (action === 'inventory') {
      var fresh = e && e.parameter && e.parameter.fresh === '1';
      return json_({ ok: true, products: readInventory_(fresh), shipping: publicShipping_(), at: new Date().toISOString() });
    }
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    console.error('doGet failed', err);
    return json_({ ok: false, error: /no_inventory_sheet/.test(String(err && err.message)) ? 'no_inventory_sheet' : 'server_error' });
  }
}

/** קריאת לשונית "מלאי" (עם זיכרון קצר, כדי שהרבה כניסות לא יקראו את הגיליון כל פעם) */
function readInventory_(fresh) {
  var cache = CacheService.getScriptCache();
  if (!fresh) {
    var hit = cache.get(INVENTORY.cacheKey);
    if (hit) return JSON.parse(hit);
  }

  var sheet = SpreadsheetApp.getActive().getSheetByName(INVENTORY.sheetName);
  if (!sheet) throw new Error('no_inventory_sheet');
  var data = sheet.getDataRange().getValues();
  var head = data.shift().map(function (h) { return String(h).trim(); });
  var col = function (name) { return head.indexOf(name); };
  var sizeCols = head.map(function (h, i) { return INVENTORY.sizePattern.test(h) ? i : -1; })
    .filter(function (i) { return i !== -1; });

  var products = data
    .filter(function (r) { return String(r[col('מזהה')]).trim(); })
    .map(function (r) {
      var stock = {};
      sizeCols.forEach(function (i) { stock[head[i].toUpperCase()] = Math.max(0, Math.floor(Number(r[i]) || 0)); });
      var shown = String(r[col('מוצג באתר')]).trim();
      return {
        id: String(r[col('מזהה')]).trim(),
        name: String(r[col('שם')]).trim(),
        price: Number(r[col('מחיר')]) || 0,
        stock: stock,
        images: String(r[col('תמונות')] || '').split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean),
        visible: !/^(לא|no|false|0)$/i.test(shown)
      };
    });

  cache.put(INVENTORY.cacheKey, JSON.stringify(products), INVENTORY.cacheSeconds);
  return products;
}

/** הפעלה ראשונה: יוצר את לשונית "מלאי" (לא נוגע בה אם כבר קיימת) */
function setupInventory() {
  var ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(INVENTORY.sheetName)) {
    ss.toast('לשונית "' + INVENTORY.sheetName + '" כבר קיימת, לא שיניתי בה כלום', 'קדם', 6);
    return;
  }
  var sheet = ss.insertSheet(INVENTORY.sheetName, 0);
  sheet.setRightToLeft(true);
  var rows = [INVENTORY.headers].concat(INVENTORY.seed);
  sheet.getRange(1, 1, rows.length, INVENTORY.headers.length).setValues(rows);

  var last = 200;
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, INVENTORY.headers.length)
    .setFontWeight('bold').setBackground('#8A5D35').setFontColor('#F4EDE1').setHorizontalAlignment('center');
  // כמויות: מספר שלם, 0 ומעלה
  sheet.getRange(2, 4, last, 4).setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberGreaterThanOrEqualTo(0).setAllowInvalid(false)
      .setHelpText('כמה יחידות נשארו מהמידה הזו (0 = אזל)').build()
  ).setHorizontalAlignment('center');
  sheet.getRange(2, 3, last, 1).setNumberFormat('"₪"#,##0').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build()
  );
  sheet.getRange(2, 9, last, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['כן', 'לא'], true).build()
  ).setHorizontalAlignment('center');
  sheet.setColumnWidth(1, 90);
  sheet.setColumnWidth(2, 140);
  sheet.setColumnWidth(8, 320);
  sheet.getRange('A1').setNote('מזהה קבוע של השמלה באתר (באנגלית, בלי רווחים). לא לשנות אחרי שהשמלה עלתה.');
  ss.setActiveSheet(sheet);
  ss.toast('לשונית "מלאי" נוצרה. מעכשיו עורכים כאן מחירים וכמויות', 'קדם', 6);
}

/** עריכה בלשונית "מלאי" מנקה את הזיכרון, כדי שהאתר יראה את השינוי מהר */
function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === INVENTORY.sheetName) {
    CacheService.getScriptCache().remove(INVENTORY.cacheKey);
  }
}

/** שריון הזמנה: POST עם גוף JSON (נשלח כטקסט, כדי שהדפדפן לא יבצע בדיקת CORS מקדימה) */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'reserve') return json_(reserve_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    console.error('doPost failed', err);
    return json_({ ok: false, error: 'server_error' });
  }
}

function reserve_(b) {
  // ---- 1. בדיקת קלט (לא סומכים על שום דבר שמגיע מהדפדפן) ----
  if (b.website) return { ok: false, error: 'invalid' };                 // שדה נסתר: רק בוטים ממלאים אותו
  var name = clean_(b.name, 60);
  var phone = String(b.phone || '').replace(/\D/g, '');
  if (phone.indexOf('972') === 0 && phone.length >= 11) phone = '0' + phone.slice(3);
  var ship = SHOP.shipping[b.ship];
  var pay = SHOP.payments[b.pay];
  var addr = b.address || {};
  var address = ship && ship.needsAddress
    ? [clean_(addr.street, 80), clean_(addr.apt, 40), clean_(addr.city, 50), clean_(addr.zip, 10)].filter(String).join(', ')
    : '';
  var errors = [];
  if (name.length < 2) errors.push('name');
  if (!/^0\d{8,9}$/.test(phone)) errors.push('phone');
  if (!ship) errors.push('ship');
  if (!pay) errors.push('pay');
  if (ship && ship.needsAddress && (!clean_(addr.city, 50) || !clean_(addr.street, 80))) errors.push('address');

  // איחוד שורות כפולות (אותה שמלה ואותה מידה)
  var want = {};
  (Array.isArray(b.items) ? b.items : []).slice(0, SHOP.maxItemsPerOrder).forEach(function (it) {
    var id = String(it && it.id || '').trim(), size = String(it && it.size || '').trim().toUpperCase();
    var qty = Math.floor(Number(it && it.qty) || 0);
    if (!id || !INVENTORY.sizePattern.test(size) || qty < 1) return;
    var key = id + '|' + size;
    want[key] = (want[key] || 0) + qty;
  });
  if (!Object.keys(want).length) errors.push('items');
  var tooMany = Object.keys(want).filter(function (k) { return want[k] > SHOP.maxQtyPerLine; });
  if (tooMany.length) return { ok: false, error: 'too_many', max: SHOP.maxQtyPerLine };
  if (errors.length) return { ok: false, error: 'invalid', fields: errors };

  // מלכודת זמן: בן אדם לא ממלא את כל הטופס בפחות משתיים וחצי שניות
  if (!(Number(b.elapsed) >= SHOP.minFillMs)) return { ok: false, error: 'too_fast' };

  // הגבלה נגד הצפה: לפי טלפון, וגם תקרה כללית לכל האתר
  var cache = CacheService.getScriptCache();
  var rlKey = 'rl_' + phone;
  var count = Number(cache.get(rlKey) || 0);
  if (!b.test && count >= SHOP.maxOrdersPerPhonePerHour) return { ok: false, error: 'rate_limited' };
  var allCount = Number(cache.get('rl_all') || 0);
  if (!b.test && allCount >= SHOP.maxReservationsPerHour) {
    if (!cache.get('rl_all_alerted')) {
      cache.put('rl_all_alerted', '1', 3600);
      try {
        MailApp.sendEmail({ to: recipients_(), name: CONFIG.fromName, subject: 'קדם · התראה: הרבה שריונים בשעה האחרונה',
          htmlBody: wrap_('<p style="margin:0 0 10px">נקלטו ' + allCount + ' שריונים בשעה האחרונה, והאתר עוצר שריונים חדשים עד שהשעה תעבור.</p>' +
            '<p style="margin:0">אם זה לא צפוי, כדאי לבדוק בלשונית "שריונים" אם יש הזמנות מזויפות.</p>') });
      } catch (mailErr) {}
    }
    return { ok: false, error: 'busy' };
  }

  // ---- 2. נעילה: שריון אחד בכל רגע, כדי ששתי לקוחות לא יקחו את אותה יחידה אחרונה ----
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  var order;
  try {
    var ss = SpreadsheetApp.getActive();
    var sheet = ss.getSheetByName(INVENTORY.sheetName);
    if (!sheet) return { ok: false, error: 'no_inventory_sheet' };
    var data = sheet.getDataRange().getValues();
    var head = data[0].map(function (h) { return String(h).trim(); });
    var idCol = head.indexOf('מזהה'), nameCol = head.indexOf('שם'), priceCol = head.indexOf('מחיר'), shownCol = head.indexOf('מוצג באתר');

    // ---- 3. בדיקת מלאי לכל פריט ----
    var lines = [], problems = [];
    Object.keys(want).forEach(function (key) {
      var id = key.split('|')[0], size = key.split('|')[1], qty = want[key];
      var r = -1;
      for (var i = 1; i < data.length; i++) if (String(data[i][idCol]).trim() === id) { r = i; break; }
      var c = head.map(function (h) { return h.toUpperCase(); }).indexOf(size);
      var shown = r !== -1 && !/^(לא|no|false|0)$/i.test(String(data[r][shownCol]).trim());
      var available = (r !== -1 && c !== -1 && shown) ? Math.max(0, Math.floor(Number(data[r][c]) || 0)) : 0;
      if (qty > available) { problems.push({ id: id, size: size, requested: qty, available: available }); return; }
      lines.push({ id: id, size: size, qty: qty, row: r + 1, col: c + 1, left: available - qty,
                   name: String(data[r][nameCol]).trim(), price: Number(data[r][priceCol]) || 0 });
    });
    if (problems.length) {
      return { ok: false, error: 'stock', problems: problems, products: readInventory_(true), shipping: publicShipping_() };
    }

    var subtotal = lines.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    var total = subtotal + ship.price;

    // מצב בדיקה: כל הבדיקות עברו, אבל לא כותבים, לא מורידים מלאי ולא שולחים מייל
    if (b.test) return { ok: true, test: true, orderId: 'TEST', total: total, items: lines.map(publicLine_),
                         stored: { name: cell_(name), notes: cell_(clean_(b.notes, 400)) } };

    // ---- 4. הורדת מלאי ורישום השריון ----
    lines.forEach(function (l) { sheet.getRange(l.row, l.col).setValue(l.left); });
    cache.remove(INVENTORY.cacheKey);

    var now = new Date();
    var orderId = nextOrderId_(now);
    var orders = ordersSheet_();
    order = {
      id: orderId, name: name, phone: phone, total: total, sheet: orders,
      row: [
        orderId, now, 'שוריינה', cell_(name), cell_(phone),
        cell_(lines.map(function (l) { return l.name + ' ×' + l.qty; }).join(', ')),
        lines.map(function (l) { return l.size; }).join(', '),
        total,
        ship.label + (ship.price ? ' (₪' + ship.price + ')' : ''),
        cell_(address),
        pay,
        cell_(clean_(b.notes, 400)),
        cell_(clean_(b.uid, 40)),
        JSON.stringify(lines.map(function (l) { return { id: l.id, size: l.size, qty: l.qty }; }))
      ]
    };
    orders.appendRow(order.row);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // ---- 5. אחרי שחרור הנעילה: מייל ותשובה לאתר ----
  cache.put(rlKey, String(count + 1), 3600);
  cache.put('rl_all', String(allCount + 1), 3600);
  try {
    sendDetailsEmail_({
      subject: 'קדם · הזמנה חדשה ' + order.id + ' · ' + order.name,
      heading: 'הזמנה חדשה שוריינה',
      pairs: SHOP.orderHeaders.slice(0, -1).map(function (h, i) {
        var v = order.row[i];
        if (v instanceof Date) v = Utilities.formatDate(v, 'Asia/Jerusalem', 'dd/MM/yyyy HH:mm');
        if (h === 'סה"כ') v = '₪' + v;
        return [h, v];
      }),
      name: order.name,
      phone: order.phone,
      sheet: order.sheet
    });
  } catch (mailErr) {
    console.error('mail failed', mailErr);   // ההזמנה כבר נרשמה, המייל לא יבטל אותה
  }
  return { ok: true, orderId: order.id, total: order.total };
}

// מספר הזמנה: KD-חודש-יום-מספר רץ באותו יום (רץ בתוך הנעילה, ולכן ייחודי)
function nextOrderId_(now) {
  var day = Utilities.formatDate(now, 'Asia/Jerusalem', 'MMdd');
  var props = PropertiesService.getScriptProperties();
  var key = 'seq_' + Utilities.formatDate(now, 'Asia/Jerusalem', 'yyyyMMdd');
  var n = Number(props.getProperty(key) || 0) + 1;
  props.setProperty(key, String(n));
  return 'KD-' + day + '-' + ('00' + n).slice(-3);
}

function ordersSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SHOP.ordersSheet);
  if (sh) return sh;
  sh = ss.insertSheet(SHOP.ordersSheet, 1);
  sh.setRightToLeft(true);
  sh.getRange(1, 1, 1, SHOP.orderHeaders.length).setValues([SHOP.orderHeaders])
    .setFontWeight('bold').setBackground('#8A5D35').setFontColor('#F4EDE1');
  sh.setFrozenRows(1);
  sh.getRange('B:B').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('H:H').setNumberFormat('"₪"#,##0');
  sh.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['שוריינה', 'בתיאום תשלום', 'שולמה', 'נשלחה', 'נאספה', 'הושלמה', 'בוטלה', 'פג תוקף'], true).build());
  sh.hideColumns(SHOP.orderHeaders.length);
  return sh;
}

function publicShipping_() {
  return Object.keys(SHOP.shipping).map(function (id) {
    var s = SHOP.shipping[id];
    return { id: id, label: s.label, price: s.price, needsAddress: s.needsAddress };
  });
}

function publicLine_(l) { return { id: l.id, size: l.size, qty: l.qty, price: l.price }; }

// טקסט שמגיע מבחוץ לא ייכתב לגיליון כנוסחה: ערך שמתחיל ב- = + - @ מקבל גרש בהתחלה (נשמר כטקסט)
function cell_(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
