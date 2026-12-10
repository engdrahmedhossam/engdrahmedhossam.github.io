/* Quiz switcher for the admin board (his alone).
   Keeps several quizzes side by side: each keeps its own students and grades.
   Works without touching the rest of the dashboard. */
(function () {
  'use strict';
  var K = 'qz_admin_k', QK = 'qz_quiz', MK = 'qz_cache_map', CK = 'qz_board_cache';
  function ls(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsd(k) { try { localStorage.removeItem(k); } catch (e) {} }
  /* the panel no longer holds a key: the session comes from the Google sign-in in admin.js */
  function tok() {
    try {
      if (window.QZ_ADMIN_SESS) { return window.QZ_ADMIN_SESS; }
      var raw = sessionStorage.getItem('qz_admin_s') || '';
      if (!raw) { return ''; }
      var o = JSON.parse(raw);
      return (o && o.s && Number(o.exp || 0) > Math.floor(Date.now() / 1000)) ? o.s : '';
    } catch (e) { return ''; }
  }
  if (!tok()) { return; }
  var QUIZ = ls(QK);
  var MAP = {};
  try { MAP = JSON.parse(ls(MK) || '{}') || {}; } catch (e) { MAP = {}; }
  function saveMap() { try { lss(MK, JSON.stringify(MAP)); } catch (e) {} }

  // Paint the right quiz's rows first: swap the cached board before the dashboard reads it.
  function swapCache() {
    if (!QUIZ) { return; }
    if (MAP[QUIZ] && MAP[QUIZ].rows && MAP[QUIZ].rows.length) { lss(CK, JSON.stringify(MAP[QUIZ])); }
    else { lsd(CK); }
  }
  swapCache();
  // paint the quiz box from the last known list before the first paint, then refresh underneath
  try {
    var CL = JSON.parse(ls('qz_quiz_list') || 'null');
    if (CL && CL.list && CL.list.length) { build(CL.list, CL.liveId || ''); }
  } catch (eCL) {}

  // Every board request carries the selected quiz; every board answer is remembered per quiz.
  var orig = window.fetch;
  if (orig) {
    window.fetch = function (url, opts) {
      var mine = null;
      try {
        if (QUIZ && opts && typeof opts.body === 'string') {
          var b = JSON.parse(opts.body);
          if (b && (b.action === 'adminTick' || b.action === 'adminReport' || b.action === 'adminClose')) {
            b.quiz = QUIZ;
            opts = Object.assign({}, opts, { body: JSON.stringify(b) });
            mine = b.action;
          }
        }
      } catch (e) {}
      var p = orig.call(window, url, opts);
      if (mine === 'adminTick' && p && p.then) {
        p.then(function (r) {
          try {
            if (!r || !r.ok) { return; }
            r.clone().json().then(function (d) {
              if (d && d.ok && d.rows && !d.same && d.quizId) {
                MAP[d.quizId] = { rows: d.rows, closed: !!d.closed, now: d.now || 0, live: d.quizLive !== false };
                saveMap();
              }
            }).catch(function () {});
          } catch (e) {}
        }).catch(function () {});
      }
      return p;
    };
  }

  function post(body) {
    body.admin = tok();
    return fetch(window.QZ_ADMIN_EXEC || window.QZ_EXEC, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), redirect: 'follow', cache: 'no-store'
    }).then(function (r) { return r.json(); });
  }

  // One delete path for both the × button and the per-quiz list.
  // First confirmation names the quiz and says what goes with it; when it already
  // has student results, a second confirmation says the results go too.
  function askDelete(id, title) {
    post({ action: 'quizDeletePreview', id: id }).then(function (pv) {
      if (!pv || !pv.ok) { alert('مش قادر أقرا الكويز ده.'); return; }
      var nm = pv.title || title || '';
      var n = Number(pv.attempts) || 0;
      var what = n ? ('ومعاه ' + n + ' نتيجة طالب هتتشال من اللوحة كمان.') : 'ومفيش نتايج طلبة عليه.';
      if (!confirm('هتحذف كويز «' + nm + '» خالص؟\nهيتشال الكويز وأسئلته من عندك، ' + what + '\nمفيش رجوع بعد كده.')) { return; }
      if (n > 0) {
        if (!confirm('تأكيد تاني: «' + nm + '» عليه ' + n + ' نتيجة طالب.\nلو كملت، النتايج دي هتتشال نهائي ومش هترجع تاني.')) { return; }
      }
      post({ action: 'quizDelete', id: id }).then(function (r) {
        if (r && r.ok) {
          alert('اتحذف: ' + (r.title || nm) + (Number(r.attempts) ? (' — اتشال ' + r.attempts + ' نتيجة.') : ' — مكنش عليه نتايج.'));
          if (id === QUIZ) { lsd(QK); }
          location.reload();
          return;
        }
        var e = (r && r.error) || '';
        if (e === 'live_quiz') { alert('«' + nm + '» مفتوح دلوقتي — اقفله الأول من اللوحة، وبعدين احذفه.'); }
        else if (e === 'last_quiz') { alert('ده آخر كويز عندك — مينفعش يتحذف.'); }
        else { alert('مش قادر أحذف: ' + e); }
      }).catch(function () { alert('مشكلة في الاتصال.'); });
    }).catch(function () { alert('مشكلة في الاتصال.'); });
  }

  // A row per quiz, each with its own delete button.
  function askClose(q, wasClosed, st, cb) {
    var nm = q.title || q.id;
    var want = !!wasClosed;
    var msg = want
      ? ('تفتح كويز «' + nm + '» للطلاب؟')
      : ('تقفل كويز «' + nm + '»؟ الطلبة مش هيقدروا يدخلوه بعد كده، والنتايج اللي اتسجلت تفضل زي ما هي.');
    if (!confirm(msg)) { return; }
    cb.disabled = true;
    var lbl = cb.textContent;
    var wasSt = st.textContent, wasCol = st.style.color;
    st.textContent = want ? 'مفتوح' : 'مقفول';
    st.style.color = want ? '#8fd6a8' : '#9fb0c6';
    cb.textContent = want ? 'اقفل' : 'افتح';
    post({ action: 'adminClose', on: want, quizId: q.id }).then(function (r) {
      cb.disabled = false;
      if (!r || !r.ok) {
        st.textContent = wasSt; st.style.color = wasCol;
        cb.textContent = lbl;
        alert('مش قادر: ' + ((r && r.error) || 'حاول تاني'));
        return;
      }
      q.closed = want;
      st.textContent = want ? 'مفتوح' : 'مقفول';
      st.style.color = want ? '#8fd6a8' : '#9fb0c6';
      cb.textContent = want ? 'اقفل' : 'افتح';
      cb.title = want ? ('اقفل كويز «' + nm + '»') : ('افتح كويز «' + nm + '» للطلاب');
    }).catch(function () { cb.disabled = false; cb.textContent = lbl; alert('مشكلة في الاتصال.'); });
  }

  function askCloseAll(list, btn) {
    var openOnes = list.filter(function (x) { return !((typeof x.closed === 'boolean') ? x.closed : !x.live); });
    if (!openOnes.length) { return; }
    var names = openOnes.map(function (x) { return '«' + (x.title || x.id) + '»'; }).join('، ');
    if (!confirm('تقفل كل الكويزات المفتوحة؟\n' + names)) { return; }
    btn.disabled = true;
    var lbl = btn.textContent;
    btn.textContent = 'بيقفل…';
    var i = 0;
    function step() {
      if (i >= openOnes.length) {
        btn.disabled = false;
        btn.textContent = lbl;
        btn.style.display = 'none';
        renderList(list);
        return;
      }
      var q = openOnes[i++];
      post({ action: 'adminClose', on: false, quizId: q.id }).then(function () { step(); }).catch(function () { step(); });
    }
    step();
  }

  function renderList(list) {
    var tools = document.getElementById('toolsInfo') || document.querySelector('#paneLive .tools');
    var host = document.getElementById('paneLive');
    if (!tools && !host) { return; }
    var box = document.getElementById('quizDelList');
    if (!box) {
      box = document.createElement('div');
      box.id = 'quizDelList';
      box.style.cssText = 'margin-top:10px;display:flex;flex-direction:column;gap:6px';
      if (tools && tools.parentNode) { tools.parentNode.insertBefore(box, tools.nextSibling); }
      else { host.appendChild(box); }
    }
    box.innerHTML = '';
    if (!list || list.length < 2) { box.style.display = 'none'; return; }
    box.style.display = 'flex';
    var anyOpen = list.some(function (x) { return !((typeof x.closed === 'boolean') ? x.closed : !x.live); });
    var hb = document.getElementById('quizCloseAll');
    if (!hb) {
      hb = document.createElement('button');
      hb.id = 'quizCloseAll';
      hb.type = 'button';
      hb.style.cssText = 'align-self:flex-start;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,120,120,.55);background:transparent;color:#ff9b9b;font-weight:800;font-family:inherit;font-size:12.5px;cursor:pointer';
      box.appendChild(hb);
    }
    hb.textContent = 'اقفل الكويزات كلها';
    hb.title = 'اقفل كل الكويزات المفتوحة مرة واحدة';
    hb.style.display = anyOpen ? 'inline-block' : 'none';
    hb.onclick = function () { askCloseAll(list, hb); };
    for (var i = 0; i < list.length; i++) {
      (function (q) {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:7px 10px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:rgba(255,255,255,.04)';
        var nm = document.createElement('span');
        nm.textContent = q.title || q.id;
        nm.title = q.title || q.id;
        nm.style.cssText = 'flex:1;min-width:0;font-size:13px;font-weight:700;color:#f3ead3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        var st = document.createElement('span');
        var isClosed = (typeof q.closed === 'boolean') ? q.closed : !q.live;
        st.textContent = isClosed ? 'مقفول' : 'مفتوح';
        st.style.cssText = 'font-size:11.5px;white-space:nowrap;color:' + (isClosed ? '#9fb0c6' : '#8fd6a8');
        row.appendChild(nm);
        row.appendChild(st);
        var cb = document.createElement('button');
        cb.type = 'button';
        cb.textContent = isClosed ? 'افتح' : 'اقفل';
        cb.title = isClosed ? ('افتح كويز «' + (q.title || q.id) + '» للطلاب') : ('اقفل كويز «' + (q.title || q.id) + '»');
        cb.style.cssText = 'padding:5px 12px;border-radius:9px;border:1px solid rgba(220,188,115,.55);background:transparent;color:#dcbc73;font-weight:800;font-family:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap';
        cb.onclick = function () { askClose(q, isClosed, st, cb); };
        row.appendChild(cb);
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = 'حذف';
        b.title = 'احذف الكويز ده';
        b.style.cssText = 'padding:5px 12px;border-radius:9px;border:1px solid rgba(255,120,120,.55);background:transparent;color:#ff9b9b;font-weight:800;font-family:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap';
        b.onclick = function () { askDelete(q.id, q.title); };
        row.appendChild(b);
        box.appendChild(row);
      })(list[i]);
    }
  }

  function build(list, liveId) {
    try { lss('qz_quiz_list', JSON.stringify({ list: list, liveId: liveId || '', at: Date.now() })); } catch (eCL2) {}
    var tools = document.getElementById('toolsInfo') || document.querySelector('#paneLive .tools');
    if (!tools) { return; }
    var sel = document.getElementById('quizSel');
    if (!sel) {
      sel = document.createElement('select');
      sel.id = 'quizSel';
      sel.style.cssText = 'max-width:190px;padding:6px 8px;font-size:12.5px;font-weight:700';
      var slotEl = document.getElementById('quizSlot') || tools;
      slotEl.appendChild(sel);
    }
    if (!QUIZ || !list.some(function (q) { return q.id === QUIZ; })) {
      QUIZ = liveId || list[list.length - 1].id;
      lss(QK, QUIZ);
      swapCache();
    }
    sel.innerHTML = list.map(function (q) {
      return '<option value="' + q.id + '">' + q.title + (q.live ? '' : ' — قديم') + '</option>';
    }).join('');
    sel.value = QUIZ;

    var isLiveNow = list.some(function (x) { return x.id === QUIZ && x.live; });
    var del = document.getElementById('quizDelBtn');
    if (!del) {
      del = document.createElement('button');
      del.id = 'quizDelBtn';
      del.type = 'button';
      del.textContent = '\u00d7';
      del.title = 'احذف الكويز ده';
      del.style.cssText = 'margin-inline-start:6px;padding:5px 12px;border-radius:10px;border:1px solid rgba(255,120,120,.55);background:transparent;color:#ff9b9b;font-weight:800;font-size:15px;cursor:pointer';
      sel.parentNode.insertBefore(del, sel.nextSibling);
    }
    del.style.display = 'inline-block';
    var ren = document.getElementById('quizRenBtn');
    if (!ren) {
      ren = document.createElement('button');
      ren.id = 'quizRenBtn';
      ren.type = 'button';
      ren.textContent = '\u270e';
      ren.title = 'غيّر اسم الكويز';
      ren.style.cssText = 'margin-inline-start:6px;padding:5px 10px;border-radius:10px;border:1px solid rgba(220,188,115,.55);background:transparent;color:#dcbc73;font-weight:800;font-size:15px;cursor:pointer';
      sel.parentNode.insertBefore(ren, sel.nextSibling);
    }
    ren.onclick = function () {
      var box = document.getElementById('quizRenBox');
      if (box) { box.parentNode.removeChild(box); }
      var cur = (sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '').replace(' — قديم', '');
      box = document.createElement('div');
      box.id = 'quizRenBox';
      box.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap';
      var inp = document.createElement('input');
      inp.type = 'text'; inp.value = cur; inp.maxLength = 120;
      inp.style.cssText = 'flex:1;min-width:160px;padding:9px 11px;border-radius:10px;border:1px solid rgba(220,188,115,.5);background:rgba(255,255,255,.06);color:#f3ead3;font-family:inherit;font-size:14px';
      var ok = document.createElement('button');
      ok.type = 'button'; ok.textContent = 'حفظ';
      ok.style.cssText = 'padding:9px 16px;border-radius:10px;border:0;background:#dcbc73;color:#101c2c;font-weight:800;font-family:inherit;font-size:14px;cursor:pointer';
      var no = document.createElement('button');
      no.type = 'button'; no.textContent = 'إلغاء';
      no.style.cssText = 'padding:9px 12px;border-radius:10px;border:1px solid rgba(220,188,115,.4);background:transparent;color:#b6c4d6;font-family:inherit;font-size:14px;cursor:pointer';
      no.onclick = function () { if (box.parentNode) { box.parentNode.removeChild(box); } };
      ok.onclick = function () {
        var t = (inp.value || '').replace(/\s+/g, ' ').trim();
        if (t.length < 2) { inp.style.borderColor = '#ff8a8a'; return; }
        ok.disabled = true; ok.textContent = 'بحفظ…';
        post({ action: 'quizRename', id: QUIZ, title: t }).then(function (r) {
          if (r && r.ok) { location.reload(); return; }
          ok.disabled = false; ok.textContent = 'حفظ';
          var e = (r && r.error) || '';
          alert(e === 'not_found' ? 'مش لاقي الكويز ده.' : (e === 'short' ? 'الاسم قصير أوي.' : 'مش قادر أغيّر الاسم دلوقتي.'));
        }).catch(function () { ok.disabled = false; ok.textContent = 'حفظ'; alert('مشكلة في الاتصال.'); });
      };
      box.appendChild(inp); box.appendChild(ok); box.appendChild(no);
      if (sel.parentNode) { sel.parentNode.insertBefore(box, sel.nextSibling); }
      try { inp.focus(); inp.select(); } catch (e) {}
    };
    del.onclick = function () {
      var t = (sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '').replace(' — قديم', '');
      askDelete(QUIZ, t);
    };
    renderList(list);
    var isLive = list.some(function (q) { return q.id === QUIZ && q.live; });
    var cb = document.getElementById('closeBtn');
    if (cb) { cb.style.display = ''; cb.style.visibility = ''; }
    sel.style.display = list.length > 1 ? 'inline-block' : 'none';
    sel.onchange = function () {
      QUIZ = this.value;
      lss(QK, QUIZ);
      swapCache();
      location.reload();
    };
  }

  function boot() {
    post({ action: 'quizzes' }).then(function (j) {
      if (!j || !j.ok || !j.list || !j.list.length) { return; }
      build(j.list, j.liveId);
    }).catch(function () {});
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); }
  else { boot(); }
})();
