/* لوحة الكويز — direction B build. One file, no build step.
   Session + API layer kept as shipped; the whole view layer is rebuilt. */
(function () {
  'use strict';

  var EXEC = (window.QZ_ADMIN_EXEC || window.QZ_EXEC || '').trim();
  var CACHE_KEY = 'qz_board_cache', SESS_STORE = 'qz_admin_s', QK = 'qz_quiz', TK = 'qz_theme', QZ_CACHE = 'qz_admin_quizzes';
  var CLIENT_ID = '705708326525-1sadmhpn4h0kude78a5g0tg8qgsqpnt2.apps.googleusercontent.com';
  var SESS = '', SESS_EXP = 0, DEV = '', PAINTED = false;
  var $ = function (id) { return document.getElementById(id); };
  /* a list may only say "nothing here" after a load has actually come back empty.
     before that it keeps its skeleton, so the page never paints one answer and then swaps it. */
  var LOADED = { quizzes: false, rows: false };

  /* one confirm dialog for the whole panel. Resolves true only when he presses the action. */
  function qzConfirm(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var w = $('cfWrap'), sc = $('cfScrim'), t = $('cfTitle'), b = $('cfBody'), yes = $('cfYes'), no = $('cfNo');
      if (!w || !yes || !no) { resolve(window.confirm((o.title || '') + (o.body ? ('\n' + o.body) : ''))); return; }
      t.textContent = o.title || '';
      b.textContent = o.body || '';
      b.hidden = !o.body;
      no.textContent = o.cancel || 'رجوع';
      yes.textContent = o.ok || 'تمام';
      yes.className = 'btn' + (o.danger ? ' danger' : '');
      w.hidden = false;
      function done(v) {
        w.hidden = true;
        yes.onclick = no.onclick = sc.onclick = null;
        document.removeEventListener('keydown', onKey);
        resolve(v);
      }
      function onKey(e) { if (e.key === 'Escape' || e.key === 'Esc') { done(false); } }
      yes.onclick = function () { done(true); };
      no.onclick = function () { done(false); };
      sc.onclick = function () { done(false); };
      document.addEventListener('keydown', onKey);
      setTimeout(function () { try { no.focus({ preventScroll: true }); } catch (e) { } }, 30);
    });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function ls(k, v) { try { if (v === undefined) { return localStorage.getItem(k) || ''; } localStorage.setItem(k, v); } catch (e) { } return ''; }
  function lsd(k) { try { localStorage.removeItem(k); } catch (e) { } }

  /* ---------- session (90 days on his own device) ---------- */
  function sessSave(s, exp) {
    SESS = String(s || ''); SESS_EXP = Number(exp) || 0;
    try {
      if (SESS) { localStorage.setItem(SESS_STORE, JSON.stringify({ s: SESS, exp: SESS_EXP })); }
      else { localStorage.removeItem(SESS_STORE); }
    } catch (e) { }
    try { window.QZ_ADMIN_SESS = SESS; } catch (e2) { }
  }
  (function sessRead() {
    try {
      var o = JSON.parse(localStorage.getItem(SESS_STORE) || 'null');
      if (o && o.s && Number(o.exp || 0) > Math.floor(Date.now() / 1000)) { sessSave(o.s, o.exp); }
    } catch (e) { }
  })();

  /* the stored session, read from this device only: the rows and their grades may not paint without it */
  function hasStoredSession() {
    try {
      var o = JSON.parse(localStorage.getItem(SESS_STORE) || 'null');
      return !!(o && o.s && Number(o.exp || 0) > Math.floor(Date.now() / 1000));
    } catch (e) { return false; }
  }
  function clearRowCache() { try { localStorage.removeItem(CACHE_KEY); } catch (e) { } }
  function ckGet(n) { try { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
  function ckSet(n, v) { try { document.cookie = n + '=' + encodeURIComponent(v) + ';path=/;max-age=63072000;SameSite=Lax'; } catch (e) { } }
  try {
    DEV = localStorage.getItem('qz_dev') || ckGet('qz_dev') || '';
    if (!DEV) { DEV = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
    localStorage.setItem('qz_dev', DEV); ckSet('qz_dev', DEV);
  } catch (e) { }

  /* ---------- screens ---------- */
  function show(id, on) { var el = $(id); if (el) { el.hidden = !on; } }
  function paintApp() {
    if (PAINTED) { return; }
    PAINTED = true;
    show('boot', false); show('sgn', false); show('app', true);
    setTimeout(dockInd, 0);
  }
  function showSignIn(msg) {
    sessSave('', 0);
    clearRowCache();
    PAINTED = false;
    show('boot', false); show('app', false); show('sgn', true);
    var m = $('sgnMsg'); if (m) { m.textContent = msg || ''; }
    var g = $('gbtn');
    if (g && g.getAttribute('data-ready') === '1') { return; }
    loadGis();
  }
  function showDenied(msg) {
    show('boot', false); show('app', false); show('sgn', false);
    var dn = $('denied'); if (!dn) { return; }
    dn.hidden = false;
    dn.innerHTML = '<div style="font-size:17px;font-weight:600;margin-bottom:10px">اللوحة مش فاتحة</div>' +
      '<div style="font-size:13px;color:var(--tx2);line-height:1.9">' + esc(msg || 'حاول تاني بعد شوية.') + '</div>';
  }

  /* ---------- google sign in ---------- */
  function loadGis() {
    var g = $('gbtn'); if (!g) { return; }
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
        callback: function (r) { doLogin(r && r.credential); },
        auto_select: true,
        cancel_on_tap_outside: true
      });
      g.innerHTML = '';
      google.accounts.id.renderButton(g, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'ar', width: 260 });
      g.setAttribute('data-ready', '1');
      if (ls(SESS_STORE) && !SESS) { try { google.accounts.id.prompt(); } catch (e) { } }
    } catch (e) { }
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
        var why = (j && j.error) === 'not_owner' ? 'الحساب ده مش حساب م. أحمد.' : ((j && j.error) === 'device' ? 'الجهاز ده مش مسموح — ادخل من تليفونك.' : 'الدخول مرفوض.');
        if (m) { m.textContent = why; }
        return;
      }
      sessSave(j.sess, j.exp);
      if (m) { m.textContent = ''; }
      paintApp();
      startAll();
    }).catch(function () { if (m) { m.textContent = 'مشكلة في الاتصال بالسيرفر.'; } });
  }
  function doLogout() {
    var s = SESS;
    sessSave('', 0);
    clearRowCache();
    try { if (window.google && google.accounts && google.accounts.id) { google.accounts.id.disableAutoSelect(); } } catch (e) { }
    try { fetch(EXEC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', cache: 'no-store', body: JSON.stringify({ action: 'adminLogout', admin: s, did: DEV }) }); } catch (e2) { }
    var g = $('gbtn'); if (g) { g.setAttribute('data-ready', '0'); }
    showSignIn('');
  }

  /* ---------- api ---------- */
  /* الخادم صار يرسل السبب الحقيقي مع الفشل: نعرض السبب، ولا نعرض كودًا مجردًا */
  function why(r, fallback) {
    if (!r) { return fallback || 'مفيش رد من الخادم'; }
    var d = r.detail || r.details || r.why || r.message || '';
    if (d && typeof d === 'object' && d.message) { d = d.message; }
    if (Array.isArray(d)) { d = d.join('، '); }
    d = String(d || '').trim();
    if (d) { return d; }
    var e = String(r.error || '').trim();
    if (e && e !== 'server') { return e; }
    return fallback || 'الخادم رفض الطلب من غير تفصيل';
  }
  function api(action, payload) {
    var body = Object.assign({ action: action, admin: SESS }, payload || {});
    body.did = DEV;
    return fetch(EXEC, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), redirect: 'follow', cache: 'no-store'
    }).then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.json(); })
      .then(function (j) {
        if (j && j.error === 'device') {
          showSignIn('الجهاز ده مش مربوط باللوحة — ادخل بحساب م. أحمد من هنا، والجهاز هيتربط بيه.');
        }
        return j;
      });
  }
  function t(ts) {
    if (!ts) { return '—'; }
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(ts * 1000)); }
    catch (e) { return '—'; }
  }
  function hm(ts) {
    if (!ts) { return '—'; }
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit' }).format(new Date(ts * 1000)); }
    catch (e) { return '—'; }
  }

  /* ---------- state ---------- */
  var QUIZ = ls(QK), QUIZZES = [], META = {}, ROWS = [], OPEN_DET = '', DET = {};
  var V = 0, SEQ = 0, INFLIGHT = 0, SEEN = null, BAD = 0;

  /* per-attempt card state that has to survive every repaint of the board */
  var SA = {};
  function sa(a) {
    var k = String(a);
    if (!SA[k]) { SA[k] = { armed: '', busy: '', note: '', bad: 0, wrongs: 0, armT: 0, noteT: 0 }; }
    return SA[k];
  }

  /* ---------- nav ---------- */
  function setNav(name) {
    Array.prototype.forEach.call(document.querySelectorAll('#dock button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-nav') === name);
    });
    ['home', 'quiz', 'students', 'settings'].forEach(function (k) {
      var p = $('pane' + k.charAt(0).toUpperCase() + k.slice(1));
      if (p) { p.classList.toggle('on', k === name); }
    });
    if (name === 'students') { renderStudents(); }
    if (name === 'quiz') { renderQuizCards(); }
    window.scrollTo(0, 0);
    dockInd();
  }
  /* the glass highlight in the dock slides to whichever item is on */
  function dockInd() {
    var d = $('dock'), ind = $('dockInd');
    if (!d || !ind) { return; }
    var b = d.querySelector('button.on');
    if (!b) { return; }
    var dr = d.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (!br.width) { return; }
    var w = Math.round(br.width * 0.95);          /* the pill is 0.95 of the item slot, so it never touches the bar's edge */
    /* vertically it wraps the icon and the label themselves, so it can never clip the text */
    var ic = b.querySelector('svg'), lb = b.querySelector('span');
    var top = br.top, bot = br.bottom;
    if (ic && lb) {
      var ir = ic.getBoundingClientRect(), lr = lb.getBoundingClientRect();
      top = Math.min(ir.top, lr.top);
      bot = Math.max(ir.bottom, lr.bottom);
    }
    /* icon-only bar: the pill is a soft slab behind the icon, 0.63 of the row tall and
       a little narrower than the item slot, centred on it. Measured from the reference. */
    var h = Math.round(br.height * 0.63);
    ind.style.width = w + 'px';
    ind.style.height = h + 'px';
    ind.style.top = Math.round(br.top - dr.top + (br.height - h) / 2) + 'px';
    ind.style.transform = 'translateX(' + Math.round(br.left - dr.left + (br.width - w) / 2) + 'px)';
    ind.style.opacity = '1';
  }
  Array.prototype.forEach.call(document.querySelectorAll('#dock button'), function (b) {
    var lb = b.querySelector('span');
    if (lb) { var nm = String(lb.textContent || '').trim(); if (nm) { b.setAttribute('aria-label', nm); b.setAttribute('title', nm); } }
    b.onclick = function () { setNav(b.getAttribute('data-nav')); };
  });
  window.addEventListener('resize', function () { dockInd(); });
  window.addEventListener('orientationchange', function () { setTimeout(dockInd, 120); });

  /* ---------- rows: live board ---------- */
  var LBL = { active: ['يحل الآن', 'brand'], submitted: ['سلّم', 'ok'], locked: ['اتقفل', 'warn'], expired: ['انتهى الوقت', 'warn'], blocked: ['محظور', 'danger'], allowed: ['مسموح', 'brand'], stopped: ['موقوف', 'danger'] };
  function stateOf(r) {
    if (r.status === 'submitted') { return 'submitted'; }
    if (r.status === 'active') { return 'active'; }
    return 'left';
  }
  var OL = ['أ', 'ب', 'ج', 'د', 'هـ'];
  /* the denominator comes from the attempt itself, never from a quiz-level setting:
     the answers array when the row carries one, else the row's own total, else perAttempt */
  function progAll(r) {
    var arr = (r.prog && r.prog.all) || r.answers;
    if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch (eA0) { arr = null; } }
    return (arr && arr.length) ? arr : null;
  }
  function progLen(r) {
    var arr = progAll(r);
    if (arr) { return arr.length; }
    var t = Number(r.total);
    if (t > 0) { return t; }
    return Number(r.perAttempt) || 15;
  }
  function progAn(r) {
    if (!r.prog) { return null; }
    if (typeof r.prog.answered === 'number') { return r.prog.answered; }
    var arr = progAll(r);
    if (!arr) { return null; }
    var n = 0;
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i];
      if (typeof a === 'number' ? a >= 0 : String(a == null ? '' : a).trim() !== '') { n++; }
    }
    return n;
  }
  function progTxt(r) {
    if (r.status === 'locked' || r.status === 'stopped') {
      if (!r.prog || !r.prog.cur) { return 'اتقفل قبل ما نسجّل التقدّم'; }
      var l = 'وقف عند سؤال ' + r.prog.cur + ' من ' + progLen(r);
      if (Number(r.prog.sel) >= 0) { l += ' · اختار ' + (OL[r.prog.sel] || ''); }
      var la = progAn(r);
      if (typeof la === 'number') { l += ' · جاوب ' + la; }
      return l;
    }
    if (r.status !== 'active') { return '—'; }
    if (!r.prog || !r.prog.cur) { return 'لسه بادئ'; }
    var s = 'سؤال ' + r.prog.cur + ' من ' + progLen(r);
    s += (Number(r.prog.sel) >= 0 ? (' · اختار ' + (OL[r.prog.sel] || '')) : ' · لسه مختارش');
    var an = progAn(r);
    if (typeof an === 'number') { s += ' · جاوب ' + an; }
    return s;
  }
  function initials(n) { var s = String(n || '').trim(); return s ? s.charAt(0) : '؟'; }

  function rowHtml(r) {
    var st = stateOf(r);
    var lb = LBL[r.status] || (st === 'submitted' ? LBL.submitted : (st === 'active' ? LBL.active : ['خرج', 'warn']));
    var score = st === 'submitted' ? ('<div class="end"><b>' + esc(r.score) + '<small>/' + esc(r.total) + '</small></b><span>' + hm(r.at || r.end) + '</span></div>') : '';
    var bar = '';
    if (st === 'active' && r.prog && r.prog.cur) {
      var pc = Math.max(0, Math.min(100, Math.round((Number(r.prog.cur) / progLen(r)) * 100)));
      bar = '<div class="prog"><i style="width:' + pc + '%"></i></div>';
    } else if (st === 'submitted') {
      bar = '<div class="prog ok"><i style="width:100%"></i></div>';
    }
    var extra = '';
    if (r.carry) { extra += '<span class="chip warn">من الكويز السابق</span>'; }
    if (Number(r.essayN) > 0 && (Number(r.essayN) - (Number(r.essayMarked) || 0)) > 0) { extra += '<span class="chip brand">مقالي</span>'; }
    if (r.cheat) { extra += '<span class="chip danger">غش محتمل</span>'; }
    var dev = (st === 'submitted') ? '' : ('<div class="dev">' + (r.devId ? '<span dir="ltr">' + esc(r.devId) + '</span>' : '') + (r.dev ? '<span dir="ltr">' + esc(r.dev) + '</span>' : '') + (r.devIp ? '<span dir="ltr">' + esc(r.devIp) + '</span>' : '') + '</div>');
    return '<button class="lrow" data-a="' + esc(r.attempt) + '" data-act="det" type="button">' +
      '<div class="ava ' + (st === 'submitted' ? 'ok' : '') + '">' + esc(initials(r.name)) + '</div>' +
      '<div class="mid"><div class="nm"><b>' + esc(String(r.name || '').trim() || 'بدون اسم') + '</b>' +
      '<span class="chip ' + lb[1] + '">' + lb[0] + '</span>' + extra + '</div>' +
      '<div class="mt">' + esc(String(r.group || '—') + (progTxt(r) ? (' · ' + progTxt(r)) : '')) + '</div>' + dev + bar + '</div>' + score + '</button>';
  }

  function renderLive() {
    var rows = ROWS.filter(function (r) { return r.status !== 'blocked'; });
    var box = $('liveList'); if (!box) { return; }
    var lh = rows.length
      ? '<div class="list">' + rows.map(rowHtml).join('') + '</div>'
      : '<div class="empty"><div class="eic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M8 3.5h8"/><path d="M8.5 12h7"/></svg></div><b>لا توجد محاولات بعد</b><span>ستظهر هنا محاولات الطلاب لحظة دخولهم.</span></div>';
    var c = $('liveCount'); if (c) { c.textContent = String(rows.length); }
    if (box.getAttribute('data-sig') === lh) { return; }
    box.setAttribute('data-sig', lh);
    box.innerHTML = lh;
    searchApply();
  }

  /* the board must never count attempts from another quiz as if they were this one's.
     rows that carry a quiz id are filtered to the quiz on screen. older rows carry no quiz
     id at all; they stay under the oldest quiz so old submissions do not vanish, and the
     count says so on screen. if no row carries a quiz id we cannot attribute anything and
     the count says so instead of guessing. */
  function oldestQuizId() {
    var best = '', bestT = Infinity;
    for (var i = 0; i < QUIZZES.length; i++) {
      var t = Number(QUIZZES[i] && QUIZZES[i].from);
      if (t && t < bestT) { bestT = t; best = QUIZZES[i].id; }
    }
    if (!best && QUIZZES.length) { best = QUIZZES[0].id; }
    return best;
  }
  function rowsForQuiz() {
    var tagged = 0;
    for (var i = 0; i < ROWS.length; i++) {
      var rq = ROWS[i] && ROWS[i].quiz;
      if (rq != null && String(rq) !== '') { tagged++; }
    }
    if (!tagged) { return { rows: ROWS, scoped: false, legacy: 0 }; }
    var oldest = String(oldestQuizId()), here = String(QUIZ), out = [], leg = 0;
    for (var k = 0; k < ROWS.length; k++) {
      var r = ROWS[k] || {};
      var rid = (r.quiz == null) ? '' : String(r.quiz);
      if (rid) { if (rid === here) { out.push(r); } continue; }
      if (here === oldest) { out.push(r); leg++; }
    }
    return { rows: out, scoped: true, legacy: leg };
  }

  /* one definition of the rows the panel shows for the quiz on screen: every attempt
     except blocked ones. The students screen's الكل tab and the home card's numbers
     all read this, so the same thing can never show two different counts. */
  function panelRows() { return rowsForQuiz().rows.filter(function (r) { return r.status !== 'blocked'; }); }

  function renderHero() {
    var box = $('heroCard'); if (!box) { return; }
    var m = META[QUIZ] || {};
    var q = null;
    for (var i = 0; i < QUIZZES.length; i++) { if (QUIZZES[i].id === QUIZ) { q = QUIZZES[i]; } }
    var title = (m.title || (q && q.title) || '').trim();
    if (!title) {
      if (!LOADED.quizzes) { return; }   /* still loading: the skeleton stays, nothing else is painted */
      var h0 = '<div class="hero"><div class="top"><div><h2>مفيش كويز لسه</h2>' +
        '<div class="facts">ابدأ كويز جديد من هنا، والطلبة هيشوفوه على طول بعد النشر.</div></div></div>' +
        '<div class="cta"><button class="btn full" id="heroNew" type="button">انشر كويز جديد</button></div></div>';
      if (box.getAttribute('data-sig') !== h0) {
        box.setAttribute('data-sig', h0);
        box.innerHTML = h0;
        if ($('heroNew')) { $('heroNew').onclick = openCreate; }
      }
      return;
    }
    var RQ = rowsForQuiz();
    var own = panelRows();
    var sub = own.filter(function (r) { return r.status === 'submitted'; }).length;
    var closed = !isOpen(q);
    var pct = own.length ? Math.round(sub * 100 / own.length) : 0;
    var facts = [];
    if (m.count) { facts.push(m.count + ' سؤال لكل طالب'); }
    if (Number(m.minutes) > 0) { facts.push('مدة الكويز ' + Number(m.minutes) + ' دقيقة'); }
    else { facts.push('المدة مش متحددة — 10 دقايق افتراضي'); }
    if (m.chapter) { facts.push(m.chapter); }
    var h1 = '<div class="hero"><div class="top"><div style="flex:1;min-width:0">' +
      '<h2>' + esc(title) + '</h2>' +
      '<div class="facts">' + esc(m.sub || '') + (facts.length ? ((m.sub ? ' · ' : '') + esc(facts.join(' · '))) : '') + '</div></div>' +
      '<span class="chip ' + (closed ? 'warn' : 'ok') + '">' + (closed ? 'مقفول' : 'مفتوح') + '</span>' +
      (Number(m.minutes) > 0 ? '' : '<span class="chip warn">المدة مش متحددة</span>') + '</div>' +
      '<div class="row2"><div class="st"><b>' + (RQ.scoped ? (sub + ' من ' + own.length) : '—') + '</b><span>' + (RQ.scoped ? (RQ.legacy ? ('سلّموا من اللي بدأوا الكويز ده · منها ' + RQ.legacy + ' محاولة قديمة مش متسجلة بكويز') : 'سلّموا من إجمالي اللي بدأوا الكويز ده') : 'مش قادر أفصل محاولات الكويز ده') + '</span></div>' +
      '<div class="ring" style="--pct:' + pct + '"><i>' + pct + '%</i></div></div>' +
      '<div class="cta"><button class="btn full" id="heroEnter" type="button">اللي دخلوا الكويز · ' + (RQ.scoped ? own.length : 0) + '</button>' +
      '<button class="btn sec full" id="heroNew" type="button">انشر كويز جديد</button></div></div>';
    if (box.getAttribute('data-sig') === h1) { return; }
    box.setAttribute('data-sig', h1);
    box.innerHTML = h1;
    if ($('heroEnter')) { $('heroEnter').onclick = openEntrantsSheet; }
    if ($('heroNew')) { $('heroNew').onclick = openCreate; }
  }

  function renderTiles() {
    var box = $('tiles'); if (!box) { return; }
    var RQ = rowsForQuiz();
    var own = panelRows();
    var sub = own.filter(function (r) { return r.status === 'submitted'; });
    /* the average is about this quiz only, so a carried attempt from the previous
       quiz never pulls it */
    var graded = sub.filter(function (r) { return !r.carry; });
    var sum = 0, tot = 0;
    graded.forEach(function (r) { sum += Number(r.score) || 0; tot += Number(r.total) || 0; });
    var avg = graded.length ? (sum / graded.length) : 0;
    var per = tot && graded.length ? Math.round(tot / graded.length) : 15;
    var th = '<div class="tile"><span>الطلاب</span><b>' + (RQ.scoped ? own.length : '—') + '</b></div>' +
      '<div class="tile"><span>المحاولات</span><b>' + (RQ.scoped ? sub.length : '—') + '<i> سلّموا</i></b></div>' +
      '<div class="tile"><span>المتوسط</span><b>' + (RQ.scoped && graded.length ? (Math.round(avg * 10) / 10) : '—') + '<i>/' + per + '</i></b></div>';
    if (box.getAttribute('data-sig') === th) { return; }
    box.setAttribute('data-sig', th);
    box.innerHTML = th;
  }

  function renderStats() { renderHero(); renderTiles(); renderLive(); }

  function applyRows(d, fromCache) {
    LOADED.rows = true;
    var rows = (d.rows || []);
    ROWS = rows;
    var keepDet = null;
    if (OPEN_DET) {
      var kd = document.querySelector("div[data-det='" + OPEN_DET + "']");
      if (kd && kd.parentNode) { keepDet = kd; kd.parentNode.removeChild(kd); }
    }
    if (SHEET.open && SHEET.kind === 'entrants') { paintEntrants(); }
    if (SHEET.open || HOLD.on) { HOLD.dirty = 1; } else { renderStats(); }
    var lu = $('lastup'); if (lu) { lu.textContent = d.now ? ('آخر تحديث ' + t(d.now)) : ''; }
    if (!fromCache) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ rows: rows, now: d.now || Math.floor(Date.now() / 1000), quizId: QUIZ, quizTitle: d.quizTitle || '' })); } catch (e) { }
      if (d.quizTitle) { META[QUIZ] = Object.assign(META[QUIZ] || {}, { title: d.quizTitle }); }
      var fresh = newRows(rows);
      if (fresh.length) { beep(); banner(fresh); }
    }
    if (OPEN_DET) {
      var kcard = document.querySelector(".lrow[data-a='" + OPEN_DET + "']");
      if (keepDet && kcard && kcard.parentNode) { kcard.parentNode.insertBefore(keepDet, kcard.nextSibling); fillDet(OPEN_DET); }
      else if (keepDet) { OPEN_DET = ''; }
    }
  }
  function newRows(rows) {
    if (!SEEN) { SEEN = {}; rows.forEach(function (r) { SEEN[r.attempt] = 1; }); return []; }
    var out = [];
    rows.forEach(function (r) { if (!SEEN[r.attempt]) { SEEN[r.attempt] = 1; if (r.status !== 'blocked' && r.status !== 'allowed') { out.push(r); } } });
    return out;
  }
  var AC = null;
  function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') { AC.resume(); } } catch (e) { } }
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
    } catch (e) { }
  }
  function banner(list) {
    if (!list || !list.length) { return; }
    var el = $('newBanner');
    if (!el) { el = document.createElement('div'); el.id = 'newBanner'; document.body.appendChild(el); }
    var nm = list.map(function (r) { return r.name || ''; }).join(' · ');
    el.textContent = (list.length > 1 ? ('دخل ' + list.length + ' طلبة: ') : 'دخل طالب جديد: ') + nm;
    el.hidden = false;
    clearTimeout(window.__bn);
    window.__bn = setTimeout(function () { el.hidden = true; }, 9000);
  }

  /* ---------- tick ---------- */
  function tick(force) {
    if (!SESS) { return; }
    if (INFLIGHT) { if (Date.now() - INFLIGHT < 12000) { return; } INFLIGHT = 0; }
    var my = ++SEQ;
    INFLIGHT = Date.now();
    var payload = { v: V };
    if (QUIZ) { payload.quiz = QUIZ; }
    api('adminTick', payload).then(function (d) {
      if (my !== SEQ) { return; }
      INFLIGHT = 0;
      var net = $('net'); if (net) { net.hidden = true; }
      if (!d || !d.ok) {
        BAD++;
        if (BAD >= 2) { showSignIn('الجلسة انتهت — ادخل تاني بحساب جوجل.'); }
        return;
      }
      BAD = 0;
      if (d.v) { V = d.v; }
      if (d.same && !force) { var lu = $('lastup'); if (lu) { lu.textContent = d.now ? ('آخر تحديث ' + t(d.now)) : ''; } return; }
      applyRows(d, false);
    }).catch(function () {
      if (my !== SEQ) { return; }
      INFLIGHT = 0;
      var net = $('net'); if (net) { net.hidden = false; net.textContent = 'مشكلة في الاتصال — بحاول تاني تلقائيًا…'; }
    });
  }
  var pollT = null;
  function nextPoll(ms) {
    if (pollT) { clearTimeout(pollT); }
    pollT = setTimeout(function () {
      if (document.hidden) { nextPoll(2000); return; }
      tick(); nextPoll(1000);
    }, ms || 1000);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); nextPoll(1000); } });

  /* ---------- search ---------- */
  function norm(s) {
    return String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function searchApply() {
    var inp = $('qSearch'); if (!inp) { return; }
    var ts = norm(inp.value).split(' ').filter(Boolean);
    Array.prototype.forEach.call(document.querySelectorAll('#liveList .lrow'), function (row) {
      var nm = row.querySelector('.nm b');
      var nn = norm(nm ? nm.textContent : '');
      var flat = nn.replace(/ /g, '');
      var ok = !ts.length || ts.every(function (x) { return nn.indexOf(x) >= 0 || flat.indexOf(x) >= 0; });
      row.style.display = ok ? '' : 'none';
    });
  }
  if ($('qSearch')) { $('qSearch').addEventListener('input', searchApply); }

  /* ---------- row details + essay marking ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) { return; }
    var a = b.getAttribute('data-a');
    if (b.getAttribute('data-act') !== 'det') { return; }
    var card = b;
    var nx = card.nextElementSibling;
    if (OPEN_DET === a) { OPEN_DET = ''; if (nx && nx.classList.contains('detrow')) { nx.remove(); } return; }
    OPEN_DET = a;
    if (nx && nx.classList.contains('detrow')) { nx.remove(); }
    var box = document.createElement('div');
    box.className = 'detrow'; box.setAttribute('data-det', a);
    box.innerHTML = '<div class="meta">جارٍ التحميل…</div>';
    card.parentNode.insertBefore(box, card.nextSibling);
    if (DET[a]) { fillDet(a); return; }
    api('adminWrongs', { attempt: a }).then(function (d) { DET[a] = d; fillDet(a); }).catch(function () { DET[a] = { ok: false }; fillDet(a); });
  });

  function detSig(a, r0, d, S) {
    var it = (d && d.items) || [];
    var p = [a, r0.status, r0.name, r0.group, r0.score, r0.total, r0.started, r0.finished, r0.why, r0.resumeUntil, r0.note,
      progTxt(r0), r0.devId, r0.dev, r0.devIp, d.right, d.wrong, d.blank, d.total, d.score, d.essayN, d.essayMarked, it.length,
      S.armed, S.busy, S.wrongs, S.note, S.bad];
    for (var i = 0; i < it.length; i++) { p.push(it[i].n, it[i].t, it[i].pts); }
    return p.join('\u0001');
  }
  function saBtn(label, cls, act, a, extra) {
    var t2 = String(label == null ? '' : label).trim();
    if (!t2) { t2 = 'إجراء'; }
    return '<button class="btn sm' + (cls ? (' ' + cls) : '') + '" data-sa="' + act + '" data-a="' + esc(a) + '"' + (extra || '') +
      ' style="flex:1 1 0;min-width:0" type="button">' + esc(t2) + '</button>';
  }
  function saRow(inner) { return '<div class="acts" style="display:flex;gap:6px;margin-top:8px">' + inner + '</div>'; }
  function saHint(t2) { return '<div class="meta" style="margin-top:6px;font-size:11.5px;line-height:1.8">' + esc(t2) + '</div>'; }
  function toast(msg, bad) {
    var el = document.getElementById('saToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'saToast';
      el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:16px;z-index:9998;padding:11px 14px;border-radius:14px;' +
        'font-size:12.5px;line-height:1.7;box-shadow:0 12px 30px -18px rgba(0,0,0,.5);background:#101014;color:#fff;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = String(msg || '');
    el.style.background = bad ? '#8c1d18' : '#101014';
    el.hidden = false;
    clearTimeout(window.__saToastT);
    window.__saToastT = setTimeout(function () { el.hidden = true; }, 7000);
  }
  function saSay(a, msg, bad) {
    var S = sa(a);
    S.note = String(msg || ''); S.bad = bad ? 1 : 0;
    clearTimeout(S.noteT);
    if (S.note) {
      S.noteT = setTimeout(function () { var Q = sa(a); Q.note = ''; Q.bad = 0; fillDet(a); }, 9000);
    }
    fillDet(a);
  }
  var SA_ERR = {
    submitted: 'الطالب سلّم — مفيش استكمال. لو لازم يبدأ من الأول، استخدم حذف المحاولة.',
    active: 'الطالب بيحل دلوقتي — استكمال مش متاح.',
    not_found: 'المحاولة مش موجودة — حدّث الصفحة.',
    'مش محاولة موقوفة': 'اسمح بمحاولة بيشتغل على المحاولة الموقوفة بس.',
    device: 'الجهاز مش مربوط باللوحة — ادخل من تليفونك.'
  };
  function saAct(a, act) {
    var S = sa(a);
    if (act === 'wrongs') { S.wrongs = S.wrongs ? 0 : 1; fillDet(a); return; }
    if (S.busy) { return; }
    var armKey = (act === 'stop' || act === 'unlock') ? act : '';
    if (armKey) {
      if (S.armed !== armKey) {
        S.armed = armKey;
        clearTimeout(S.armT);
        S.armT = setTimeout(function () { var Q = sa(a); if (Q.armed) { Q.armed = ''; fillDet(a); } }, 8000);
        fillDet(a);
        return;
      }
      S.armed = ''; clearTimeout(S.armT);
    }
    var call = '', body = null;
    if (act === 'stop') { call = 'adminStop'; body = { attempt: a, stop: true }; }
    else if (act === 'unstop') { call = 'adminStop'; body = { attempt: a, stop: false }; }
    else if (act === 'resume') { call = 'adminResume'; body = { attempt: a }; }
    else if (act === 'allow') { call = 'adminAllow'; body = { attempt: a }; }
    else if (act === 'unlock') { call = 'adminUnlock'; body = { attempt: a }; }
    if (!call) { return; }
    S.busy = act; fillDet(a);
    api(call, body).then(function (j) {
      S.busy = '';
      if (j && j.ok === false) {
        var e = String((j && j.error) || '');
        saSay(a, SA_ERR[e] || ('مش قادر: ' + (e || 'حاول تاني')), 1);
        V = 0; tick(true);
        return;
      }
      DET[a] = null;
      if (act === 'stop') {
        if (j && j.changed === false) { saSay(a, 'المحاولة كانت موقوفة خلاص.', 0); }
        else { saSay(a, 'اتوقفت المحاولة — تقدر ترفع الإيقاف من نفس الزرار.', 0); }
      } else if (act === 'unstop') {
        saSay(a, 'اترفع الإيقاف' + (j && j.until ? (' لحد ' + hm(j.until)) : '') + ' — يدخل بنفس الاسم ويكمّل من نفس السؤال.', 0);
      } else if (act === 'resume') {
        saSay(a, 'فتحناله ' + Math.max(1, Math.round(Number((j && j.remain) || 0) / 60)) + ' دقيقة — يدخل بنفس الاسم ويكمّل من نفس السؤال.', 0);
      } else if (act === 'allow') {
        saSay(a, 'مسموح — المحاولة اتفتحت للطالب.', 0);
      } else if (act === 'unlock') {
        var bx = document.querySelector("div[data-det='" + a + "']");
        if (bx && bx.parentNode) { bx.parentNode.removeChild(bx); }
        if (String(OPEN_DET) === String(a)) { OPEN_DET = ''; }
        toast('اتحذفت المحاولة — موجودة في تاب المحذوفين.', 0);
      }
      V = 0; tick(true);
    }).catch(function () {
      S.busy = '';
      saSay(a, 'مشكلة في الاتصال.', 1);
    });
  }
  function fillDet(a) {
    if (!a) { return; }
    var box = document.querySelector("div[data-det='" + a + "']");
    if (!box) { return; }
    var d = DET[a];
    if (!d) {
      if (box.getAttribute('data-filled') !== 'loading') { box.innerHTML = '<div class="meta">جارٍ التحميل…</div>'; box.setAttribute('data-filled', 'loading'); }
      if (box.getAttribute('data-req') !== '1') {
        box.setAttribute('data-req', '1');
        api('adminWrongs', { attempt: a }).then(function (dd) { DET[a] = dd; fillDet(a); })
          .catch(function () { DET[a] = { ok: false }; fillDet(a); });
      }
      return;
    }
    if (!d.ok) { box.innerHTML = '<div class="meta">مش قادر أجيب التفاصيل</div>'; return; }
    var esN = Number(d.essayN) || 0, esM = Number(d.essayMarked) || 0;
    var itemsN = (d.items || []).length, totN = Number(d.total) || itemsN, storedN = Number(d.score) || 0;
    var r0 = null;
    for (var i0 = 0; i0 < ROWS.length; i0++) { if (String(ROWS[i0].attempt) === String(a)) { r0 = ROWS[i0]; break; } }
    r0 = r0 || {};
    var S = sa(a);
    var sig = detSig(a, r0, d, S);
    if (box.getAttribute('data-filled') === '1' && box.getAttribute('data-sig') === sig) { return; }
    var lbx = LBL[r0.status] || ['—', 'warn'];
    var scoreTxt = (r0.status === 'submitted') ? (String(r0.score) + ' / ' + String(r0.total)) : '—';
    var noteTxt = String(r0.why || '').trim();
    if (Number(r0.resumeUntil) > 0) { noteTxt = noteTxt ? (noteTxt + ' · مسموح بالاستكمال') : 'مسموح بالاستكمال'; }
    var msgTxt = String(r0.note || '').trim();
    function kvrow(k, v) {
      return '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:5px 0;border-bottom:1px solid var(--soft2);font-size:12.5px">' +
        '<span style="color:var(--tx2);flex:0 0 auto">' + k + '</span>' +
        '<b style="font-weight:600;text-align:left;min-width:0;word-break:break-word">' + v + '</b></div>';
    }
    var h = '<div>' +
      kvrow('الطالب', esc(String(r0.name || '').trim() || 'بدون اسم')) +
      kvrow('المجموعة', esc(String(r0.group || '—'))) +
      kvrow('الحالة', '<span class="chip ' + lbx[1] + '">' + lbx[0] + '</span>') +
      kvrow('التقدم', esc(progTxt(r0) || '—')) +
      kvrow('الدرجة', esc(scoreTxt)) +
      kvrow('بدأ', esc(hm(r0.started) || '—')) +
      kvrow('انتهى', esc(r0.finished ? hm(r0.finished) : '—')) +
      kvrow('ملاحظة', esc(noteTxt || '—')) +
      kvrow('رسالة الطالب', esc(msgTxt || '—')) +
      '</div>';
    var dv = [r0.devId, r0.dev, r0.devIp].filter(Boolean);
    if (dv.length) { h += '<div class="dev">' + dv.map(function (x) { return '<span dir="ltr">' + esc(x) + '</span>'; }).join(' · ') + '</div>'; }
    var st2 = String(r0.status || '');
    var dis = S.busy ? ' disabled' : '';
    var armStop = (S.armed === 'stop'), armDel = (S.armed === 'unlock');
    if (st2 === 'submitted') {
      h += saRow(saBtn(armDel ? 'متأكد؟' : 'حذف المحاولة', 'danger', 'unlock', a, (armDel ? ' data-armed="1"' : '') + dis));
      h += saRow(saBtn('الأخطاء', 'sec', 'wrongs', a));
      h += saHint('حذف المحاولة بيحوّلها لتاب المحذوفين — بعدها الطالب يبدأ من الأول.');
    } else if (st2 === 'active') {
      h += saRow(saBtn(armStop ? 'متأكد؟' : 'إيقاف المحاولة', 'danger', 'stop', a, (armStop ? ' data-armed="1"' : '') + dis));
      h += saRow(saBtn('الأخطاء', 'sec', 'wrongs', a) + saBtn(armDel ? 'متأكد؟' : 'فتح/احذف', armDel ? 'danger' : 'ghost', 'unlock', a, armDel ? ' data-armed="1"' : ''));
      h += saHint('إيقاف المحاولة بيمنعه يكمّل دلوقتي — وترفع الإيقاف في أي وقت من نفس المكان.');
    } else if (st2 === 'stopped') {
      h += saRow(saBtn('رفع الإيقاف', '', 'unstop', a, dis));
      h += saRow(saBtn('الأخطاء', 'sec', 'wrongs', a) + saBtn(armDel ? 'متأكد؟' : 'فتح/احذف', armDel ? 'danger' : 'ghost', 'unlock', a, armDel ? ' data-armed="1"' : ''));
      h += saHint('رفع الإيقاف بيرجّع المحاولة ويفتح له الاستكمال — يدخل بنفس الاسم ويكمّل من نفس السؤال.');
    } else if (st2 === 'blocked') {
      h += saRow(saBtn('اسمح بمحاولة', '', 'allow', a, dis));
      h += saRow(saBtn('الأخطاء', 'sec', 'wrongs', a));
      h += saHint('اسمح بمحاولة بيشتغل على المحاولة الموقوفة بس.');
    } else {
      h += saRow(saBtn('استكمال', '', 'resume', a, dis));
      h += saRow(saBtn('الأخطاء', 'sec', 'wrongs', a) + saBtn(armDel ? 'متأكد؟' : 'حذف المحاولة', armDel ? 'danger' : 'sec', 'unlock', a, armDel ? ' data-armed="1"' : ''));
      h += saHint('استكمال بيرجّع نفس الطالب لنفس المحاولة على نفس الموبايل — إجاباته اللي كتبها بتفضل زي ما هي، ويكمّل من نفس السؤال بالوقت الباقي.');
      h += saHint('حذف المحاولة بيمسحها نهائيًا — بعدها الطالب يبدأ من الأول.');
    }
    if (armStop) { h += saHint('دوس «متأكد؟» تاني عشان توقف المحاولة.'); }
    else if (armDel) { h += saHint('دوس «متأكد؟» تاني عشان تحذف المحاولة نهائيًا.'); }
    if (S.busy) { h += '<div class="msg" style="margin-top:6px">بيتنفّذ…</div>'; }
    if (S.note) { h += '<div class="msg' + (S.bad ? ' bad' : ' ok') + '" style="margin-top:6px">' + esc(S.note) + '</div>'; }
    h += '<div id="detItems"' + (S.wrongs ? '' : ' style="display:none"') + '>';
    h += '<div style="font-size:13px;font-weight:600;margin-top:10px">صح ' + d.right + ' · غلط ' + d.wrong + ' · لم يجب ' + d.blank + ' · من ' + itemsN + ' سؤال</div>';
    h += '<div class="meta">الدرجة المسجّلة: ' + storedN + ' من ' + totN + (esN ? (' · مقالي ' + esN + ' اتصحح منهم ' + esM) : '') + ((totN > itemsN) ? (' · ' + (totN - itemsN) + ' سؤال من الكويز الأصلي مش موجود في بنك الأسئلة الحالي، فمش ظاهر تحت') : '') + '</div>';
    (d.items || []).forEach(function (it) {
      if (String(it.t) === 'essay') {
        var pts = (typeof it.pts === 'number') ? it.pts : null;
        var src = (it.src === 'ai') ? 'صححه الذكاء الاصطناعي' : (it.src === 'manual' ? 'صححته بنفسك' : 'لسه ما اتصححش');
        h += '<div class="essayitem"><b>سؤال ' + it.n + ' (مقالي)</b> ' + esc(it.q || '') +
          '<div class="ans">إجابة الطالب: ' + (it.yours ? esc(it.yours) : '<i>فاضي</i>') + '</div>' +
          (it.right ? ('<div class="model">نقاط الإجابة: ' + esc(it.right) + '</div>') : '') +
          (it.why ? ('<div class="meta">سبب الدرجة: ' + esc(it.why) + '</div>') : '') +
          '<div class="markrow">' +
          '<button class="btn sm' + (pts === 1 ? '' : ' sec') + '" data-essay="' + it.k + '" data-pts="1" type="button">كامل</button>' +
          '<button class="btn sm' + (pts === 0.5 ? '' : ' sec') + '" data-essay="' + it.k + '" data-pts="0.5" type="button">نص</button>' +
          '<button class="btn sm' + (pts === 0 ? '' : ' sec') + '" data-essay="' + it.k + '" data-pts="0" type="button">صفر</button>' +
          '<span class="meta">' + (pts === null ? 'مستني تصحيح' : ('الدرجة ' + pts + ' من 1')) + ' · ' + src + '</span></div></div>';
        return;
      }
      var cls = it.blank ? 'bl' : (it.ok ? 'ok' : 'no');
      var txt = it.blank ? 'لم يجب' : ('اختار ' + it.yours + (it.ok ? ' — صح' : (' — غلط · الصح: ' + it.right)));
      h += '<div class="' + cls + '"><b>سؤال ' + it.n + ': </b>' + esc(txt) + '</div>';
    });
    h += '</div>';
    h += '<div class="markrow" style="margin-top:12px"><button class="btn sec sm" id="detBack" type="button">اقفل التفاصيل</button></div>';
    box.innerHTML = h;
    box.setAttribute('data-filled', '1');
    box.setAttribute('data-sig', sig);
    Array.prototype.forEach.call(box.querySelectorAll('button[data-sa]'), function (btn) {
      btn.onclick = function () { saAct(a, btn.getAttribute('data-sa')); };
    });
    var back = box.querySelector('#detBack');
    if (back) { back.onclick = function () { OPEN_DET = ''; box.remove(); }; }
    Array.prototype.forEach.call(box.querySelectorAll('button[data-essay]'), function (btn) {
      btn.onclick = function () {
        var kk = btn.getAttribute('data-essay'), pts2 = Number(btn.getAttribute('data-pts'));
        var marks = {}; marks[kk] = pts2;
        btn.disabled = true;
        api('essayMark', { attempt: a, marks: marks }).then(function (r) {
          if (r && r.ok) { DET[a] = null; api('adminWrongs', { attempt: a }).then(function (dd) { DET[a] = dd; fillDet(a); }); }
          else { btn.disabled = false; alert('مش قادر أسجل التصحيح: ' + why(r, 'خطأ')); }
        }).catch(function () { btn.disabled = false; alert('مشكلة في الاتصال.'); });
      };
    });
  }
  /* ---------- students ---------- */
  function renderStudents() {
    var box = $('studentsList'); if (!box) { return; }
    var all = panelRows();
    var sub = all.filter(function (r) { return r.status === 'submitted'; });
    /* one list, no tabs: every attempt on this quiz, whatever state it is in.
       the state is on the card as a badge. */
    var rows = all;
    var sf = $('stuSub'); if (sf) { sf.textContent = sub.length + ' من ' + all.length + ' سلّموا'; }
    var ft = $('stuFoot'); if (ft) { ft.textContent = 'الدرجات بتتحدّث لوحدها · اسحب الكشف من فوق'; }
    if (!rows.length) {
      if (!LOADED.rows) { return; }   /* still loading: keep the skeleton rows */
      box.innerHTML = '<div class="empty"><b>مفيش طلبة في الفلتر ده</b><span>المحاولات بتظهر هنا لحظة دخول الطالب.</span></div>';
      return;
    }
    box.innerHTML = rows.map(function (r) {
      var st = stateOf(r);
      var lb = LBL[r.status] || (st === 'submitted' ? LBL.submitted : (st === 'active' ? LBL.active : ['خرج', 'warn']));
      var end = st === 'submitted' ? ('<div class="end"><b>' + esc(r.score) + '<small>/' + esc(r.total) + '</small></b><span>' + hm(r.at || r.end) + '</span></div>') : '';
      var card = '<button class="scard" data-a="' + esc(r.attempt) + '" data-act="det" type="button">' +
        '<div class="ava ' + (st === 'submitted' ? 'ok' : '') + '">' + esc(initials(r.name)) + '</div>' +
        '<div class="mid"><div class="nm"><b>' + esc(String(r.name || '').trim() || 'بدون اسم') + '</b>' +
        '<span class="chip ' + lb[1] + '">' + lb[0] + '</span>' +
        (r.carry ? '<span class="chip warn">من الكويز السابق</span>' : '') +
        (r.cheat ? '<span class="chip danger">غش محتمل</span>' : '') +
        (Number(r.essayN) > (Number(r.essayMarked) || 0) ? '<span class="chip brand">مقالي</span>' : '') + '</div>' +
        '<div class="mt">' + esc(String(r.group || '—') + (progTxt(r) ? (' · ' + progTxt(r)) : '')) + '</div>' +
        ((st !== 'submitted' && (r.devId || r.dev || r.devIp)) ? ('<div class="dev">' + (r.devId ? '<span dir="ltr">' + esc(r.devId) + '</span>' : '') + (r.dev ? '<span dir="ltr">' + esc(r.dev) + '</span>' : '') + (r.devIp ? '<span dir="ltr">' + esc(r.devIp) + '</span>' : '') + '</div>') : '') + '</div>' + end + '</button>';
      /* swipe reveals the three actions; it never acts on the swipe itself. */
      var acts = '<button class="swbtn ok" data-sw="resume" data-a="' + esc(r.attempt) + '" type="button">استكمال</button>' +
        '<button class="swbtn danger" data-sw="unlock" data-a="' + esc(r.attempt) + '" type="button">حذف المحاولة</button>' +
        '<button class="swbtn ghost" data-sw="allow" data-a="' + esc(r.attempt) + '" type="button">فتح له من جديد</button>';
      return '<div class="swrow" data-a="' + esc(r.attempt) + '">' +
        '<div class="swacts l">' + acts + '</div>' +
        '<div class="swacts r">' + acts + '</div>' +
        '<div class="swbody">' + card + '</div></div>';
    }).join('');
    swWire();
  }

  /* ---------- swipe to reveal the three actions ---------- */
  var SW = { armed: '', armT: null };
  function swWire() {
    var box = $('studentsList');
    if (!box || box.__sw) { return; }
    box.__sw = 1;
    var cur = null;
    function bodyOf(row) { return row ? row.querySelector('.swbody') : null; }
    function shut(row) {
      var b = bodyOf(row);
      if (b) { b.style.transform = ''; }
      if (row) { row.classList.remove('open'); row.removeAttribute('data-dir'); }
    }
    function shutAll(keep) {
      Array.prototype.forEach.call(box.querySelectorAll('.swrow.open'), function (r) { if (r !== keep) { shut(r); } });
    }
    box.addEventListener('pointerdown', function (e) {
      var row = e.target.closest ? e.target.closest('.swrow') : null;
      if (!row) { return; }
      if (e.target.closest('.swacts')) { return; }
      cur = { row: row, x0: e.clientX, y0: e.clientY, lock: 0, wasOpen: row.classList.contains('open'), dx: 0 };
    }, { passive: true });
    box.addEventListener('pointermove', function (e) {
      if (!cur) { return; }
      var dx = e.clientX - cur.x0, dy = e.clientY - cur.y0;
      if (!cur.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { return; }
        if (Math.abs(dx) <= Math.abs(dy)) { cur = null; return; }
        cur.lock = 1;
        shutAll(cur.row);
      }
      var v = Math.max(-160, Math.min(160, dx));
      cur.dx = v;
      var b = bodyOf(cur.row);
      if (b) { b.style.transform = 'translateX(' + v + 'px)'; }
      cur.row.setAttribute('data-dir', v < 0 ? 'l' : 'r');
    }, { passive: true });
    function end() {
      if (!cur) { return; }
      var row = cur.row, v = cur.dx;
      if (cur.lock && Math.abs(v) >= 46) { row.classList.add('open'); } else { shut(row); }
      cur = null;
    }
    box.addEventListener('pointerup', end, { passive: true });
    box.addEventListener('pointercancel', end, { passive: true });
    box.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.swbtn') : null;
      if (!b) { return; }
      e.preventDefault(); e.stopPropagation();
      swAct(b.getAttribute('data-a'), b.getAttribute('data-sw'), b);
    }, true);
  }
  function swLabel(a, txt, armed) {
    var box = $('studentsList');
    if (!box) { return; }
    Array.prototype.forEach.call(box.querySelectorAll('.swbtn[data-sw="unlock"][data-a="' + a + '"]'), function (b) {
      b.textContent = txt;
      if (armed) { b.setAttribute('data-armed', '1'); } else { b.removeAttribute('data-armed'); }
    });
  }
  function swAct(a, act, btn) {
    if (!a || !act) { return; }
    if (act === 'unlock') {
      var row = ROWS.filter(function (r) { return r.attempt === a; })[0] || {};
      qzConfirm({ title: 'حذف المحاولة؟', body: 'هتتشال محاولة «' + (String(row.name || '').trim() || 'الطالب') + '» ودرجته نهائي، ويبدأ الكويز من الأول.', ok: 'احذف', cancel: 'رجوع', danger: true })
        .then(function (ok) { if (ok) { swDo(a, act, btn); } });
      return;
    }
    swDo(a, act, btn);
  }
  function swDo(a, act, btn) {
    var call = act === 'resume' ? 'adminResume' : (act === 'allow' ? 'adminAllow' : 'adminUnlock');
    if (btn) { btn.disabled = true; }
    api(call, { attempt: a }).then(function (j) {
      if (btn) { btn.disabled = false; }
      if (j && j.ok === false) {
        var e2 = String((j && j.error) || '');
        alert(SA_ERR[e2] || ('مش قادر: ' + (e2 || 'حاول تاني')));
        return;
      }
      DET[a] = null; V = 0;
      if (act === 'resume') { banner([{ name: (ROWS.filter(function (r) { return r.attempt === a; })[0] || {}).name || '' }]); }
      tick(true);
      setTimeout(renderStudents, 400);
    }).catch(function () { if (btn) { btn.disabled = false; } alert('مشكلة في الاتصال.'); });
  }

  /* ---------- quizzes ---------- */
  function isOpen(q) {
    if (!q) { return false; }
    var c = q.closed;
    if (typeof c === 'string') { return !(c === 'true' || c === '1'); }
    if (typeof c === 'boolean') { return !c; }
    return !!q.live;
  }
  function qById(id) { for (var i = 0; i < QUIZZES.length; i++) { if (QUIZZES[i].id === id) { return QUIZZES[i]; } } return null; }

  function loadQuizzes() {
    return api('quizzes').then(function (j) {
      if (!j || !j.ok || !j.list) { return; }
      QUIZZES = j.list;
      var ids = QUIZZES.map(function (q) { return q.id; });
      if (!QUIZZES.length) { QUIZ = ''; lsd(QK); V = 0; renderQuizCards(); renderHero(); return; }
      if (!QUIZ || ids.indexOf(QUIZ) < 0) {
        var open = null;
        for (var i = 0; i < QUIZZES.length; i++) { if (isOpen(QUIZZES[i])) { open = QUIZZES[i]; } }
        QUIZ = open ? open.id : (j.liveId || QUIZZES[QUIZZES.length - 1].id);
        ls(QK, QUIZ);
        V = 0; tick(true);
      }
      LOADED.quizzes = true;
      QUIZZES.forEach(function (q) { loadMeta(q.id); });
      renderQuizCards(); renderHero();
      saveQuizCache();
    }).catch(function () {
      LOADED.quizzes = true;
      renderHero();
      if (QUIZZES.length) { return; }
      var qs = $('quizSub'); if (qs) { qs.textContent = 'مش قادر أجيب الكويزات — جرّب تحديث الصفحة'; }
      var qb = $('quizCards');
      if (qb && !qb.querySelector('.qcard')) { qb.innerHTML = '<div class="empty"><b>مش قادر أجيب الكويزات</b><span>السيرفر ما ردّش — اسحب الصفحة تحت لتحديث.</span></div>'; }
    }).then(function () {
      /* one paint, once the list is known: the home screen never appears half filled and then moves */
      paintApp();
    });
  }
  function loadMeta(id) {
    if (META[id] && META[id].__loaded) { return; }
    api('meta', { quiz: id }).then(function (m) {
      if (m && m.ok) { m.__loaded = 1; META[id] = m; renderQuizCards(); renderHero(); saveQuizCache(); return; }
      META[id] = Object.assign(META[id] || {}, { __err: 1 });
      renderQuizCards(); renderHero();
    }).catch(function () { META[id] = Object.assign(META[id] || {}, { __err: 1 }); renderQuizCards(); renderHero(); });
  }
  function renderQuizCards() {
    var box = $('quizCards'); if (!box) { return; }
    var sub = $('quizSub');
    var openN = QUIZZES.filter(isOpen).length;
    if (sub) { sub.textContent = QUIZZES.length ? (QUIZZES.length + ' كويز · ' + openN + ' مفتوح') : (LOADED.quizzes ? 'مفيش كويزات لسه' : ''); }
    if (!QUIZZES.length) {
      if (!LOADED.quizzes) { return; }   /* still loading: the skeleton stays, nothing else is painted */
      box.innerHTML = '<div class="empty"><b>مفيش كويزات لسه</b><span>دوس + واعمل أول كويز من كتاب محفوظ عندك.</span></div>';
      return;
    }
    box.innerHTML = QUIZZES.map(function (q) {
      var m = META[q.id] || {};
      var open = isOpen(q);
      var facts = [];
      if (m.__err) { facts.push('مش قادر أجيب تفاصيل الكويز — جرّب تحديث الصفحة'); }
      if (m.bank) { facts.push(m.bank + ' سؤال في البنك'); }
      if (m.count) { facts.push(m.count + ' لكل طالب'); }
      if (Number(m.minutes) > 0) { facts.push('مدة الكويز ' + Number(m.minutes) + ' دقيقة'); }
    else { facts.push('المدة مش متحددة — 10 دقايق افتراضي'); }
      if (m.chapter) { facts.push(m.chapter); }
      var sel = (q.id === QUIZ);
      return '<article class="qcard' + (sel ? ' sel' : '') + '" data-q="' + esc(q.id) + '">' +
        '<div class="qh"><b>' + esc(q.title || q.id) + '</b>' +
        '<span class="chip ' + (open ? 'ok' : 'warn') + '">' + (open ? 'مفتوح' : 'مقفول') + '</span></div>' +
        '<div class="facts">' + esc(facts.length ? facts.join(' · ') : 'لسه مفيش تفاصيل') + (q.live ? '' : ' · نسخة قديمة') + '</div>' +
        (sel ? '<div class="chiprow"><span class="chip brand">المعروض على الرئيسية دلوقتي</span></div>' : '') +
        '<div class="acts">' +
        '<button class="btn sm" data-qact="toggle" data-q="' + esc(q.id) + '" type="button">' + (open ? 'اقفل الكويز' : 'افتح الكويز') + '</button>' +
        '<button class="btn sec sm" data-qact="set" data-q="' + esc(q.id) + '" type="button">الإعدادات</button>' +
        '</div>' +
        '<button class="btn ghost sm full" data-qact="qs" data-q="' + esc(q.id) + '" type="button">اعرض أسئلة الكويز</button>' +
        (sel ? '' : '<button class="btn ghost sm full" data-qact="show" data-q="' + esc(q.id) + '" type="button">اعرض محاولات الكويز ده</button>') +
        '</article>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-qact]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-q'), act = b.getAttribute('data-qact');
        if (act === 'set') { openQuizSheet(id); return; }
        if (act === 'qs') { openQuestionsSheet(id); return; }
        if (act === 'show') { QUIZ = id; ls(QK, QUIZ); V = 0; SEEN = null; ROWS = []; tick(true); renderQuizCards(); renderHero(); setNav('home'); return; }
        if (act === 'toggle') { toggleQuiz(id, b); }
      };
    });
  }
  function qErrText(r) {
    var e = String((r && r.error) || '');
    var map = {
      auth: 'الجلسة خلصت — سجّل دخول تاني.',
      device: 'الجهاز مش مربوط باللوحة.',
      not_found: 'الكويز مش موجود.'
    };
    if (e === 'server') {
      var d = String((r && (r.detail || r.details)) || '').trim();
      return d ? ('مشكلة في السيرفر: ' + d) : 'مشكلة في السيرفر — جرّب تاني.';
    }
    return map[e] || ('مش قادر: ' + (e || 'حاول تاني'));
  }
  /* the button asks the server, then re-reads the quiz list and lets THAT decide the badge.
     a failed or unconfirmed press leaves the card exactly as it was and says so in Arabic. */
  async function toggleQuiz(id, btn, done) {
    var q = qById(id); if (!q) { return; }
    var want = !isOpen(q);
    var nm = q.title || id;
    var go = await qzConfirm(want
      ? { title: 'فتح الكويز؟', body: 'هيظهر للطلاب على «' + nm + '» ويقدروا يدخلوا.', ok: 'افتح', cancel: 'رجوع' }
      : { title: 'قفل الكويز؟', body: 'الطلبة مش هيقدروا يدخلوا «' + nm + '» بعد كده، والنتايج زي ما هي.', ok: 'اقفل', cancel: 'رجوع', danger: true });
    if (!go) { return; }
    var lbl = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بحفظ…'; }
    function back() { if (btn) { btn.disabled = false; btn.textContent = lbl; } }
    api('adminClose', { on: !want, quiz: id, quizId: id }).then(function (r) {
      if (!r || r.ok === false) {
        back();
        var emsg = qErrText(r);
        toast(emsg, 1);
        if (done) { done(false, emsg); }
        return;
      }
      api('quizzes').then(function (j) {
        if (j && j.ok && j.list) { QUIZZES = j.list; }
        var now = qById(id);
        var okNow = !!now && (isOpen(now) === want);
        back();
        renderQuizCards(); renderHero(); V = 0; tick(true);
        if (okNow) { toast(want ? 'اتفتح الكويز للطلاب.' : 'اتقفل الكويز.', 0); }
        else { toast('السيرفر ما أكّدش التغيير على الكويز ده — الحالة زي ما هي.', 1); }
        if (done) { done(okNow, okNow ? '' : 'السيرفر ما أكّدش التغيير على الكويز ده.'); }
      }).catch(function () {
        back();
        toast('مش قادر أتأكد من حالة الكويز — جرّب تحديث الصفحة.', 1);
        if (done) { done(false, 'مش قادر أتأكد من حالة الكويز.'); }
      });
    }).catch(function () {
      back();
      toast('مشكلة في الاتصال — الحالة زي ما هي.', 1);
      if (done) { done(false, 'مشكلة في الاتصال.'); }
    });
  }

  /* ---------- quiz settings sheet ---------- */
  /* ---------- read-only question list for one quiz ---------- */
  /* the bank comes from the server; nothing here writes. */
  function normQs(r) {
    var arr = (r && (r.questions || r.list || r.qs)) || [];
    if (!arr.length && r && r.bank && r.bank.length) { arr = r.bank; }
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i] || {};
      var opts = it.options || it.o || [];
      var type = String(it.type || it.t || '');
      var correct = -1;
      if (it.correct != null && it.correct !== '') { correct = Number(it.correct); }
      else if (it.k != null && it.k !== '') { correct = Number(it.k); }
      if (!isFinite(correct)) { correct = -1; }
      var os = [];
      for (var j = 0; j < opts.length; j++) {
        var o = opts[j];
        os.push((o && typeof o === 'object') ? String(o.t != null ? o.t : (o.text != null ? o.text : '')) : String(o == null ? '' : o));
      }
      out.push({
        n: Number(it.n) || (i + 1),
        text: String(it.q != null ? it.q : (it.text != null ? it.text : (it.question || ''))),
        opts: os,
        correct: correct,
        essay: (it.essay === true || type === 'essay' || !os.length)
      });
    }
    return out;
  }
  function qsFail(msg) {
    var box = $('qsList');
    if (box) { box.innerHTML = '<div class="empty"><b>مش قادر أجيب أسئلة الكويز</b><span>' + esc(msg) + '</span></div>'; }
    if ($('qsMeta')) { $('qsMeta').textContent = ''; }
    if ($('qsRetry')) { $('qsRetry').hidden = false; }
  }
  function qsPaint(rows) {
    var box = $('qsList'); if (!box) { return; }
    if (!rows.length) {
      box.innerHTML = '<div class="empty"><b>مفيش أسئلة محفوظة</b><span>الكويز ده مفيهوش أسئلة في البنك لسه.</span></div>';
      return;
    }
    var h = '<div class="list">';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      h += '<div class="lrow" style="display:block;padding:var(--s4) var(--s5)">' +
        '<div style="display:flex;gap:8px;align-items:flex-start">' +
        '<span class="chip brand" style="min-width:26px;justify-content:center">' + esc(String(r.n)) + '</span>' +
        '<div style="flex:1;min-width:0">' +
        '<div style="font-size:13px;line-height:1.9;white-space:pre-wrap">' + esc(r.text) + '</div>' +
        (r.essay ? '<div class="chiprow" style="margin-top:6px"><span class="chip warn">سؤال مقالي</span></div>' : '') +
        '</div></div>';
      for (var j = 0; j < r.opts.length; j++) {
        var ok = (j === r.correct);
        h += '<div style="display:flex;gap:8px;align-items:center;margin-top:6px;padding:6px 8px;border-radius:12px;' + (ok ? 'background:var(--ok-soft)' : '') + '">' +
          '<span class="chip' + (ok ? ' ok' : '') + '" style="min-width:24px;justify-content:center">' + (ok ? '✓' : esc(String(j + 1))) + '</span>' +
          '<span style="flex:1;min-width:0;line-height:1.8;' + (ok ? 'font-weight:600;color:var(--ok-tx)' : '') + '">' + esc(r.opts[j]) + '</span>' +
          '</div>';
      }
      h += '</div>';
    }
    box.innerHTML = h + '</div>';
  }
  /* every attempt on the quiz on screen, whatever state it is in: open, closed,
     or just created. same rows the board reads, so there is one source of truth. */
  function entrantsData() {
    var RQ = rowsForQuiz();
    var all = panelRows();
    var sub = 0;
    for (var i = 0; i < all.length; i++) { if (all[i].status === 'submitted') { sub++; } }
    return { all: all, sub: sub, scoped: RQ.scoped, legacy: RQ.legacy };
  }
  function entrantsTxt(d) {
    var s = d.all.length + ' محاولة · ' + d.sub + ' سلّموا · ' + (d.all.length - d.sub) + ' لسه';
    if (!d.scoped) { s += ' · مش قادر أفصل محاولات الكويز ده'; }
    else if (d.legacy) { s += ' · منها ' + d.legacy + ' محاولة قديمة مش متسجلة بكويز'; }
    return s;
  }
  function paintEntrants() {
    var list = $('enList');
    if (!list) { return; }
    var d = entrantsData();
    var h = d.all.length
      ? ('<div class="list">' + d.all.map(rowHtml).join('') + '</div>')
      : ('<div class="empty"><div class="eic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M8 3.5h8"/><path d="M8.5 12h7"/></svg></div>' +
        '<b>محدش دخل الكويز ده لسه</b><span>أول ما طالب يدخل هيتسجل هنا — والكويز مفتوح أو مقفول، نفس القايمة.</span></div>');
    var meta = $('enMeta');
    if (meta) { meta.textContent = entrantsTxt(d); }
    if (list.getAttribute('data-sig') === h) { return; }
    list.setAttribute('data-sig', h);
    list.innerHTML = h;
  }
  function openEntrantsSheet() {
    var q = qById(QUIZ), m = META[QUIZ] || {};
    var title = (m.title || (q && q.title) || '').trim();
    var d = entrantsData();
    sheetOpen('<h3>' + esc(title || 'الكويز') + '</h3>' +
      '<div class="meta" id="enMeta">' + esc(entrantsTxt(d)) + '</div>' +
      '<div id="enList"></div>', 'entrants');
    paintEntrants();
  }
  function openQuestionsSheet(id) {
    var q = qById(id);
    var title = (q && (q.title || q.id)) || id;
    sheetOpen('<h3>' + esc(title) + '</h3>' +
      '<div class="meta" id="qsMeta">بجيب الأسئلة…</div>' +
      '<div id="qsList">' + qsSkel() + '</div>' +
      '<button class="btn sec full" id="qsRetry" type="button" hidden>جرّب تاني</button>');
    function run() {
      if ($('qsMeta')) { $('qsMeta').textContent = 'بجيب الأسئلة…'; }
      if ($('qsRetry')) { $('qsRetry').hidden = true; }
      api('quizBank', { quiz: id }).then(function (r) {
        if (!r || !r.ok) { qsFail(qErrText(r)); return; }
        var rows = normQs(r);
        var total = Number(r.count) || 0;
        if ($('qsMeta')) {
          $('qsMeta').textContent = rows.length + ' سؤال' + ((total && total !== rows.length) ? (' · البنك فيه ' + total) : '') + ' · للقراءة بس';
        }
        qsPaint(rows);
      }).catch(function () { qsFail('مشكلة في الاتصال — جرّب تاني.'); });
    }
    if ($('qsRetry')) { $('qsRetry').onclick = run; }
    run();
  }

  /* skeleton rows for a list that is still loading: same shape as the real row, no spinner */
  function qsSkel() {
    var one = '<div class="skq"><div class="sk" style="height:12px;width:64%"></div>' +
      '<div class="sk" style="height:9px;width:88%;margin-top:10px"></div>' +
      '<div class="sk" style="height:9px;width:72%;margin-top:7px"></div>' +
      '<div class="sk" style="height:9px;width:80%;margin-top:7px"></div></div>';
    return one + one + one;
  }
  function openQuizSheet(id) {
    var q = qById(id); if (!q) { return; }
    var m = META[id] || {};
    var open = isOpen(q);
    sheetOpen('<h3>' + esc(q.title || id) + '</h3>' +
      '<div class="srow"><div class="k"><b>الحالة</b><span>' + (open ? 'مفتوح للطلبة دلوقتي' : 'مقفول — الطلبة مش هيقدروا يدخلوا') + '</span></div>' +
      '<button class="btn sm ' + (open ? 'sec' : '') + '" id="qToggle" type="button">' + (open ? 'اقفل' : 'افتح') + '</button></div>' +
      '<div class="srow"><div class="k"><b>الاسم</b><span>اللي الطلبة بيشوفوه</span></div></div>' +
      '<div class="field" style="margin-top:-4px"><input type="text" id="qName" value="' + esc(q.title || '') + '"></div>' +
      '<button class="btn sec full" id="qRename" type="button">حفظ الاسم</button>' +
      '<div class="srow" style="padding-bottom:0"><div class="k"><b>إعدادات الكويز</b><span id="qmHint">الأسئلة لكل طالب والمدة والمادة — تتعدل في أي وقت، مفتوح أو مقفول</span></div></div>' +
      '<div class="row2" style="margin-top:8px">' +
      '<div class="field"><label for="qmPer">الأسئلة لكل طالب</label><input type="text" inputmode="numeric" id="qmPer" placeholder="15"></div>' +
      '<div class="field"><label for="qmMin">مدة الكويز (بالدقايق)</label><input type="text" inputmode="numeric" id="qmMin" placeholder="20"></div></div>' +
      '<div class="field" style="margin-top:8px"><label for="qmCh">المادة / الفصل</label><input type="text" id="qmCh" placeholder="مثال: الكتاب كله"></div>' +
      '<button class="btn sec full" id="qmSave" type="button">احفظ الإعدادات</button>' +
      '<div class="msg" id="qmMsg"></div>' +
      '<div class="srow" style="padding-bottom:0"><div class="k"><b>مواعيد الكويز</b><span>يفتح ويقفل لوحده</span></div></div>' +
      '<div class="row2" style="margin-top:8px">' +
      '<div class="field"><label for="qOpen">يفتح الساعة</label><input type="datetime-local" id="qOpen" lang="ar-EG"></div>' +
      '<div class="field"><label for="qClose">يقفل الساعة</label><input type="datetime-local" id="qClose" lang="ar-EG"></div></div>' +
      '<div class="meta" style="margin-top:-6px">دوس على الخانة واختار من التقويم اللي هيطلع — مش محتاج تكتب التاريخ بإيدك، والنظام بياخد ترتيب اليوم والشهر من لغة الجهاز.</div>' +
      '<button class="btn sec full" id="qSched" type="button">احفظ المواعيد</button>' +
      '<div class="msg" id="qMsg"></div>' +
      '<div class="srow"><div class="k"><b>جرّب الكويز كطالب</b><span>مفيش صف بيتسجل</span></div>' +
      '<button class="btn sec sm" id="qTrial" type="button">جرّب</button></div>' +
      '<div class="srow"><div class="k"><b>احذف الكويز</b><span>بيمسح الكويز وأسئلته</span></div>' +
      '<button class="btn danger sm" id="qDel" type="button">احذف</button></div>');
    /* ---------- quiz meta: questions per student, duration, subject ---------- */
    var qmState = { bank: 0, live: 0, warn: '' };
    function qmSay(msg, isWarn) {
      if (!$('qmMsg')) { return; }
      $('qmMsg').textContent = msg || '';
      $('qmMsg').className = 'msg' + (isWarn ? ' bad' : '');
    }
    function qmPaint(d) {
      qmState.bank = Number(d && d.bank) || 0;
      qmState.live = Number(d && d.live) || 0;
      qmState.warn = (d && d.warn) || '';
      if ($('qmPer') && d && d.perAttempt) { $('qmPer').value = String(d.perAttempt); }
      if ($('qmMin') && d && d.minutes) { $('qmMin').value = String(d.minutes); }
      if ($('qmCh') && d) { $('qmCh').value = d.chapter || ''; }
      if ($('qmHint')) {
        $('qmHint').textContent = qmState.bank
          ? ('البنك فيه ' + qmState.bank + ' سؤال — الأسئلة لكل طالب من 5 لـ ' + Math.min(50, qmState.bank) + '، ومدة الكويز من دقيقة لـ 240. المدة اللي بتكتبها هي اللي الطالب هيشوفها على العدّاد.')
          : 'الأسئلة لكل طالب من 5 لـ 50، ومدة الكويز من دقيقة لـ 240. المدة اللي بتكتبها هي اللي الطالب هيشوفها على العدّاد.';
      }
      qmSay(qmState.warn, !!qmState.warn);
    }
    function qmNum(v) {
      var s = String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/[^\d]/g, '');
      return s ? Number(s) : 0;
    }
    api('quizMetaSet', { quiz: id }).then(function (r) { if (r && r.ok) { qmPaint(r); } }).catch(function () {});
    $('qmSave').onclick = async function () {
      var per = qmNum($('qmPer').value), mins = qmNum($('qmMin').value);
      var ch = String($('qmCh').value || '').replace(/\s+/g, ' ').trim();
      if (!(per >= 5 && per <= 50)) { qmSay('الأسئلة لكل طالب لازم تكون من 5 لـ 50.', true); return; }
      if (qmState.bank && per > qmState.bank) { qmSay('البنك فيه ' + qmState.bank + ' سؤال بس — قلّل العدد.', true); return; }
      if (!(mins >= 1 && mins <= 240)) { qmSay('المدة لازم تكون من دقيقة لـ 240 دقيقة.', true); return; }
      if (ch.length > 60) { qmSay('المادة طويلة — 60 حرف كحد أقصى.', true); return; }
      if (qmState.warn) {
        var okw = await qzConfirm({ title: 'أحفظ التعديل؟', body: qmState.warn, ok: 'احفظ', cancel: 'رجوع' });
        if (!okw) { return; }
      }
      var b = this; b.disabled = true; b.textContent = 'بحفظ…';
      api('quizMetaSet', { quiz: id, perAttempt: per, minutes: mins, chapter: ch }).then(function (r) {
        b.disabled = false; b.textContent = 'احفظ الإعدادات';
        if (r && r.ok) {
          if (META[id]) { META[id].count = r.perAttempt; META[id].minutes = r.minutes; META[id].chapter = r.chapter; META[id].bank = r.bank; }
          qmPaint(r);
          if ($('qmMsg')) {
            $('qmMsg').textContent = 'اتحفظت الإعدادات.' + (r.warn ? (' ' + r.warn) : '');
            $('qmMsg').className = 'msg' + (r.warn ? ' bad' : ' ok');
          }
          try { renderQuizCards(); renderHero(); } catch (eR) {}
        } else {
          var e = (r && r.error) || 'server';
          var map = {
            auth: 'الجلسة خلصت — سجّل دخول تاني.',
            not_found: 'الكويز مش موجود.',
            perAttempt: 'الأسئلة لكل طالب مش مظبوطة: من 5 لـ 50، ومش أكتر من عدد أسئلة البنك.',
            minutes: 'المدة مش مظبوطة: من دقيقة لـ 240 دقيقة.',
            chapter: 'المادة طويلة: 60 حرف كحد أقصى.',
            server: 'مشكلة في السيرفر — جرّب تاني.'
          };
          qmSay(map[e] || ('مش قادر أحفظ: ' + e), true);
        }
      }).catch(function () { b.disabled = false; b.textContent = 'احفظ الإعدادات'; qmSay('مشكلة في الاتصال.', true); });
    };

    $('qToggle').onclick = function () {
      var b = this;
      toggleQuiz(id, b, function (okNow, why) {
        if (okNow) { setTimeout(function () { closeSheet(); }, 450); return; }
        if ($('qMsg')) { $('qMsg').textContent = why || 'التغيير ما اتأكدش.'; $('qMsg').className = 'msg bad'; }
        if (b) { b.textContent = isOpen(qById(id)) ? 'اقفل' : 'افتح'; }
      });
    };
    $('qRename').onclick = function () {
      var t = ($('qName').value || '').replace(/\s+/g, ' ').trim();
      if (t.length < 2) { $('qMsg').textContent = 'الاسم قصير أوي.'; return; }
      var b = this; b.disabled = true; b.textContent = 'بحفظ…';
      api('quizRename', { id: id, title: t }).then(function (r) {
        b.disabled = false; b.textContent = 'حفظ الاسم';
        if (r && r.ok) { q.title = t; renderQuizCards(); renderHero(); $('qMsg').textContent = 'اتحفظ الاسم.'; }
        else { $('qMsg').textContent = 'مش قادر أغيّر الاسم: ' + why(r, 'خطأ'); }
      }).catch(function () { b.disabled = false; b.textContent = 'حفظ الاسم'; $('qMsg').textContent = 'مشكلة في الاتصال.'; });
    };
    $('qSched').onclick = function () {
      function toSec(v) { if (!v) { return 0; } var d = new Date(v); var x = Math.floor(d.getTime() / 1000); return isNaN(x) ? 0 : x; }
      var oRaw = $('qOpen').value, cRaw = $('qClose').value;
      var o = toSec(oRaw), c = toSec(cRaw);
      if (cRaw && c && c <= o) { $('qMsg').textContent = 'وقت الإقفال لازم يكون بعد وقت الفتح — لو مش عايز قفل تلقائي سيب خانة الإقفال فاضية.'; return; }
      var b = this; b.disabled = true; b.textContent = 'بحفظ…';
      api('schedSet', { open: o, close: c, quiz: id }).then(function (r) {
        b.disabled = false; b.textContent = 'احفظ المواعيد';
        if (r && r.ok) {
          $('qMsg').textContent = 'اتحفظت المواعيد' + (o ? (' · يفتح ' + hm(o)) : '') + (c ? (' · يقفل ' + hm(c)) : '') + '.';
        } else { $('qMsg').textContent = 'مش قادر أحفظ المواعيد: ' + why(r, 'خطأ'); }
      }).catch(function () { b.disabled = false; b.textContent = 'احفظ المواعيد'; $('qMsg').textContent = 'مشكلة في الاتصال.'; });
    };
    api('schedGet', { quiz: id }).then(function (j) {
      if (!j || !j.ok || !j.sched) { return; }
      function fmt(v) { if (!v) { return ''; } var d = new Date(v * 1000); function p(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
      if ($('qOpen') && j.sched.open) { $('qOpen').value = fmt(j.sched.open); }
      if ($('qClose') && j.sched.close) { $('qClose').value = fmt(j.sched.close); }
      var saved = [];
      if (j.sched.open) { saved.push('يفتح ' + hm(j.sched.open)); }
      if (j.sched.close) { saved.push('يقفل ' + hm(j.sched.close)); }
      if ($('qMsg')) {
        if (j.sched.open && j.sched.close && Number(j.sched.close) <= Number(j.sched.open)) {
          $('qMsg').textContent = 'المواعيد المحفوظة متساوية أو معكوسة — الكويز هيفتح ويقفل في نفس اللحظة. ظبطها واحفظ تاني.';
        } else {
          $('qMsg').textContent = saved.length ? ('المحفوظ دلوقتي: ' + saved.join(' · ')) : 'مفيش مواعيد محفوظة للكويز ده — يفتح ويقفل بإيدك.';
        }
      }
    }).catch(function () { if ($('qMsg')) { $('qMsg').textContent = 'مش قادر أقرا المواعيد المحفوظة للكويز ده.'; } });
    $('qTrial').onclick = doTrial;
    $('qDel').onclick = async function () {
      api('quizDeletePreview', { id: id }).then(async function (pv) {
        if (!pv || !pv.ok) { alert('مش قادر أقرا الكويز ده.'); return; }
        var n = Number(pv.attempts) || 0;
        var what = n ? ('ومعاه ' + n + ' نتيجة طالب هتتشال معاه.') : 'ومفيش نتايج طلبة عليه.';
        var go = await qzConfirm({
          title: 'حذف الكويز؟',
          body: 'هيتشال «' + (pv.title || q.title || id) + '» خالص، ' + what + ' مفيش رجوع بعد كده.',
          ok: 'احذف', cancel: 'رجوع', danger: true
        });
        if (!go) { return; }
        api('quizDelete', { id: id }).then(function (r) {
          if (r && r.ok) { if (id === QUIZ) { QUIZ = ''; lsd(QK); } location.reload(); return; }
          var e = (r && r.error) || '';
          alert(e === 'live_quiz' ? 'الكويز مفتوح — اقفله الأول وبعدين احذفه.' : (e === 'last_quiz' ? 'ده آخر كويز عندك — مينفعش يتحذف.' : 'مش قادر أحذفه: ' + e));
        }).catch(function () { alert('مشكلة في الاتصال.'); });
      }).catch(function () { alert('مشكلة في الاتصال.'); });
    };
  }

  /* ---------- create ---------- */
  function openCreate() {
    setNav('quiz');
    var w = $('createWrap'), c = $('quizCards'), h = $('newQuizBtn');
    if (w) { w.hidden = false; }
    if (c) { c.hidden = true; }
    if (h) { h.hidden = true; }
    loadBooks(); loadMeta(QUIZ);
    var m = META[QUIZ] || {};
    if ($('newTitle') && !$('newTitle').value && m.title) { $('newTitle').value = m.title; }
    if ($('newSub') && !$('newSub').value && m.sub) { $('newSub').value = m.sub; }
    if ($('perA') && !$('perA').value && m.count) { $('perA').value = String(m.count); }
    if ($('minsA') && !$('minsA').value && m.minutes) { $('minsA').value = String(m.minutes); }
    window.scrollTo(0, 0);
  }
  function closeCreate() {
    var w = $('createWrap'), c = $('quizCards'), h = $('newQuizBtn');
    if (w) { w.hidden = true; }
    if (c) { c.hidden = false; }
    if (h) { h.hidden = false; }
  }
  if ($('newQuizBtn')) { $('newQuizBtn').onclick = openCreate; }
  if ($('backCreate')) { $('backCreate').onclick = closeCreate; }

  /* chapter phrasing: Arabic-Indic digits and word ordinals -> numbers */
  var ORD = { 'الحادي عشر': 11, 'الثاني عشر': 12, 'الثالث عشر': 13, 'الرابع عشر': 14, 'الخامس عشر': 15, 'السادس عشر': 16, 'السابع عشر': 17, 'الثامن عشر': 18, 'التاسع عشر': 19, 'الأول': 1, 'الاول': 1, 'الثاني': 2, 'الثالث': 3, 'الرابع': 4, 'الخامس': 5, 'السادس': 6, 'السابع': 7, 'الثامن': 8, 'التاسع': 9, 'العاشر': 10 };
  function arNum(s) {
    var out = String(s || '');
    out = out.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
    out = out.replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
    Object.keys(ORD).forEach(function (w) {
      out = out.split('الفصل ' + w).join('الفصل ' + ORD[w]);
      out = out.split('فصل ' + w).join('فصل ' + ORD[w]);
    });
    out = out.replace(/(^|\s)(واحد|اثنين|اتنين|ثلاثة|تلاتة|أربعة|اربعة|خمسة|ستة|سبعة|ثمانية|تمانية|تسعة|عشرة)(\s|$)/g, function (m, a, w, b) {
      var map = { 'واحد': 1, 'اثنين': 2, 'اتنين': 2, 'ثلاثة': 3, 'تلاتة': 3, 'أربعة': 4, 'اربعة': 4, 'خمسة': 5, 'ستة': 6, 'سبعة': 7, 'ثمانية': 8, 'تمانية': 8, 'تسعة': 9, 'عشرة': 10 };
      return a + map[w] + b;
    });
    return out.replace(/\s+/g, ' ').trim();
  }
  function arOrd_(n) {
    var w = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر'];
    return w[n] || String(n);
  }
  function cleanTitle_(t) {
    var s = String(t || '').replace(/[أإآٱ]/g, 'ا').replace(/\s+/g, ' ').trim();
    return s.replace(/[.,:;\-]+$/, '').trim();
  }
  var lastPrefill = '';
  function prefillTitle(diag) {
    var chs = (diag && diag.chapters) || [];
    if (!chs.length) { return; }
    var nm = chs.length === 1
      ? ('الفصل ' + arOrd_(chs[0].no) + (cleanTitle_(chs[0].title) ? (': ' + cleanTitle_(chs[0].title)) : ''))
      : ('مراجعة من الفصل ' + arOrd_(chs[0].no) + ' إلى الفصل ' + arOrd_(chs[chs.length - 1].no));
    var box = $('newTitle');
    if (!box) { return; }
    var cur = (box.value || '').trim();
    var meta = ((META[QUIZ] || {}).title || '').trim();
    if (cur && cur !== lastPrefill && cur !== meta) { return; }
    box.value = nm; lastPrefill = nm;
  }
  function whyEmpty(diag, ch, gtype, glevel) {
    var d = diag || {};
    var tName = { mcq: 'اختيار من متعدد', tf: 'صح وغلط', essay: 'مقالية', mixed: 'متنوعة' }[gtype] || 'اختيار من متعدد';
    var g = d.gen || null;
    var found = d.found || [];
    if (!d.sliced) {
      var s = 'مش لاقي الفصل المطلوب: «' + ch + '»';
      if (d.want && d.want.from) { s += ' (فهمت منه ' + d.want.from + (d.want.to && d.want.to !== d.want.from ? '–' + d.want.to : '') + ')'; }
      s += '.';
      if (found.length) { s += ' الملف فيه ' + found.length + ' فصل: من ' + Math.min.apply(null, found) + ' إلى ' + Math.max.apply(null, found) + '.'; }
      if (d.reason === 'no_toc') { s = 'الملف مافيهوش فهرس فصول أقراه. جرّب ملف فيه فهرس، أو اكتب الفصل بأرقام الصفحات.'; }
      return s;
    }
    var s2 = 'لقيت المادة (' + ((d.pages && d.pages.first) ? ('صفحات ' + d.pages.first + '–' + d.pages.last + '، ') : '') + 'حوالي ' + Math.round(((d.sliceInfo && d.sliceInfo.to - d.sliceInfo.from) || 0) / 1000) + ' ألف حرف)، بس مكفّتش لأسئلة ' + tName + '.';
    if (g && g.errs && g.errs.length) { s2 += ' والتوليد رجع خطأ: ' + String(g.errs[0]).slice(0, 70) + '.'; }
    else if (g && g.made === 0) { s2 += ' مقدرتش أطلع أسئلة من النص ده.'; }
    else if (!g) { s2 += ' ومفتاح التوليد مش متظبط على السيرفر.'; }
    return s2;
  }

  /* ---------- books ---------- */
  var BOOKS = [];
  function bookById(id) { for (var i = 0; i < BOOKS.length; i++) { if (BOOKS[i].id === id) { return BOOKS[i]; } } return null; }
  function renderBooks() {
    var sel = $('bookSel'), rows = $('bookRows'), info = $('bookInfo');
    if (!sel) { return; }
    if (!BOOKS.length) {
      sel.innerHTML = '<option value="">مفيش كتب محفوظة لسه</option>';
      if (rows) { rows.innerHTML = ''; }
      if (info) { info.textContent = 'ارفع كتاب من تحت وهو يفضل محفوظ عندك.'; }
      return;
    }
    sel.innerHTML = BOOKS.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.name) + '</option>'; }).join('');
    if (rows) {
      rows.innerHTML = BOOKS.map(function (b) {
        return '<div class="bookrow"><span class="bname">' + esc(b.name) + '</span><span class="bmeta">' + ((b.chapters || []).length ? ((b.chapters || []).length + ' فصل') : '') + '</span>' +
          '<button class="xdel" data-id="' + esc(b.id) + '" type="button" title="امسح الكتاب">×</button></div>';
      }).join('');
      Array.prototype.forEach.call(rows.querySelectorAll('.xdel'), function (btn) {
        btn.onclick = function () { delBook(btn.getAttribute('data-id')); };
      });
    }
    var keep = ls('qz_book');
    if (keep && bookById(keep)) { sel.value = keep; }
    showBook();
  }
  function showBook() {
    var sel = $('bookSel'), info = $('bookInfo'); if (!sel) { return; }
    var b = bookById(sel.value);
    if (!b) { if (info) { info.textContent = ''; } return; }
    var chs = b.chapters || [];
    var txt = 'الفصول: ' + chs.length + ' · حوالي ' + Math.round((b.chars || 0) / 1000) + ' ألف حرف';
    if (chs.length) {
      txt += ' — ' + chs.slice(0, 8).map(function (c) { return 'فصل ' + c.no + (c.page ? (' (ص ' + c.page + ')') : ''); }).join(' · ') + (chs.length > 8 ? ' …' : '');
    }
    if (info) { info.textContent = txt; }
    ls('qz_book', b.id);
  }
  function loadBooks() {
    return api('books').then(function (r) { if (r && r.ok && r.list) { BOOKS = r.list; renderBooks(); } }).catch(function () { var bm = $('bookMsg'); if (bm) { bm.textContent = 'مش قادر أجيب مكتبتك — جرّب تحديث الصفحة.'; } });
  }
  async function delBook(id) {
    var bk = bookById(id); if (!bk) { return; }
    var go = await qzConfirm({ title: 'حذف الكتاب؟', body: 'هيتشال «' + bk.name + '» من مكتبتك. الكويزات اللي عملتها منه مش هتتأثر.', ok: 'احذف', cancel: 'رجوع', danger: true });
    if (!go) { return; }
    api('bookDel', { id: id }).then(function (r) {
      if (r && r.ok) { var m = $('bookMsg'); if (m) { m.textContent = 'اتمسح: ' + bk.name; } loadBooks(); }
      else { var m2 = $('bookMsg'); if (m2) { m2.textContent = 'مش قادر أمسحه: ' + why(r, 'خطأ'); } }
    }).catch(function () { var m3 = $('bookMsg'); if (m3) { m3.textContent = 'مشكلة في الاتصال — الكتاب زي ما هو.'; } });
  }
  if ($('bookSel')) { $('bookSel').onchange = showBook; }
  if ($('bookAddBtn')) {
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
          if (!r || !r.ok) { $('bookMsg').textContent = 'مش قادر أحفظ الكتاب: ' + why(r, 'خطأ'); return; }
          $('bookMsg').textContent = 'اتحفظ: ' + (r.book.name || nm) + ' — ' + (r.book.chapters || []).length + ' فصل.';
          $('bookFile').value = ''; $('bookName').value = '';
          loadBooks();
        }).catch(function () { b.disabled = false; b.textContent = 'احفظ الكتاب في مكتبتي'; $('bookMsg').textContent = 'مشكلة في الاتصال — الكتاب الكبير محتاج نت ثابت.'; });
      };
      fr.onerror = function () { b.disabled = false; b.textContent = 'احفظ الكتاب في مكتبتي'; $('bookMsg').textContent = 'مش قادر أقرا الملف من الجهاز.'; };
      fr.readAsDataURL(f);
    };
  }

  /* ---------- generate ---------- */
  var draft = null;
  if ($('extractBtn')) {
    $('extractBtn').onclick = function () {
      var bk = bookById($('bookSel').value);
      var raw = ($('chNo').value || '').trim();
      var ch = arNum(raw);
      if (!bk) { $('extractMsg').textContent = 'اختار كتاب من المكتبة الأول — لو مفيش، ارفع كتاب من «أضف كتاب جديد».'; return; }
      if (!ch) { $('extractMsg').textContent = 'اكتب الفصل أو الصفحات: «الفصل الأول» أو «١٩» أو «من الفصل 6 إلى 10».'; return; }
      var gtype = $('genType').value, glevel = $('genLevel').value;
      var b = this; b.disabled = true; b.textContent = 'بنولّد الأسئلة…';
      /* العدد الذي يطلبه هو عدد الأسئلة التي تُولَّد، لا رقم يختاره الباني */
      var wantRaw = String(($('genCount') || {}).value || '').replace(/[^\d]/g, '');
      var want = Math.max(5, Math.min(300, Number(wantRaw) || 40));
      if ($('genCount')) { $('genCount').value = String(want); }
      var all = [], seen = {}, k = 0, total = 1, diag = null, first = true, errs = [], sweeps = 0, lastLen = -1, CAP = want, bad = 0, temp = 0.5;
      /* سؤال بلا نص أو بأقل من اختيارين مش سؤال: ميتحطش في القائمة أصلًا */
      function usable(q) {
        var txt = String((q && (q.q != null ? q.q : (q.text != null ? q.text : q.question))) || '').trim();
        var tp = String((q && (q.t || q.type)) || 'mcq');
        var os = (q && (q.o || q.options)) || [];
        var real = 0;
        for (var i4 = 0; i4 < os.length; i4++) {
          var o = os[i4];
          var so = (o && typeof o === 'object') ? String(o.t != null ? o.t : (o.text != null ? o.text : '')) : String(o == null ? '' : o);
          if (so.trim().length >= 2) { real++; }
        }
        /* نص قصير أو اختيارات من حرف واحد = قالب فاضي، مش سؤال */
        if (txt.length < 15) { return false; }
        if (tp !== 'essay' && real < 2) { return false; }
        return true;
      }
      /* الخادم ممكن يرجّع الاختيارات كائنات: نوحّدها نصوص قبل العرض */
      function tidy(q) {
        var txt = String((q.q != null ? q.q : (q.text != null ? q.text : q.question)) || '').trim();
        var tp = String(q.t || q.type || 'mcq');
        if (tp !== 'essay' && tp !== 'tf') { tp = 'mcq'; }
        var os = (q.o || q.options || []).map(function (o) {
          return (o && typeof o === 'object') ? String(o.t != null ? o.t : (o.text != null ? o.text : '')).trim() : String(o == null ? '' : o).trim();
        });
        var a = (q.a != null ? q.a : (q.k != null ? q.k : -1));
        return { q: txt, o: os, a: Number(a), t: tp, e: String(q.e || q.explain || '').trim(), k: String(q.kd || '').trim() };
      }
      function addQs(qs) {
        var added = 0;
        for (var i2 = 0; i2 < qs.length; i2++) {
          var q = qs[i2];
          if (!usable(q)) { bad++; continue; }
          var tq = tidy(q);
          var key = String(tq.q).replace(/[^\u0621-\u064Aa-z0-9 ]/g, '').replace(/\s+/g, ' ').slice(0, 80);
          if (!key || seen[key]) { continue; }
          seen[key] = 1; all.push(tq); added++;
          if (all.length >= CAP) { break; }
        }
        return added;
      }
      function loop() {
        if (all.length >= CAP) { return Promise.resolve('cap'); }
        if (k >= total) {
          sweeps++;
          if (sweeps > 6 || all.length === lastLen) { return Promise.resolve('short'); }
          lastLen = all.length; k = 0; temp = 0.85;
        }
        var per = Math.max(3, Math.min(10, CAP - all.length));
        return api('bookGen', { bookId: bk.id, chapter: ch, chunkIndex: k, opts: { per: per, type: gtype, level: glevel, temp: temp } }).then(function (r) {
          if (!r || !r.ok) { errs.push(String((r && r.error) || 'gen').slice(0, 30)); k++; return loop(); }
          if (first) {
            first = false; diag = r.diag || null;
            if (!r.sliced) { return Promise.resolve('noslice'); }
            total = r.totalChunks || 1;
            prefillTitle(diag);
          }
          var qs = r.questions || [];
          if (!qs.length && r.err) { errs.push(String(r.err).slice(0, 30)); }
          addQs(qs);
          $('genProg').textContent = 'ولّدت ' + all.length + ' من ' + want + ' سؤال…';
          k++;
          return loop();
        });
      }
      loop().then(function (st) {
        b.disabled = false; b.textContent = 'ولّد الأسئلة';
        if (st === 'noslice') { $('genProg').textContent = ''; $('extractMsg').textContent = whyEmpty({ sliced: false, diag: diag }, ch, gtype, glevel); return; }
        if (!all.length) {
          $('genProg').textContent = '';
          if (bad) { $('extractMsg').textContent = 'التوليد رجّع ' + bad + ' سؤال ناقص (نص قصير أو اختيارات فاضية) — مفيش حاجة اتضافت. جرّب فصل تاني أو كتاب تاني.'; return; }
          if (errs.length) { $('extractMsg').textContent = 'خدمة التوليد مشغولة دلوقتي (' + errs[0] + '). دوس «ولّد الأسئلة» تاني بعد دقيقة.'; return; }
          $('extractMsg').textContent = whyEmpty({ sliced: true, diag: diag, gen: { made: 0 } }, ch, gtype, glevel);
          return;
        }
        all.forEach(function (q, i3) { q.n = i3 + 1; });
        /* السطر بيقول اللي اتولد فعلًا، مش اللي اتطلب */
        $('genProg').textContent = 'تم: ' + all.length + ' من ' + want + ' سؤال';
        if (all.length < want) {
          $('extractMsg').textContent = 'التوليد وقف عند ' + all.length + ' من ' + want + ' سؤال — الفصل مش كفاية للعدد ده. جرّب فصل تاني أو عدد أقل.' +
            (bad ? (' و' + bad + ' سؤال رجع ناقص واتشال.') : '');
        } else {
          $('extractMsg').textContent = 'راجع كل سؤال وعدّل أو اشيل اللي مش عاجبك، وبعدها انشر.' + (bad ? (' (' + bad + ' سؤال رجع ناقص واتشال.)') : '');
        }
        draft = { count: all.length, questions: all, sliced: true };
        renderReview(draft);
      }).catch(function (e) {
        b.disabled = false; b.textContent = 'ولّد الأسئلة';
        $('genProg').textContent = '';
        $('extractMsg').textContent = 'وقف التوليد: ' + String((e && e.message) || e) + '. جرّب تاني، أو جرّب مادة أقصر.';
      });
    };
  }
  function renderReview(p) {
    var w = $('reviewWrap'); if (!w) { return; }
    w.hidden = false;
    var noAns = (p.questions || []).filter(function (q) { return String(q.t || 'mcq') !== 'essay' && (q.a === null || q.a === undefined); }).length;
    var txt = 'راجع كل سؤال. ';
    if (noAns) { txt += 'في ' + noAns + ' سؤال ملقيتلوش إجابة صح — لازم تحددها قبل النشر. '; }
    $('reviewWarn').textContent = txt;
    $('reviewCount').textContent = p.questions.length + ' سؤال';
    $('reviewList').innerHTML = (p.questions || []).map(function (q, i) {
      var tp = String(q.t || 'mcq');
      var badge = tp === 'essay' ? '<span class="chip brand">مقالي</span>' : (tp === 'tf' ? '<span class="chip">صح وغلط</span>' : '');
      var h = '<div class="qitem" data-i="' + i + '" data-t="' + tp + '">' +
        '<button class="qv" type="button" aria-expanded="false">' +
        '<span class="qvh"><span class="qn">سؤال ' + (i + 1) + badge + '</span><span class="qch">تعديل</span></span>' +
        '<span class="qt">' + esc(q.q || '') + '</span>' +
        '<span class="qa">' + esc(ansLine(q)) + '</span>' +
        '</button>' +
        '<div class="qe">';
      h += '<input type="text" data-f="q" value="' + esc(q.q) + '">';
      if (tp === 'essay') {
        h += '<input type="text" data-f="k" placeholder="نقاط الإجابة النموذجية (تظهرلك إنت بس)" value="' + esc(q.k || '') + '">';
      } else {
        h += '<div class="opts">' + (q.o || []).map(function (o, j) {
          return '<div class="opt"><input type="radio" name="a' + i + '" data-f="a" value="' + j + '"' + (q.a === j ? ' checked' : '') + '>' +
            '<input type="text" data-f="o" data-j="' + j + '" value="' + esc(o) + '"></div>';
        }).join('') + '</div>';
      }
      h += '<input type="text" data-f="e" placeholder="الشرح (اختياري)" value="' + esc(q.e || '') + '"></div></div>';
      return h;
    }).join('');
    /* سطر واحد يقول الإجابة الصح: الصفحة تفضل قصيرة والتفاصيل تفتح بالضغط */
    Array.prototype.forEach.call($('reviewList').querySelectorAll('.qitem'), function (it) {
      var head = it.querySelector('.qv');
      function refresh() {
        var t = it.querySelector('.qt'), a = it.querySelector('.qa');
        var qi = it.querySelector("input[data-f='q']");
        var tp2 = it.getAttribute('data-t') || 'mcq';
        if (t && qi) { t.textContent = qi.value; }
        if (a) { a.textContent = ansLine(collectOne(it)); }
      }
      head.onclick = function () {
        var open = it.classList.toggle('open');
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
        head.querySelector('.qch').textContent = open ? 'إغلاق' : 'تعديل';
        if (!open) { refresh(); }
      };
      it.addEventListener('input', function () { if (!it.classList.contains('open')) { refresh(); } });
      it.addEventListener('change', function () { refresh(); });
    });
  }
  /* سطر الإجابة المختصرة لسؤال واحد */
  function ansLine(q) {
    if (!q) { return ''; }
    if (String(q.t) === 'essay') { return 'سؤال مقالي — بيتصحح يدوي.'; }
    var os = q.o || [];
    if (q.a >= 0 && os[q.a]) { return 'الإجابة الصح: ' + os[q.a]; }
    return 'محددتش الإجابة الصح لسه.';
  }
  function collectOne(n) {
    var q = n.querySelector("input[data-f='q']");
    var tp = n.getAttribute('data-t') || 'mcq';
    var e = n.querySelector("input[data-f='e']");
    if (tp === 'essay') {
      var kn = n.querySelector("input[data-f='k']");
      return { q: q ? q.value.trim() : '', o: [], a: -1, t: 'essay', k: kn ? kn.value.trim() : '', e: e ? e.value.trim() : '' };
    }
    var opts = [], a = -1;
    Array.prototype.forEach.call(n.querySelectorAll("input[data-f='o']"), function (o) {
      var v = o.value.trim();
      if (v) { if (o.closest('.opt').querySelector("input[data-f='a']").checked) { a = opts.length; } opts.push(v); }
    });
    return { q: q ? q.value.trim() : '', o: opts, a: a, t: tp, e: e ? e.value.trim() : '' };
  }
  function collectReview() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('#reviewList .qitem'), function (n) {
      var q = n.querySelector("input[data-f='q']").value.trim();
      var opts = [], a = -1;
      Array.prototype.forEach.call(n.querySelectorAll("input[data-f='o']"), function (o) {
        var v = o.value.trim();
        if (v) { if (o.closest('.opt').querySelector("input[data-f='a']").checked) { a = opts.length; } opts.push(v); }
      });
      var e = n.querySelector("input[data-f='e']").value.trim();
      var tp = n.getAttribute('data-t') || 'mcq';
      if (tp === 'essay') {
        var kn = n.querySelector("input[data-f='k']");
        out.push({ q: q, o: [], a: -1, t: 'essay', k: (kn ? kn.value.trim() : ''), e: e });
        return;
      }
      out.push({ q: q, o: opts, a: a, t: tp, e: e });
    });
    return out;
  }
  if ($('publishBtn')) {
    $('publishBtn').onclick = function () {
      var qs = collectReview();
      var bad = qs.filter(function (q) { return String(q.t) === 'essay' ? q.q.length < 8 : (q.q.length < 8 || q.o.length < 2 || !(q.a >= 0)); });
      if (bad.length) { $('pubMsg').textContent = 'في ' + bad.length + ' سؤال ناقص (نص أو اختيارات أو الإجابة الصح).'; return; }
      var perRaw = String($('perA').value || '').replace(/[^\d]/g, '');
      var perN = Number(perRaw);
      var clamped = '';
      /* رقمه هو الأساس، لكن مفيش رقم يمنع النشر: بنعدّله ونقول له، ولا بنرمي إيرور */
      if (perRaw && perN > qs.length) { perN = qs.length; clamped = 'البنك فيه ' + qs.length + ' سؤال، فهياخد كلهم.'; }
      if (perRaw && perN > 0 && perN < 5) { perN = Math.min(5, qs.length); clamped = 'أقل عدد مسموح 5 لكل طالب.'; }
      if (perRaw && !(perN > 0)) { perN = 0; }
      if (clamped) { $('perA').value = String(perN); $('pubMsg').textContent = clamped; }
      var b = this; b.disabled = true; b.textContent = 'بنشر…';
      var perV = Number($('perA').value.trim()) || 0, minV = Number($('minsA').value.trim()) || 0;
      api('publish', {
        questions: qs,
        /* نفس الإعدادات مرتين: جوه meta وبرّه، عشان أي شكل الخادم بيقراه يوصله */
        title: $('newTitle').value.trim(), sub: $('newSub').value.trim(),
        perAttempt: perV, minutes: minV, chapter: ($('chNo').value || '').trim(),
        meta: {
          title: $('newTitle').value.trim(), sub: $('newSub').value.trim(),
          perAttempt: perV, minutes: minV,
          chapter: ($('chNo').value || '').trim()
        }
      }).then(function (r) {
        b.disabled = false; b.textContent = 'انشر الكويز';
        if (!r || !r.ok) { $('pubMsg').textContent = 'مش قادر أنشر: ' + why(r, 'خطأ'); return; }
        /* الخادم قد لا يرجّع الأعداد: نأخذها من اللي أدخله هو، ولا نطبع undefined */
        var nQ = Number(r.count || r.questions || qs.length) || qs.length;
        var nP = Number(r.perAttempt || r.per || 0) || Number($('perA').value.trim()) || 0;
        $('pubMsg').textContent = 'تم النشر: ' + nQ + ' سؤال' + (nP ? '، ' + nP + ' لكل طالب.' : '.');
        $('reviewWrap').hidden = true; $('reviewList').innerHTML = ''; draft = null;
        api('quizzes').then(function (qj) {
          if (qj && qj.ok && qj.liveId) {
            ls(QK, qj.liveId);
            return api('adminClose', { on: false, quiz: qj.liveId, quizId: qj.liveId }).then(function () { setTimeout(function () { location.reload(); }, 600); })
              .catch(function () { setTimeout(function () { location.reload(); }, 600); });
          }
          setTimeout(function () { location.reload(); }, 600);
        }).catch(function () { setTimeout(function () { location.reload(); }, 600); });
      }).catch(function () { b.disabled = false; b.textContent = 'انشر الكويز'; $('pubMsg').textContent = 'مشكلة في الاتصال.'; });
    };
  }
  if ($('cancelPub')) { $('cancelPub').onclick = function () { $('reviewWrap').hidden = true; $('reviewList').innerHTML = ''; draft = null; }; }

  /* ---------- export ---------- */
  if ($('expBtn')) {
    $('expBtn').onclick = function () {
      var b = this; b.disabled = true;
      api('adminReport', { order: 'time', quiz: QUIZ }).then(function (j) {
        b.disabled = false;
        if (!j || !j.ok || !j.html) { alert('مش قادر أجهّز الكشف دلوقتي.'); return; }
        var html = String(j.html);
        var h1 = ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]*>/g, '');
        var qn = h1.replace(/^\s*كشف درجات كويز\s*:?\s*/, '').split(/—|&#8212;|&mdash;/)[0].trim();
        var m = html.match(/<b>\s*(\d+)\s*<\/b>\s*<span>\s*طالب\s*سلّم\s*الكويز/);
        if (m && Number(m[1]) === 0) { alert(qn ? ('مفيش نتايج على «' + qn + '» لسه') : 'مفيش نتايج على الكويز ده لسه'); return; }
        var wrap = document.createElement('div');
        wrap.className = 'repwrap';
        var bar = document.createElement('div'); bar.className = 'bar';
        var back = document.createElement('button'); back.className = 'btn'; back.textContent = 'رجوع للوحة';
        back.onclick = function () { wrap.remove(); };
        var dl = document.createElement('button'); dl.className = 'btn sec'; dl.textContent = 'تنزيل PDF';
        dl.onclick = function () {
          if (dl.disabled) { return; }
          dl.disabled = true; var lbl = dl.textContent; dl.textContent = 'بينزّل…';
          api('adminPdf', { order: 'time', quizId: QUIZ }).then(function (k) {
            if (!k || !k.ok || !k.b64) { throw new Error('no pdf'); }
            var s = atob(k.b64), n = s.length, u8 = new Uint8Array(n);
            for (var i = 0; i < n; i++) { u8[i] = s.charCodeAt(i); }
            var url = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
            var a = document.createElement('a'); a.href = url; a.download = 'كشف-الطلاب.pdf'; a.rel = 'noopener';
            document.body.appendChild(a); a.click();
            setTimeout(function () { try { a.remove(); URL.revokeObjectURL(url); } catch (e) { } }, 60000);
            dl.disabled = false; dl.textContent = lbl;
          }).catch(function () { dl.disabled = false; dl.textContent = 'مش قادر — جرّب تاني'; setTimeout(function () { dl.textContent = lbl; }, 2500); });
        };
        bar.appendChild(back); bar.appendChild(dl);
        var fr = document.createElement('iframe'); fr.srcdoc = html;
        wrap.appendChild(bar); wrap.appendChild(fr);
        document.body.appendChild(wrap);
      }).catch(function () { b.disabled = false; alert('مشكلة في الاتصال.'); });
    };
  }

  /* ---------- settings ---------- */
  var STUDENT_URL = 'https://tinyurl.com/DrEngAhmedHossam';
  function renderSettings() {
    var box = $('setAccount'); if (!box) { return; }
    var av = ls('qz_avatar');
    box.innerHTML = '<div class="row" style="padding-top:0">' +
      '<div class="ava' + (av ? '' : ' brand') + '" id="setAva" style="width:48px;height:48px;font-size:14px;' + (av ? ('background-image:url(\'' + av + '\');background-size:cover;background-position:center;') : '') + '">' + (av ? '' : 'أح') + '</div>' +
      '<div class="k" style="margin-inline-start:12px"><b>م. أحمد حسام</b><span>لوحة المشرف · حساب جوجل واحد بس</span></div>' +
      '<button class="btn sec sm" id="avaBtn" type="button">' + (av ? 'غيّر' : 'صورة') + '</button></div>' +
      '<button class="btn danger full" id="outBtn" type="button">تسجيل الخروج</button>';
    if ($('outBtn')) { $('outBtn').onclick = function () { qzConfirm({ title: 'تخرج من اللوحة؟', body: 'هترجع تسجّل دخول تاني على الجهاز ده.', ok: 'اخرج', cancel: 'رجوع' }).then(function (ok) { if (ok) { doLogout(); } }); }; }
    if ($('avaBtn')) { $('avaBtn').onclick = pickAvatar; }
    var bn = $('buildNum');
    if (bn) { bn.textContent = (window.QZ_ADMIN_BUILD || '—') + ' · ' + (window.QZ_BUILD || ''); }
    var lt = $('linkTxt'); if (lt) { lt.textContent = STUDENT_URL.replace('https://', ''); }
    var th = $('themeToggle'); if (th) { th.setAttribute('aria-checked', document.documentElement.getAttribute('data-theme') === 'dark' ? 'true' : 'false'); }
  }
  function applyTheme(dark) {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    ls(TK, dark ? 'dark' : 'light');
    var mt = document.querySelector('meta[name=theme-color]');
    if (mt) { mt.setAttribute('content', dark ? '#00161b' : '#f2f7f8'); }
    var th = $('themeToggle'); if (th) { th.setAttribute('aria-checked', dark ? 'true' : 'false'); }
  }
  if ($('themeToggle')) { $('themeToggle').onclick = function () { applyTheme(document.documentElement.getAttribute('data-theme') !== 'dark'); }; }
  if ($('linkCopy')) {
    $('linkCopy').onclick = function () {
      var b = this;
      function done() { b.textContent = 'اتنسخ'; setTimeout(function () { b.textContent = 'انسخ'; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(STUDENT_URL).then(done).catch(done); }
      else { try { var i = document.createElement('input'); i.value = STUDENT_URL; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); done(); } catch (e) { alert(STUDENT_URL); } }
    };
  }
  if ($('linkOpen')) { $('linkOpen').onclick = function () { window.open(STUDENT_URL, '_blank'); }; }
  if ($('reloadBtn')) { $('reloadBtn').onclick = function () { location.reload(); }; }
  if ($('bellBtn')) { $('bellBtn').onclick = function () { setNav('settings'); }; }
  if ($('acctBtn')) { $('acctBtn').onclick = function () { setNav('settings'); }; }
  if ($('bkBtn')) {
    $('bkBtn').onclick = function () {
      var b = this; b.disabled = true; $('bkMsg').textContent = 'بعمل نسخة…';
      api('backupNow').then(function (j) {
        b.disabled = false;
        $('bkMsg').textContent = (j && j.ok) ? ('اتعملت نسخة: ' + j.name + ' — محفوظ عندك ' + j.kept + ' نسخة.') : 'مش قادر أعمل نسخة دلوقتي.';
      }).catch(function () { b.disabled = false; $('bkMsg').textContent = 'مشكلة في الاتصال.'; });
    };
  }
  if ($('setupBtn')) {
    $('setupBtn').onclick = function () {
      var b = this; b.disabled = true; $('bkMsg').textContent = 'بجهّز…';
      api('setupTriggers').then(function (j) {
        b.disabled = false;
        $('bkMsg').textContent = (j && j.ok) ? 'التجهيز شغال — نسخة يومية 3 الفجر، وفحص المواعيد كل دقيقة.' : 'مش قادر أجهّز دلوقتي.';
      }).catch(function () { b.disabled = false; $('bkMsg').textContent = 'مشكلة في الاتصال.'; });
    };
  }
  function doTrial() {
    var b = $('trialBtn') || $('qTrial');
    if (b) { b.disabled = true; }
    var tm = $('trialMsg'); if (tm) { tm.textContent = 'بجهّز التجربة…'; }
    api('trialStart').then(function (j) {
      if (b) { b.disabled = false; }
      if (!j || !j.ok) { if (tm) { tm.textContent = 'مش قادر أجهّز التجربة دلوقتي.'; } return; }
      if (tm) { tm.textContent = 'اتفتحت تجربة في تاب جديد — مفيش صف بيتسجل.'; }
      window.open('https://engdrahmedhossam.github.io/?trial=' + j.trial, '_blank');
    }).catch(function () { if (b) { b.disabled = false; } if (tm) { tm.textContent = 'مشكلة في الاتصال.'; } });
  }
  if ($('trialBtn')) { $('trialBtn').onclick = doTrial; }

  /* avatar picker (device-local) */
  function pickAvatar() {
    var inp = $('qzAvaFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'qzAvaFile';
      inp.style.cssText = 'position:fixed;left:-9999px';
      document.body.appendChild(inp);
      inp.onchange = function () {
        var f = (inp.files && inp.files[0]) || null;
        if (!f) { return; }
        var fr = new FileReader();
        fr.onload = function () {
          var img = new Image();
          img.onload = function () {
            try {
              var S = 200, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
              var cx = cv.getContext('2d'), side = Math.min(img.width, img.height);
              cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
              ls('qz_avatar', cv.toDataURL('image/jpeg', 0.86));
              applyAvatar(); renderSettings();
            } catch (e) { }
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
  function applyAvatar() {
    var b = $('acctBtn'); if (!b) { return; }
    var v = ls('qz_avatar');
    if (v) { b.style.backgroundImage = 'url("' + v + '")'; b.style.backgroundSize = 'cover'; b.style.backgroundPosition = 'center'; b.textContent = ''; }
    else { b.style.backgroundImage = ''; b.textContent = 'أح'; }
  }

  /* ---------- sheet plumbing ---------- */
  /* the sheet and the board must not be rebuilt under the finger: while a sheet is open,
     or while the page is being scrolled, the poll only stores the data and the markup is
     painted once the finger stops. */
  var SHEET = { open: 0, kind: '' };
  var HOLD = { on: 0, dirty: 0, t: null };
  function holdPaint() {
    HOLD.on = 1;
    clearTimeout(HOLD.t);
    HOLD.t = setTimeout(function () {
      HOLD.on = 0;
      if (HOLD.dirty && !SHEET.open) { HOLD.dirty = 0; renderStats(); }
    }, 320);
  }
  document.addEventListener('scroll', holdPaint, true);
  document.addEventListener('touchmove', holdPaint, { passive: true });
  document.addEventListener('wheel', holdPaint, { passive: true });

  function sheetOpen(html, kind) {
    var sh = $('sheet'), sc = $('scrim');
    if (!sh || !sc) { return; }
    sh.innerHTML = '<div class="grab"></div><button class="close" id="sheetX" type="button" aria-label="اقفل">×</button>' + html;
    sh.hidden = false; sc.hidden = false;
    SHEET.open = 1;
    SHEET.kind = kind || '';
    sc.onclick = closeSheet;
    if ($('sheetX')) { $('sheetX').onclick = closeSheet; }
  }
  function closeSheet() {
    var sh = $('sheet'), sc = $('scrim');
    if (sh) { sh.hidden = true; sh.innerHTML = ''; }
    if (sc) { sc.hidden = true; }
    SHEET.open = 0;
    SHEET.kind = '';
    if (HOLD.dirty) { HOLD.dirty = 0; renderStats(); }
  }

  /* ---------- site background (his pick, saved server-side) ---------- */
  function bgPost(body) {
    body.admin = SESS; body.did = DEV;
    return fetch(EXEC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', cache: 'no-store' }).then(function (r) { return r.json(); });
  }
  function lum(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    var r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function applyBg(bg) {
    var st = $('qzBgStyle');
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
  var COLORS = [['#0d1f33', 'كحلي'], ['#101820', 'جرافيت'], ['#14302a', 'زمردي'], ['#241a33', 'بنفسجي'], ['#2a2118', 'بني داكن'], ['#0f2733', 'تركواز'], ['#1b1f3a', 'نيلي'], ['#3a1d24', 'نبيتي'], ['#2b1c2f', 'توتي']];
  function svgUrl(s) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }
  var SHAPES = [
    ['نقاط', "<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><circle cx='6' cy='6' r='2' fill='#dcbc73' fill-opacity='.30'/></svg>", '36px'],
    ['موجات', "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='56'><path d='M0 28 Q30 4 60 28 T120 28' fill='none' stroke='#dcbc73' stroke-opacity='.22' stroke-width='2'/></svg>", '120px'],
    ['شبكة', "<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46'><path d='M46 0H0V46' fill='none' stroke='#dcbc73' stroke-opacity='.13' stroke-width='1'/></svg>", '46px'],
    ['أرابيسك', "<svg xmlns='http://www.w3.org/2000/svg' width='84' height='84'><path d='M42 2 L82 42 L42 82 L2 42 Z' fill='none' stroke='#dcbc73' stroke-opacity='.17'/><circle cx='42' cy='42' r='11' fill='none' stroke='#dcbc73' stroke-opacity='.18'/></svg>", '84px'],
    ['دوائر', "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><circle cx='40' cy='46' r='33' fill='#dcbc73' fill-opacity='.07'/><circle cx='112' cy='104' r='45' fill='#6cc3b3' fill-opacity='.06'/></svg>", '160px'],
    ['خطوط', "<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'><path d='M0 26 L26 0' stroke='#dcbc73' stroke-opacity='.16' stroke-width='1.4'/></svg>", '26px']
  ];
  function bgSave(bg) {
    applyBg(bg);
    bgPost({ action: 'bgSet', bg: bg }).then(function (j) { if (!j || !j.ok) { alert('مش قادر أحفظ الخلفية — جرّب تاني.'); } }).catch(function () { alert('مشكلة في الاتصال.'); });
  }
  function openBgSheet() {
    var h = '<h3>خلفية الموقع</h3><div class="meta">بتظهر للطلبة كمان على صفحة الكويز.</div>' +
      '<div class="cardhd" style="margin-top:16px"><b>ألوان</b></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px">' +
      COLORS.map(function (c) { return '<button type="button" data-bgc="' + c[0] + '" style="height:52px;border-radius:14px;background:' + c[0] + ';box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)"></button>'; }).join('') + '</div>' +
      '<div class="cardhd" style="margin-top:16px"><b>أشكال</b></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' +
      SHAPES.map(function (s, i) { return '<button type="button" data-bgs="' + i + '" style="height:70px;border-radius:14px;background:#0d1f33 url(\'' + svgUrl(s[1]) + '\');background-size:' + s[2] + ';position:relative"><span style="position:absolute;inset-inline-start:6px;bottom:4px;font-size:10.5px;color:#e9d9ae">' + s[0] + '</span></button>'; }).join('') + '</div>' +
      '<button class="btn sec full" id="bgReset" type="button">رجّع الخلفية الأصلية</button>';
    sheetOpen(h);
    Array.prototype.forEach.call(document.querySelectorAll('[data-bgc]'), function (b) {
      b.onclick = function () { bgSave({ kind: 'color', value: b.getAttribute('data-bgc') }); closeSheet(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-bgs]'), function (b) {
      b.onclick = function () {
        var s = SHAPES[Number(b.getAttribute('data-bgs'))];
        bgSave({ kind: 'shape', value: svgUrl(s[1]), base: '#0d1f33', size: s[2] });
        closeSheet();
      };
    });
    if ($('bgReset')) { $('bgReset').onclick = function () { bgSave(null); closeSheet(); }; }
  }
  if ($('bgBtn')) { $('bgBtn').onclick = openBgSheet; }

  /* ---------- boot ---------- */
  /* the panel paints the last known quizzes and their details from this device before any
     network call, so the real home screen is there at once and only the values change later. */
  function saveQuizCache() {
    try { localStorage.setItem(QZ_CACHE, JSON.stringify({ q: QUIZZES, m: META, quiz: QUIZ, at: Date.now() })); } catch (e) { }
  }
  function paintQuizCache() {
    try {
      var c = JSON.parse(localStorage.getItem(QZ_CACHE) || 'null');
      if (!c || !c.q || !c.q.length) { return false; }
      QUIZZES = c.q;
      if (c.m) { META = c.m; }
      if (c.quiz && !QUIZ) { QUIZ = c.quiz; }
      LOADED.quizzes = true;          /* a real list, so the empty state is allowed to be false */
      renderQuizCards(); renderHero();
      return true;
    } catch (e) { return false; }
  }
  function paintCache() {
    if (!hasStoredSession()) { clearRowCache(); return; }
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!c || !c.rows) { return; }
      if (c.quizId && QUIZ && c.quizId !== QUIZ) { return; }
      ROWS = c.rows; LOADED.rows = true; renderStats(); renderStudents();
      var lu = $('lastup'); if (lu) { lu.textContent = c.now ? ('آخر تحديث ' + t(c.now)) : ''; }
    } catch (e) { }
  }
  function startAll() {
    tick(true);
    loadQuizzes(); loadBooks();
    nextPoll(1000);
  }
  (function boot() {
    applyTheme(ls(TK) !== 'light');
    applyAvatar();
    renderSettings();
    setNav('home');
    if (!SESS) { showSignIn(''); return; }
    /* first paint is real content from the device, then the network refreshes it in place.
       with no cached list the boot skeleton stays until the quiz list is known, so nothing jumps. */
    var hadCache = paintQuizCache();
    if (hadCache) {
      paintApp();
      if (hasStoredSession()) { paintCache(); }
    }
    /* the google button script is fetched only if the sign-in screen is actually reached */
    var payload = { v: 0 };
    if (QUIZ) { payload.quiz = QUIZ; }
    api('adminTick', payload).then(function (d) {
      if (!d || !d.ok) { showSignIn('الجلسة انتهت — ادخل تاني بحساب جوجل.'); return; }
      V = d.v || 0;
      applyRows(d, false);
      loadQuizzes(); loadBooks();
      nextPoll(1000);
    }).catch(function () {
      paintApp();
      paintCache();
      var net = $('net');
      if (net) { net.hidden = false; net.textContent = 'مش قادر أوصل — دي آخر بيانات محفوظة، وبحاول تاني…'; }
      nextPoll(2500);
    });
    fetch(EXEC + '?bg=1', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { applyBg(j.bg); } }).catch(function () { });
  })();
  /* ---------- push notifications (panel only) ---------- */
  /* one visible control until the phone is allowed, gone once it is. built here so the
     panel needs no extra stylesheet and no extra markup. */
  (function pushUI() {
    var hero = $('heroCard');
    if (!hero || !hero.parentNode) { return; }
    var card = document.createElement('div');
    card.id = 'pushCard';
    card.hidden = true;
    card.style.cssText = 'margin:10px 0;padding:14px 16px;border-radius:18px;background:var(--card);color:var(--tx);box-shadow:var(--sh1)';
    card.innerHTML = '<div style="font-weight:700;font-size:15px;margin-bottom:6px">تشغيل الإشعارات</div>' +
      '<div style="font-size:12.5px;line-height:1.85;opacity:.85;margin-bottom:10px">هيوصلك على الموبايل حتى لو اللوحة مقفولة.</div>';
    var btn = document.createElement('button');
    btn.id = 'pushOn'; btn.type = 'button'; btn.className = 'btn full'; btn.textContent = 'تشغيل الإشعارات';
    card.appendChild(btn);
    hero.parentNode.insertBefore(card, hero.nextSibling);
    function sync(on) { card.hidden = !!on; }
    if (!('Notification' in window)) { sync(true); return; }
    sync(Notification.permission === 'granted');
    /* the sdk is already initialised by the time this runs, so call it directly:
       a queued OneSignalDeferred callback never fires once the queue has been drained. */
    function os() { return window.OneSignal || null; }
    function permNow() { try { return os().Notifications.permission; } catch (e) { return null; } }
    if (permNow() && permNow().then) { permNow().then(sync); }
    btn.onclick = function () {
      var o = os();
      if (!o || !o.Notifications) { alert('الإشعارات لسه بتجهّز — استنى لحظة وجرّب تاني.'); return; }
      btn.disabled = true; btn.textContent = 'بنجهّز…';
      o.Notifications.requestPermission().then(function () { return o.Notifications.permission; }).then(function (ok) {
        btn.disabled = false; btn.textContent = 'تشغيل الإشعارات';
        sync(ok);
        if (!ok) { alert('المتصفح مش مسامح بالإشعارات. من كروم: إعدادات الموقع ← الإشعارات ← السماح.'); }
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'تشغيل الإشعارات';
        alert('حصل خطأ في طلب الإشعارات — جرّب تاني.');
      });
    };
  })();

  /* ---------- مساعد اللوحة ---------- */
  /* فحص شامل للنظام، وإصلاحات آمنة لا تمسّ أي بيانات، ومساحة أسئلة تعتمد على ما هو مكتوب هنا فقط. */
  var HELP = (function () {
    var last = null;

    /* ================= التوجيه ================= */
    /* كل مدخل: كلمات يفهمها من كلامه، والفحوص التي تخصها.
       لا توجد إجابات مكتوبة مسبقًا: التوجيه يختار ما يُفحص ويُصلح، والرد يُبنى من نتيجة الفحص. */
    var INTENTS = [
      { k: ['مش مربوطة', 'مش مربوط', 'ربط المحاولات', 'المحاولات مش', 'مش متسجلة بكويز', 'مفيش كويز للمحاولات', 'مش عارف افصل'],
        ids: ['tagging'] },
      { k: ['مش شايفين', 'مش شايف', 'الطلبة مش', 'مفيش كويز مفتوح', 'الكويز مش ظاهر', 'مش لاقيين الكويز', 'مش بيظهر للطلبة'],
        ids: ['feed', 'quizstate'] },
      { k: ['الصفحة مش بتفتح', 'مش بتفتح', 'مش بيفتح', 'صفحة الطالب', 'الصفحة بتعلق', 'الموقع مش شغال'],
        ids: ['studentpage', 'updates'] },
      { k: ['النتايج', 'النتيجة', 'الدرجات', 'درجة', 'مش بتظهر', 'العلامات'],
        ids: ['board', 'meta', 'stuck'] },
      { k: ['مش بيدخل', 'الدخول', 'مش عارف يدخل', 'الجلسة', 'مش مسجل', 'بيدخل ومش'],
        ids: ['session', 'device', 'server'] },
      { k: ['الاشعارات', 'اشعار', 'مش بيوصلني', 'تنبيه'],
        ids: ['push'] },
      { k: ['بطيء', 'بطئ', 'بطيئة', 'تقل', 'التحديث', 'النسخة', 'مش بيتحدث'],
        ids: ['updates', 'storage'] },
      { k: ['اعدادات الكويز', 'الوقت', 'عدد الاسئلة', 'المدة'],
        ids: ['meta'] },
      { k: ['الكويز مقفول', 'مقفول', 'قفل', 'اغلقت'],
        ids: ['quizstate', 'feed'] },
      { k: ['مش قادر انشر', 'مش بينشر', 'فشل النشر', 'الكويز مش بيتنشر', 'مش عارف انشر', 'خطا في النشر', 'مش راضي ينشر'],
        ids: ['health', 'quizlist'] },
      { k: ['الشيت', 'السجل', 'الملف', 'الصفوف'],
        ids: ['board', 'tagging'] }
    ];

    function norm(s) {
      var t = String(s == null ? '' : s);
      t = t.replace(/[\u064B-\u0652\u0640]/g, '');
      t = t.replace(/[\u0623\u0625\u0622]/g, '\u0627');
      t = t.replace(/\u0649/g, '\u064A');
      t = t.replace(/\u0629/g, '\u0647');
      t = t.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
      var out = '';
      for (var i = 0; i < t.length; i++) {
        var c = t.charAt(i), k = t.charCodeAt(i);
        if ((k >= 0x0621 && k <= 0x064A) || (k >= 48 && k <= 57) || (k >= 65 && k <= 90) || (k >= 97 && k <= 122)) {
          out += c;
        } else {
          out += ' ';
        }
      }
      return out.replace(/\s+/g, ' ').trim().toLowerCase();
    }

    /* الفحوص التي تخص جملته؛ قائمة فارغة تعني: افحص الكل */
    function route(q) {
      var n = norm(q);
      if (!n) { return []; }
      var words = n.split(' ');
      var best = 0, ids = [];
      for (var i = 0; i < INTENTS.length; i++) {
        var e = INTENTS[i], score = 0;
        for (var k = 0; k < e.k.length; k++) {
          var kw = norm(e.k[k]);
          if (!kw) { continue; }
          if (n.indexOf(kw) >= 0) { score += 12 + kw.split(' ').length * 3; continue; }
          var parts = kw.split(' '), hits = 0;
          for (var p = 0; p < parts.length; p++) {
            if (parts[p].length > 2 && words.indexOf(parts[p]) >= 0) { hits++; }
          }
          score += Math.min(hits, 2);
        }
        if (score < 6) { continue; }
        if (score > best) { best = score; ids = e.ids.slice(); }
        else if (score === best) { ids = ids.concat(e.ids); }
      }
      return ids;
    }

    /* ================= الفحص ================= */
    function $(id) { return document.getElementById(id); }

    function call(action, payload) {
      var body = Object.assign({ action: action, admin: SESS }, payload || {});
      body.did = DEV;
      return fetch(EXEC, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body), redirect: 'follow', cache: 'no-store'
      }).then(function (r) {
        if (!r.ok) { throw new Error('تعذّر الوصول'); }
        return r.json();
      });
    }

    function got(url) {
      return fetch(url, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) { throw new Error('تعذّر الوصول'); }
        return r.text();
      });
    }

    function checkPanel() {
      var need = ['dock', 'heroCard', 'quizCards', 'liveList', 'paneSettings'];
      var missing = [];
      for (var i = 0; i < need.length; i++) { if (!$(need[i])) { missing.push(need[i]); } }
      var navs = document.querySelectorAll('#dock button').length;
      var panes = document.querySelectorAll('#panes .pane').length;
      if (missing.length || navs < 4 || panes < 4) {
        return { ok: false, saw: 'عناصر ناقصة في شاشة اللوحة: ' + (missing.join('، ') || 'أزرار التنقل'),
                 fix: 'reload', steps: 'اضغط «حدّث» في الإعدادات. إن تكرر الأمر فافتح اللوحة من لينك جديد.' };
      }
      return { ok: true, saw: 'كل شاشات اللوحة موجودة، و' + navs + ' أزرار تنقّل تعمل.' };
    }

    function checkSession() {
      var o = null;
      try { o = JSON.parse(localStorage.getItem(SESS_STORE) || 'null'); } catch (e) { o = null; }
      var now = Math.floor(Date.now() / 1000);
      if (!SESS || !o || !o.s) {
        return { ok: false, saw: 'لا توجد جلسة دخول محفوظة على هذا الجهاز.',
                 steps: 'ادخل بحساب جوجل الخاص بك من شاشة الدخول، ثم أعد الفحص.' };
      }
      if (Number(o.exp || 0) <= now) {
        return { ok: false, saw: 'انتهت صلاحية الجلسة.',
                 steps: 'اضغط «حدّث»، ثم ادخل بحساب جوجل من جديد إن طُلب منك.' };
      }
      var mins = Math.round((Number(o.exp || 0) - now) / 60);
      return { ok: true, saw: mins > 1440 ? 'الجلسة صالحة.' : ('الجلسة صالحة، وتبقى نحو ' + mins + ' دقيقة.') };
    }

    function checkStorage() {
      var bad = [], okN = 0;
      var keys = [QZ_CACHE, CACHE_KEY];
      for (var i = 0; i < keys.length; i++) {
        var raw = null;
        try { raw = localStorage.getItem(keys[i]); } catch (e) { raw = null; }
        if (!raw) { continue; }
        try { JSON.parse(raw); okN++; } catch (e) { bad.push(keys[i]); }
      }
      if (bad.length) {
        return { ok: false, saw: 'بيانات محلية غير صالحة (' + bad.length + ') كانت ستُظهر أرقامًا قديمة.',
                 fix: 'storage', steps: 'أصلحها الفحص تلقائيًا بإعادة ضبط البيانات المحلية غير الصالحة، ثم أعاد تحميلها من الخادم.' };
      }
      return { ok: true, saw: okN ? ('البيانات المحلية سليمة (' + okN + ').') : 'لا توجد بيانات محلية محفوظة بعد.' };
    }

    function checkPush() {
      if (!('Notification' in window)) {
        return { ok: false, saw: 'هذا المتصفح لا يدعم الإشعارات.', steps: 'افتح اللوحة من متصفح آخر على الجوال.' };
      }
      var p = Notification.permission;
      if (p === 'granted') { return { ok: true, saw: 'الإشعارات مسموح بها على هذا الجهاز.' }; }
      if (p === 'denied') {
        return { ok: false, saw: 'الإشعارات مرفوضة من إعدادات المتصفح لهذا الموقع.',
                 steps: 'من إعدادات المتصفح لهذا الموقع اسمح بالإشعارات، ثم أعد فتح اللوحة واضغط «تشغيل الإشعارات».' };
      }
      return { ok: false, saw: 'الإشعارات غير مفعّلة بعد.',
               steps: 'اضغط «تشغيل الإشعارات» في الشاشة الرئيسية ثم اسمح بها.' };
    }

    function checkUpdates(cfgText, verText) {
      var vBuild = '';
      try { vBuild = (JSON.parse(verText) || {}).build || ''; } catch (e) { vBuild = ''; }
      var cBuild = window.QZ_BUILD || '';
      if (!vBuild) {
        return { ok: false, saw: 'تعذّر قراءة رقم إصدار صفحة الطالب.',
                 fix: 'reload', steps: 'اضغط «حدّث» في الإعدادات.' };
      }
      if (!cBuild) {
        return { ok: false, saw: 'لم يصل رقم إصدار الإعدادات إلى اللوحة.',
                 fix: 'reload', steps: 'اضغط «حدّث» في الإعدادات.' };
      }
      if (vBuild !== cBuild) {
        return { ok: false, saw: 'إصدار صفحة الطالب (' + vBuild + ') لا يطابق إصدار الإعدادات (' + cBuild + ').',
                 fix: 'reload', steps: 'اضغط «حدّث» في الإعدادات لإحضار الإصدار المطابق. إن تكرر الأمر فافتح اللوحة من لينك جديد.' };
      }
      return { ok: true, saw: 'إصدار صفحة الطالب مطابق (' + vBuild + ').' };
    }

    /* ---------- فحوص جهة الطالب ---------- */
    /* منشور الحالة العام هو ما تعتمد عليه صفحة الطالب لتعرف أن الكويز مفتوح */
    /* آخر خطأ على الخادم: نداء عام للقراءة فقط، يقول ما الذي انكسر فعلًا */
    function checkHealth(h) {
      if (!h) { return { ok: true, skip: true, saw: 'الخادم ما رجعش تفاصيل آخر خطأ.' }; }
      var le = h.lastErr || h.error || null;
      var msg = '';
      if (le && typeof le === 'object') { msg = String(le.message || le.err || '').trim(); }
      else if (typeof le === 'string') { msg = le.trim(); }
      if (!msg) { return { ok: true, saw: 'مفيش أخطاء مسجلة على الخادم.' }; }
      if (msg.length > 160) { msg = msg.slice(0, 160) + '…'; }
      return { ok: false, saw: msg,
               steps: 'ده السبب الحقيقي اللي رجع من الخادم، ومش عيب في جهازك.' };
    }

    function checkFeed() {
      var url = String(window.QZ_STATE_URL || '');
      if (!url) { return Promise.resolve({ ok: true, skip: true, saw: 'لا يوجد منشور عام للطلبة في هذا الإعداد.' }); }
      return fetch(url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) { throw new Error('feed'); } return r.text(); })
        .then(function (t) {
          var i = t.indexOf('setResponse(');
          var st = t.indexOf('{', i > -1 ? i : 0);
          var en = t.lastIndexOf('}');
          if (i < 0 || st < 0 || en < 0) { throw new Error('parse'); }
          var obj = JSON.parse(t.slice(st, en + 1));
          var cell = obj && obj.table && obj.table.rows && obj.table.rows[0] && obj.table.rows[0].c && obj.table.rows[0].c[0];
          var raw = cell ? cell.v : null;
          if (typeof raw !== 'string') { throw new Error('empty'); }
          var s2 = JSON.parse(raw);
          var open = ((s2 && s2.open) || []).filter(function (x) { return x && x.id; });
          var mine = QUIZZES.filter(isOpen);
          var ids = open.map(function (x) { return x.id; });
          var missing = mine.filter(function (q) { return ids.indexOf(q.id) < 0; });
          if (mine.length && missing.length) {
            return { ok: false, saw: 'كويز مفتوح في اللوحة لا يظهر للطلبة في المنشور العام، فيرون «لا يوجد كويز».',
                     fix: 'republish', steps: 'أطلب من الخادم إعادة نشر حالة الكويز المفتوح، ثم أعيد الفحص.' };
          }
          return { ok: true, saw: open.length ? ('الطلبة يرون ' + open.length + ' كويزًا مفتوحًا.') : 'لا يوجد كويز مفتوح الآن، وهذا ما يراه الطلبة أيضًا.' };
        })
        .catch(function () {
          return { ok: false, saw: 'تعذّر قراءة منشور الحالة العام الذي تعتمد عليه صفحة الطالب.',
                   fix: 'republish', steps: 'أطلب من الخادم إعادة نشر حالة الكويز، ثم أعيد قراءة المنشور.' };
        });
    }

    /* محاولة بدأت ولم تُغلق: الطالب عالق أمام شاشة لا تعرف نهايتها */
    function checkStuck(rows, meta) {
      if (!rows || !rows.length) { return null; }
      var mins = Number((meta && meta.minutes) || 0);
      if (!(mins > 0)) { return null; }
      var now = Math.floor(Date.now() / 1000);
      var stuck = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i] || {};
        if (r.status !== 'active') { continue; }
        var st = Number(r.started || 0);
        if (st && (now - st) > (mins * 60 + 900)) { stuck.push(r.name || r.attempt); }
      }
      if (!stuck.length) { return null; }
      return { ok: false,
               saw: stuck.length + ' محاولة بدأت وما زالت مفتوحة بعد انتهاء وقتها.',
               steps: 'إغلاق محاولة طالب يغيّر نتيجته، فلا أفعله من تلقاء نفسي. إن كان الطالب واقفًا أمام شاشة خطأ فأغلق محاولته من شاشة الطلبة واطلب منه الدخول من جديد.' };
    }

    function run() {
      var out = [];
      function add(id, name, r) {
        out.push({ id: id, name: name, ok: !!r.ok, saw: r.saw || '', fix: r.fix || '', steps: r.steps || '' });
      }
      var t0 = Date.now();
      try { window.__stage = 'panel'; } catch (e0) { }
      /* فحص واحد لا يجوز أن يُسقط الفحص كله: كل فحص معزول، وأي خطأ فيه يصبح نتيجة لا تعليقًا */
      function safe(fn) {
        try { return fn() || {}; } catch (e) {
          return { ok: false, saw: 'تعذّر تنفيذ هذا الفحص.',
                   steps: 'أعد الفحص. إن تكرر الأمر فافتح اللوحة من لينك جديد.' };
        }
      }
      add('panel', 'شاشات اللوحة', safe(checkPanel));
      var sess = safe(checkSession);
      add('session', 'جلسة الدخول', sess);
      add('storage', 'البيانات المحلية', safe(checkStorage));
      add('push', 'الإشعارات', safe(checkPush));
      if (!sess.ok) {
        /* لا معنى لفحص ما يعتمد على الجلسة قبل الدخول، فنُعلنها غير مفحوصة بدل أن نلوم الخادم */
        ['الوصول إلى الخادم', 'ربط الجهاز', 'سجل المحاولات', 'قائمة الكويزات', 'حالة الكويز الحالي',
         'إعدادات الكويز', 'صفحة الطالب', 'تحديثات التطبيق'].forEach(function (nm, i) {
          out.push({ id: 'skip' + i, name: nm, ok: true, skip: true, saw: 'لم يُفحص: يحتاج دخولًا صالحًا أولًا.', steps: '' });
        });
        last = { at: Date.now(), checks: out };
        return Promise.resolve(last);
      }

      try { window.__stage = 'tick'; } catch (e1) { }
      return call('adminTick', { v: 0 }).then(function (d) {
        var ms = Date.now() - t0;
        if (!d || !d.ok) {
          var why = d && d.error === 'device'
            ? 'هذا الجهاز غير مربوط باللوحة.'
            : 'الخادم لم يستجب للطلب.';
          add('server', 'الوصول إلى الخادم', { ok: false, saw: why, steps: 'تحقق من اتصال الجوال، ثم اضغط «حدّث» وأعد الفحص.' });
          add('device', 'ربط الجهاز', { ok: false, saw: why, steps: 'ادخل بحساب جوجل من هذا الجهاز نفسه لتتم إعادة الربط.' });
          return null;
        }
        add('server', 'الوصول إلى الخادم', { ok: true, saw: 'استجاب الخادم في ' + ms + ' مللي ثانية.' });
        add('device', 'ربط الجهاز', { ok: true, saw: 'الجهاز مربوط والطلب مقبول.' });
        var rows = d.rows || [];
        var bad = 0, active = 0, done = 0;
        for (var i = 0; i < rows.length; i++) {
          if (!rows[i] || !rows[i].attempt || !rows[i].name) { bad++; }
          if (rows[i] && rows[i].status === 'active') { active++; }
          if (rows[i] && rows[i].status === 'submitted') { done++; }
        }
        var tagged = 0;
        for (var t = 0; t < rows.length; t++) {
          if (rows[t] && rows[t].quiz != null && String(rows[t].quiz) !== '') { tagged++; }
        }
        if (bad) {
          add('board', 'سجل المحاولات', { ok: false, saw: bad + ' صفًا في السجل بلا رقم محاولة أو بلا اسم.',
                steps: 'جرّبت إعادة قراءة السجل فبقي النقص. هذه الصفوف تحتاج تعديلًا في ملف السجلات نفسه، ولا أغيّر صفوفًا من تلقاء نفسي.' });
        } else {
          add('board', 'سجل المحاولات', { ok: true, saw: rows.length + ' محاولة في السجل، منها ' + active + ' قيد الحل و' + done + ' مسلّمة.' });
        }
        if (rows.length && !tagged) {
          /* هذا هو العَرَض الذي أوقف أرقام اللوحة: صفوف بلا كويز، فلا يستطيع البطاقة أن يفصل محاولات الكويز */
          add('tagging', 'ربط المحاولات بالكويز', { ok: false,
                saw: 'لا يوجد أي صف يحمل رقم الكويز، فلا تستطيع اللوحة فصل محاولات الكويز الحالي عن غيره.',
                fix: 'quizids', steps: 'أطلب من الخادم ملء أرقام الكويز الناقصة في الصفوف القديمة دون حذف أو تعديل أي إجابة، ثم أعيد الفحص.' });
        } else if (rows.length) {
          add('tagging', 'ربط المحاولات بالكويز', { ok: true, saw: tagged + ' من ' + rows.length + ' محاولة تحمل رقم الكويز.' });
        }
        try { window.__stage = 'quizzes'; } catch (e2) { }
        return call('quizzes');
      }).then(function (d) {
        if (!d) { return null; }
        var list = (d && d.list) || [];
        if (!d || !d.ok || !d.list) {
          add('quizlist', 'قائمة الكويزات', { ok: false, saw: 'لم تُقرأ قائمة الكويزات.', steps: 'اضغط «حدّث» ثم أعد الفحص.' });
          return null;
        }
        add('quizlist', 'قائمة الكويزات', { ok: true, saw: list.length + ' كويزًا، منها ' + list.filter(isOpen).length + ' مفتوح.' });
        if (!list.length) {
          add('quizstate', 'حالة الكويز الحالي', { ok: false, saw: 'لا يوجد أي كويز بعد.', steps: 'اضغط «انشر كويز جديد» من الشاشة الرئيسية لإنشاء أول كويز.' });
          return null;
        }
        var cur = null;
        for (var i = 0; i < list.length; i++) { if (list[i].id === QUIZ) { cur = list[i]; } }
        if (!cur) {
          add('quizstate', 'حالة الكويز الحالي', { ok: false, saw: 'الكويز المفتوح على اللوحة لم يعد موجودًا في القائمة.', fix: 'resync', steps: 'أعاد الفحص مزامنة القائمة. إن تكرر الأمر فاضغط «حدّث».' });
          return null;
        }
        add('quizstate', 'حالة الكويز الحالي', { ok: true, saw: 'الكويز الحالي «' + (cur.title || cur.id) + '» وحالته ' + (isOpen(cur) ? 'مفتوح' : 'مقفول') + '.' });
        try { window.__stage = 'meta'; } catch (e3) { }
        return call('meta', { quiz: cur.id });
      }).then(function (m) {
        if (!m) { return null; }
        if (!m.ok) {
          add('meta', 'إعدادات الكويز', { ok: false, saw: 'لم تُقرأ إعدادات الكويز الحالي.', steps: 'اضغط «حدّث» ثم أعد الفحص.' });
          return null;
        }
        var miss = [];
        if (!(Number(m.count) > 0)) { miss.push('عدد الأسئلة'); }
        if (!(Number(m.minutes) > 0)) { miss.push('المدة'); }
        if (miss.length) {
          add('meta', 'إعدادات الكويز', { ok: false, saw: 'ناقص في إعدادات الكويز: ' + miss.join('، ') + '.', steps: 'افتح بطاقة الكويز وعدّل الإعدادات الناقصة ثم احفظ.' });
        } else {
          add('meta', 'إعدادات الكويز', { ok: true, saw: Number(m.count) + ' سؤالًا لكل طالب، والمدة ' + Number(m.minutes) + ' دقيقة.' });
        }
        var st2 = null;
        try { st2 = checkStuck(ROWS, m); } catch (eSt) { st2 = null; }
        if (st2) { add('stuck', 'محاولات عالقة', st2); }
        return null;
      }).then(function () {
        try { window.__stage = 'files'; } catch (e4) { }
        return Promise.all([
          got('index.html?cb=' + Date.now()).catch(function () { return null; }),
          got('config.js?cb=' + Date.now()).catch(function () { return null; }),
          got('version.json?cb=' + Date.now()).catch(function () { return null; })
        ]);
      }).then(function (arr) {
        var html = arr[0], cfg = arr[1], ver = arr[2];
        if (!html) {
          add('studentpage', 'صفحة الطالب', { ok: false, saw: 'تعذّر فتح صفحة الطالب.', fix: 'worker', steps: 'أعدت تجهيز نسخة الصفحة المحفوظة على الجهاز وأعدت الفحص. إن بقي الخطأ فالملف المنشور نفسه هو المشكلة، وهذا إصلاح نشر لا إصلاح جهاز.' });
        } else if (html.indexOf('app.js') < 0 || html.indexOf('quiz') < 0) {
          add('studentpage', 'صفحة الطالب', { ok: false, saw: 'الصفحة تُفتح لكنها لا تبدو صفحة الكويز المعتادة.', fix: 'worker', steps: 'أعدت تجهيز نسخة الصفحة المحفوظة على الجهاز وأعدت الفحص. إن بقي الخطأ فالملف المنشور نفسه هو المشكلة، وهذا إصلاح نشر لا إصلاح جهاز.' });
        } else {
          add('studentpage', 'صفحة الطالب', { ok: true, saw: 'صفحة الطالب تُفتح وتحتوي عناصر الكويز.' });
        }
        if (!ver) {
          add('updates', 'تحديثات التطبيق', { ok: false, saw: 'تعذّر قراءة ملف الإصدار.', fix: 'reload', steps: 'اضغط «حدّث» في الإعدادات.' });
        } else {
          add('updates', 'تحديثات التطبيق', checkUpdates(cfg, ver));
        }
        return null;
      }).then(function () {
        /* آخر خطأ سجله الخادم: نقرأه قبل أن نخمّن سبب أي فشل */
        return call('health', {}).catch(function () { return null; });
      }).then(function (h) {
        try { add('health', 'آخر خطأ على الخادم', checkHealth(h)); } catch (eH) { }
        return null;
      }).then(function () {
        /* فحص لا يجوز أن يختفي: إن انكسر يُعلن نفسه بدل أن يُسقط سطرًا من التقرير */
        try {
          return Promise.resolve(checkFeed()).then(function (r) { return r; }, function (e) {
            return { ok: false, saw: 'تعذّر فحص ما يراه الطلبة: ' + String((e && e.message) || e) };
          });
        } catch (e) {
          return { ok: false, saw: 'تعذّر فحص ما يراه الطلبة: ' + String((e && e.message) || e) };
        }
      }).then(function (f) {
        if (f) { add('feed', 'ما يراه الطلبة', f); }
        return null;
      }).then(function () {
        try { window.__stage = 'done'; } catch (e5) { }
        last = { at: Date.now(), checks: out };
        return last;
      }).catch(function () {
        if (!out.length) {
          add('server', 'الوصول إلى الخادم', { ok: false, saw: 'تعذّر إتمام الفحص بسبب انقطاع الاتصال.', steps: 'تحقق من اتصال الجوال ثم أعد الفحص.' });
        }
        last = { at: Date.now(), checks: out };
        return last;
      });
    }

    /* ================= الإصلاحات الآمنة ================= */
    /* لا يمسّ أي منها بيانات طالب ولا كويزًا جاريًا ولا إعدادًا لك. */
    var FIXES = {
      storage: function () {
        try { localStorage.removeItem(QZ_CACHE); } catch (e) { }
        try { localStorage.removeItem(CACHE_KEY); } catch (e) { }
        return loadQuizzes().then(function () { paintApp(); })
          .then(function () { return { text: 'أعدت ضبط البيانات المحفوظة على الجهاز وأعدت تحميلها من الخادم' }; })
          .catch(function () { return { text: 'أعدت ضبط البيانات المحفوظة على الجهاز' }; });
      },
      resync: function () {
        LOADED.quizzes = false;
        return loadQuizzes().then(function () { paintApp(); })
          .then(function () { return { text: 'أعدت مزامنة قائمة الكويزات' }; })
          .catch(function () { return { text: 'أعدت مزامنة قائمة الكويزات' }; });
      },
      /* إعادة نشر حالة الكويز: لا تمسّ صفًا ولا تغيّر كويزًا، فقط تُحدّث ما يراه الطلبة */
      republish: function () {
        return call('adminRepublishState', { dry: false }).then(function (d) {
          if (!d || !d.ok) {
            return { text: '', tried: d && d.error === 'auth' ? 'رفض الخادم الطلب لأن الجلسة غير صالحة' : 'رفض الخادم طلب إعادة النشر' };
          }
          return { text: d.changed ? 'أعدت نشر حالة الكويز المفتوح للطلبة' : 'حالة الكويز المنشورة كانت مطابقة، فأعدت قراءتها' };
        }).catch(function () { return { text: '', tried: 'تعذّر الوصول إلى أداة إعادة النشر' }; });
      },
      /* إصلاح على الخادم: يملأ أرقام الكويز الناقصة في الصفوف القديمة فقط، ولا يحذف صفًا ولا يغيّر إجابة */
      quizids: function () {
        return call('adminRepairQuizIds', { dry: false }).then(function (d) {
          if (!d || !d.ok) {
            return { text: '', tried: d && d.error === 'auth' ? 'رفض الخادم الطلب لأن الجلسة غير صالحة' : 'رفض الخادم طلب ربط المحاولات' };
          }
          var n = Number(d.changedCount || 0);
          var sk = (d.skipped || []).length;
          var txt = n > 0 ? ('ربطت ' + n + ' محاولة قديمة بالكويز') : 'لم أجد محاولة تحتاج ربطًا';
          if (sk > 0) { txt += '، وتركت ' + sk + ' محاولة لا يمكن تحديد كويزها بثقة'; }
          return { text: txt };
        }).catch(function () { return { text: '', tried: 'تعذّر الوصول إلى أداة ربط المحاولات' }; });
      },
      worker: function () {
        if (!('serviceWorker' in navigator)) { return Promise.resolve(true); }
        return navigator.serviceWorker.getRegistrations().then(function (rs) {
          return Promise.all(rs.map(function (r) {
            return (r.update ? r.update().catch(function () { }) : Promise.resolve()).then(function () {
              if (r.waiting) { r.waiting.postMessage({ type: 'SKIP_WAITING' }); }
              return true;
            });
          }));
        }).then(function () {
          if (!window.caches || !caches.keys) { return true; }
          return caches.keys().then(function (ks) {
            return Promise.all(ks.filter(function (k) { return k.indexOf('qz-') === 0; }).map(function (k) { return caches.delete(k); }));
          }).then(function () { return true; });
        }).catch(function () { return true; });
      },
      reload: function () {
        var u = location.href.split('#')[0];
        u += (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + Date.now();
        location.replace(u);
        return Promise.resolve(true);
      }
    };

    function applySafeFixes(checks) {
      var items = [], tried = [];
      var chain = Promise.resolve();
      checks.forEach(function (c) {
        if (c.ok || !c.fix || !FIXES[c.fix]) { return; }
        if (c.fix === 'reload') { return; }   /* إعادة التحميل لا تُنفَّذ تلقائيًا: قد تكون في منتصف كتابة */
        chain = chain.then(function () {
          return FIXES[c.fix]().then(function (r) {
            r = r || {};
            if (r.text) { items.push({ id: c.id, text: r.text }); }
            if (r.tried) { tried.push(r.tried); }
          });
        });
      });
      return chain.then(function () { return { items: items, tried: tried }; });
    }

    /* ================= العرض ================= */
    var FA = ['لا توجد مشكلة تُذكر، وكل الفحوص ناجحة.',
              'هناك عيب واحد يحتاج انتباهك.',
              'هناك عيبان يحتاجان انتباهك.',
              'هناك ثلاثة عيوب تحتاج انتباهك.'];

    function verdict(res) {
      var bad = res.checks.filter(function (c) { return !c.ok && !c.skip; });
      var n = res.checks.length;
      /* سطر واحد: ما أُصلح، أو ما لم يُصلح */
      if (!bad.length) {
        return { head: 'تم حل المشكلة', sub: 'فحصت ' + n + ' عنصرًا وكلها سليمة.', bad: bad, ok: true };
      }
      var names = bad.map(function (c) { return c.name; });
      return { head: 'لم أستطع إصلاح: ' + names.join('، '),
               sub: 'الفحوص السليمة ' + (n - bad.length) + ' من ' + n + '.', bad: bad, ok: false };
    }

    function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function render(res, fixed, tried, ids) {
      var box = $('stList');
      var sum = $('stSummary');
      if (!box || !sum) { return; }
      var v = verdict(res);
      sum.innerHTML = '<b style="display:block;font-size:15px;margin-bottom:4px;color:' + (v.ok ? 'var(--ok, #2f9e6e)' : 'var(--b-warn, #b8801a)') + '">' + esc2(v.head) + '</b> ' +
        '<span style="display:block;font-size:12px;line-height:1.9">' + esc2(v.sub) +
        (fixed && fixed.length ? ('<br> أصلحت: ' + esc2(fixed.join('، ')) + '.') : '') +
        (tried && tried.length ? ('<br> جرّبت: ' + esc2(tried.join('، ')) + '.') : '') + '</span>';
      var h = '';
      res.checks.forEach(function (c) {
        if (ids && ids.length && ids.indexOf(c.id) < 0 && c.ok) { return; }   /* الجملة تخص فحوصًا بعينها: نعرضها وما فشل فقط */
        h += '<div class="row" style="align-items:flex-start;gap:10px">' +
          '<div class="k" style="flex:1;min-width:0"><b>' + esc2(c.name) + '</b>' +
          '<span style="display:block;font-size:11.5px;line-height:1.9;opacity:.85">' + esc2(c.saw) + '</span>' +
          (c.ok || c.skip ? '' : ('<span style="display:block;font-size:11.5px;line-height:1.9;margin-top:4px">' + esc2(c.steps) + '</span>')) +
          '</div>' +
          '<span class="chip ' + (c.skip ? '' : (c.ok ? 'ok' : 'warn')) + '">' + (c.skip ? 'لم يُفحص' : (c.ok ? 'سليم' : 'يحتاج إصلاحًا')) + '</span>' +
          '</div>';
      });
      box.innerHTML = h;
    }

    function busy(on) {
      var b = $('stRun');
      if (!b) { return; }
      b.disabled = !!on;
      b.textContent = on ? 'جارٍ الفحص…' : 'اكتشف المشكلة';
    }

    function go(ids) {
      ids = ids || [];
      busy(true);
      var sum = $('stSummary'), list = $('stList');
      if (sum) { sum.textContent = 'جارٍ فحص النظام…'; }
      if (list) { list.innerHTML = ''; }
      return run().then(function (res) {
        return applySafeFixes(res.checks).then(function (fx) {
          fx = fx || { items: [], tried: [] };
          if (!fx.items.length) { return { r: res, items: [], tried: fx.tried }; }
          /* لا نُعلن إصلاحًا إلا إذا اختفى العَرَض في الفحص التالي: الإصلاح يُقاس بأثره لا برده */
          return run().then(function (r2) {
            var okNow = {};
            r2.checks.forEach(function (c) { if (c.ok) { okNow[c.id] = 1; } });
            var items = [], tried = (fx.tried || []).slice();
            fx.items.forEach(function (it) {
              if (okNow[it.id]) { items.push(it); } else { tried.push(it.text); }
            });
            return { r: r2, items: items, tried: tried };
          });
        });
      }).then(function (o) {
        last = { at: Date.now(), res: o.r, items: o.items || [], tried: o.tried || [], ids: ids };
        var fixed = (o.items || []).map(function (it) { return it.text; });
        render(o.r, fixed, o.tried, ids);
        busy(false);
        return last;
      }).catch(function () {
        busy(false);
        if (sum) { sum.textContent = 'تعذّر إتمام الفحص. تحقق من الاتصال ثم أعد المحاولة.'; }
        return null;
      });
    }

    /* ================= الرد على جملته ================= */
    /* الرد يُبنى من نتيجة الفحص نفسها: ما وجده، وما أصلحه، أو لماذا لم يستطع. لا إجابة محفوظة. */
    function reply(q) {
      var box = $('kbAns');
      if (box) { box.innerHTML = '<div class="meta" style="margin-top:8px">بشتغل على: «' + esc2(q) + '»…</div>'; }
      var ids = route(q);
      return go(ids).then(function (o) {
        if (!box) { return o; }
        if (!o) {
          box.innerHTML = '<div class="card" style="box-shadow:none;background:var(--soft);margin-top:8px">' +
            '<div style="font-size:12.5px;line-height:2">مش قادر أفحص دلوقتي — الاتصال ضعيف. جرّب تاني بعد لحظة.</div></div>';
          return o;
        }
        var sel = o.res.checks.filter(function (c) { return !ids.length || ids.indexOf(c.id) >= 0; });
        var bad = sel.filter(function (c) { return !c.ok && !c.skip; });
        var fixed = (o.items || []).map(function (it) { return it.text; });
        var line1, line2 = '';
        if (!bad.length) {
          line1 = fixed.length
            ? ('كانت المشكلة وصلحتها: ' + fixed.join('، ') + '.')
            : ('فحصت ' + (ids.length ? sel.map(function (c) { return c.name; }).join('، ') : 'كل النظام') + '، وكله سليم.');
        } else {
          line1 = bad.map(function (c) { return c.name + ': ' + c.saw; }).join(' ');
          if (fixed.length) { line2 = 'أصلحت: ' + fixed.join('، ') + '.'; }
          else if (o.tried && o.tried.length) { line2 = 'جرّبت: ' + o.tried.join('، ') + '، ومانفعش.'; }
          else { line2 = 'مش قادر أصلحها من هنا، والفحص اللي تحت بيقول السبب.'; }
        }
        box.innerHTML = '<div class="card" style="box-shadow:none;background:var(--soft);margin-top:8px">' +
          '<div style="font-size:12.5px;line-height:2">' + esc2(line1) +
          (line2 ? ('<br>' + esc2(line2)) : '') + '</div></div>';
        return o;
      });
    }

    /* ================= العرض: فتح المساعد وإغلاقه ================= */
    /* المساعد يحل مكان بطاقات الإعدادات، فلا يبحث عنه تحت الصفحة */
    function siblings(show) {
      var p = $('paneSettings');
      if (!p) { return; }
      Array.prototype.forEach.call(p.children, function (ch) {
        if (ch.id === 'helpWrap') { return; }
        ch.style.display = show ? '' : 'none';
      });
    }
    function open() {
      siblings(false);
      var w = $('helpWrap');
      if (w) { w.hidden = false; }
      window.scrollTo(0, 0);
    }
    function close() {
      var w = $('helpWrap');
      if (w) { w.hidden = true; }
      siblings(true);
      window.scrollTo(0, 0);
    }

    function wire() {
      var b = $('helpBtn'); if (b) { b.onclick = open; }
      var bk = $('backHelp'); if (bk) { bk.onclick = close; }
      var r = $('stRun'); if (r) { r.onclick = function () { go([]); }; }
      var a = $('kbAsk'), q = $('kbQ');
      function send() {
        var v = ((q && q.value) || '').trim();
        if (!v) { return; }
        if (q) { q.value = ''; }
        reply(v);
      }
      if (a) { a.onclick = send; }
      if (q) { q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } }); }
    }
    wire();

    var API = { run: run, route: route, reply: reply, norm: norm, go: go, open: open, close: close, last: function () { return last; } };
    try { window.QZ_HELP = API; } catch (e) { }
    return API;
  })();

})();
