(function () {
  'use strict';

  // טופס 1: ביקורים באתר קדם
  var VISITS_FORM = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSePia_tpylmvLYvynRg8UgpCQcYj21rKkf3TC1wQDA2pdvCsw/formResponse',
    fields: {
      uid:    'entry.857637661',  // 1. מזהה מבקר (אקראי בלבד)
      visits: 'entry.1228382527', // 2. מספר ביקור
      time:   'entry.1987896951', // 3. זמן
      source: 'entry.539840544',  // 4. מקור (מאיפה הגיעה)
      device: 'entry.851739351',  // 5. מכשיר
      page:   'entry.1917557342'  // 6. עמוד
    }
  };

  // טופס 2: פניות מהאתר
  var LEADS_FORM = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSfJj4xjTYt6MyFO_-CsShlVMnioeI7y-uvySxkAdIlLN-jPzg/formResponse',
    fields: {
      uid:     'entry.1477152781', // 1. מזהה מבקר
      name:    'entry.1022858493', // 2. שם
      phone:   'entry.941525007',  // 3. טלפון
      dress:   'entry.1187104467', // 4. שמלה
      message: 'entry.401737702',  // 5. הודעה
      time:    'entry.875932707',  // 6. זמן
      source:  'entry.1641589199'  // 7. מקור
    }
  };

  // שמות ה-Cookies בדפדפן (ללא פרטים מזהים כמו שם או טלפון)
  var COOKIE_CONSENT = 'kd_consent';
  var COOKIE_UID     = 'kd_uid';
  var COOKIE_VISITS  = 'kd_visits';
  var SESSION_FLAG   = 'kd_session_sent';
  var SESSION_DRESS  = 'kd_last_dress';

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

  // מזהה מבקר אקראי קבוע בלבד (לא משתנה אף פעם למספר טלפון)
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

  // ניקוי מספר טלפון למבנה 0XXXXXXXXX (עובר אימות Regex של הטופס גם אם הוקלדו מקפים או +972)
  function normalizePhone(raw) {
    var digits = (raw || '').replace(/\D/g, '');
    if (digits.indexOf('972') === 0 && digits.length >= 11) {
      digits = '0' + digits.slice(3);
    }
    return digits;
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

  function postForm(actionUrl, dataObj) {
    var payload = new URLSearchParams();
    Object.keys(dataObj).forEach(function (k) {
      payload.append(k, dataObj[k] || '');
    });
    return fetch(actionUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload.toString(),
      keepalive: true
    });
  }

  // ===== 1. שליחת ביקור (רק באישור Cookies) =====
  function trackVisit() {
    if (getCookie(COOKIE_CONSENT) !== 'accepted') return;
    if (sessionStorage.getItem(SESSION_FLAG)) return;

    var uid = getOrCreateUid();
    var visits = getVisitCount(true);
    sessionStorage.setItem(SESSION_FLAG, '1');

    var data = {};
    data[VISITS_FORM.fields.uid]    = uid;
    data[VISITS_FORM.fields.visits] = String(visits);
    data[VISITS_FORM.fields.time]   = getFormattedTime();
    data[VISITS_FORM.fields.source] = detectSource();
    data[VISITS_FORM.fields.device] = detectDevice();
    data[VISITS_FORM.fields.page]   = decodeURIComponent(window.location.pathname + window.location.hash);

    postForm(VISITS_FORM.action, data).catch(function () {});
  }

  // ===== מעקב אחרי השמלה האחרונה שהגולשת לחצה עליה (לקישור אוטומטי בפנייה) =====
  function bindDressClicks() {
    document.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('click', function () {
        var titleEl = card.querySelector('.meta b');
        if (titleEl && titleEl.textContent) {
          sessionStorage.setItem(SESSION_DRESS, titleEl.textContent.trim());
        }
      });
    });
  }

  // ===== 2. חיבור טופס צור קשר (#f) לטופס הפניות =====
  function bindContactForm() {
    var form = document.getElementById('f');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var nameEl  = form.querySelector('input[type="text"]');
      var telEl   = form.querySelector('input[type="tel"]');
      var dressEl = form.querySelector('[name="dress"], select');
      var msgEl   = form.querySelector('textarea');
      var noteEl  = document.getElementById('note');
      var btnEl   = form.querySelector('button[type="submit"]');

      var name    = nameEl ? nameEl.value.trim() : '';
      var phone   = normalizePhone(telEl ? telEl.value : '');
      var dress   = (dressEl && dressEl.value) ? dressEl.value.trim() : (sessionStorage.getItem(SESSION_DRESS) || '');
      var message = msgEl ? msgEl.value.trim() : '';

      if (!phone || !/^0\d{8,9}$/.test(phone)) {
        if (noteEl) noteEl.textContent = 'נא להזין מספר טלפון תקין (למשל 050-1234567)';
        if (telEl) telEl.focus();
        return;
      }

      // אם המבקרת אישרה Cookies, מצרפים את המזהה האנונימי שלה כדי שהשיטס יקשר לביקורים
      var uid = (getCookie(COOKIE_CONSENT) === 'accepted') ? getOrCreateUid() : '';

      var data = {};
      data[LEADS_FORM.fields.uid]     = uid;
      data[LEADS_FORM.fields.name]    = name;
      data[LEADS_FORM.fields.phone]   = phone;
      data[LEADS_FORM.fields.dress]   = dress;
      data[LEADS_FORM.fields.message] = message;
      data[LEADS_FORM.fields.time]    = getFormattedTime();
      data[LEADS_FORM.fields.source]  = detectSource();

      if (btnEl) btnEl.disabled = true;
      if (noteEl) noteEl.textContent = 'שולח פרטים...';

      postForm(LEADS_FORM.action, data)
        .then(function () {
          form.reset();
          if (noteEl) noteEl.textContent = 'תודה, קיבלנו את הפרטים ונחזור אלייך בהקדם';
        })
        .catch(function () {
          if (noteEl) noteEl.textContent = 'אירעה שגיאה בשליחה, נסי שוב בעוד רגע';
        })
        .finally(function () {
          if (btnEl) btnEl.disabled = false;
        });
    });
  }

  // ===== 3. באנר Cookies בעיצוב אתר קדם (כולל גילוי נאות על קישור פרטים לביקורים) =====
  function showCookieBanner() {
    if (document.getElementById('kd-cookie-banner')) return;
    if (!document.getElementById('kd-cookie-style')) {
      var style = document.createElement('style');
      style.id = 'kd-cookie-style';
      style.textContent =
        '.kd-cookie{position:fixed;inset:auto 16px 16px 16px;z-index:90;max-width:700px;margin-inline:auto;' +
        'background:rgba(250,246,239,.96);backdrop-filter:blur(8px);color:#4A3426;' +
        'border:1px solid rgba(139,94,60,.32);border-radius:20px;padding:18px 22px;' +
        'box-shadow:0 24px 48px -20px rgba(43,29,21,.45);display:flex;align-items:center;' +
        'justify-content:space-between;gap:18px;font-family:"Heebo",sans-serif}' +
        '.kd-cookie-txt{font-size:14px;line-height:1.6}' +
        '.kd-cookie-txt strong{font-family:"Frank Ruhl Libre",serif;font-weight:500;font-size:17px;display:block;margin-bottom:2px}' +
        '.kd-cookie-txt a{color:#5C6B4A;text-decoration:underline;text-underline-offset:3px}' +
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
    banner.setAttribute('aria-label', 'העדפות Cookies');
    banner.innerHTML =
      '<div class="kd-cookie-txt"><strong>Cookies ופרטיות באתר קדם</strong>' +
      'אנחנו משתמשות ב-Cookies בסיסיים כדי להבין מאיפה הגעת ולשפר את החוויה. אם תשאירי פרטים בטופס צור קשר, הם יישמרו אצלנו ויקושרו לביקורים שלך באתר. ' +
      '<a href="privacy.html">למדיניות הפרטיות</a></div>' +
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
    bindDressClicks();
    bindContactForm();
    var consent = getCookie(COOKIE_CONSENT);
    if (consent === 'accepted') trackVisit();
    else if (!consent) showCookieBanner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
