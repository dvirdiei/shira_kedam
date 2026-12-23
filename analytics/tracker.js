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

  // טופס 3: הזמנות (שריון הזמנה מדף התשלום). נפרד מטופס הפניות של צור קשר
  var ORDERS_FORM = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLSfHDPY1eBg9gW4MmhG6Wx1_uvkRb0xG23lhpIleFBb8u5LQcw/formResponse',
    fields: {
      name:      'entry.1920944765', // שם
      phone:     'entry.243984015',  // טלפון
      order:     'entry.399919056',  // הזמנה: השמלות והכמויות
      size:      'entry.1199167344', // מידות, באותו סדר כמו השמלות
      pay:       'entry.494960014',  // סכום לתשלום (מספר, כולל משלוח)
      address:   'entry.274497612',  // כתובת ואופן קבלה
      payMethod: 'entry.1352106117', // אופן תשלום
      notes:     'entry.1061812049', // הערות
      id:        'entry.515722915'   // מספר הזמנה
    }
  };

  // שמות ה-Cookies בדפדפן (ללא פרטים מזהים כמו שם או טלפון)
  var COOKIE_CONSENT = 'kd_consent';
  var COOKIE_UID     = 'kd_uid';
  var COOKIE_VISITS  = 'kd_visits';
  var SESSION_FLAG   = 'kd_session_sent';
  var SESSION_DRESS  = 'kd_last_dress';

  var COOKIE_ICON = '<svg class="kd-cookie-ico" viewBox="14 22 172 136" aria-hidden="true"><g transform="rotate(-10 132 78)"> <circle cx="132" cy="78" r="50" fill="#D7A86E"/> <circle cx="132" cy="78" r="50" fill="none" stroke="#B9844C" stroke-width="4"/> <circle cx="125" cy="70" r="42" fill="#E2B77E" opacity=".55"/> <g fill="#5A3A26"><path d="M112 54 q6 -5 11 1 q-2 7 -10 5 z"/><path d="M146 60 q7 -3 10 3 q-4 6 -10 3 z"/><path d="M128 92 q6 -4 10 2 q-3 6 -10 4 z"/><path d="M152 96 q5 -3 8 2 q-3 5 -8 2 z"/><path d="M106 86 q5 -2 7 3 q-3 4 -7 1 z"/></g> <g fill="#B9844C" opacity=".6"><circle cx="140" cy="44" r="1.6"/><circle cx="160" cy="80" r="1.6"/><circle cx="118" cy="108" r="1.6"/><circle cx="100" cy="66" r="1.4"/></g> </g> <g> <path d="M70 52 a52 52 0 1 0 50 44 a10 10 0 0 1 -12 -12 a10 10 0 0 1 -10 -14 a10 10 0 0 1 -14 -9 a10 10 0 0 1 -14 -9 z" fill="#C8914F"/> <path d="M70 52 a52 52 0 1 0 50 44 a10 10 0 0 1 -12 -12 a10 10 0 0 1 -10 -14 a10 10 0 0 1 -14 -9 a10 10 0 0 1 -14 -9 z" fill="none" stroke="#9E6C38" stroke-width="4" stroke-linejoin="round"/> <circle cx="66" cy="102" r="40" fill="#D9A563" opacity=".5"/> <g fill="#4A2E1C"><path d="M44 84 q7 -5 12 1 q-2 8 -11 6 z"/><path d="M74 78 q6 -4 10 2 q-3 6 -10 4 z"/><path d="M58 112 q7 -4 11 2 q-3 7 -11 5 z"/><path d="M88 108 q6 -3 9 3 q-4 5 -9 2 z"/><path d="M38 116 q5 -3 8 2 q-3 5 -8 2 z"/><path d="M72 132 q6 -3 9 3 q-4 5 -9 2 z"/></g> <g fill="#9E6C38" opacity=".6"><circle cx="52" cy="70" r="1.6"/><circle cx="96" cy="90" r="1.6"/><circle cx="46" cy="134" r="1.6"/><circle cx="84" cy="124" r="1.4"/></g> <g fill="#C8914F"><circle cx="112" cy="82" r="2"/><circle cx="104" cy="70" r="1.6"/></g> </g></svg>';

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

  function hasConsent() {
    return getCookie(COOKIE_CONSENT) === 'accepted';
  }

  // ===== 1. ביקור: נספר עם הכניסה (רק באישור Cookies), אבל לא נשלח עדיין =====
  function trackVisit() {
    if (!hasConsent()) return;
    if (sessionStorage.getItem(SESSION_FLAG)) return;
    getVisitCount(true);
    sessionStorage.setItem(SESSION_FLAG, '1');
  }

  // ===== אירועים: נאספים בזיכרון, ונשלחים כשורת סיכום אחת ביציאה מהדף =====
  var visitEvents = [];
  var seenOnce = {};
  var summarySent = false;

  // allowDuplicate = false: האירוע נרשם פעם אחת בלבד בביקור
  function recordEvent(label, allowDuplicate) {
    if (!hasConsent() || summarySent) return;
    if (!allowDuplicate) {
      if (seenOnce[label]) return;
      seenOnce[label] = true;
    }
    visitEvents.push(label);
  }
  // שם ישן שנשאר לחנות ולדף שריון ההזמנה
  function trackEvent(label, once) { recordEvent(label, !once); }

  // זמן באתר: נספר רק כשהדף גלוי
  var visibleMs = 0;
  var visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
  function updateVisibleTime() {
    if (visibleSince !== null) {
      visibleMs += Date.now() - visibleSince;
      visibleSince = null;
    }
  }

  // שורה אחת בגיליון "ביקורים". בעמודת "עמוד":  <העמוד> | <אירוע> | <אירוע> | זמן באתר (שניות): X
  function sendVisitSummary() {
    if (summarySent || !hasConsent()) return;
    summarySent = true;
    updateVisibleTime();

    var parts = [decodeURIComponent(window.location.pathname + window.location.hash)]
      .concat(visitEvents)
      .concat('זמן באתר (שניות): ' + Math.round(visibleMs / 1000));

    var payload = new URLSearchParams();
    payload.append(VISITS_FORM.fields.uid,    getOrCreateUid());
    payload.append(VISITS_FORM.fields.visits, String(getVisitCount(false)));
    payload.append(VISITS_FORM.fields.time,   getFormattedTime());
    payload.append(VISITS_FORM.fields.source, detectSource());
    payload.append(VISITS_FORM.fields.device, detectDevice());
    payload.append(VISITS_FORM.fields.page,   parts.join(' | '));

    // sendBeacon יוצא גם כשסוגרים את הלשונית. אם הדפדפן לא מקבל אותו, fetch עם keepalive
    var ok = false;
    try { ok = !!(navigator.sendBeacon && navigator.sendBeacon(VISITS_FORM.action, payload)); } catch (e) {}
    if (!ok) {
      fetch(VISITS_FORM.action, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: payload.toString(),
        keepalive: true
      }).catch(function () {});
    }
  }

  // יציאה מהדף: מעבר ללשונית או לאפליקציה אחרת, או סגירה. pagehide חשוב באייפון
  function bindVisitSummary() {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { updateVisibleTime(); sendVisitSummary(); }
      else visibleSince = Date.now();
    });
    window.addEventListener('pagehide', sendVisitSummary);
  }

  function dressName(el) {
    var card = el.closest('.card');
    var b = card && card.querySelector('.meta b');
    return b ? b.textContent.trim() : '';
  }

  // לחיצות על שמלות, על תלת-ממד, על וואטסאפ ועל טלפון
  function bindClickEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var link = t.closest('a[href]');
      var href = link ? link.getAttribute('href') : '';
      if (/^tel:/i.test(href)) return trackEvent('לחיצה על טלפון', false);
      if (/wa\.me|whatsapp/i.test(href)) return trackEvent('לחיצה על וואטסאפ', false);
      if (t.closest('[data-open-3d]')) return trackEvent('פתיחת תלת-ממד: ' + dressName(t), true);
      if (t.closest('.card')) return trackEvent('לחיצה על שמלה: ' + dressName(t), true);
    }, true);
  }

  // עומק גלילה: לאיזה קטע הגיעה (פעם אחת לכל קטע בביקור)
  var SECTION_NAMES = { collection: 'הקולקציה', story: 'הסיפור שלנו', contact: 'צור קשר' };
  function bindSectionReach() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || !hasConsent()) return;
        trackEvent('הגיעה לקטע: ' + (SECTION_NAMES[en.target.id] || en.target.id), true);
        io.unobserve(en.target);
      });
    }, { threshold: 0.3 });
    Object.keys(SECTION_NAMES).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // טופס שהתחילו למלא (בלי התוכן שהוקלד)
  function bindFormStart() {
    var form = document.getElementById('f');
    if (!form) return;
    form.addEventListener('input', function () { trackEvent('התחילה למלא טופס', true); });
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

  // שליחת פנייה (או הזמנה) לטופס הפניות. משמש את טופס צור קשר ואת דף התשלום
  function sendLead(f) {
    // אם המבקרת אישרה Cookies, מצרפים את המזהה האנונימי שלה כדי שהשיטס יקשר לביקורים
    var data = {};
    data[LEADS_FORM.fields.uid]     = hasConsent() ? getOrCreateUid() : '';
    data[LEADS_FORM.fields.name]    = f.name || '';
    data[LEADS_FORM.fields.phone]   = normalizePhone(f.phone);
    data[LEADS_FORM.fields.dress]   = f.dress || '';
    data[LEADS_FORM.fields.message] = f.message || '';
    data[LEADS_FORM.fields.time]    = getFormattedTime();
    data[LEADS_FORM.fields.source]  = detectSource();
    return postForm(LEADS_FORM.action, data);
  }

  // שליחת הזמנה לטופס ההזמנות
  function sendOrder(f) {
    var data = {};
    Object.keys(ORDERS_FORM.fields).forEach(function (k) {
      data[ORDERS_FORM.fields[k]] = k === 'phone' ? normalizePhone(f.phone) : (f[k] == null ? '' : String(f[k]));
    });
    return postForm(ORDERS_FORM.action, data);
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

      if (btnEl) btnEl.disabled = true;
      if (noteEl) noteEl.textContent = 'שולח פרטים...';

      sendLead({ name: name, phone: phone, dress: dress, message: message })
        .then(function () {
          trackEvent('שלחה טופס', false);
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
        'background:rgba(250,246,239,.96);backdrop-filter:blur(8px);color:var(--brown,#2A201A);' +
        'border:1px solid rgba(139,94,60,.32);border-radius:20px;padding:18px 22px;' +
        'box-shadow:0 24px 48px -20px rgba(43,29,21,.45);display:flex;align-items:center;' +
        'justify-content:space-between;gap:18px;font-family:"Heebo",sans-serif}' +
        '.kd-cookie-txt{font-size:14px;line-height:1.6}' +
        '.kd-cookie-txt strong{font-family:"Frank Ruhl Libre",serif;font-weight:500;font-size:17px;display:flex;align-items:center;gap:8px;margin-bottom:4px}' +
        '.kd-cookie-ico{width:1.75em;height:1.4em;flex-shrink:0}' +
        '.kd-cookie-txt a{color:var(--clay,#6B4630);text-decoration:underline;text-underline-offset:3px}' +
        '.kd-cookie-actions{display:flex;gap:10px;flex-shrink:0}' +
        '.kd-cookie-btn{padding:10px 22px;border-radius:999px;font:inherit;font-size:14.5px;cursor:pointer;transition:background .25s,color .25s}' +
        '.kd-cookie-btn.ok{background:var(--machine,#8A5D35);color:var(--cream,#F4EDE1);border:1px solid var(--gold,#B8925A)}' +
        '.kd-cookie-btn.ok:hover{background:var(--clay,#6B4630)}' +
        '.kd-cookie-btn.no{background:transparent;color:var(--machine,#8A5D35);border:1px solid rgba(138,93,53,.55)}' +
        '.kd-cookie-btn.no:hover{background:#EFE6D6}' +
        '@media(max-width:600px){.kd-cookie{flex-direction:column;text-align:center}.kd-cookie-txt strong{justify-content:center}.kd-cookie-actions{justify-content:center}}';
      document.head.appendChild(style);
    }

    var banner = document.createElement('aside');
    banner.id = 'kd-cookie-banner';
    banner.className = 'kd-cookie';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'העדפות Cookies');
    banner.innerHTML =
      '<div class="kd-cookie-txt"><strong>' + COOKIE_ICON + '<span>Cookies ופרטיות באתר קדם</span></strong>' +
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

  window.KedamTracker = {
    event: trackEvent,
    sendLead: sendLead,
    sendOrder: sendOrder,
    normalizePhone: normalizePhone
  };

  window.KedamCookies = {
    openPreferences: function () {
      deleteCookie(COOKIE_CONSENT);
      showCookieBanner();
    }
  };

  function init() {
    bindDressClicks();
    bindContactForm();
    bindClickEvents();
    bindSectionReach();
    bindVisitSummary();
    bindFormStart();
    var consent = getCookie(COOKIE_CONSENT);
    if (consent === 'accepted') trackVisit();
    else if (!consent) showCookieBanner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
