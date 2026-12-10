/* لوحة تحكم الكويز — admin PWA (his alone).
   The key lives in this device's storage; it is never in the student app. */
(function () {
  'use strict';

  var EXEC = (window.QZ_ADMIN_EXEC || window.QZ_EXEC || '').trim();
  var CACHE_KEY = 'qz_board_cache';
  var SESS_STORE = 'qz_admin_s';
  var SESS = '';
  var SESS_EXP = 0;
  var CLIENT_ID = '705708326525-1sadmhpn4h0kude78a5g0tg8qgsqpnt2.apps.googleusercontent.com';
  /* the panel holds no key of any kind: it signs in with Google and keeps a
     short-lived server session for this browser session only. */
  function sessSave(s, exp) {
    SESS = String(s || '');
    SESS_EXP = Number(exp) || 0;
    try {
      if (SESS) { localStorage.setItem(SESS_STORE, JSON.stringify({ s: SESS, exp: SESS_EXP })); }
      else { localStorage.removeItem(SESS_STORE); }
      try { sessionStorage.removeItem(SESS_STORE); } catch (eM) {}
    } catch (e) {}
    try { window.QZ_ADMIN_SESS = SESS; } catch (e2) {}
  }
  (function sessRead() {
    try {
      var raw = localStorage.getItem(SESS_STORE) || '';
      if (!raw) { return; }
      var o = JSON.parse(raw);
      if (o && o.s && Number(o.exp || 0) > Math.floor(Date.now() / 1000)) { sessSave(o.s, o.exp); }
    } catch (e3) {}
  })();

  var DEV = '';
  function ckGet(n) { try { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
  function ckSet(n, v) { try { document.cookie = n + '=' + encodeURIComponent(v) + ';path=/;max-age=63072000;SameSite=Lax'; } catch (e) {} }
  try {
    DEV = localStorage.getItem('qz_dev') || ckGet('qz_dev') || '';
    if (!DEV) { DEV = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
    localStorage.setItem('qz_dev', DEV);
    ckSet('qz_dev', DEV);
  } catch (e) { DEV = DEV || ''; }
  function showDevice() {
    try {
      if (document.getElementById('devWall')) { return; }
      var w = document.createElement('div');
      w.id = 'devWall';
      w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0d1f33;color:#eef1f6;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px;font-family:inherit';
      w.innerHTML = '<div style="font-size:20px;font-weight:800;margin-bottom:10px">الصفحة دي مش متاحة</div><div style="font-size:14px;line-height:1.9;color:#b6c4d6;margin-bottom:18px">اللوحة مربوطة بتليفون م. أحمد بس.</div>';
      var ub = document.createElement('button');
      ub.type = 'button';
      ub.textContent = 'ده تليفوني — افتح اللوحة';
      ub.style.cssText = 'padding:14px 22px;border-radius:14px;border:0;background:#dcbc73;color:#101c2c;font-weight:800;font-size:16px;font-family:inherit';
      ub.onclick = function () {
        ub.disabled = true; ub.textContent = 'بفتح…';
        api('devReset').then(function (r) {
          if (r && r.ok) { location.reload(); return; }
          ub.disabled = false; ub.textContent = 'مش قادر أفتح — جرّب تاني';
        }).catch(function () { ub.disabled = false; ub.textContent = 'مش قادر أفتح — جرّب تاني'; });
      };
      w.appendChild(ub);
      document.body.appendChild(w);
    } catch (e2) {}
  }
  var $ = function (id) { return document.getElementById(id); };
  function showDenied(msg) {
    var ap0 = document.getElementById('app');
    if (ap0) { ap0.style.display = 'none'; }
    var dn = $('denied');
    if (!dn) { return; }
    dn.innerHTML = '<div style="font-size:16.5px;font-weight:700;color:#ffd166;margin-bottom:8px">اللوحة مش فاتحة</div>' +
      '<div style="font-size:13.5px;color:#b6c4d6;line-height:1.9;margin-bottom:14px">' + (msg || 'مفتاح اللوحة مش موجود.') + '</div>' +
      '<button id="denRetry" type="button" style="padding:12px 20px;border-radius:10px;border:0;background:#dcbc73;color:#1b2430;font-family:inherit;font-size:15px;font-weight:700">حاول تاني</button>';
    dn.style.display = 'block';
    var rb = document.getElementById('denRetry');
    if (rb) { rb.onclick = function () { rb.disabled = true; rb.textContent = '...'; location.reload(); }; }
  }
  function uiSignedIn(on) {
    var sg = $('sgn'), ap = $('app'), nv = document.getElementById('nav');
    if (sg) { sg.style.display = on ? 'none' : 'block'; }
    if (ap) { ap.style.display = on ? 'block' : 'none'; }
    if (nv) { nv.style.display = on ? '' : 'none'; }
    if (!on) { try { renderNav(''); } catch (e) {} }
  }
  function showSignIn(msg) {
    sessSave('', 0);
    uiSignedIn(false);
    var m = $('sgnMsg');
    if (m) { m.textContent = msg || ''; }
    var g = $('gbtn');
    if (g && g.getAttribute('data-ready') === '1') { return; }
    loadGis();
  }
  function loadGis() {
    var g = $('gbtn');
    if (!g) { return; }
    if (window.google && window.google.accounts && window.google.accounts.id) { mountGis(); return; }
    var ex = document.getElementById('gisjs');
    if (ex) { ex.addEventListener('load', mountGis); return; }
    var sc = document.createElement('script');
    sc.id = 'gisjs'; sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.defer = true;
    sc.onload = mountGis;
    sc.onerror = function () { var m = $('sgnMsg'); if (m) { m.textContent = 'مش قادر أوصل لجوجل — اتأكد من النت وجرب تاني.'; } };
    document.head.appendChild(sc);
  }
  function mountGis() {
    var g = $('gbtn');
    if (!g || !window.google || !window.google.accounts) { return; }
    try {
      google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: function (resp) { doLogin(resp && resp.credential); },
        auto_select: true,
        cancel_on_tap_outside: true,
        cancel_on_tap_outside: true
      });
      g.innerHTML = '';
      google.accounts.id.renderButton(g, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'ar', width: 260 });
      var stale = '';
      try { stale = localStorage.getItem(SESS_STORE) || ''; } catch (eS) {}
      if (stale && !SESS) { try { google.accounts.id.prompt(); } catch (eP) {} }
      g.setAttribute('data-ready', '1');
    } catch (e) {}
  }
  function doLogin(idToken) {
    var m = $('sgnMsg');
    if (!idToken) { if (m) { m.textContent = 'الدخول مكتملش — جرب تاني.'; } return; }
    if (m) { m.textContent = 'بفتح اللوحة…'; }
    fetch(EXEC, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', cache: 'no-store',
      body: JSON.stringify({ action: 'adminLogin', idToken: idToken, did: DEV })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !j.sess) {
        var why = (j && j.error) === 'not_owner' ? 'الحساب ده مش حساب م. أحمد.' : ((j && j.error) === 'device' ? 'الجهاز ده مش مسموح.' : 'الدخول مرفوض.');
        if (m) { m.textContent = why; }
        return;
      }
      sessSave(j.sess, j.exp);
      uiSignedIn(true);
      window.__v = 0; load(); nextPoll(1000);
    }).catch(function () { if (m) { m.textContent = 'مشكلة في الاتصال بالسيرفر.'; } });
  }
  function doLogout() {
    var s = SESS;
    sessSave('', 0);
    try { if (window.google && google.accounts && google.accounts.id) { google.accounts.id.disableAutoSelect(); } } catch (e) {}
    try { fetch(EXEC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', cache: 'no-store', body: JSON.stringify({ action: 'adminLogout', admin: s, did: DEV }) }); } catch (e2) {}
    showSignIn('');
    var g = $('gbtn'); if (g) { g.setAttribute('data-ready', '0'); }
  }
  (function bootGate() {
    if (!SESS) { showSignIn(''); return; }
    var ap = document.getElementById('app'); if (ap) { ap.style.display = 'none'; }
    var sg = document.getElementById('sgn'); if (sg) { sg.style.display = 'none'; }
    var sk = document.createElement('div');
    sk.id = 'bootSkel';
    sk.style.cssText = 'padding:22px 16px;color:#9fb0c4;font-size:13px;text-align:center';
    sk.textContent = 'بيفتح…';
    document.body.appendChild(sk);
    loadGis();
    window.__bootHold = function (ok) {
      var s2 = document.getElementById('bootSkel'); if (s2) { s2.remove(); }
      if (!ok) { showSignIn('الجلسة انتهت — ادخل تاني بحساب جوجل.'); }
    };
  })();

  function api(action, payload) {
    var body = Object.assign({ action: action, admin: SESS }, payload || {});
    body.did = DEV;
    return fetch(EXEC, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      cache: 'no-store'
    }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (j) { if (j && j.error === 'device') { showDevice(); } return j; });
  }

  function t(ts) {
    if (!ts) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(ts * 1000));
    } catch (e) { return '—'; }
  }
  function tday(ts) {
    if (!ts) return '—';
    try {
      var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
      var d = new Date(ts * 1000);
      var that = f.format(d), today = f.format(new Date());
      return that === today ? t(ts) : (that + ' · ' + t(ts));
    } catch (e) { return t(ts); }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------------- tabs ---------------- */
  function setTab(which) {
    if (window.__pane && window.__pane !== which) { window.__panePrev = window.__pane; }
    var live = which === 'live';
    $('paneLive').style.display = live ? 'block' : 'none';
    $('paneQuiz').style.display = live ? 'none' : 'block';
    window.__pane = which;
    renderNav(which);
    if (!live) { loadMeta(); if (!BOOKS.length) { loadBooks(); } }
  }

  /* ---------------- live board ---------------- */
  var badKey = 0, reqSeq = 0, fails = 0, inflightAt = 0, seen = null, pendingDel = {}, detOpen = null, detData = {}, armId = '', armAt = 0;
  var OL = ['أ', 'ب', 'ج', 'د', 'هـ'];

  function progTxt(r) {
    if (r.status === 'locked') {
      if (!r.prog || !r.prog.cur) return 'اتقفل قبل ما نسجّل التقدّم';
      var l = 'وقف عند سؤال ' + r.prog.cur + ' من ' + (r.perAttempt || 15);
      if (r.prog.sel >= 0) l += ' · اختار ' + (OL[r.prog.sel] || '');
      return l;
    }
    if (r.status !== 'active') return '—';
    if (!r.prog || !r.prog.cur) return 'لسه بادئ';
    var s = 'سؤال ' + r.prog.cur + ' من ' + (r.perAttempt || 15);
    s += (r.prog.sel >= 0 ? (' · اختار ' + (OL[r.prog.sel] || '')) : ' · لسه مختارش');
    var an = r.prog.answered;
    if (typeof an !== 'number') {
      var arr = r.prog.all;
      if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch (eA1) { arr = null; } }
      if (arr && arr.length) { an = 0; for (var ai = 0; ai < arr.length; ai++) { if (Number(arr[ai]) >= 0) an++; } }
      else { an = null; }
    }
    if (an !== null) s += ' · جاوب ' + an;
    return s;
  }

  var LBL = { active: 'داخل الكويز', locked: 'اتقفل', submitted: 'سلّم', expired: 'انتهى الوقت', blocked: 'موقوف', allowed: 'مسموح بالدخول' };

  function rowHtml(r) {
    var state = (r.status === 'submitted') ? 'submitted' : (r.status === 'active' ? 'solving' : 'left');
    var cls = 's-' + state;
    var chip = (state === 'submitted') ? 'c-submitted' : (state === 'solving' ? 'c-solving' : 'c-left');
    var label = (state === 'submitted') ? 'سلّم' : (state === 'solving' ? 'يحل الآن' : 'خرج');
    var name = String(r.name || '').trim() || 'بدون اسم';
    var meta = String(r.group || '—') + ' · ' + progTxt(r);
    var dev = (state === 'submitted') ? '' :
      '<div class="adev">' + (r.devId ? '<span dir="ltr">' + esc(r.devId) + '</span>' : '') +
      (r.dev ? '<span dir="ltr">' + esc(r.dev) + '</span>' : '') +
      (r.devIp ? '<span dir="ltr">' + esc(r.devIp) + '</span>' : '') + '</div>';
    var score = (state === 'submitted') ? '<div class="ascore">' + esc(r.score) + '<small>/' + esc(r.total) + '</small></div>' : '';
    var extra = '';
    if (r.carry) { extra += '<span class="ach c-left">من الكويز السابق</span>'; }
    if (Number(r.essayN) > 0 && (Number(r.essayN) - (Number(r.essayMarked) || 0)) > 0) { extra += '<span class="ach c-solving">مقالي</span>'; }
    if (r.cheat) { extra += '<span class="ach c-left">غش محتمل</span>'; }
    return '<div class="arow" data-a="' + esc(r.attempt) + '" data-act="det">' +
      '<div class="av ' + cls + '">' + esc(name.charAt(0)) + '</div>' +
      '<div class="am"><div class="an"><b title="' + esc(name) + '">' + esc(name) + '</b>' +
      '<span class="ach ' + chip + '">' + label + '</span>' + extra + '</div>' +
      '<div class="ad">' + esc(meta) + '</div>' + dev + '</div>' + score + '</div>';
  }

  function render(d, fromCache) {
    var rows = (d.rows || []).filter(function (r) { return !pendingDel[r.attempt]; });
    var sig = JSON.stringify(rows) + (d.closed ? '1' : '0');
    if (!fromCache && sig === window.__sig) {
      $('lastup').textContent = d.now ? ('آخر تحديث: ' + t(d.now)) : '';
      return;
    }
    window.__sig = sig;
    if (!fromCache) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ rows: rows, closed: !!d.closed, now: d.now || Math.floor(Date.now() / 1000), quizTitle: d.quizTitle || '' })); } catch (e0) {}
    }
    window.__rows = rows;
    window.__qtitle = d.quizTitle || window.__qtitle || '';
    var html = rows.map(rowHtml).join('');
    $('list').innerHTML = html || "<div class='empty'><div class='eic'>" + ICO.empty + "</div><b>لا توجد محاولات بعد</b><span>ستظهر هنا محاولات الطلاب لحظة دخولهم.</span></div>";
    renderStats(rows);
    var qn = $('quizNow');
    if (qn) {
      if (d.quizTitle) { qn.style.display = 'inline'; qn.textContent = 'الكويز: ' + d.quizTitle; }
      else { qn.style.display = 'none'; }
    }
    var ownRows = rows.filter(function (r) { return !r.carry && r.status !== 'blocked' && r.status !== 'allowed'; });
    var carriedRows = rows.filter(function (r) { return !!r.carry; });
    $('count').textContent = String(ownRows.length);
    var ctag = $('carryTag');
    if (ctag) {
      if (carriedRows.length) {
        ctag.style.display = 'inline';
        ctag.textContent = 'لسه بيحل من الكويز السابق: ' + carriedRows.length + (carriedRows[0].carryFrom ? (' (' + carriedRows[0].carryFrom + ')') : '');
      } else { ctag.style.display = 'none'; }
    }
    $('lastup').textContent = d.now ? ('آخر تحديث: ' + t(d.now)) : '';
    window.__closed = !!d.closed;
    renderClose();
    restoreDet();
    scrollNew(rows);
  }

  function renderClose() {
    var b = $('closeBtn');
    b.textContent = window.__closed ? 'افتح الكويز' : 'اقفل الكويز دلوقتي';
    b.className = 'btn ' + (window.__closed ? 'green' : 'red');
    $('closedTag').style.display = window.__closed ? 'inline' : 'none';
  }

  var AC = null;
  function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') { AC.resume(); } } catch (e) {} }
  document.addEventListener('touchstart', unlockAudio, { once: true });
  document.addEventListener('click', unlockAudio, { once: true });
  function beep() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') { AC.resume(); }
      var t0 = AC.currentTime;
      for (var i = 0; i < 3; i++) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t0 + i * 0.45);
        g.gain.exponentialRampToValueAtTime(0.9, t0 + i * 0.45 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.45 + 0.35);
        o.connect(g); g.connect(AC.destination);
        o.start(t0 + i * 0.45); o.stop(t0 + i * 0.45 + 0.4);
      }
    } catch (e) {}
  }
  function alertNew(list) {
    if (!list || !list.length) { return; }
    beep();
    var nm = list.map(function (r) { return r.name || ''; }).join(' \u00b7 ');
    var el = document.getElementById('newBanner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'newBanner';
      el.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99999;background:#dcbc73;color:#101c2c;font-weight:800;font-size:17px;padding:14px 16px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = (list.length > 1 ? ('دخل ' + list.length + ' طلبة: ') : 'دخل طالب جديد: ') + nm;
    el.style.display = 'block';
    clearTimeout(window.__bnT);
    window.__bnT = setTimeout(function () { el.style.display = 'none'; }, 9000);
  }
  function scrollNew(rows) {
    if (!seen) { seen = {}; rows.forEach(function (r) { seen[r.attempt] = 1; }); return; }
    var fresh = [];
    rows.forEach(function (r) { if (!seen[r.attempt]) fresh.push(r.attempt); seen[r.attempt] = 1; });
    if (!fresh.length) return;
    try { alertNew(rows.filter(function (r) { return fresh.indexOf(r.attempt) >= 0 && !r.carry && r.status !== 'blocked' && r.status !== 'allowed'; })); } catch (eAN) {}
    var el = document.querySelector("[data-a='" + fresh[0] + "']");
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
  }

  function load() {
    if (!SESS) { var nb0 = $('net'); if (nb0) { nb0.style.display = 'none'; nb0.textContent = ''; } return; }
    var now = Date.now();
    if (inflightAt) { if (now - inflightAt < 12000) return; fails++; inflightAt = 0; $('net').style.display = 'block'; $('net').textContent = 'الاتصال بطيء — بحاول تاني…'; return; }
    var my = ++reqSeq;
    inflightAt = now;
    api('adminTick', { v: window.__v || 0 }).then(function (d) {
      if (my !== reqSeq) return;
      inflightAt = 0; fails = 0;
      $('net').style.display = 'none';
      if (!d || !d.ok) {
        badKey++;
        if (window.__bootHold) { window.__bootHold(false); window.__bootHold = null; return; }
        if (badKey >= 2) { showSignIn('الجلسة انتهت — ادخل تاني بحساب جوجل.'); return; }
        return;
      }
      badKey = 0;
      if (window.__bootHold) { window.__bootHold(true); window.__bootHold = null; uiSignedIn(true); }
      if (d.same) { $('lastup').textContent = d.now ? ('آخر تحديث: ' + t(d.now)) : ''; return; }
      if (d.v) window.__v = d.v;
      render(d);
    }).catch(function () {
      if (my !== reqSeq) return;
      inflightAt = 0; fails++;
      if (SESS) { $('net').style.display = 'block'; $('net').textContent = 'مشكلة في الاتصال — بحاول تاني تلقائيًا…'; }
    });
  }

  /* actions */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    var a = b.getAttribute('data-a'), act = b.getAttribute('data-act');
    if (act === 'allow') {
      b.disabled = true; b.textContent = '...';
      api('adminAllow', { attempt: a }).then(function () { window.__v = 0; load(); });
      return;
    }
    if (act === 'del') {
      if (armId === a && Date.now() - armAt <= 8000) {
        armId = ''; b.textContent = '...'; pendingDel[a] = 1;
        var card = b.closest('.card'); if (card) card.style.display = 'none';
        api('adminUnlock', { attempt: a }).then(function (j) {
          if (j && j.ok === false) { delete pendingDel[a]; window.__v = 0; load(); }
          else { window.__v = 0; }
        }).catch(function () { delete pendingDel[a]; window.__v = 0; load(); });
        return;
      }
      armId = a; armAt = Date.now(); b.textContent = 'متأكد؟';
      setTimeout(function () { if (armId === a) { armId = ''; var x = document.querySelector("button[data-act='del'][data-a='" + a + "']"); if (x) x.textContent = 'فتح/حذف'; } }, 8000);
      return;
    }
    if (act === 'res') {
      b.disabled = true; b.textContent = '...';
      api('adminResume', { attempt: a }).then(function (j) {
        b.disabled = false;
        b.textContent = (j && j.ok) ? ('تم — ' + Math.round(j.remain / 60) + ' د') : ((j && j.error) || 'مش متاح');
      }).catch(function () { b.disabled = false; b.textContent = 'خطأ'; });
      return;
    }
    if (act === 'det') {
      var card = b.closest('.arow') || b.closest('.card');
      if (!card) { return; }
      var nx = card.nextElementSibling;
      if (detOpen === a) { detOpen = null; if (nx && nx.classList.contains('detrow')) nx.remove(); return; }
      detOpen = a;
      if (nx && nx.classList.contains('detrow')) nx.remove();
      var box = document.createElement('div');
      box.className = 'detrow'; box.setAttribute('data-det', a);
      box.innerHTML = '<div class="meta">جارٍ التحميل...</div>';
      card.parentNode.insertBefore(box, card.nextSibling);
      if (detData[a]) { fillDet(a); return; }
      api('adminWrongs', { attempt: a }).then(function (dd) { detData[a] = dd; fillDet(a); }).catch(function () { detData[a] = { ok: false }; fillDet(a); });
    }
  });

  function fillDet(a) {
    var box = document.querySelector("div[data-det='" + a + "']");
    if (!box) return;
    var d = detData[a];
    if (!d || !d.ok) { box.innerHTML = '<div class="meta">مش قادر أجيب التفاصيل</div>'; return; }
    var esN = Number(d.essayN) || 0, esM = Number(d.essayMarked) || 0;
    var itemsN = (d.items || []).length, totN = Number(d.total) || itemsN, missN = Math.max(0, totN - itemsN), storedN = Number(d.score) || 0;
    var h = "<div><b>صح: " + d.right + ' · غلط: ' + d.wrong + ' · لم يجب: ' + d.blank + ' · من ' + itemsN + ' سؤال</b>';
    h += "<div class='meta'>الدرجة المسجّلة للطالب: " + storedN + ' من ' + totN +
      (missN ? ' · ' + missN + ' سؤال من الكويز الأصلي مش موجود في بنك الأسئلة الحالي، فمش ظاهر تحت' : '') + '</div>';
    if (esN) { h += "<div class='meta'>مقالي: " + esN + ' — اتصحح منهم ' + esM + '</div>'; }
    h += '</div>';
    (d.items || []).forEach(function (it) {
      if (String(it.t) === 'essay') {
        var pts = (typeof it.pts === 'number') ? it.pts : null;
        var srcTxt = (it.src === 'ai') ? 'صححه الذكاء الاصطناعي' : (it.src === 'manual' ? 'صححته بنفسك' : 'لسه ما اتصححش');
        h += "<div class='essayitem'><b>سؤال " + it.n + ' (مقالي):</b> ' + esc(it.q || '') +
          "<div class='ans'>إجابة الطالب: " + (it.yours ? esc(it.yours) : '<i>فاضي</i>') + '</div>' +
          (it.right ? ("<div class='model'>نقاط الإجابة: " + esc(it.right) + '</div>') : '') +
          (it.why ? ("<div class='meta'>سبب الدرجة: " + esc(it.why) + '</div>') : '') +
          "<div class='markrow'>" +
          "<button class='btn sm" + (pts === 1 ? ' green' : '') + "' data-essay='" + it.k + "' data-pts='1'>كامل</button>" +
          "<button class='btn sm" + (pts === 0.5 ? ' gold' : '') + "' data-essay='" + it.k + "' data-pts='0.5'>نص</button>" +
          "<button class='btn sm" + (pts === 0 ? ' red' : '') + "' data-essay='" + it.k + "' data-pts='0'>صفر</button>" +
          "<span class='meta'>" + (pts === null ? 'مستني تصحيح' : ('الدرجة ' + pts + ' من 1')) + ' · ' + srcTxt + '</span>' +
          '</div></div>';
        return;
      }
      var cls = it.blank ? 'bl' : (it.ok ? 'ok' : 'no');
      var txt = it.blank ? 'لم يجب' : ('اختار ' + it.yours + (it.ok ? ' — صح' : (' — غلط' + (it.ok ? '' : ' · الصح: ' + it.right))));
      h += "<div class='" + cls + "'><b>سؤال " + it.n + ': </b>' + esc(txt) + '</div>';
    });
    box.innerHTML = '<div class="detback"><button class="btn sm ghost" id="detBack" type="button"><span class="bk">\u2039</span> ' + esc(L_('back')) + '</button></div>' + h;
    if (box.querySelector('#detBack')) {
      box.querySelector('#detBack').onclick = function () {
        detOpen = null;
        var card = document.querySelector(".arow[data-a='" + a + "']");
        var nx = card && card.nextElementSibling;
        if (nx && nx.classList.contains('detrow')) { nx.remove(); }
        else { box.remove(); }
      };
    }
    Array.prototype.forEach.call(box.querySelectorAll("button[data-essay]"), function (btn) {
      btn.onclick = function () {
        var kk = btn.getAttribute('data-essay');
        var pts2 = Number(btn.getAttribute('data-pts'));
        var m = {}; m[kk] = pts2;
        btn.disabled = true;
        api('essayMark', { attempt: a, marks: m }).then(function (r) {
          if (r && r.ok) {
            detData[a] = null;
            api('adminWrongs', { attempt: a }).then(function (dd) { detData[a] = dd; fillDet(a); }).catch(function () { btn.disabled = false; });
          } else { btn.disabled = false; alert('مش قادر أسجل التصحيح: ' + ((r && r.error) || 'خطأ')); }
        }).catch(function () { btn.disabled = false; alert('مشكلة في الاتصال.'); });
      };
    });
  }

  function restoreDet() {
    if (!detOpen) return;
    var card = document.querySelector(".arow[data-a='" + detOpen + "']");
    if (!card) return;
    var nx = card.nextElementSibling;
    if (nx && nx.classList.contains('detrow')) return;
    var box = document.createElement('div');
    box.className = 'detrow'; box.setAttribute('data-det', detOpen);
    card.parentNode.insertBefore(box, card.nextSibling);
    fillDet(detOpen);
  }

  /* header buttons */
  $('closeBtn').onclick = function () {
    var want = !window.__closed;
    window.__closed = want;
    renderClose();
    api('adminClose', { on: want }).then(function (j) {
      if (j && j.ok) { window.__closed = !!j.closed; window.__v = 0; renderClose(); load(); }
      else { window.__closed = !want; renderClose(); alert('مش قادر: ' + ((j && j.error) || 'حاول تاني')); }
    }).catch(function () { window.__closed = !want; renderClose(); alert('مشكلة في الاتصال.'); });
  };
  $('expBtn').onclick = function () {
    var o = 'time';
    var b = this; b.disabled = true; b.textContent = 'بيجهّز الكشف…';
    function rst() { b.disabled = false; b.textContent = 'تصدير كشف النتائج'; }
    api('adminReport', { order: o }).then(function (j) {
      rst();
      if (!j || !j.ok || !j.html) { b.textContent = 'مش قادر — جرّب تاني'; return; }
      var htmlS = String(j.html);
      var h1s = (htmlS.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '';
      h1s = h1s.replace(/<[^>]*>/g, '');
      var qn = h1s.replace(/^\s*كشف درجات كويز\s*:?\s*/, '').split(/—|&#8212;|&mdash;/)[0].trim();
      var cms = htmlS.match(/<b>\s*(\d+)\s*<\/b>\s*<span>\s*طالب\s*سلّم\s*الكويز/);
      var cnt = cms ? Number(cms[1]) : -1;
      if (cnt === 0) {
        b.textContent = qn ? ('مفيش نتايج على «' + qn + '» لسه') : 'مفيش نتايج على الكويز ده لسه';
        setTimeout(function () { b.textContent = 'تصدير كشف النتائج'; }, 4000);
        return;
      }
      var old = document.getElementById('qzRepWrap');
      if (old) { old.remove(); }
      var wrap = document.createElement('div');
      wrap.id = 'qzRepWrap';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column';
      var bar = document.createElement('div');
      bar.style.cssText = 'padding:8px;background:#0b1f3a;flex:0 0 auto;display:flex;gap:8px;align-items:stretch';
      var back = document.createElement('button');
      back.className = 'btn gold';
      back.style.cssText = 'flex:1;padding:10px';
      back.textContent = 'رجوع للوحة';
      back.onclick = function () { wrap.remove(); };
      bar.appendChild(back);
      var dl = document.createElement('button');
      dl.className = 'btn';
      dl.style.cssText = 'flex:1;padding:10px';
      dl.textContent = qn ? ('تنزيل PDF — ' + (qn.length > 34 ? qn.slice(0, 34) + '…' : qn)) : 'تنزيل PDF';
      dl.onclick = function () {
        if (dl.disabled) { return; }
        dl.disabled = true;
        var lbl = dl.textContent;
        dl.textContent = 'بينزّل…';
        var selQ = '';
        try { selQ = localStorage.getItem('qz_quiz') || ''; } catch (eQ) {}
        api('adminPdf', { order: o, quizId: selQ }).then(function (k) {
          if (!k || !k.ok || !k.b64) { throw new Error('no pdf'); }
          var s = atob(k.b64), n = s.length, u8 = new Uint8Array(n);
          for (var i = 0; i < n; i++) { u8[i] = s.charCodeAt(i); }
          var blob = new Blob([u8], { type: 'application/pdf' });
          var obj = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = obj; a.download = 'كشف-الطلاب.pdf'; a.rel = 'noopener';
          document.body.appendChild(a); a.click();
          setTimeout(function () { try { a.remove(); } catch (e1) {} try { URL.revokeObjectURL(obj); } catch (e2) {} }, 60000);
          dl.disabled = false; dl.textContent = lbl;
        }).catch(function () {
          dl.disabled = false; dl.textContent = 'مش قادر — جرّب تاني';
          setTimeout(function () { dl.textContent = lbl; }, 2500);
        });
      };
      bar.appendChild(dl);
      var fr = document.createElement('iframe');
      fr.style.cssText = 'flex:1;width:100%;border:0;background:#fff';
      fr.srcdoc = String(j.html);
      wrap.appendChild(fr);
      wrap.appendChild(bar);
      document.body.appendChild(wrap);
    }).catch(function () { rst(); b.textContent = 'مش قادر — جرّب تاني'; });
  };

  /* ---- quiz tools: trial, schedule, backup ---- */
  (function toolsWiring() {
    var tb = $('trialBtn');
    if (tb) { tb.onclick = function () {
      tb.disabled = true; if ($('trialMsg')) { $('trialMsg').textContent = 'بجهّز التجربة…'; }
      api('trialStart').then(function (j) {
        tb.disabled = false;
        if (!j || !j.ok) { if ($('trialMsg')) { $('trialMsg').textContent = 'مش قادر أجهّز التجربة دلوقتي.'; } return; }
        if ($('trialMsg')) { $('trialMsg').textContent = 'اتفتحت تجربة في تاب جديد — مفيش صف بيتسجل.'; }
        window.open('https://engdrahmedhossam.github.io/?trial=' + j.trial, '_blank');
      }).catch(function () { tb.disabled = false; if ($('trialMsg')) { $('trialMsg').textContent = 'مشكلة في الاتصال.'; } });
    }; }
    var sb = $('schBtn');
    if (sb) { sb.onclick = function () {
      function toSec(v) { if (!v) { return 0; } var d = new Date(v); var x = Math.floor(d.getTime() / 1000); return isNaN(x) ? 0 : x; }
      var o = toSec($('schOpen').value), c = toSec($('schClose').value);
      sb.disabled = true; if ($('schMsg')) { $('schMsg').textContent = 'بحفظ…'; }
      api('schedSet', { open: o, close: c }).then(function (j) {
        sb.disabled = false;
        if ($('schMsg')) { $('schMsg').textContent = (j && j.ok) ? ('اتحفظت المواعيد.' + (o ? (' يفتح: ' + new Date(o * 1000).toLocaleString('ar-EG')) : '') + (c ? (' — يقفل: ' + new Date(c * 1000).toLocaleString('ar-EG')) : '')) : 'مش قادر أحفظ المواعيد.'; }
      }).catch(function () { sb.disabled = false; if ($('schMsg')) { $('schMsg').textContent = 'مشكلة في الاتصال.'; } });
    }; }
    var bb = $('bkBtn');
    if (bb) { bb.onclick = function () {
      bb.disabled = true; if ($('bkMsg')) { $('bkMsg').textContent = 'بعمل نسخة…'; }
      api('backupNow').then(function (j) {
        bb.disabled = false;
        if ($('bkMsg')) { $('bkMsg').textContent = (j && j.ok) ? ('اتعملت نسخة: ' + j.name + ' — محفوظ عندي ' + j.kept + ' نسخة.') : 'مش قادر أعمل نسخة دلوقتي.'; }
      }).catch(function () { bb.disabled = false; if ($('bkMsg')) { $('bkMsg').textContent = 'مشكلة في الاتصال.'; } });
    }; }
    var su = $('setupBtn');
    if (su) { su.onclick = function () {
      su.disabled = true; if ($('bkMsg')) { $('bkMsg').textContent = 'بجهّز…'; }
      api('setupTriggers').then(function (j) {
        su.disabled = false;
        if ($('bkMsg')) { $('bkMsg').textContent = (j && j.ok) ? 'التجهيز شغال — نسخة يومية الساعة 3 الفجر، وفحص المواعيد كل دقيقة.' : 'مش قادر أجهّز دلوقتي.'; }
      }).catch(function () { su.disabled = false; if ($('bkMsg')) { $('bkMsg').textContent = 'مشكلة في الاتصال.'; } });
    }; }
    api('schedGet').then(function (j) {
      if (!j || !j.ok || !j.sched) { return; }
      function fmt(v) { if (!v) { return ''; } var d = new Date(v * 1000); function p(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
      if ($('schOpen') && j.sched.open) { $('schOpen').value = fmt(j.sched.open); }
      if ($('schClose') && j.sched.close) { $('schClose').value = fmt(j.sched.close); }
    }).catch(function () {});
  })();

  /* poll */
  var pollTimer = null;
  function nextPoll(ms) {
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = setTimeout(function () {
      if (document.hidden) { nextPoll(2000); return; }
      load(); nextPoll(1000);
    }, ms || 1000);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { load(); nextPoll(1000); } });

  /* ---------------- quiz tab: current quiz + PDF import ---------------- */
  function loadMeta() {
    api('meta').then(function (m) {
      if (!m || !m.ok) return;
      window.__meta = m;
      renderStats(window.__rows || []);
      $('curQuiz').innerHTML = 'الاسم: <b>' + esc(m.title) + '</b><br>' + esc(m.sub) +
        '<br>الأسئلة لكل طالب: ' + m.count + ' · الوقت: ' + m.minutes + ' دقائق · بنك الأسئلة: ' + m.bank + ' سؤال' +
        (m.chapter ? ('<br>الفصل: ' + esc(m.chapter)) : '');
      if (!$('newTitle').value && m.title) { $('newTitle').value = m.title; metaTitle = m.title; }
      if (!$('newSub').value && m.sub) { $('newSub').value = m.sub; }
      if (!$('perA').value) { $('perA').value = String(m.count || 15); }
      if (!$('minsA').value) { $('minsA').value = String(m.minutes || 20); }
      if (!$('newTitle').value && m.title) { metaTitle = m.title; }
    }).catch(function () {});
  }

  var draft = null;


  /* ---- chapter prefill + specific failure messages ---- */
  var metaTitle = '', lastPrefill = '';
  function arOrd_(n) {
    var w = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر'];
    return w[n] || String(n);
  }
  function cleanTitle_(t) {
    var s = String(t || '');
    s = s.replace(/[أإآٱ]/g, 'ا');
    s = s.replace(/امل/g, 'الم').replace(/األ/g, 'الأ').replace(/اال/g, 'الا').replace(/اإل/g, 'الإ');
    s = s.replace(/\s+/g, ' ').trim();
    var m = s.match(/^[^A-Za-z]+/);
    if (m && m[0].trim().length > 3) { s = m[0].trim(); }
    return s.replace(/[.,:;\-]+$/, '').trim();
  }
  function prefillTitle(p, ch) {
    var d = (p && p.diag) || {};
    var chs = d.chapters || [];
    if (!chs.length) { return; }
    var nm = '';
    if (chs.length === 1) {
      var t = cleanTitle_(chs[0].title);
      nm = 'الفصل ' + arOrd_(chs[0].no) + (t ? (': ' + t) : '');
    } else {
      nm = 'مراجعة من الفصل ' + arOrd_(chs[0].no) + ' إلى الفصل ' + arOrd_(chs[chs.length - 1].no);
    }
    var box = $('newTitle');
    var cur = (box.value || '').trim();
    if (cur && cur !== lastPrefill && cur !== (metaTitle || '').trim()) { return; }
    box.value = nm;
    lastPrefill = nm;
  }
  function whyEmpty(p, ch, gtype, glevel) {
    var d = (p && p.diag) || {};
    var tName = { mcq: 'اختيار من متعدد', tf: 'صح وغلط', essay: 'مقالية', mixed: 'متنوعة' }[String(gtype || 'mcq')] || 'اختيار من متعدد';
    var lName = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', mixed: 'متنوع' }[String(glevel || 'mixed')] || 'متنوع';
    var lPart = (lName === 'متنوع') ? '' : (' بمستوى ' + lName);
    var g = (p && p.gen) || null;
    var found = d.found || [];
    var want = d.want || {};
    if (!p.sliced) {
      var s = 'مش لاقي الفصل المطلوب: «' + ch + '»';
      if (want && want.from) { s += ' (فهمت منه ' + want.from + (want.to && want.to !== want.from ? '–' + want.to : '') + ')'; }
      s += '.';
      if (found.length) { s += ' الملف فيه ' + found.length + ' فصل: من ' + Math.min.apply(null, found) + ' إلى ' + Math.max.apply(null, found) + '.'; }
      var ex = (d.chapters || []).slice(0, 3).map(function (c) { return 'الفصل ' + c.no + (c.page ? (' (صفحة ' + c.page + ')') : ''); });
      if (ex.length) { s += ' اللي لقيته: ' + ex.join(' · ') + '.'; }
      if (d.reason === 'no_toc') { s = 'الملف مافيهوش فهرس فصول أقراه. جرّب ملف فيه فهرس، أو اكتب الفصل بأرقام الصفحات.'; }
      return s;
    }
    var pg = (d.pages && d.pages.first) ? ('صفحات ' + d.pages.first + '–' + d.pages.last + '، ') : '';
    var nm2 = (d.chapters || []).map(function (c) { return 'الفصل ' + c.no; }).join(' و');
    var s2 = 'لقيت ' + (nm2 || 'المادة') + ' (' + pg + 'حوالي ' + Math.round(((p.sliceInfo && p.sliceInfo.to - p.sliceInfo.from) || 0) / 1000) + ' ألف حرف)، بس المادة دي مكفّتش لأسئلة ' + tName + lPart + '.';
    if (g && g.errs && g.errs.length) { s2 += ' وحاولت أولّد أسئلة من المحتوى، والتوليد رجع خطأ: ' + String(g.errs[0]).slice(0, 70) + '.'; }
    else if (g && g.made === 0) { s2 += ' وحاولت أولّد أسئلة من المحتوى، مقدرتش أطلع أسئلة من النص ده.'; }
    else if (!g) { s2 += ' ومفتاح التوليد مش متظبط على السيرفر.'; }
    return s2;
  }

  /* ---- books library ---- */
  var BOOKS = [];
  function bookById(id) {
    for (var i = 0; i < BOOKS.length; i++) { if (BOOKS[i].id === id) { return BOOKS[i]; } }
    return null;
  }
  function delBook(id) {
    var bk = bookById(id);
    if (!bk) { $('bookMsg').textContent = 'مفيش كتاب بالمعرّف ده.'; return; }
    if (!confirm('تمسح «' + bk.name + '» من مكتبتك؟ الكويزات اللي عملتها منه مش هتتأثر.')) { return; }
    api('bookDel', { id: id }).then(function (r) {
      if (r && r.ok) { $('bookMsg').textContent = 'اتمسح: ' + bk.name; loadBooks(); }
      else { $('bookMsg').textContent = 'مش قادر أمسحه: ' + ((r && r.error) || 'خطأ'); }
    }).catch(function () { $('bookMsg').textContent = 'مشكلة في الاتصال.'; });
  }

  function renderBooks() {
    var sel = $('bookSel');
    var rows = $('bookRows');
    if (!BOOKS.length) {
      sel.innerHTML = '<option value="">مفيش كتب محفوظة لسه</option>';
      if (rows) { rows.innerHTML = ''; }
      $('bookInfo').textContent = 'ارفع كتاب من تحت وهو يفضل محفوظ عندك.';
      return;
    }
    sel.innerHTML = BOOKS.map(function (b) {
      return '<option value="' + b.id + '">' + esc(b.name) + '</option>';
    }).join('');
    if (rows) {
      rows.innerHTML = BOOKS.map(function (b) {
        return "<div class='bookrow'><span class='bname'>" + esc(b.name) + "</span>" +
          "<span class='bmeta'>" + ((b.chapters || []).length ? ((b.chapters || []).length + ' فصل') : '') + "</span>" +
          "<button class='xdel' data-id='" + esc(b.id) + "' title='امسح الكتاب'>×</button></div>";
      }).join('');
      Array.prototype.forEach.call(rows.querySelectorAll('.xdel'), function (btn) {
        btn.onclick = function (ev) {
          if (ev && ev.stopPropagation) { ev.stopPropagation(); }
          delBook(btn.getAttribute('data-id'));
        };
      });
    }
    var keep = '';
    try { keep = localStorage.getItem('qz_book') || ''; } catch (e) {}
    if (keep && bookById(keep)) { sel.value = keep; }
    showBook();
  }
  function showBook() {
    var b = bookById($('bookSel').value);
    if (!b) { $('bookInfo').textContent = ''; return; }
    var chs = b.chapters || [];
    var txt = 'الفصول: ' + chs.length + ' · حوالي ' + Math.round((b.chars || 0) / 1000) + ' ألف حرف';
    if (chs.length) {
      txt += '<br>' + chs.slice(0, 8).map(function (c) { return 'الفصل ' + c.no + (c.page ? (' (ص ' + c.page + ')') : ''); }).join(' · ');
      if (chs.length > 8) { txt += ' …'; }
    }
    $('bookInfo').innerHTML = txt;
    try { localStorage.setItem('qz_book', b.id); } catch (e) {}
  }
  var bookTries = 0;
  function loadBooks() {
    function again() { bookTries++; if (bookTries <= 4) { setTimeout(loadBooks, 1200 * bookTries); } }
    return api('books').then(function (r) {
      if (r && r.ok && r.list) { bookTries = 0; BOOKS = r.list; renderBooks(); return; }
      again();
    }).catch(again);
  }
  $('bookSel').onchange = showBook;

  $('bookAddBtn').onclick = function () {
    var f = $('bookFile').files && $('bookFile').files[0];
    var nm = ($('bookName').value || '').trim() || (f ? f.name.replace(/\.pdf$/i, '') : '');
    if (!f) { $('bookMsg').textContent = 'اختار ملف PDF الأول.'; return; }
    if (f.size > 25 * 1024 * 1024) { $('bookMsg').textContent = 'الملف كبير — الحد 25 ميجا.'; return; }
    var b = this; b.disabled = true; b.textContent = 'بنحفظ الكتاب…';
    $('bookMsg').textContent = 'بنقرا الكتاب ونحفظه — الكتاب الكبير ممكن ياخد دقيقتين. سيب الصفحة مفتوحة.';
    var fr = new FileReader();
    fr.onload = function () {
      var b64 = String(fr.result || '').split(',')[1] || '';
      api('bookAdd', { name: nm, data: b64 }).then(function (r) {
        b.disabled = false; b.textContent = 'احفظ الكتاب في مكتبتي';
        if (!r || !r.ok) { $('bookMsg').textContent = 'مش قادر أحفظ الكتاب: ' + ((r && r.error) || 'خطأ'); return; }
        $('bookMsg').textContent = 'اتحفظ: ' + (r.book.name || nm) + ' — ' + (r.book.chapters || []).length + ' فصل.';
        $('bookFile').value = ''; $('bookName').value = '';
        loadBooks();
      }).catch(function () { b.disabled = false; b.textContent = 'احفظ الكتاب في مكتبتي'; $('bookMsg').textContent = 'مشكلة في الاتصال — الكتاب الكبير محتاج نت ثابت.'; });
    };
    fr.onerror = function () { b.disabled = false; b.textContent = 'احفظ الكتاب في مكتبتي'; $('bookMsg').textContent = 'مش قادر أقرا الملف من الجهاز.'; };
    fr.readAsDataURL(f);
  };

  $('bookDelBtn').onclick = function () {
    var bk = bookById($('bookSel').value);
    if (!bk) { $('bookMsg').textContent = 'مفيش كتاب مختار.'; return; }
    if (!confirm('تمسح «' + bk.name + '» من مكتبتك؟ الكويزات اللي عملتها منه مش هتتأثر.')) { return; }
    var b = this; b.disabled = true;
    api('bookDel', { id: bk.id }).then(function (r) {
      b.disabled = false;
      if (r && r.ok) { $('bookMsg').textContent = 'اتمسح.'; loadBooks(); }
      else { $('bookMsg').textContent = 'مش قادر أمسحه.'; }
    }).catch(function () { b.disabled = false; $('bookMsg').textContent = 'مشكلة في الاتصال.'; });
  };

  function dedupeQs(list) {
    var seen = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      var k = String(q.q || '').replace(/[^\u0621-\u064Aa-z0-9 ]/g, '').replace(/\s+/g, ' ').slice(0, 80);
      if (!k || seen[k]) { continue; }
      seen[k] = 1;
      q.n = out.length + 1;
      out.push(q);
    }
    return out;
  }

  $('extractBtn').onclick = function () {
    var bk = bookById($('bookSel').value);
    var ch = ($('chNo').value || '').trim();
    if (!bk) { $('extractMsg').textContent = 'اختار كتاب من المكتبة الأول — لو مفيش، ارفع كتاب من كارت «مكتبة الكتب».'; return; }
    if (!ch) { $('extractMsg').textContent = 'اكتب المادة: «الكتاب كله» أو «من صفحة 21 لصفحة 30» أو «من الفصل 6 إلى 10».'; return; }
    var wantRaw = String($('genN').value || '').replace(/[^\d]/g, '');
    var want = Number(wantRaw);
    if (!wantRaw || !(want >= 5 && want <= 100)) {
      $('extractMsg').textContent = 'عدد الأسئلة اللي تتولّد لازم يكون من 5 لـ 100. اللي كتبته: ' + ($('genN').value || 'فاضي') + '.';
      $('genProg').textContent = '';
      return;
    }
    var gtype = $('genType').value, glevel = $('genLevel').value;
    var b = this; b.disabled = true; b.textContent = 'بنولّد الأسئلة…';
    var all = [], seen = {}, k = 0, total = 1, diag = null, first = true, errs = [], pass = 0;
    $('extractMsg').textContent = '';
    $('genProg').textContent = 'ولّدت 0 من ' + want + '…';
    function remaining() { return want - all.length; }
    function addQs(qs) {
      for (var i2 = 0; i2 < qs.length; i2++) {
        var q = qs[i2];
        var key = String(q.q || '').replace(/[^\u0621-\u064Aa-z0-9 ]/g, '').replace(/\s+/g, ' ').slice(0, 80);
        if (!key || seen[key]) { continue; }
        seen[key] = 1;
        all.push(q);
        if (all.length >= want) { break; }
      }
    }
    function loop() {
      if (remaining() <= 0) { return Promise.resolve('ok'); }
      if (k >= total) {
        pass++;
        if (pass > 1) { return Promise.resolve('short'); }
        k = 0;
      }
      var per = Math.max(3, Math.min(10, remaining()));
      return api('bookGen', { bookId: bk.id, chapter: ch, chunkIndex: k, opts: { per: per, type: gtype, level: glevel, temp: (pass === 0 ? 0.5 : 0.85) } }).then(function (r) {
        if (!r || !r.ok) { errs.push(String((r && r.error) || 'gen').slice(0, 30)); k++; return loop(); }
        if (first) {
          first = false;
          diag = r.diag || null;
          if (!r.sliced) { return Promise.resolve('noslice'); }
          total = r.totalChunks || 1;
        }
        var qs = r.questions || [];
        if (!qs.length && r.err) { errs.push(String(r.err).slice(0, 30)); }
        addQs(qs);
        $('genProg').textContent = 'ولّدت ' + all.length + ' من ' + want + '…';
        k++;
        return loop();
      });
    }
    loop().then(function (st) {
      b.disabled = false; b.textContent = 'ولّد الأسئلة';
      if (st === 'noslice') {
        $('genProg').textContent = '';
        $('extractMsg').textContent = whyEmpty({ sliced: false, diag: diag }, ch, gtype, glevel);
        return;
      }
      prefillTitle({ diag: diag }, ch);
      if (!all.length) {
        $('genProg').textContent = '';
        if (errs.length) { $('extractMsg').textContent = 'خدمة التوليد مشغولة دلوقتي (' + errs[0] + '). المادة نفسها اتقرت تمام — دوس «ولّد الأسئلة» تاني بعد دقيقة.'; return; }
        $('extractMsg').textContent = whyEmpty({ sliced: true, diag: diag, gen: { made: 0 } }, ch, gtype, glevel);
        return;
      }
      all.forEach(function (q, i3) { q.n = i3 + 1; });
      var msg = 'ولّدت ' + all.length + ' من ' + want + ' سؤال.';
      if (all.length < want) {
        msg += ' المادة دي طلعت ' + all.length + ' سؤال بحد أقصى في اللفة دي — لو عايز أكتر وسّع المدى (مثلاً «الكتاب كله») أو دوس توليد تاني.';
        $('genProg').textContent = 'ولّدت ' + all.length + ' من ' + want;
      } else {
        $('genProg').textContent = 'تم: ' + all.length + ' سؤال';
      }
      msg += ' راجعهم كلهم، وعدّل أو اشيل أي سؤال مش عاجبك قبل النشر.';
      $('extractMsg').textContent = msg;
      draft = { count: all.length, questions: all, sliced: true };
      renderReview(draft);
    }).catch(function (e) {
      b.disabled = false; b.textContent = 'ولّد الأسئلة';
      $('genProg').textContent = '';
      $('extractMsg').textContent = 'وقف التوليد: ' + String((e && e.message) || e) + '. جرّب تاني، أو جرّب مادة أقصر.';
    });
  };

  function renderReview(p) {
    $('reviewWrap').style.display = 'block';
    var noAns = (p.questions || []).filter(function (q) { return String(q.t || 'mcq') !== 'essay' && (q.a === null || q.a === undefined); }).length;
    var w = 'راجع كل سؤال وعدّل النص أو الإجابة الصح. ';
    if (noAns) { w += 'في ' + noAns + ' سؤال ملقيتلوش إجابة صح — لازم تحددها قبل النشر. '; }
    if (!p.sliced) { w += 'ملحوظة: مقدرتش ألاقي عنوان الفصل في الملف، فاستخرجت من الملف كله. '; }
    $('reviewWarn').textContent = w;
    var h = '';
    (p.questions || []).forEach(function (q, i) {
      var tp = String(q.t || 'mcq');
      var badge = tp === 'essay' ? " <span class='tag'>مقالي — تصححه بنفسك</span>" : (tp === 'tf' ? " <span class='tag'>صح وغلط</span>" : '');
      h += "<div class='q' data-i='" + i + "' data-t='" + tp + "'><div class='qn'>سؤال " + (i + 1) + badge + '</div>';
      h += "<input type='text' data-f='q' value=\"" + esc(q.q).replace(/"/g, '&quot;') + "\">";
      if (tp === 'essay') {
        h += "<input type='text' data-f='k' placeholder='نقاط الإجابة النموذجية (تظهرلك إنت بس)' value=\"" + esc(q.k || '').replace(/"/g, '&quot;') + "\" style='margin-top:7px'>";
      } else {
        h += "<div class='opts'>";
        (q.o || []).forEach(function (o, j) {
          h += "<div class='opt'><input type='radio' name='a" + i + "' data-f='a' value='" + j + "'" + (q.a === j ? ' checked' : '') + '>' +
            "<input type='text' data-f='o' data-j='" + j + "' value=\"" + esc(o).replace(/"/g, '&quot;') + "\"></div>";
        });
        h += '</div>';
      }
      h += "<input type='text' data-f='e' placeholder='الشرح (اختياري)' value=\"" + esc(q.e || '').replace(/"/g, '&quot;') + "\" style='margin-top:7px'>";
      h += '</div>';
    });
    $('reviewList').innerHTML = h;
  }

  function collectReview() {
    var out = [];
    var nodes = document.querySelectorAll('#reviewList .q');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var q = n.querySelector("input[data-f='q']").value.trim();
      var opts = [], a = -1;
      var os = n.querySelectorAll("input[data-f='o']");
      for (var j = 0; j < os.length; j++) {
        var v = os[j].value.trim();
        if (v) { opts.push(v); if (os[j].closest('.opt').querySelector("input[data-f='a']").checked) { a = opts.length - 1; } }
      }
      var e = n.querySelector("input[data-f='e']").value.trim();
      var tp = n.getAttribute('data-t') || 'mcq';
      if (tp === 'essay') {
        var kn = n.querySelector("input[data-f='k']");
        out.push({ q: q, o: [], a: -1, t: 'essay', k: (kn ? kn.value.trim() : ''), e: e });
        continue;
      }
      out.push({ q: q, o: opts, a: a, t: tp, e: e });
    }
    return out;
  }

  $('publishBtn').onclick = function () {
    var qs = collectReview();
    var bad = qs.filter(function (q) {
      if (String(q.t) === 'essay') { return q.q.length < 8; }
      return q.q.length < 8 || q.o.length < 2 || !(q.a >= 0);
    });
    if (bad.length) { $('pubMsg').textContent = 'في ' + bad.length + ' سؤال ناقص (نص أو اختيارات أو الإجابة الصح).'; return; }
    var perRaw = String($('perA').value || '').replace(/[^\d]/g, '');
    var perN = Number(perRaw);
    if (perRaw && !(perN >= 5 && perN <= 50)) {
      $('pubMsg').textContent = 'عدد الأسئلة لكل طالب لازم يكون من 5 لـ 50. اللي كتبته: ' + $('perA').value + '.';
      return;
    }
    if (perN && perN > qs.length) {
      $('pubMsg').textContent = 'عدد الأسئلة لكل طالب (' + perN + ') أكبر من عدد الأسئلة المتاحة (' + qs.length + '). قلّله أو ولّد أسئلة أكتر.';
      return;
    }
    var b = this; b.disabled = true; b.textContent = 'بنشر…';
    api('publish', {
      questions: qs,
      meta: {
        title: $('newTitle').value.trim(),
        sub: $('newSub').value.trim(),
        perAttempt: Number($('perA').value.trim()) || 0,
        minutes: Number($('minsA').value.trim()) || 0,
        chapter: $('chNo').value.trim()
      }
    }).then(function (r) {
      b.disabled = false; b.textContent = 'انشر الكويز';
      if (r && r.ok) {
        $('pubMsg').innerHTML = "<span style='color:var(--ok)'>تم النشر: " + r.count + ' سؤال، ' + r.perAttempt + ' لكل طالب' + (Number($('minsA').value.trim()) ? ('، والمدة ' + Number($('minsA').value.trim()) + ' دقيقة') : '') + '. الطلبة هيشوفوا الكويز الجديد على طول.</span>';
        $('reviewWrap').style.display = 'none';
        $('reviewList').innerHTML = '';
        draft = null;
        loadMeta();
        api('quizzes').then(function (qj) {
          if (qj && qj.ok && qj.liveId) {
            try { localStorage.setItem('qz_quiz', qj.liveId); } catch (e6) {}
            /* each quiz carries its own open state: clear it for the one just published */
            return api('adminClose', { on: false, quiz: qj.liveId }).then(function () {
              setTimeout(function () { location.reload(); }, 700);
            }).catch(function () { setTimeout(function () { location.reload(); }, 700); });
          }
          setTimeout(function () { location.reload(); }, 700);
        }).catch(function () { setTimeout(function () { location.reload(); }, 700); });
      } else {
        $('pubMsg').textContent = 'مش قادر أنشر: ' + ((r && (r.error || (r.details && r.details.join(', ')))) || 'خطأ');
      }
    }).catch(function () { b.disabled = false; b.textContent = 'انشر الكويز'; $('pubMsg').textContent = 'مشكلة في الاتصال.'; });
  };

  $('cancelPub').onclick = function () {
    $('reviewWrap').style.display = 'none';
    $('reviewList').innerHTML = '';
    draft = null;
  };

  $('revertBtn').onclick = function () {
    if (!confirm('ترجّع الكويز اللي قبله؟ الطلبة هيشوفوا النسخة القديمة على طول.')) return;
    var b = this; b.disabled = true;
    api('revert').then(function (r) {
      b.disabled = false;
      if (r && r.ok) { loadMeta(); alert('تم الرجوع للنسخة اللي قبلها.'); }
      else { alert('مفيش نسخة قديمة محفوظة.'); }
    }).catch(function () { b.disabled = false; alert('مشكلة في الاتصال.'); });
  };


  /* ---------------- dashboard (approved design) ---------------- */
  var ICO = {
    empty: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v12H4z"/><path d="M4 11h16"/><path d="M9 7V4h6v3"/></svg>',
    chart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15l3.5-4.5 3 2.5L20 7"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>',
    alert: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 21 19H3l9-15.5Z"/><path d="M12 10v4"/><path d="M12 17h.01"/></svg>',
    quiz: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
    pen: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5Z"/><path d="M13.5 6.5l4 4"/></svg>',
    list: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/></svg>',
    sliders: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>',
    home: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.5 12 3.5l8.5 7v9a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1v-9Z"/></svg>',
    dots: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>',
    chev: '<svg class="fl" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
    users: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-3 2.7-5 6-5s6 2 6 5"/><path d="M17 11.2a3 3 0 1 0 0-6"/><path d="M21 20c0-2.6-1.7-4.4-4-4.9"/></svg>',
    rows: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
    timer: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>'
  };
  var LANG = 'ar';
  var L = {
    ar: { appName: 'منصّة الكويزات', appSub: 'لوحة المشرف', greet: 'مرحباً بك م. أحمد حسام', greetSub: 'لوحة التحكم الرئيسية',
      total: 'إجمالي المحاولات', submitted: 'تم التسليم', inProgress: 'محاولات جارية', needsReview: 'تحتاج مراجعة',
      active: 'نشط', students: 'طالباً', questions: 'سؤالاً', minutes: 'دقيقة', completion: 'نسبة الإنجاز', viewDetails: 'عرض التفاصيل',
      live: 'المحاولات المباشرة', quick: 'إجراءات سريعة', noAttempts: 'لا توجد محاولات بعد', noAttemptsSub: 'ستظهر هنا محاولات الطلاب لحظة دخولهم.',
      noQuiz: 'لا يوجد كويز نشط', noQuizSub: 'لم يبدأ أي كويز بعد. ابدأ كويزاً لتظهر المحاولات هنا.', startQuiz: 'ابدأ كويزاً', quizSettings: 'إعدادات الكويز',
      home: 'الرئيسية', attempts: 'المحاولات', quizzes: 'الكويزات', grading: 'التصحيح', more: 'المزيد',
      reports: 'التقارير', manageQuizzes: 'إدارة الكويزات', settings: 'الإعدادات', closedQuiz: 'مقفول', back: 'رجوع' },
    en: { appName: 'Quiz Platform', appSub: 'Supervisor Panel', greet: 'Welcome, Eng. Ahmed Hossam', greetSub: 'Main dashboard',
      total: 'Total attempts', submitted: 'Submitted', inProgress: 'In progress', needsReview: 'Needs review',
      active: 'Active', students: 'students', questions: 'questions', minutes: 'minutes', completion: 'Completion', viewDetails: 'View details',
      live: 'Live attempts', quick: 'Quick actions', noAttempts: 'No attempts yet', noAttemptsSub: 'Student attempts appear here the moment they join.',
      noQuiz: 'No active quiz', noQuizSub: 'No quiz has started yet. Start one to see attempts here.', startQuiz: 'Start a quiz', quizSettings: 'Quiz settings',
      home: 'Home', attempts: 'Attempts', quizzes: 'Quizzes', grading: 'Grading', more: 'More',
      reports: 'Reports', manageQuizzes: 'Manage quizzes', settings: 'Settings', closedQuiz: 'Closed', back: 'Back' }
  };
  function L_(k) { return (L[LANG] && L[LANG][k]) || k; }
  function mountBack() {
    var q = $('paneQuiz');
    if (!q || q.querySelector('.backrow')) { return; }
    var row = document.createElement('div');
    row.className = 'backrow';
    row.innerHTML = '<button class="btn ghost back" id="backQuiz" type="button"><span class="bk">\u2039</span> ' + esc(L_('back')) + '</button>';
    q.insertBefore(row, q.firstChild);
    var b = row.querySelector('#backQuiz');
    if (b) { b.onclick = function () { setTab(window.__panePrev === 'quiz' ? 'live' : (window.__panePrev || 'live')); }; }
  }

  function statCard(n, k, tone, ic) {
    return '<div class="sc"><div class="ic i-' + tone + '">' + ICO[ic] + '</div><div><b>' + n + '</b><span>' + esc(L_(k)) + '</span></div></div>';
  }
  function renderStats(rows) {
    var own = (rows || []).filter(function (r) { return !r.carry && r.status !== 'blocked' && r.status !== 'allowed'; });
    var sub = own.filter(function (r) { return r.status === 'submitted'; }).length;
    var act = own.filter(function (r) { return r.status === 'active'; }).length;
    var rev = own.filter(function (r) { return Number(r.essayN || 0) > (Number(r.essayMarked) || 0); }).length;
    var box = $('dashStats');
    if (!box) { return; }
    box.innerHTML = statCard(own.length, 'total', 'blue', 'chart') + statCard(sub, 'submitted', 'teal', 'check') +
      statCard(act, 'inProgress', 'orange', 'clock') + statCard(rev, 'needsReview', 'purple', 'alert');
    renderQuizCard(own, sub);
  }
  function loadQuizFromRegistry() {
    api('quizList').then(function (j) {
      var list = (j && j.ok && j.list) ? j.list : null;
      if (!list || !list.length) { return; }
      var last = list[list.length - 1];
      window.__quizClosed = (last.closed === true) || (last.live !== true);
      window.__qtitle = String(last.title || '');
      if (window.__qtitle) { renderStats(window.__rows || []); }
      return api('meta', { quiz: last.id }).then(function (m) {
        if (!m || !m.ok) { return; }
        window.__meta = m;
        if (m.title) { window.__qtitle = String(m.title); }
        renderStats(window.__rows || []);
      });
    }).catch(function () {});
  }
  function renderQuizCard(own, sub) {
    var box = $('dashQuiz');
    if (!box) { return; }
    var m = window.__meta || {};
    var title = String(window.__qtitle || m.title || '');
    if (!title) {
      if (!window.__quizFallbackDone) { window.__quizFallbackDone = 1; loadQuizFromRegistry(); }
      box.innerHTML = '<div class="noquiz"><div class="eic">' + ICO.empty + '</div><b>' + esc(L_('noQuiz')) + '</b><span>' + esc(L_('noQuizSub')) + '</span>' +
        '<button class="btn1" id="nqStart" type="button">' + esc(L_('startQuiz')) + '</button>' +
        '<button class="ghost" id="nqSet" type="button">' + esc(L_('quizSettings')) + '</button></div>';
      if ($('nqStart')) { $('nqStart').onclick = function () { setTab('quiz'); }; }
      if ($('nqSet')) { $('nqSet').onclick = function () { setTab('quiz'); }; }
      return;
    }
    var pct = own.length ? Math.round(sub * 100 / own.length) : 0;
    var chips = '<span class="chip">' + ICO.users + esc(String(own.length)) + ' ' + esc(L_('students')) + '</span>' +
      (m.count ? '<span class="chip">' + ICO.rows + esc(String(m.count)) + ' ' + esc(L_('questions')) + '</span>' : '') +
      (m.minutes ? '<span class="chip">' + ICO.timer + esc(String(m.minutes)) + ' ' + esc(L_('minutes')) + '</span>' : '');
    box.innerHTML = '<div class="quiz"><div class="qh"><div><div class="n" dir="auto">' + esc(title) + '</div>' +
      '<div class="latin" dir="auto">' + esc(m.sub || '') + '</div></div>' +
      '<div class="badge' + (window.__quizClosed ? ' isclosed' : '') + '"><i></i>' + esc(window.__quizClosed ? L_('closedQuiz') : L_('active')) + '</div></div>' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="pb"><div class="l"><span>' + esc(L_('completion')) + '</span><b>' + pct + '%</b></div>' +
      '<div class="track"><i style="width:' + pct + '%"></i></div></div>' +
      '<button class="btn1" id="viewDetBtn" type="button">' + esc(L_('viewDetails')) + ICO.chev + '</button></div>';
    if ($('viewDetBtn')) { $('viewDetBtn').onclick = function () { setTab('quiz'); }; }
  }
  function renderNav(which) {
    var nb = document.getElementById('nav');
    if (!nb) { return; }
    var items = [['home', 'home', 'home'], ['attempts', 'attempts', 'list'], ['quizzes', 'quizzes', 'quiz'], ['grading', 'grading', 'pen'], ['more', 'more', 'dots']];
    nb.innerHTML = items.map(function (it) {
      return '<button class="ni' + (it[0] === which ? ' on' : '') + '" data-nav="' + it[0] + '" type="button"><div class="ic">' + ICO[it[2]] + '</div><span>' + esc(L_(it[1])) + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(nb.querySelectorAll('[data-nav]'), function (b) {
      b.onclick = function () { navTo(b.getAttribute('data-nav')); };
    });
  }
  function navTo(k) {
    if (k === 'quizzes') { setTab('quiz'); return; }
    setTab('live');
    if (k === 'attempts') { var l = $('list'); if (l && l.scrollIntoView) { try { l.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} } }
    else if (k === 'grading') { openSheet('grade'); }
    else if (k === 'more') { openSheet('more'); }
  }
  function renderQuick() {
    var box = $('qa');
    if (!box) { return; }
    var q = [['reports', 'reports', 'chart', 'blue'], ['manageQuizzes', 'quizzes', 'quiz', 'purple'], ['grading', 'grading', 'pen', 'orange'], ['attempts', 'attempts', 'list', 'teal'], ['settings', 'more', 'sliders', 'blue']];
    box.innerHTML = q.map(function (it) {
      return '<button class="qt" data-q="' + it[1] + '" type="button"><div class="ic i-' + it[3] + '">' + ICO[it[2]] + '</div><span>' + esc(L_(it[0])) + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-q]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-q');
        if (k === 'reports') { if ($('expBtn')) { $('expBtn').click(); } return; }
        navTo(k);
      };
    });
  }
  function openSheet(kind) {
    var sh = $('sheet'), sc = $('scrim');
    if (!sh || !sc) { return; }
    var h = '';
    if (kind === 'more') {
      h = '<h3>' + esc(L_('more')) + '</h3>' +
        '<div class="row"><span class="k">أدوات الكويز</span><button class="btn sm" id="shTools" type="button">افتح</button></div>' +
        '<div class="row"><span class="k">نسخة احتياطية دلوقتي</span><button class="btn sm" id="shBk" type="button">خد نسخة</button></div>' +
        '<div class="row"><span class="k">النسخ اليومي والإشعارات</span><button class="btn sm" id="shSetup" type="button">شغّل</button></div>' +
        '<div class="row"><span class="k">صورة الحساب</span><span style="display:flex;gap:8px"><button class="btn sm" id="shAvaPick" type="button">اختار صورة</button><button class="btn sm" id="shAvaClr" type="button">امسح</button></span></div>' +
        '<div class="row"><span class="k">تسجيل الخروج</span><button class="btn sm red" id="shOut" type="button">خروج</button></div>';
    } else {
      var rows = (window.__rows || []).filter(function (r) { return Number(r.essayN || 0) > (Number(r.essayMarked) || 0); });
      h = '<h3>' + esc(L_('grading')) + '</h3>';
      if (!rows.length) { h += '<div class="meta">مفيش إجابات مقالية مستنية تصحيح.</div>'; }
      else {
        h += rows.map(function (r) {
          return '<div class="row"><span class="k">' + esc(String(r.name || '')) + '</span><button class="btn sm" data-gr="' + esc(r.attempt) + '" type="button">صحّح</button></div>';
        }).join('');
      }
    }
    sh.innerHTML = '<div class="shback"><button class="btn sm ghost" id="shBack" type="button"><span class="bk">\u2039</span> ' + esc(L_('back')) + '</button></div>' + h;
    sh.style.display = 'block'; sc.style.display = 'block';
    sc.onclick = closeSheet;
    if ($('shBack')) { $('shBack').onclick = function () { closeSheet(); }; }
    if ($('shTools')) { $('shTools').onclick = function () { closeSheet(); setTab('quiz'); setTimeout(function () { var t = document.querySelector('#paneQuiz .card:last-of-type'); if (t && t.scrollIntoView) { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} } }, 120); }; }
    if ($('shBk')) { $('shBk').onclick = function () { closeSheet(); if ($('bkBtn')) { $('bkBtn').click(); } }; }
    if ($('shSetup')) { $('shSetup').onclick = function () { closeSheet(); if ($('setupBtn')) { $('setupBtn').click(); } }; }
    if ($('shOut')) { $('shOut').onclick = function () { closeSheet(); doLogout(); }; }
    Array.prototype.forEach.call(sh.querySelectorAll('[data-gr]'), function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-gr');
        closeSheet(); setTab('live');
        setTimeout(function () {
          detOpen = a;
          var row = document.querySelector(".arow[data-a='" + a + "']");
          if (row && row.scrollIntoView) { try { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
          restoreDet();
        }, 80);
      };
    });
  }
  function closeSheet() { var sh = $('sheet'), sc = $('scrim'); if (sh) { sh.style.display = 'none'; } if (sc) { sc.style.display = 'none'; } }

  function applyLang(l) {
    LANG = (l === 'en') ? 'en' : 'ar';
    document.documentElement.lang = LANG;
    document.documentElement.dir = (LANG === 'ar') ? 'rtl' : 'ltr';
    if ($('appName')) { $('appName').textContent = L_(LANG === 'ar' ? 'appName' : 'appName'); }
    if ($('appSub')) { $('appSub').textContent = L_('appSub'); }
    if ($('greet')) { $('greet').textContent = L_('greet'); }
    if ($('greetSub')) { $('greetSub').textContent = L_('greetSub'); }
    var secs = document.querySelectorAll('#dash .sec h3');
    if (secs[0]) { secs[0].textContent = L_('live'); }
    if (secs[1]) { secs[1].textContent = L_('quick'); }
    Array.prototype.forEach.call(document.querySelectorAll('.lng span'), function (s) { s.classList.toggle('on', s.getAttribute('data-lang') === LANG); });
    renderStats(window.__rows || []);
    renderQuick();
    renderNav(window.__pane || 'home');
    try { localStorage.setItem('qz_panel_lang', LANG); } catch (e) {}
  }
  Array.prototype.forEach.call(document.querySelectorAll('.lng'), function (box) {
    var fire = function (ev) {
      var s = (ev.target && ev.target.closest) ? ev.target.closest('span[data-lang]') : null;
      var l = s ? s.getAttribute('data-lang') : (LANG === 'ar' ? 'en' : 'ar');
      applyLang(l);
    };
    box.addEventListener('click', fire);
    box.addEventListener('touchend', function (ev) { ev.preventDefault(); fire(ev); }, { passive: false });
  });
  if ($('acctBtn')) { $('acctBtn').onclick = function () { openSheet('more'); }; }

  /* ---------- account photo (device-local, persists across reloads) ---------- */
  function applyAvatar() {
    var b = $('acctBtn'); if (!b) { return; }
    var v = '';
    try { v = localStorage.getItem('qz_avatar') || ''; } catch (e) { v = ''; }
    if (v) {
      b.style.backgroundImage = 'url("' + v + '")';
      b.style.backgroundSize = 'cover';
      b.style.backgroundPosition = 'center';
      b.classList.add('hasphoto');
    } else {
      b.style.backgroundImage = '';
      b.classList.remove('hasphoto');
    }
  }
  function pickAvatar() {
    var inp = document.getElementById('qzAvaFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'qzAvaFile';
      inp.style.position = 'fixed'; inp.style.left = '-9999px';
      document.body.appendChild(inp);
      inp.onchange = function () {
        var f = (inp.files && inp.files[0]) || null;
        if (!f) { return; }
        var fr = new FileReader();
        fr.onload = function () {
          var img = new Image();
          img.onload = function () {
            try {
              var S = 200, cv = document.createElement('canvas');
              cv.width = S; cv.height = S;
              var cx = cv.getContext('2d');
              var side = Math.min(img.width, img.height);
              cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
              var url = cv.toDataURL('image/jpeg', 0.86);
              localStorage.setItem('qz_avatar', url);
              applyAvatar();
              try { closeSheet(); } catch (eC) {}
            } catch (eD) {}
            inp.value = '';
          };
          img.onerror = function () { inp.value = ''; };
          img.src = String(fr.result || '');
        };
        fr.readAsDataURL(f);
      };
    }
    inp.click();
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.id) { return; }
    if (t.id === 'shAvaPick') { ev.preventDefault(); pickAvatar(); }
    else if (t.id === 'shAvaClr') {
      ev.preventDefault();
      try { localStorage.removeItem('qz_avatar'); } catch (e) {}
      applyAvatar();
      try { closeSheet(); } catch (e2) {}
    }
  }, true);
  applyAvatar();
  if ($('menuBtn')) { $('menuBtn').onclick = function () { openSheet('more'); }; }

  /* ---------------- boot ---------------- */
  (function paintCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) { return; }
      var c = JSON.parse(raw);
      if (!c || !c.rows || !c.rows.length) { return; }
      render({ rows: c.rows, closed: c.closed, now: c.now, quizTitle: c.quizTitle || '' }, true);
      $('lastup').textContent = '';
    } catch (e) {}
  })();
  renderQuick();
  renderNav('home');
  try { mountBack(); } catch (eBk) {}
  try { applyLang(localStorage.getItem('qz_panel_lang') || 'ar'); } catch (eL) {}
  if (SESS) { load(); loadBooks(); nextPoll(1000); }
})();

/* ---- name search (client side, never touches the refresh) ---- */
(function () {
  var inp = document.getElementById('qSearch');
  if (!inp) {
    inp = document.createElement('input');
    inp.type = 'search';
    inp.id = 'qSearch';
    inp.placeholder = 'ابحث باسم الطالب';
    inp.setAttribute('autocomplete', 'off');
    inp.style.cssText = 'padding:7px 10px;border-radius:9px;border:1px solid rgba(220,188,115,.35);background:rgba(255,255,255,.06);color:#f3ead3;font-family:inherit;font-size:13px;flex:1 1 160px;min-width:140px';
  }
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function tokens(q) {
    return norm(q).split(' ').filter(Boolean).map(function (t) { return t.replace(/^\u0627\u0644/, ''); });
  }
  function apply() {
    var list = document.getElementById('list');
    if (!list) { return; }
    var ts = tokens(inp.value);
    var cards = list.querySelectorAll('.arow');
    for (var i = 0; i < cards.length; i++) {
      var nm = cards[i].querySelector('.an b');
      var nn = norm(nm ? nm.textContent : '');
      var flat = nn.replace(/ /g, '');
      var ok = !ts.length;
      if (!ok) { ok = ts.every(function (t) { return nn.indexOf(t) >= 0 || flat.indexOf(t) >= 0; }); }
      cards[i].style.display = ok ? '' : 'none';
    }
  }
  inp.addEventListener('input', apply);
  var list0 = document.getElementById('list');
  if (list0) { try { new MutationObserver(apply).observe(list0, { childList: true }); } catch (e) {} }
  if (!inp.parentNode) {
    var tools = document.querySelector('#paneLive .tools');
    if (tools) { tools.insertBefore(inp, tools.firstChild); }
  }
})();

/* ---------------- site background picker (his pick, saved, whole site) ---------------- */
(function () {
  'use strict';
  var EXEC = (window.QZ_ADMIN_EXEC || window.QZ_EXEC || '').trim();
  if (!EXEC) { return; }
  function key() { try { return window.QZ_ADMIN_SESS || ''; } catch (e) { return ''; } }
  function did() { try { return localStorage.getItem('qz_dev') || ''; } catch (e) { return ''; } }
  function post(body) {
    body.admin = key();
    body.did = did();
    return fetch(EXEC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', cache: 'no-store' }).then(function (r) { return r.json(); });
  }
  function lum(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    var r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function applyBg(bg) {
    var st = document.getElementById('qzBgStyle');
    if (!st) { st = document.createElement('style'); st.id = 'qzBgStyle'; document.head.appendChild(st); }
    if (!bg || !bg.kind || !bg.value) { st.textContent = ''; return; }
    if (bg.kind === 'color') {
      var sc = lum(bg.value) > 0.55 ? 'rgba(8,20,34,.5)' : 'rgba(8,20,34,.10)';
      st.textContent = 'html,body{background-color:' + bg.value + '!important;background-image:linear-gradient(' + sc + ',' + sc + ')!important;background-attachment:fixed!important}';
    } else if (bg.kind === 'shape') {
      st.textContent = 'html,body{background-color:' + (bg.base || '#0d1f33') + '!important;background-image:linear-gradient(rgba(8,20,34,.25),rgba(8,20,34,.25)),url("' + bg.value + '")!important;background-size:auto,' + (bg.size || '240px') + '!important;background-attachment:fixed!important;background-repeat:repeat!important}';
    } else if (bg.kind === 'image') {
      st.textContent = 'html,body{background-color:#0d1f33!important;background-image:linear-gradient(rgba(8,20,34,.7),rgba(8,20,34,.7)),url("' + bg.value + '")!important;background-size:auto,cover!important;background-position:center!important;background-attachment:fixed!important;background-repeat:no-repeat!important}';
    }
  }
  window.qzApplyBg = applyBg;

  var COLORS = [
    ['#0d1f33', 'كحلي'], ['#101820', 'جرافيت'], ['#14302a', 'زمردي'], ['#241a33', 'بنفسجي'],
    ['#2a2118', 'بني داكن'], ['#0f2733', 'تركواز'], ['#1b1f3a', 'نيلي'], ['#3a1d24', 'نبيتي'],
    ['#2b1c2f', 'توتي']
  ];
  var SHAPES = [
    ['نقاط', "<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><circle cx='6' cy='6' r='2' fill='#dcbc73' fill-opacity='.30'/></svg>", '36px'],
    ['موجات', "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='56'><path d='M0 28 Q30 4 60 28 T120 28' fill='none' stroke='#dcbc73' stroke-opacity='.22' stroke-width='2'/></svg>", '120px'],
    ['شبكة', "<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46'><path d='M46 0H0V46' fill='none' stroke='#dcbc73' stroke-opacity='.13' stroke-width='1'/></svg>", '46px'],
    ['أرابيسك', "<svg xmlns='http://www.w3.org/2000/svg' width='84' height='84'><path d='M42 2 L82 42 L42 82 L2 42 Z' fill='none' stroke='#dcbc73' stroke-opacity='.17'/><circle cx='42' cy='42' r='11' fill='none' stroke='#dcbc73' stroke-opacity='.18'/></svg>", '84px'],
    ['دوائر', "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><circle cx='40' cy='46' r='33' fill='#dcbc73' fill-opacity='.07'/><circle cx='112' cy='104' r='45' fill='#6cc3b3' fill-opacity='.06'/></svg>", '160px'],
    ['خطوط', "<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'><path d='M0 26 L26 0' stroke='#dcbc73' stroke-opacity='.16' stroke-width='1.4'/></svg>", '26px'],
    ['سداسيات', "<svg xmlns='http://www.w3.org/2000/svg' width='60' height='52'><path d='M30 2 L56 16 L56 40 L30 54 L4 40 L4 16 Z' fill='none' stroke='#dcbc73' stroke-opacity='.15'/></svg>", '60px'],
    ['معينات', "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><path d='M20 6 L34 20 L20 34 L6 20 Z' fill='none' stroke='#dcbc73' stroke-opacity='.15'/><circle cx='20' cy='20' r='2' fill='#dcbc73' fill-opacity='.3'/></svg>", '40px'],
    ['أقواس', "<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><path d='M0 80 A80 80 0 0 1 80 0' fill='none' stroke='#dcbc73' stroke-opacity='.15'/><path d='M20 80 A60 60 0 0 1 80 20' fill='none' stroke='#6cc3b3' stroke-opacity='.12'/></svg>", '80px'],
    ['مثلثات', "<svg xmlns='http://www.w3.org/2000/svg' width='56' height='50'><path d='M28 6 L52 44 L4 44 Z' fill='none' stroke='#dcbc73' stroke-opacity='.15'/></svg>", '56px'],
    ['حلقات', "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><circle cx='60' cy='60' r='46' fill='none' stroke='#dcbc73' stroke-opacity='.12'/><circle cx='60' cy='60' r='30' fill='none' stroke='#dcbc73' stroke-opacity='.12'/><circle cx='60' cy='60' r='14' fill='none' stroke='#6cc3b3' stroke-opacity='.14'/></svg>", '120px'],
    ['تقاطعات', "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><path d='M16 0 V32 M0 16 H32' stroke='#dcbc73' stroke-opacity='.13'/></svg>", '32px']
  ];
  function svgUrl(s) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }

  var fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'qzBgBtn';
  fab.textContent = 'الخلفية';
  fab.style.cssText = 'padding:9px 15px;border-radius:10px;border:1px solid rgba(220,188,115,.55);background:rgba(220,188,115,.14);color:#e9d9ae;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;flex:0 0 auto;white-space:nowrap';
  var toolsRow = document.querySelector('#paneLive .tools') || document.querySelector('#paneLive .toolsbar');
  if (toolsRow) { toolsRow.appendChild(fab); }
  else { fab.style.cssText += ';position:fixed;inset-inline-start:14px;bottom:16px;z-index:9990'; document.body.appendChild(fab); }

  var sheet = null;
  function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function save(bg) {
    applyBg(bg);
    post({ action: 'bgSet', bg: bg }).then(function (j) {
      if (!j || !j.ok) { alert('مش قادر أحفظ الخلفية — جرّب تاني.'); }
    }).catch(function () { alert('مشكلة في الاتصال.'); });
  }
  function tabBtn(t, on) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = t;
    b.style.cssText = 'flex:1;padding:10px;border-radius:11px;border:1px solid ' + (on ? 'rgba(220,188,115,.9)' : 'rgba(255,255,255,.16)') + ';background:' + (on ? 'rgba(220,188,115,.92)' : 'transparent') + ';color:' + (on ? '#14233b' : '#dfe7f1') + ';font-family:inherit;font-weight:800;font-size:13px;cursor:pointer';
    return b;
  }
  function openSheet() {
    closeSheet();
    sheet = document.createElement('div');
    sheet.style.cssText = 'position:fixed;inset:0;z-index:9995;background:rgba(5,14,26,.72);backdrop-filter:blur(5px);display:flex;align-items:flex-end;justify-content:center;padding:12px';
    var card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:520px;max-height:86vh;overflow:auto;background:#0f2237;border:1px solid rgba(220,188,115,.35);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 -10px 40px rgba(0,0,0,.5)';
    var hd = document.createElement('div');
    hd.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px';
    var ti = document.createElement('div');
    ti.textContent = 'خلفية الموقع';
    ti.style.cssText = 'font-size:16px;font-weight:800;color:#f0e3c2';
    var x = document.createElement('button');
    x.type = 'button';
    x.textContent = 'اقفل';
    x.style.cssText = 'padding:7px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:transparent;color:#cfdaea;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer';
    x.onclick = closeSheet;
    hd.appendChild(ti); hd.appendChild(x);
    card.appendChild(hd);

    var tabs = document.createElement('div');
    tabs.style.cssText = 'display:flex;gap:8px';
    var body = document.createElement('div');
    body.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    var tbC = tabBtn('ألوان', true), tbS = tabBtn('أشكال', false), tbI = tabBtn('صورة', false);
    tabs.appendChild(tbC); tabs.appendChild(tbS); tabs.appendChild(tbI);
    card.appendChild(tabs); card.appendChild(body);

    function paint(which) {
      [tbC, tbS, tbI].forEach(function (b, i) { var on = (i === 0 && which === 'c') || (i === 1 && which === 's') || (i === 2 && which === 'i'); b.style.background = on ? 'rgba(220,188,115,.92)' : 'transparent'; b.style.color = on ? '#14233b' : '#dfe7f1'; b.style.borderColor = on ? 'rgba(220,188,115,.9)' : 'rgba(255,255,255,.16)'; });
      body.innerHTML = '';
      if (which === 'c') {
        var g = document.createElement('div');
        g.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:9px';
        COLORS.forEach(function (c) {
          var sw = document.createElement('button');
          sw.type = 'button';
          sw.title = c[1];
          sw.style.cssText = 'height:52px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:' + c[0] + ';cursor:pointer';
          sw.onclick = function () { save({ kind: 'color', value: c[0], name: c[1] }); closeSheet(); };
          g.appendChild(sw);
        });
        body.appendChild(g);
      } else if (which === 's') {
        var g2 = document.createElement('div');
        g2.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px';
        SHAPES.forEach(function (s) {
          var t = document.createElement('button');
          t.type = 'button';
          t.title = s[0];
          t.style.cssText = 'height:78px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background-color:#0d1f33;background-image:url("' + svgUrl(s[1]) + '");background-size:' + s[2] + ';cursor:pointer;position:relative';
          var lb = document.createElement('span');
          lb.textContent = s[0];
          lb.style.cssText = 'position:absolute;inset-inline-start:6px;bottom:4px;font-size:11px;color:#e9d9ae;font-family:inherit;font-weight:700';
          t.appendChild(lb);
          t.onclick = function () { save({ kind: 'shape', value: svgUrl(s[1]), base: '#0d1f33', size: s[2], name: s[0] }); closeSheet(); };
          g2.appendChild(t);
        });
        body.appendChild(g2);
      } else {
        var note = document.createElement('div');
        note.textContent = 'اختار صورة من صورك — هتتصغّر تلقائي وتتحفظ على السيرفر وتظهر على الموقع كله.';
        note.style.cssText = 'font-size:12.5px;line-height:1.9;color:#b9c6d8';
        body.appendChild(note);
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.style.cssText = 'display:none';
        var pick = document.createElement('button');
        pick.type = 'button';
        pick.textContent = 'اختار صورة من جهازك';
        pick.style.cssText = 'padding:14px;border-radius:12px;border:1px dashed rgba(220,188,115,.7);background:rgba(220,188,115,.12);color:#f0e3c2;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer';
        pick.onclick = function () { inp.click(); };
        var msg = document.createElement('div');
        msg.style.cssText = 'font-size:12.5px;color:#e9d9ae;min-height:18px';
        inp.onchange = function () {
          var f = inp.files && inp.files[0];
          if (!f) { return; }
          msg.textContent = 'بجهّز الصورة…';
          var fr = new FileReader();
          fr.onload = function () {
            var img = new Image();
            img.onload = function () {
              var mx = 1200, w = img.width, h = img.height;
              if (w > mx || h > mx) { var k = Math.min(mx / w, mx / h); w = Math.round(w * k); h = Math.round(h * k); }
              var cv = document.createElement('canvas');
              cv.width = w; cv.height = h;
              cv.getContext('2d').drawImage(img, 0, 0, w, h);
              var data = cv.toDataURL('image/jpeg', 0.72).split(',')[1];
              msg.textContent = 'برفع الصورة…';
              post({ action: 'bgUpload', mime: 'image/jpeg', name: 'site-bg.jpg', data: data }).then(function (j) {
                if (!j || !j.ok || !j.url) { msg.textContent = 'مش قادر أرفع الصورة — جرّب صورة تانية.'; return; }
                save({ kind: 'image', value: j.url, name: 'صورة' });
                msg.textContent = 'اتحفظت.';
                setTimeout(closeSheet, 600);
              }).catch(function () { msg.textContent = 'مشكلة في الاتصال.'; });
            };
            img.onerror = function () { msg.textContent = 'الصورة دي مش مقروءة — جرّب غيرها.'; };
            img.src = fr.result;
          };
          fr.readAsDataURL(f);
        };
        body.appendChild(pick); body.appendChild(inp); body.appendChild(msg);
      }
    }
    tbC.onclick = function () { paint('c'); };
    tbS.onclick = function () { paint('s'); };
    tbI.onclick = function () { paint('i'); };
    paint('c');

    var ft = document.createElement('button');
    ft.type = 'button';
    ft.textContent = 'رجّع الخلفية الأصلية';
    ft.style.cssText = 'padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#cfdaea;font-family:inherit;font-size:13px;font-weight:700;cursor:pointer';
    ft.onclick = function () { save(null); closeSheet(); };
    card.appendChild(ft);

    sheet.appendChild(card);
    sheet.onclick = function (ev) { if (ev.target === sheet) { closeSheet(); } };
    document.body.appendChild(sheet);
  }
  fab.onclick = openSheet;

  fetch(EXEC + '?bg=1', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok) { return; }
    applyBg(j.bg);
    try { localStorage.setItem('qz_bg', JSON.stringify(j.bg || null)); } catch (e) {}
  }).catch(function () {});
})();
