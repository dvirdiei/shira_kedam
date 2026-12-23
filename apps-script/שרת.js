/* ===== קדם · שרת לאתר (Web App) =====
   שלב 1: האתר שואל "מה המלאי?" ומקבל רק את לשונית "מלאי".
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

/** כניסה לשרת מהאתר: ?action=inventory */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'inventory';
  try {
    if (action === 'inventory') {
      var fresh = e && e.parameter && e.parameter.fresh === '1';
      return json_({ ok: true, products: readInventory_(fresh), at: new Date().toISOString() });
    }
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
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

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
