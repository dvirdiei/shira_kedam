(function () {
  'use strict';

  // הגדרות החיבור השקט לגיליון "ביקורים באתר קדם"
  var FORM_ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLSePia_tpylmvLYvynRg8UgpCQcYj21rKkf3TC1wQDA2pdvCsw/formResponse';
  var FIELDS = {
    uid:    'entry.857637661',  // 1. מזהה מבקר (עוגייה -> מתעדכן למספר טלפון)
    visits: 'entry.1228382527', // 2. מספר ביקור
    time:   'entry.1987896951', // 3. זמן
    source: 'entry.539840544',  // 4. מקור (מאיפה הגיעה)
    device: 'entry.851739351',  // 5. מכשיר
    page:   'entry.1917557342'  // 6. עמוד
  };

  // שמות העוגיות בדפדפן
  var COOKIE_CONSENT = 'kd_consent';
  var COOKIE_UID     = 'kd_uid';
  var COOKIE_VISITS  = 'kd_visits';
  var SESSION_FLAG   = 'kd_session_sent';

  // ניהול עוגיות אמיתיות (עם גיבוי אוטומטי ל-localStorage בבדיקה מקומית דרך file://)
  var isFileProtocol = window.location.protocol === 'file:';

  function setCookie(name, value, days) {
    if (isFileProtocol) {
      localStorage.setItem(name, value);
      return;
    }
    var expires = '';
    if (days) {
      var d = new Date();
      d.setTime(d.getTime() + days * 24 * 60 * 60 * 1000);
      expires = '; expires=' + d.toUTCString();
    }
    document.cookie = name + '=' + encodeURIComponent(value) + expires + '; path=/; SameSite=Lax';
  }

  function getCookie(name) {
    if (isFileProtocol) return localStorage.getItem(name);
    var prefix = name + '=';
    var parts = document.cookie.split(';');
    for (var i = 0; i < parts.length; i++) {
      var c = parts[i].trim();
      if (c.indexOf(prefix) === 0) return decodeURIComponent(c.slice(prefix.length));
    }
    return null;
  }

  function deleteCookie(name) {
    if (isFileProtocol) {
      localStorage.removeItem(name);
      return;
    }
    document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax';
  }

  // מזהה מבקר בעוגייה: מתחיל אקראי ומתחלף לטלפון ברגע שליחת הטופס באתר
  function getOrCreateUid() {
    var uid = getCookie(COOKIE_UID);
    if (!uid) {
      var rand = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
        : Math.random().toString(36).slice(2, 10);
      uid = 'kd_' + rand;
      setCookie(COOKIE_UID, uid, 365);
    }
    return uid;
  }

  function normalizePhone(raw) {
    var digits = (raw || '').replace(/\D/g, '');
    if (digits.indexOf('972') === 0 && digits.length >= 11) {
      digits = '0' + digits.slice(3);
    }
    return digits.length >= 9 ? digits : '';
  }

  function getVisitCount(incrementIfNewSession) {
    var count = parseInt(getCookie(COOKIE_VISITS) || '0', 10);
    if (incrementIfNewSession && !sessionStorage.getItem(SESSION_FLAG)) {
      count += 1;
      setCookie(COOKIE_VISITS, String(count), 365);
    }
    return count || 1;
  }

  function detectSource() {
    var params = new URLSearchParams(window.location.search);
    var utm = params.get('utm_source');
    if (utm) return utm.trim();
    var ref = (document.referrer || '').toLowerCase();
    var ua = (navigator.userAgent || '').toLowerCase();
    if (ref.indexOf('instagram') !== -1 || ua.indexOf('instagram') !== -1) return 'אינסטגרם';
    if (ref.indexOf('whatsapp') !== -1 || ref.indexOf('wa.me') !== -1 || ua.indexOf('whatsapp') !== -1) return 'וואטסאפ';
    if (ref.indexOf('facebook') !== -1 || ua.indexOf('fban') !== -1 || ua.indexOf('fbav') !== -1) return 'פייסבוק';
    if (ref.indexOf('tiktok') !== -1 || ua.indexOf('tiktok') !== -1) return 'טיקטוק';
    if (ref.indexOf('t.me') !== -1 || ref.indexOf('telegram') !== -1) return 'טלגרם';
    if (ref.indexOf('google.') !== -1) return 'גוגל';
    if (ref) {
      try { return new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) { return ref; }
    }
    return 'כניסה ישירה';
  }

  function detectDevice() {
    var ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'טאבלט';
    if (/iPhone|iPod/i.test(ua)) return 'נייד (iPhone)';
    if (/Android/i.test(ua)) return 'נייד (Android)';
    return /Mobi/i.test(ua) ? 'נייד' : 'מחשב';
  }

  function getFormattedTime() {
    try {
      return new Intl.DateTimeFormat('he-IL', {
        timeZone: 'Asia/Jerusalem',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).format(new Date());
    } catch (e) {
      return new Date().toLocaleString('he-IL');
    }
  }

  function sendRow(uid, visitCount, pageLabel) {
    var payload = new URLSearchParams();
    payload.append(FIELDS.uid, uid);
    payload.append(FIELDS.visits, String(visitCount));
    payload.append(FIELDS.time, getFormattedTime());
    payload.append(FIELDS.source, detectSource());
    payload.append(FIELDS.device, detectDevice());
    payload.append(FIELDS.page, pageLabel);

    fetch(FORM_ACTION, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload.toString(),
      keepalive: true
    }).catch(function () {});
  }

  function trackVisit() {
    if (getCookie(COOKIE_CONSENT) !== 'accepted') return;
    if (sessionStorage.getItem(SESSION_FLAG)) return;

    var uid = getOrCreateUid();
    var visits = getVisitCount(true);
    sessionStorage.setItem(SESSION_FLAG, '1');
    sendRow(uid, visits, decodeURIComponent(window.location.pathname + window.location.hash));
  }

  // ברגע שממלאים טלפון בטופס צור קשר (#f) ולוחצים "שליחה" — העוגייה מתעדכנת למספר הטלפון
  function bindPhoneIdentity() {
    var form = document.getElementById('f');
    if (!form) return;

    form.addEventListener('submit', function () {
      var telInput = form.querySelector('input[type="tel"]');
      if (!telInput) return;

      var phone = normalizePhone(telInput.value);
      if (!phone) return;

      if (getCookie(COOKIE_CONSENT) === 'accepted') {
        var oldUid = getCookie(COOKIE_UID);
        setCookie(COOKIE_UID, phone, 365);
        var note = oldUid && oldUid !== phone
          ? 'זיהוי טלפון (מזהה קודם: ' + oldUid + ')'
          : 'זיהוי טלפון (שליחת טופס)';
        sendRow(phone, getVisitCount(false), note);
      }
    });
  }

  // באנר עוגיות בעיצוב אתר קדם
  function showCookieBanner() {
    if (document.getElementById('kd-cookie-banner')) return;
    if (!document.getElementById('kd-cookie-style')) {
      var style = document.createElement('style');
      style.id = 'kd-cookie-style';
      style.textContent =
        '.kd-cookie{position:fixed;inset:auto 16px 16px 16px;z-index:90;max-width:680px;margin-inline:auto;' +
        'background:rgba(250,246,239,.96);backdrop-filter:blur(8px);color:#4A3426;' +
        'border:1px solid rgba(139,94,60,.32);border-radius:20px;padding:18px 22px;' +
        'box-shadow:0 24px 48px -20px rgba(43,29,21,.45);display:flex;align-items:center;' +
        'justify-content:space-between;gap:18px;font-family:"Heebo",sans-serif}' +
        '.kd-cookie-txt{font-size:14.5px;line-height:1.6}' +
        '.kd-cookie-txt strong{font-family:"Frank Ruhl Libre",serif;font-weight:500;font-size:17px;display:block;margin-bottom:2px}' +
        '.kd-cookie-actions{display:flex;gap:10px;flex-shrink:0}' +
        '.kd-cookie-btn{padding:10px 22px;border-radius:999px;font:inherit;font-size:14.5px;cursor:pointer;transition:background .25s,color .25s}' +
        '.kd-cookie-btn.ok{background:#5C6B4A;color:#FAF6EF;border:1px solid #5C6B4A}' +
        '.kd-cookie-btn.ok:hover{background:#4A3426;border-color:#4A3426}' +
        '.kd-cookie-btn.no{background:transparent;color:#5C6B4A;border:1px solid rgba(92,107,74,.55)}' +
        '.kd-cookie-btn.no:hover{background:#EFE6D6}' +
        '@media(max-width:600px){.kd-cookie{flex-direction:column;text-align:center}.kd-cookie-actions{justify-content:center}}';
      document.head.appendChild(style);
    }

    var banner = document.createElement('aside');
    banner.id = 'kd-cookie-banner';
    banner.className = 'kd-cookie';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'העדפות עוגיות');
    banner.innerHTML =
      '<div class="kd-cookie-txt"><strong>עוגיות באתר קדם</strong>' +
      'אנחנו משתמשות בעוגיות כדי לזכור ביקורים ולהתאים לך את החוויה באתר.</div>' +
      '<div class="kd-cookie-actions">' +
      '<button type="button" class="kd-cookie-btn ok" data-c="accepted">מאשרת</button>' +
      '<button type="button" class="kd-cookie-btn no" data-c="declined">לא תודה</button></div>';
    document.body.appendChild(banner);

    banner.querySelectorAll('[data-c]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var choice = btn.getAttribute('data-c');
        setCookie(COOKIE_CONSENT, choice, 365);
        banner.remove();
        if (choice === 'accepted') trackVisit();
      });
    });
  }

  window.KedamCookies = {
    openPreferences: function () {
      deleteCookie(COOKIE_CONSENT);
      showCookieBanner();
    }
  };

  function init() {
    bindPhoneIdentity();
    var consent = getCookie(COOKIE_CONSENT);
    if (consent === 'accepted') trackVisit();
    else if (!consent) showCookieBanner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
