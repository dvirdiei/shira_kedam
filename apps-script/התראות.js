/* ===== קדם · שרת Apps Script =====
   שלב 1: מייל על כל הזמנה חדשה ועל כל פנייה חדשה מצור קשר.

   הקוד מחובר לגיליון שאליו נכנסות התשובות של טופסי Google.
   בכל פעם שמגיעה תשובה לאחד הטפסים, נשלח מייל עם כל הפרטים.
   שורות של טופס הביקורים לא שולחות מייל.

   הפעלה ראשונה (פעם אחת בלבד): לבחור בעורך את הפונקציה setupNotifications וללחוץ "הפעלה".
   Google יבקש אישור הרשאות, ואז יגיע מייל בדיקה.

   כתובת המייל לא כתובה בקוד (המאגר ציבורי). לאן נשלח:
   הגדרות הפרויקט ← מאפייני סקריפט ← NOTIFY_EMAILS (כתובות מופרדות בפסיק): המייל נשלח רק אליהן.
   בלי המאפיין הזה, המייל נשלח לחשבון שהפעיל את setupNotifications. */

var CONFIG = {
  // לשוניות שלא שולחים עליהן מייל
  skipSheets: ['ביקורים'],
  // לשונית ששמה מכיל אחת מהמילים האלה נחשבת לשונית הזמנות
  orderSheetHints: ['הזמנ', 'order'],
  fromName: 'אתר קדם',
  siteUrl: 'https://dvirdiei.github.io/shira_kedam/'
};

var HANDLER = 'onKedemFormSubmit';

/** הפעלה ראשונה: מתקין את הטריגר (בלי כפילויות) ושולח מייל בדיקה */
function setupNotifications() {
  var ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === HANDLER) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger(HANDLER).forSpreadsheet(ss).onFormSubmit().create();
  sendTestEmail();
}

/** מייל בדיקה, כדי לראות שההתראות מגיעות */
function sendTestEmail() {
  MailApp.sendEmail({
    to: recipients_(),
    name: CONFIG.fromName,
    subject: 'קדם · ההתראות פועלות',
    htmlBody: wrap_('<p style="margin:0 0 12px">מעכשיו יגיע מייל על כל הזמנה ופנייה חדשה באתר.</p>' +
      '<p style="margin:0;color:#6B4630">הגיליון: <a href="' + SpreadsheetApp.getActive().getUrl() + '">' +
      esc_(SpreadsheetApp.getActive().getName()) + '</a></p>')
  });
}

/** רץ אוטומטית על כל תשובה חדשה לאחד הטפסים שמחוברים לגיליון */
function onKedemFormSubmit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  var sheetName = sheet.getName();
  if (CONFIG.skipSheets.some(function (s) { return sheetName.indexOf(s) !== -1; })) return;

  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var values = sheet.getRange(e.range.getRow(), 1, 1, lastCol).getDisplayValues()[0];
  var row = {};
  headers.forEach(function (h, i) { row[String(h).trim()] = values[i]; });

  var isOrder = CONFIG.orderSheetHints.some(function (h) { return sheetName.toLowerCase().indexOf(h) !== -1; });
  var name = pick_(row, ['שם', 'name']);
  var phone = pick_(row, ['טלפון', 'phone']);
  var orderId = pick_(row, ['מספר הזמנה', 'id']);

  var subject = isOrder
    ? 'קדם · הזמנה חדשה' + (orderId ? ' ' + orderId : '') + (name ? ' · ' + name : '')
    : 'קדם · פנייה חדשה' + (name ? ' מ' + name : '');

  sendDetailsEmail_({
    subject: subject,
    heading: isOrder ? 'הזמנה חדשה שוריינה' : 'פנייה חדשה מצור קשר',
    pairs: headers.map(function (h, i) { return [h, values[i]]; }),
    name: name,
    phone: phone,
    sheet: sheet
  });
}

/** מייל עם טבלת פרטים, כפתור וואטסאפ ללקוחה וכפתור לגיליון. משמש גם את השרת (שריונים) */
function sendDetailsEmail_(o) {
  var rows = o.pairs.map(function (pv) {
    if (!pv[0] || pv[1] === '' || pv[1] == null) return '';
    return '<tr><td style="padding:8px 12px;color:#6B4630;white-space:nowrap;vertical-align:top;border-bottom:1px solid #E6DCCB">' + esc_(pv[0]) +
      '</td><td style="padding:8px 12px;border-bottom:1px solid #E6DCCB">' + esc_(pv[1]) + '</td></tr>';
  }).join('');

  var wa = whatsappLink_(o.phone);
  var buttons =
    (wa ? button_(wa, 'וואטסאפ ל' + (o.name || 'לקוחה')) : '') +
    button_(SpreadsheetApp.getActive().getUrl() + (o.sheet ? '#gid=' + o.sheet.getSheetId() : ''), 'פתיחת הגיליון');

  MailApp.sendEmail({
    to: recipients_(),
    name: CONFIG.fromName,
    subject: o.subject,
    htmlBody: wrap_(
      '<h2 style="margin:0 0 14px;font-weight:500;color:#2A201A">' + esc_(o.heading) + '</h2>' +
      '<table style="border-collapse:collapse;width:100%;font-size:15px">' + rows + '</table>' +
      '<div style="margin-top:18px">' + buttons + '</div>')
  });
}

/* ---------- עזרים ---------- */

// אם הוגדרו כתובות ב-NOTIFY_EMAILS, המייל נשלח רק אליהן. אחרת לחשבון שהפעיל את הקוד
function recipients_() {
  var set = (PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAILS') || '')
    .split(',')
    .map(function (s) { return s.trim(); })
    .filter(function (s, i, a) { return s && a.indexOf(s) === i; });
  return (set.length ? set : [Session.getEffectiveUser().getEmail()]).join(',');
}

// הערך של העמודה הראשונה שהכותרת שלה מכילה אחת מהמילים
function pick_(row, keys) {
  var hit = Object.keys(row).filter(function (h) {
    var low = h.toLowerCase();
    return keys.some(function (k) { return low === k.toLowerCase() || low.indexOf(k.toLowerCase()) !== -1; });
  })[0];
  return hit ? String(row[hit]).trim() : '';
}

function whatsappLink_(phone) {
  var d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('972') !== 0) d = '972' + d.replace(/^0/, '');
  return 'https://wa.me/' + d;
}

function button_(href, label) {
  return '<a href="' + href + '" style="display:inline-block;margin:0 0 8px 8px;padding:11px 22px;border-radius:999px;' +
    'background:#8A5D35;color:#F4EDE1;text-decoration:none;font-size:15px">' + esc_(label) + '</a>';
}

function wrap_(inner) {
  return '<div dir="rtl" style="font-family:Arial,Helvetica,sans-serif;background:#F4EDE1;padding:24px">' +
    '<div style="max-width:560px;margin:0 auto;background:#FFFDF8;border-radius:16px;padding:24px;border:1px solid #E6DCCB;color:#2A201A">' +
    '<div style="font-size:26px;color:#8A5D35;margin-bottom:12px">קדם</div>' + inner +
    '<p style="margin:22px 0 0;font-size:12px;color:#9A8A7A">נשלח אוטומטית מהאתר · <a href="' + CONFIG.siteUrl + '" style="color:#9A8A7A">' + CONFIG.siteUrl + '</a></p>' +
    '</div></div>';
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
