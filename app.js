/* كويز السكاشن — student app (static PWA front end)
   Talks to the same Google Apps Script backend as a JSON API. */
(function () {
  'use strict';

  var EXEC = (window.QZ_EXEC || '').trim();
  var S = { attempt: null, token: null, qs: [], ans: [], cur: 0, deadline: 0, offset: 0, hbT: null, tickT: null, over: false, progKey: '', progT: null, meta: null };
  var $ = function (id) { return document.getElementById(id); };
  var TRIAL = '';
  try { var mT = String(location.search || '').match(/[?&]trial=([A-Za-z0-9]+)/); if (mT) { TRIAL = mT[1]; } } catch (eT) {}

  /* ---------- interface language: every label is translated, quiz content never is ---------- */
  var T = {
    ar: {
      questionOf: 'السؤال {q} من {n}',
      left0: 'لا أسئلة متبقية', left1: 'المتبقي سؤال واحد', left2: 'المتبقي سؤالان', leftN: 'المتبقي {n} أسئلة',
      hint: 'اختر إجابة واحدة صحيحة',
      next: 'التالي', review: 'مراجعة', prev: 'السابق', submit: 'تسليم',
      saved: 'تم الحفظ تلقائياً', saving: 'جارٍ الحفظ…',
      confirmTitle: 'تسليم الاختبار؟',
      confirmBody: 'لا يمكن التعديل بعد التسليم، وسيُغلق الاختبار نهائياً.',
      confirmYes: 'تسليم نهائي', confirmNo: 'رجوع',
      reviewTitle: 'مراجعة الأسئلة', answered: 'تمت الإجابة', unanswered: 'لم تُجب',
      submittedPill: 'تم التسليم', resTitle: 'أحسنت', resTitleLow: 'تحتاج مراجعة',
      resBody: 'أُرسلت إجاباتك، وستظهر الدرجة النهائية للمشرف.',
      reviewWrong: 'راجع الإجابات الخاطئة', backToQuiz: 'رجوع إلى الاختبار',
      yourAnswer: 'إجابتك', correctAnswer: 'الإجابة الصحيحة', explanation: 'الشرح:',
      noQuizTitle: 'لا يوجد كويز مفتوح الآن',
      noQuizBody: 'انتظر إعلان المحاضر عن موعد فتح الكويز، وستظهر الأسئلة هنا بمجرد فتحه.',
      noQuizNote: 'لا حاجة لأي إجراء منك الآن.', reload: 'إعادة التحميل',
      pickLbl: 'اختار الكويز:', nameLbl: 'اسمك', namePh: 'اكتب اسمك الثلاثي هنا',
      groupLbl: 'اختار مجموعتك:', g1: 'مجموعة 1', g2: 'مجموعة 2', g0: 'مش عارف مجموعتي',
      start: 'ابدأ الكويز', starting: 'جاري التحضير...', joining: 'جاري الدخول...', noOpen: 'مفيش كويز مفتوح دلوقتي',
      errName: 'اكتب اسمك الأول', errGroup: 'اختار مجموعتك الأول', errNet: 'مشكلة في الاتصال، حاول تاني',
      rt1: 'الأسئلة والوقت', rp1: 'الكويز {n} سؤال اختيار من متعدد، والوقت {m} دقائق من لحظة البداية.',
      rt2: 'أسئلة عشوائية', rp2: 'الأسئلة مختلفة من طالب لطالب، وكلها من الكتاب.',
      rt3: 'تنبيه مهم', rp3: 'لو خرجت من صفحة الكويز لأي سبب — فتحت تطبيق تاني، قفلت الصفحة، أو نزلت من الشاشة — الكويز هيتقفل نهائي ومش هتعرف تدخل تاني.',
      rt4: 'التسليم نهائي', rp4: 'زرار "تسليم الكويز" بيسلّم إجاباتك فورًا وبيقفل الكويز نهائي — مفيش مراجعة ولا تعديل بعد الضغط.',
      essayPh: 'اكتب إجابتك هنا', submitN: 'تسليم ({n} بدون إجابة)',
      savingScore: 'جاري تسجيل النتيجة...',
      weakConn: 'الاتصال ضعيف — بنعيد تسجيل النتيجة ({n})...',
      essayPending: 'في {n} سؤال مقالي مستني تصحيح، ودرجتك النهائية تظهر بعد كده.',
      snd: 'اضغط لتشغيل الصوت', play: 'تشغيل الفيديو',
      wrongsTitle: 'مراجعة الغلط',
      wrongsSub: 'دي الأسئلة اللي جاوبت عليها غلط — للمراجعة بس، التسليم خلاص اتسجّل ومفيش تعديل.',
      cheer: 'متزعلش من الغلط، يا بطل. إنك تعرف غلطك دي أول خطوة إنك تتعلمه صح. راجع الأسئلة دي كويس وافهم غلطت في إيه، والمرة الجاية هتكون أحسن بإذن الله. بالتوفيق!',
      noWrongs: 'ما شاء الله، مفيش ولا إجابة غلط',
      noteLbl: 'عندك سؤال أو ملاحظة؟ اكتبها هنا وهتوصل لـ م. أحمد حسام',
      notePh: 'اكتب رسالتك هنا (حد أقصى 500 حرف)',
      noteBtn: 'إرسال الرسالة', noteSending: 'جاري الإرسال...', noteSent: 'تم إرسال رسالتك بنجاح.',
      noteSentBtn: 'تم الإرسال', noteErr: 'حصلت مشكلة في الإرسال، حاول مرة تانية.', noteEmpty: 'اكتب رسالتك أولًا.',
      back: 'رجوع',
      lkTitle: 'اتقفل الكويز', lkWhy: 'خرجت من صفحة الكويز، والمحاولة اتقفلت نهائيًا.', lkHelp: 'لو في مشكلة حقيقية، كلم م. أحمد.',
      lkClosed: 'قفل م. أحمد الكويز. الإجابات اللي بعتها محفوظة، وهتكمل من نفس السؤال لما يفتحه تاني.',
      doneSign: 'بالتوفيق يا بطل — م. أحمد حسام',
      deptShort: 'قسم نظم المعلومات',
      foot: 'قسم نظم المعلومات © م. أحمد حسام',
      trialNote: 'دي تجربة — مفيش حاجة بتتسجل ومفيش درجة بتتحفظ.', trialOff: 'التجربة مش متاحة دلوقتي.', trialName: 'تجربة',
      aiWarn: 'تنبيه: استخدام الذكاء الاصطناعي أو أي أداة آلية لحل الكويز ممنوع، وتم تسجيل ملاحظة للمعيد.', ok: 'تمام',
      myResult: 'نتيجتي', myResHint: 'اكتب اسمك زي ما كتبته وقت الكويز. النتيجة تظهر بس على الموبايل اللي عملت بيه الكويز.',
      myResNamePh: 'الاسم الثلاثي', myResQuizLbl: 'اختار الكويز', myResQuizCur: 'الكويز الحالي',
      myResGo: 'اعرض نتيجتي', myResErr: 'مش قادر أجيب النتيجة دلوقتي.', myResWrong: 'الأسئلة اللي غلطت فيها:',
      myResQ: 'سؤال {n}', myResChose: 'اخترت: ', myResRight: 'الصح: ', myResAllRight: 'كل الأسئلة صح.',
      myResNoAns: 'لم يجب', myResNet: 'مشكلة في الاتصال، جرّب تاني.', myResNameErr: 'اكتب اسمك الأول.'
    },
    en: {
      questionOf: 'Question {q} of {n}',
      left0: 'No questions left', left1: '1 question left', left2: '2 questions left', leftN: '{n} questions left',
      hint: 'Choose one correct answer',
      next: 'Next', review: 'Review', prev: 'Previous', submit: 'Submit',
      saved: 'Saved automatically', saving: 'Saving…',
      confirmTitle: 'Submit the quiz?',
      confirmBody: 'Answers cannot be changed after submitting, and the quiz closes for good.',
      confirmYes: 'Submit final', confirmNo: 'Back',
      reviewTitle: 'Review questions', answered: 'Answered', unanswered: 'Not answered',
      submittedPill: 'Submitted', resTitle: 'Well done', resTitleLow: 'Needs review',
      resBody: 'Your answers were sent; the final score appears to the supervisor.',
      reviewWrong: 'Review wrong answers', backToQuiz: 'Back to the quiz',
      yourAnswer: 'Your answer', correctAnswer: 'Correct answer', explanation: 'Explanation:',
      noQuizTitle: 'No quiz is open right now',
      noQuizBody: 'Wait for the lecturer\'s announcement of when the quiz opens. The questions appear here as soon as it does.',
      noQuizNote: 'Nothing is needed from you right now.', reload: 'Reload',
      pickLbl: 'Choose the quiz:', nameLbl: 'Your name', namePh: 'Type your full name',
      groupLbl: 'Choose your group:', g1: 'Group 1', g2: 'Group 2', g0: 'I don\'t know my group',
      start: 'Start the quiz', starting: 'Preparing…', joining: 'Joining…', noOpen: 'No quiz open right now',
      errName: 'Type your name first', errGroup: 'Choose your group first', errNet: 'Connection problem, try again',
      rt1: 'Questions and time', rp1: 'The quiz has {n} multiple-choice questions and lasts {m} minutes from the moment you start.',
      rt2: 'Random questions', rp2: 'Questions differ from student to student, and all come from the book.',
      rt3: 'Important', rp3: 'If you leave the quiz page for any reason — opened another app, closed the page, or swiped away — the quiz closes for good and you cannot get back in.',
      rt4: 'Submission is final', rp4: 'The submit button sends your answers immediately and closes the quiz for good — no review and no edits after you press it.',
      essayPh: 'Write your answer here', submitN: 'Submit ({n} unanswered)',
      savingScore: 'Saving your result…',
      weakConn: 'Weak connection — retrying ({n})…',
      essayPending: '{n} written question(s) still need marking; your final score appears after that.',
      snd: 'Tap to play sound', play: 'Play video',
      wrongsTitle: 'Review your mistakes',
      wrongsSub: 'These are the questions you got wrong — for review only. Your submission is already recorded and cannot be changed.',
      cheer: 'Do not be hard on yourself. Seeing your mistake is the first step to learning it properly. Read these questions again, understand where you slipped, and next time will be better. Good luck!',
      noWrongs: 'No wrong answers at all',
      noteLbl: 'Have a question or a note? Write it here and it reaches Eng. Ahmed Hossam',
      notePh: 'Write your message here (500 characters max)',
      noteBtn: 'Send the message', noteSending: 'Sending…', noteSent: 'Your message was sent.',
      noteSentBtn: 'Sent', noteErr: 'Sending failed, try again.', noteEmpty: 'Write your message first.',
      back: 'Back',
      lkTitle: 'The quiz is closed', lkWhy: 'You left the quiz page, and the attempt was closed for good.', lkHelp: 'If there is a real problem, contact Eng. Ahmed.',
      lkClosed: 'Eng. Ahmed closed the quiz. The answers you sent are saved, and you will continue from the same question when he reopens it.',
      doneSign: 'Good luck — Eng. Ahmed Hossam',
      deptShort: 'Information Systems Dept.',
      foot: 'Information Systems Dept. © Eng. Ahmed Hossam',
      trialNote: 'This is a trial — nothing is recorded and no score is saved.', trialOff: 'The trial is not available right now.', trialName: 'Trial',
      aiWarn: 'Warning: using AI or any automated tool to solve the quiz is not allowed, and a note was recorded for the supervisor.', ok: 'OK',
      myResult: 'My result', myResHint: 'Type your name as you wrote it in the quiz. The result only appears on the phone you used for the quiz.',
      myResNamePh: 'Full name', myResQuizLbl: 'Choose the quiz', myResQuizCur: 'Current quiz',
      myResGo: 'Show my result', myResErr: 'Cannot fetch your result right now.', myResWrong: 'Questions you got wrong:',
      myResQ: 'Question {n}', myResChose: 'You chose: ', myResRight: 'Correct: ', myResAllRight: 'All questions correct.',
      myResNoAns: 'Not answered', myResNet: 'Connection problem, try again.', myResNameErr: 'Type your name first.'
    }
  };
  var LANG = 'ar';
  try { if (localStorage.getItem('qz_lang') === 'en') { LANG = 'en'; } } catch (eL) {}
  function t(k) { var d = T[LANG] || T.ar; return (d[k] != null) ? d[k] : (T.ar[k] != null ? T.ar[k] : k); }
  function tf(k, o) { var s = t(k); for (var p in o) { s = s.split('{' + p + '}').join(o[p]); } return s; }
  function leftLabel(n) { return n <= 0 ? t('left0') : (n === 1 ? t('left1') : (n === 2 && LANG === 'ar' ? t('left2') : tf('leftN', { n: n }))); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------- transport ---------- */
  function api(action, payload) {
    var body = Object.assign({ action: action }, payload || {});
    var ctl = null, timer = null;
    try { ctl = new AbortController(); } catch (eC) { ctl = null; }
    var opt = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', cache: 'no-store' };
    if (ctl) { opt.signal = ctl.signal; }
    /* a request that never answers must not leave a button spinning forever */
    var pr = fetch(EXEC, opt);
    if (ctl) {
      timer = setTimeout(function () { try { ctl.abort(); } catch (eA) {} }, 20000);
    }
    return pr.then(function (r) {
      if (timer) { clearTimeout(timer); }
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }, function (e) {
      if (timer) { clearTimeout(timer); }
      var out = new Error('net');
      out.to = true;
      throw out;
    });
  }

  function err(m, tone) {
    var e = $('err0'); if (!e) { return; }
    e.textContent = m || '';
    e.style.color = tone === 'wait' ? 'var(--tx3)' : (tone === 'warn' ? 'var(--b-warn)' : '');
  }
  /* the last thing this phone saw when entering: kept so a failure can be described exactly
     instead of guessed at, and never shown to the student as a code */
  function diag(kind, d) {
    try {
      var rec = { at: Date.now(), kind: kind, quiz: S_quiz, did: S_did, group: S_group,
                  name: (($('name') || {}).value || ''), resp: d ? JSON.stringify(d).slice(0, 400) : '' };
      localStorage.setItem('qz_last_start', JSON.stringify(rec));
    } catch (e) { }
  }

  /* one screen at a time, always. entry, quiz, done, soon, locked, wrongs never share
     the page, and nothing from the entry form can flash back during the quiz. */
  var SCREENS = ['s-start', 's-quiz', 's-soon', 's-locked', 's-done', 's-wrongs'];
  function screen(name) {
    var ld = $('s-load'); if (ld) { ld.style.display = 'none'; }
    for (var i = 0; i < SCREENS.length; i++) {
      var el = $(SCREENS[i]);
      if (el) { el.style.display = (SCREENS[i] === name) ? 'block' : 'none'; }
    }
    if (name) { window.scrollTo(0, 0); }
  }

  /* ---------- device fingerprint (same shape the backend expects) ---------- */
  var S_did = '';
  (function () {
    function gen() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Date.now() + '-' + Math.random().toString(16).slice(2)); }
    var stores = [];
    try { if (window.localStorage) { stores.push(window.localStorage); } } catch (e0) {}
    try { if (window.sessionStorage) { stores.push(window.sessionStorage); } } catch (e1) {}
    for (var i = 0; i < stores.length; i++) { try { var v = stores[i].getItem('quiz_did'); if (v) { S_did = v; break; } } catch (e2) {} }
    if (!S_did) { try { var mc = String(document.cookie || '').match(/(?:^|;\s*)quiz_did=([^;]+)/); if (mc) { S_did = decodeURIComponent(mc[1]); } } catch (e3) {} }
    if (!S_did) { S_did = gen(); }
    for (var j = 0; j < stores.length; j++) { try { stores[j].setItem('quiz_did', S_did); } catch (e4) {} }
    try { document.cookie = 'quiz_did=' + encodeURIComponent(S_did) + ';path=/;max-age=31536000;SameSite=Lax'; } catch (e5) {}
  })();

  var S_ip = '';
  try {
    if (window.fetch) {
      var ipc = window.AbortController ? new AbortController() : null;
      var ipt = setTimeout(function () { try { if (ipc) ipc.abort(); } catch (e0) {} }, 4000);
      fetch('https://api.ipify.org?format=json', { cache: 'no-store', signal: ipc ? ipc.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (j) { try { clearTimeout(ipt); S_ip = String((j && j.ip) || '').slice(0, 45); } catch (e2) {} })
        .catch(function () {});
    }
  } catch (e1) {}

  var S_ua = String(navigator.userAgent || '');
  var S_uh = '';
  try {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      navigator.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'uaFullVersion'])
        .then(function (h) { try { S_uh = JSON.stringify({ m: h.model || '', p: h.platform || '', pv: h.platformVersion || '', v: h.uaFullVersion || '' }); } catch (e2) {} })
        .catch(function () {});
    }
  } catch (e1) {}

  /* ---------- code formatting (Django tags -> <code>), applied to escaped text only ---------- */
  function fmtCode(t2) {
    var s = esc(t2);
    return s.replace(/(\{%.*?%\}|\{\{.*?\}\}|\b(?:upper|lower|capfirst|title|truncatewords|truncatechars|slice|cut|add|wordcount|length_is|length|filesizeformat|divisibleby|get_digit|phone2numeric|timesince|first|last|humanize|intcomma|naturalday|if|elif|else|for|endfor|endif|item|items_list|name|views|Condition|settings|py|load)\b)/g, '<code>$1</code>');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- static text for the current language ---------- */
  function paintStatic() {
    var m = S.meta || {};
    var set = function (id, v) { var e = $(id); if (e) { e.textContent = v; } };
    set('rt1', t('rt1')); set('rp1', tf('rp1', { n: m.count || 0, m: m.minutes || 0 }));
    set('rt2', t('rt2')); set('rp2', t('rp2'));
    set('rt3', t('rt3')); set('rp3', t('rp3'));
    set('rt4', t('rt4')); set('rp4', t('rp4'));
    set('pickLbl', t('pickLbl')); set('nameLbl', t('nameLbl')); set('groupLbl', t('groupLbl'));
    set('g1', t('g1')); set('g2', t('g2')); set('g0', t('g0'));
    set('soonTitle', t('noQuizTitle')); set('soonBody', t('noQuizBody')); set('soonNote', t('noQuizNote'));
    set('reload', t('reload'));
    set('lkTitle', t('lkTitle')); set('lkHelp', t('lkHelp'));
    set('donePill', t('submittedPill')); set('doneSign', t('doneSign'));
    set('wrTitle', t('wrongsTitle')); set('wrSub', t('wrongsSub')); set('wrCheer', t('cheer'));
    set('noteLbl', t('noteLbl')); set('noteBtn', t('noteBtn'));
    set('backBtn', t('back')); set('foot', t('foot'));
    set('sndBtn', t('snd')); set('playBtn', t('play'));
    set('hintTxt', t('hint')); set('reviewBtn', t('review')); set('prevBtn', t('prev')); set('nextBtn', t('next'));
    set('saveTxt', t('saved'));
    var nIn = $('name'); if (nIn) { nIn.placeholder = t('namePh'); }
    var nt = $('noteTxt'); if (nt) { nt.placeholder = t('notePh'); }
    var sb = $('startBtn');
    if (sb && !S.busy) { sb.textContent = t('start'); }
    if ($('wrongsBtn')) { $('wrongsBtn').textContent = t('reviewWrong'); }
    if (S.doneShown) { set('doneTitle', S.doneOk ? t('resTitle') : t('resTitleLow')); set('doneBody', t('resBody')); }
  }

  function applyLang(l) {
    LANG = (l === 'en') ? 'en' : 'ar';
    try { localStorage.setItem('qz_lang', LANG); } catch (e) {}
    document.documentElement.lang = LANG;
    document.documentElement.dir = (LANG === 'ar') ? 'rtl' : 'ltr';
    Array.prototype.forEach.call(document.querySelectorAll('.lng span'), function (s) { s.classList.toggle('on', s.dataset.lang === LANG); });
    paintStatic();
    if (S.attempt && !S.over) { render(); }
    if (S.doneShown && S.attempt) { setScore(S.lastScore, S.lastTotal); }
    if ($('s-wrongs') && $('s-wrongs').style.display !== 'none' && S.wrongsCache) { renderWrongs(S.wrongsCache); }
  }

  /* ---------- meta (quiz title / counts) ---------- */
  var S_quiz = '';
  function loadMeta() {
    api('meta', { quiz: S_quiz }).then(function (m) {
      if (!m || !m.ok) return;
      S.meta = m;
      if (m.title) { $('metaTitle').textContent = m.title; document.title = m.title + (LANG === 'en' ? ' — Eng. Ahmed Hossam' : ' — م. أحمد حسام'); }
      if (m.sub) { $('metaSub').textContent = m.sub; }
      paintStatic();
      if (m.minutes) { $('clockv').textContent = pad(m.minutes) + ':00'; }
    }).catch(function () {});
  }

  function showTimer(on) { var e = $('tm'); if (e) { e.style.display = on ? 'flex' : 'none'; } }

  function paintState(hasOpen) {
    var ld = $('s-load'); if (ld) { ld.style.display = 'none'; }
    var s = $('s-start'), k = $('s-soon');
    if (hasOpen) {
      if (k) { k.style.display = 'none'; }
      /* never paint the entry form under a quiz that is already running: the state
         poll runs on a timer and used to re-show it seconds after a resume */
      if (s && !S.attempt) { s.style.display = ''; }
      if ($('metaSub')) { $('metaSub').style.display = ''; }
    } else {
      if (s) { s.style.display = 'none'; }
      if (k) { k.style.display = 'block'; }
      if ($('metaTitle')) { $('metaTitle').textContent = t('deptShort'); }
      if ($('metaSub')) { $('metaSub').style.display = 'none'; }
      document.title = t('deptShort');
    }
  }
  function saveState(open) {
    try {
      var slim = [];
      for (var i = 0; i < open.length; i++) { slim.push({ id: open[i].id, title: open[i].title || '', live: !!open[i].live }); }
      localStorage.setItem('qz_state', JSON.stringify({ open: slim, ts: Date.now() }));
    } catch (e) {}
  }
  /* cheap public state feed (a static file), falls back to the backend list */
  function fetchState() {
    var url = String(window.QZ_STATE_URL || '');
    if (!url) { return api('quizList'); }
    return fetch(url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) { throw new Error('state ' + r.status); } return r.text(); })
      .then(function (t2) {
        var i = t2.indexOf('setResponse(');
        var st = t2.indexOf('{', i > -1 ? i : 0);
        var en = t2.lastIndexOf('}');
        if (i < 0 || st < 0 || en < 0) { throw new Error('state parse'); }
        var obj = JSON.parse(t2.slice(st, en + 1));
        var cell = obj && obj.table && obj.table.rows && obj.table.rows[0] && obj.table.rows[0].c && obj.table.rows[0].c[0];
        var raw = cell ? cell.v : null;
        if (typeof raw !== 'string') { throw new Error('state empty'); }
        var s = JSON.parse(raw);
        var open = [];
        var arr = (s && s.open) || [];
        for (var k2 = 0; k2 < arr.length; k2++) { if (arr[k2] && arr[k2].id) { open.push({ id: arr[k2].id, title: arr[k2].title || '', live: !!arr[k2].live, closed: false }); } }
        return { ok: true, list: open };
      });
  }
  function loadQuizPick() {
    if (S.pickBusy) { return; }
    S.pickBusy = true;
    fetchState().then(function (d) {
      if (!d || !d.ok || !d.list) { return; }
      var open = [];
      for (var i = 0; i < d.list.length; i++) { if (d.list[i] && d.list[i].closed === false) { open.push(d.list[i]); } }
      var box = $('quizPick'), sel = $('quizSel2'), btn = $('startBtn');
      saveState(open);
      if (!open.length) {
        S_quiz = '';
        if (box) { box.style.display = 'none'; }
        if (btn) { btn.disabled = true; btn.textContent = t('noOpen'); }
        paintState(false);
        return;
      }
      paintState(true);
      if (btn) { btn.disabled = false; if (btn.textContent === t('noOpen')) { btn.textContent = t('start'); } }
      if (open.length === 1) {
        if (box) { box.style.display = 'none'; }
        if (open[0].title && $('metaTitle')) { $('metaTitle').textContent = open[0].title; }
        if (S_quiz !== open[0].id) { S_quiz = open[0].id; loadMeta(); }
        return;
      }
      if (box && sel) {
        box.style.display = '';
        var html = '';
        for (var j = 0; j < open.length; j++) { html += '<option value="' + esc(open[j].id) + '">' + esc(open[j].title) + '</option>'; }
        if (sel.innerHTML !== html) {
          sel.innerHTML = html;
          sel.value = open[0].id;
          sel.onchange = function () { S_quiz = sel.value; loadMeta(); };
          S_quiz = sel.value;
          loadMeta();
        }
      }
    }).catch(function () { try { if (!S_quiz) { err(t('errNet')); } } catch (eE) {} }).then(function () { S.pickBusy = false; });
  }

  /* ---------- start ---------- */
  var S_group = '';
  Array.prototype.forEach.call(document.querySelectorAll('.segb'), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.segb'), function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S_group = b.dataset.g;
      err('');
    };
  });

  /* one way into the quiz, used by the button and by the quiet resume on load */
  function applyStart(d, n) {
    S.attempt = d.attempt; S.token = d.token; S.qs = d.questions;
    S.ans = (d.resumed && d.answers && d.answers.length === d.questions.length) ? d.answers.slice() : d.questions.map(function () { return -1; });
    S.cur = (d.resumed && typeof d.cur === 'number' && d.cur >= 0 && d.cur < S.qs.length) ? d.cur : 0;
    S.progKey = ''; S.pq = null; S.doneShown = false;
    S.deadline = d.deadline * 1000; S.offset = d.serverNow * 1000 - Date.now();
    S.busy = false;
    try { $('startBtn').disabled = false; $('startBtn').textContent = t('start'); } catch (eB) {}
    try { localStorage.setItem('qz_who', JSON.stringify({ name: n, group: S_group })); } catch (eW) {}
    $('stname').textContent = n;
    $('stname').style.display = '';
    $('metaSub').style.display = 'none';
    screen('s-quiz');
    showTimer(true);
    render(); startTimers(); setTimeout(loadVideo, 1500);
  }

  /* a reload must not dump him back on the name box: if this phone already started,
     ask the server quietly and go straight back to his question, his answers and
     his remaining time. If the server does not know him, the entry screen stays
     with his name already filled in. */
  function autoResume() {
    if (TRIAL) { return false; }
    var who = null;
    try { who = JSON.parse(localStorage.getItem('qz_who') || 'null'); } catch (e) {}
    if (!who || !who.name) { return false; }
    S_group = who.group || S_group || '';
    try { $('name').value = who.name; } catch (eN) {}
    api('start', { name: who.name, group: S_group, did: S_did, ua: S_ua, uh: S_uh, ip: S_ip, quiz: S_quiz }).then(function (d) {
      /* he pressed enter himself while this was in flight: his press wins */
      if (S.attempt || S.busy) { return; }
      /* the server knows him but refuses to put him back: say why, right on the
         entry screen, instead of pretending nothing happened */
      if (d && d.ok === false) { err(d.error || 'مش قادر أرجّعك لنفس المحاولة. اكتب اسمك واضغط دخول.'); return; }
      if (d && d.ok && d.locked) { try { showLocked(d.why); } catch (eL) { err(d.why || ''); } return; }
      if (!d || !d.ok || !d.resumed) { return; }
      applyStart(d, who.name);
    }).catch(function () {});
    /* never blocks the page: the entry screen stays usable and his name is filled,
       so if this takes long he can just press enter himself */
    return true;
  }

  /* الدخول: كل محاولة تحمل نفس بصمة الجهاز، فإعادة المحاولة تُكمل المحاولة المسجلة
     ولا تُنشئ محاولة ثانية. والرسالة تقول الحقيقة: انتظار ليس خطأ، ورفض ليس انقطاع نت. */
  function startGo(n, tries) {
    var payload = { name: n, group: S_group, did: S_did, ua: S_ua, uh: S_uh, ip: S_ip, quiz: S_quiz };
    api('start', payload).then(function (d) {
      if (!d || !d.ok) {
        if (d && d.busy && tries < 60) {
          S.busy = true; $('startBtn').textContent = t('joining');
          err('الخدمة مشغولة دلوقتي — بنحاول تاني (' + (tries + 1) + '). متقفلش الصفحة.', 'wait');
          setTimeout(function () { startGo(n, tries + 1); }, 700 + Math.random() * 1600);
          return;
        }
        /* رفض من غير سبب: نحاول مرة واحدة كمان بنفس البصمة (تُكمل المحاولة نفسها لو موجودة) */
        if (tries < 1) {
          S.busy = true; $('startBtn').textContent = t('joining');
          err('الخدمة ما فتحتش الكويز — بنحاول تاني بنفس المحاولة.', 'wait');
          setTimeout(function () { startGo(n, tries + 1); }, 1200);
          return;
        }
        diag('refused', d);
        S.busy = false;
        $('startBtn').disabled = false;
        $('startBtn').textContent = 'جرّب تاني';
        if (d && d.error) { err(d.error, 'warn'); return; }
        err('الخدمة رفضت الدخول ومقولتش السبب. اضغط «جرّب تاني»، ولو حصل تاني بلّغ المعيد.', 'warn');
        return;
      }
      diag('ok', { attempt: d.attempt });
      err('');
      applyStart(d, n);
    }).catch(function (e) {
      /* a stalled request is not a busy server: stop, say so, and give him the button back */
      if (e && e.to) {
        diag('timeout', { tries: tries });
        S.busy = false;
        $('startBtn').disabled = false;
        $('startBtn').textContent = 'جرّب تاني';
        err('مفيش رد من السيرفر. اتأكد من النت واضغط «جرّب تاني».', 'warn');
        return;
      }
      if (tries < 4) {
        S.busy = true; $('startBtn').textContent = t('joining');
        err('النت بيفصل — بنحاول تاني (' + (tries + 1) + ' من 4). متقفلش الصفحة.', 'wait');
        setTimeout(function () { startGo(n, tries + 1); }, 900 + Math.random() * 1800);
        return;
      }
      diag('net', { tries: tries });
      err(t('errNet') + ' — لو حصل تاني بلّغ المعيد.', 'warn');
      S.busy = false;
      $('startBtn').disabled = false;
      $('startBtn').textContent = 'جرّب تاني';
    });
  }

  $('startBtn').onclick = function () {
    var n = $('name').value.trim();
    if (n.split(/\s+/).join(' ').length < 2) { err(t('errName')); return; }
    if (!S_group) { err(t('errGroup')); return; }
    err('');
    S.busy = true;
    $('startBtn').disabled = true;
    $('startBtn').textContent = t('starting');
    startGo(n, 0);
  };

  /* ---------- render ---------- */
  function blankAns(a) { return (typeof a === 'number') ? (a < 0) : !String(a == null ? '' : a).trim(); }
  function updSubmitLabel() {
    var un = 0;
    for (var i = 0; i < S.ans.length; i++) { if (blankAns(S.ans[i])) { un++; } }
    var b = $('submitBtn');
    if (b) { b.textContent = un > 0 ? tf('submitN', { n: un }) : t('submit'); }
  }
  function saveFlash(busy) {
    var el = $('save'), tx = $('saveTxt');
    if (!el || !tx) return;
    if (busy) { el.classList.add('busy'); tx.textContent = t('saving'); }
    else { el.classList.remove('busy'); tx.textContent = t('saved'); }
  }
  function setScore(s, tot) {
    var e = $('score');
    if (!e) return;
    S.lastScore = s; S.lastTotal = tot;
    if (s === null || typeof s === 'undefined') { e.textContent = ''; return; }
    e.innerHTML = '<span dir="ltr">' + esc(s) + '<small>/' + esc(tot) + '</small></span>';
  }

  function render() {
    var q = S.qs[S.cur], n = S.qs.length;
    $('qtext').innerHTML = fmtCode(q.q);
    if (String(q.t) === 'essay') {
      var curTxt = (typeof S.ans[S.cur] === 'string') ? S.ans[S.cur] : '';
      $('opts').innerHTML = '';
      var ta = document.createElement('textarea');
      ta.id = 'essayBox'; ta.className = 'essaybox'; ta.rows = 6; ta.placeholder = t('essayPh');
      ta.value = curTxt;
      $('opts').appendChild(ta);
      ta.oninput = function () { S.ans[S.cur] = ta.value; progSend(); updSubmitLabel(); saveFlash(true); setTimeout(function () { saveFlash(false); }, 900); };
    } else {
      var h = '';
      (q.o || []).forEach(function (o, i) {
        h += "<button type='button' class='o" + (S.ans[S.cur] === i ? ' sel' : '') + "' data-i='" + i + "'>" +
          "<span class='rad'></span><span class='x' dir='auto'>" + fmtCode(o) + '</span></button>';
      });
      $('opts').innerHTML = h;
      Array.prototype.forEach.call($('opts').children, function (b) {
        b.onclick = function () {
          S.ans[S.cur] = Number(b.dataset.i);
          render();
          saveFlash(true);
          setTimeout(function () { saveFlash(false); }, 900);
        };
      });
    }
    $('qbar').style.width = Math.round(((S.cur + 1) / n) * 100) + '%';
    $('qcounter').textContent = tf('questionOf', { q: S.cur + 1, n: n });
    $('qleft').textContent = leftLabel(n - S.cur - 1);
    var last = S.cur === n - 1;
    $('prevBtn').disabled = S.cur === 0;
    $('nextBtn').style.display = last ? 'none' : '';
    $('submitBtn').style.display = last ? '' : 'none';
    updSubmitLabel();
    if (S.pq !== S.cur) { S.pq = S.cur; progSend(); }
    if (window.__qzAfterRender) { try { window.__qzAfterRender(); } catch (eA) {} }
  }

  $('prevBtn').onclick = function () { if (S.cur > 0) { S.cur--; render(); window.scrollTo(0, 0); } };
  $('nextBtn').onclick = function () { if (S.cur < S.qs.length - 1) { S.cur++; render(); window.scrollTo(0, 0); } };

  /* ---------- bottom sheets ---------- */
  function openSheet(html) {
    $('sheet').innerHTML = html;
    $('sheet').classList.add('on');
    $('scrim').classList.add('on');
  }
  function closeSheet() {
    $('sheet').classList.remove('on');
    $('scrim').classList.remove('on');
  }
  $('scrim').onclick = closeSheet;

  function openConfirm() {
    openSheet('<h3>' + esc(t('confirmTitle')) + '</h3><p>' + esc(t('confirmBody')) + '</p>' +
      '<div class="row"><button type="button" class="btn b-go" id="yes">' + esc(t('confirmYes')) + '</button>' +
      '<button type="button" class="btn b-cancel" id="no">' + esc(t('confirmNo')) + '</button></div>');
    $('no').onclick = closeSheet;
    $('yes').onclick = function () { closeSheet(); doSubmit(false); };
  }

  function openReview() {
    var items = S.qs.map(function (q, i) {
      var done = !blankAns(S.ans[i]);
      return '<button type="button" class="qi" data-i="' + i + '"><b>' + esc(tf('questionOf', { q: i + 1, n: S.qs.length })) + '</b>' +
        '<span class="' + (done ? '' : 'no') + '">' + esc(done ? t('answered') : t('unanswered')) + '</span></button>';
    }).join('');
    openSheet('<h3>' + esc(t('reviewTitle')) + '</h3><div class="qlist">' + items + '</div>' +
      '<div class="row"><button type="button" class="btn b-cancel" id="close">' + esc(t('confirmNo')) + '</button></div>');
    $('close').onclick = closeSheet;
    Array.prototype.forEach.call(document.querySelectorAll('.qi'), function (b) {
      b.onclick = function () { S.cur = parseInt(b.dataset.i, 10); closeSheet(); render(); window.scrollTo(0, 0); };
    });
  }
  $('reviewBtn').onclick = openReview;

  /* ---------- progress + heartbeat ---------- */
  function progSend() {
    if (!S.attempt || S.over) return;
    var un = 0;
    S.ans.forEach(function (a) { if (!blankAns(a)) { un++; } });
    var key = S.cur + '|' + ((typeof S.ans[S.cur] === 'number') ? S.ans[S.cur] : String(S.ans[S.cur] || '').length) + '|' + un;
    if (key === S.progKey) return;
    if (S.progT) clearTimeout(S.progT);
    S.progT = setTimeout(function () {
      var k = S.cur + '|' + ((typeof S.ans[S.cur] === 'number') ? S.ans[S.cur] : String(S.ans[S.cur] || '').length) + '|' + un;
      S.progKey = k;
      var selv = (typeof S.ans[S.cur] === 'number') ? S.ans[S.cur] : -1;
      api('prog', { attempt: S.attempt, token: S.token, cur: S.cur + 1, sel: selv, un: un, all: JSON.stringify(S.ans), answered: un, ansJson: JSON.stringify(S.ans) }).catch(function () {});
    }, 600);
  }

  function startTimers() {
    S.tickT = setInterval(function () {
      var left = Math.max(0, S.deadline - (Date.now() + S.offset));
      var m = Math.floor(left / 60000), s = Math.floor(left % 60000 / 1000);
      $('clockv').textContent = pad(m) + ':' + pad(s);
      $('clock').className = 'clock' + (left < 60000 ? ' warn' : '');
      if (left <= 0) { doSubmit(true); }
    }, 500);
    S.hbT = setInterval(function () {
      api('hb', { attempt: S.attempt, token: S.token }).then(function (d) {
        if (d && d.stop && !S.over) showLocked(d.why);
      }).catch(function () {});
    }, 30000);
  }

  function stopAll() { clearInterval(S.tickT); clearInterval(S.hbT); S.over = true; }

  function showLocked(why) {
    if ($('s-locked').style.display === 'block') return;
    stopAll();
    showTimer(false);
    screen('s-locked');
    $('s-wrongs').style.display = 'none';
    $('s-locked').style.display = 'block';
    $('lockwhy').textContent = why || t('lkWhy');
  }

  function progStr() {
    if (!S.attempt) return '';
    var un = 0;
    S.ans.forEach(function (a) { if (!blankAns(a)) un++; });
    return (S.cur + 1) + '|' + (typeof S.ans[S.cur] === 'number' ? S.ans[S.cur] : -1) + '|' + un;
  }

  function sendLock(reason) {
    try {
      var pg = progStr();
      var q = EXEC + '?lk=1&a=' + encodeURIComponent(S.attempt) + '&t=' + encodeURIComponent(S.token) + '&r=' + encodeURIComponent(reason) + '&p=' + encodeURIComponent(pg);
      var im = new Image();
      im.src = q;
      try { fetch(q, { method: 'GET', keepalive: true, mode: 'no-cors' }); } catch (e2) {}
    } catch (e) {}
    try {
      var body = JSON.stringify({ action: 'lock', attempt: S.attempt, token: S.token, reason: reason, prog: pg });
      navigator.sendBeacon(EXEC, new Blob([body], { type: 'text/plain' }));
    } catch (e) {}
    api('lock', { attempt: S.attempt, token: S.token, r: reason, p: pg }).catch(function () {});
  }

  document.addEventListener('visibilitychange', function () {
    if (S.over || !S.attempt) return;
    if (document.hidden) {
      try {
        clearTimeout(S.progT);
        var un0 = 0;
        S.ans.forEach(function (a) { if (!blankAns(a)) { un0++; } });
        api('prog', { attempt: S.attempt, token: S.token, cur: S.cur + 1, sel: S.ans[S.cur], un: un0, all: JSON.stringify(S.ans), answered: un0, ansJson: JSON.stringify(S.ans) }).catch(function () {});
      } catch (e6) {}
      sendLock('غادر صفحة الكويز');
      showLocked();
    }
  });
  window.addEventListener('pagehide', function () { if (!S.over && S.attempt) sendLock('أغلق صفحة الكويز'); });

  /* ---------- submit ---------- */
  $('submitBtn').onclick = function () { openConfirm(); };

  function showDone() {
    showTimer(false);
    screen('s-done');
    S.doneShown = true;
    window.scrollTo(0, 0);
  }

  function trialFinish() {
    stopAll();
    var sc = 0, tot = S.qs.length;
    for (var i = 0; i < tot; i++) {
      if (String(S.qs[i].t || 'mcq') === 'essay') { continue; }
      if (Number(S.ans[i]) === Number((S.key || [])[i])) { sc++; }
    }
    S.doneOk = (sc === tot);
    setScore(sc, tot);
    $('doneTitle').textContent = S.doneOk ? t('resTitle') : t('resTitleLow');
    $('doneBody').textContent = t('trialNote');
    $('wrongsBtn').style.display = 'none';
    showDone();
  }

  function doSubmit(auto) {
    if (S.over) return;
    if (S.trial) { trialFinish(); return; }
    doSubmitNow(auto);
  }

  function doSubmitNow(auto) {
    stopAll();
    closeSheet();
    $('score').textContent = '';
    $('doneTitle').textContent = t('savingScore');
    $('doneBody').textContent = '';
    $('wrongsBtn').style.display = 'none';
    showDone();
    playVid();
    try { localStorage.setItem('pendingSub', JSON.stringify({ attempt: S.attempt, token: S.token, ans: S.ans })); } catch (e) {}
    submitBg(0);
  }

  var SUB_MAX = 12;
  function subRetryBtn() {
    var b = $('subRetry');
    if (b) { return b; }
    b = document.createElement('button');
    b.type = 'button'; b.id = 'subRetry'; b.className = 'btn b-mid';
    b.textContent = 'جرّب تاني';
    b.style.marginTop = '12px';
    b.onclick = function () {
      b.style.display = 'none';
      $('doneTitle').textContent = t('savingScore');
      $('doneBody').textContent = '';
      submitBg(0);
    };
    var host = $('s-done');
    if (host) { host.appendChild(b); }
    return b;
  }
  function subStuck() {
    try {
      $('doneTitle').textContent = 'مش عارف أحفظ نتيجتك';
      $('doneBody').textContent = 'إجاباتك محفوظة على الموبايل. اتأكد من النت واضغط «جرّب تاني» وهنكمّل الحفظ.';
      var b = subRetryBtn();
      if (b) { b.style.display = ''; }
    } catch (eS) {}
  }
  function retrySub(n) {
    if (n >= SUB_MAX) { subStuck(); return; }
    setTimeout(function () { submitBg(n + 1); }, Math.min(1000 * Math.pow(2, n), 15000));
  }

  function submitBg(n) {
    api('submit', { attempt: S.attempt, token: S.token, ans: S.ans }).then(function (d) {
      if (d && d.ok && d.status === 'submitted' && typeof d.score !== 'undefined') {
        try { localStorage.removeItem('pendingSub'); } catch (e) {}
        var tot = d.total || S.qs.length;
        setScore(d.score, tot);
        S.doneOk = (d.score === tot);
        $('doneTitle').textContent = S.doneOk ? t('resTitle') : t('resTitleLow');
        $('doneBody').textContent = t('resBody');
        if (Number(d.essayPending) > 0) { $('doneBody').textContent = tf('essayPending', { n: d.essayPending }); }
        if (d.score < tot) { $('wrongsBtn').style.display = ''; prefetchWrongs(); }
      } else if (d && d.ok && d.status === 'locked') {
        try { localStorage.removeItem('pendingSub'); } catch (e) {}
        showLocked(d.why);
      } else if (d && d.stop) {
        try { localStorage.removeItem('pendingSub'); } catch (e) {}
        showLocked(d.why);
      } else {
        try { $('doneTitle').textContent = 'النت بطيء — لسه بنحاول نحفظ'; } catch (eV) {}
        retrySub(n);
      }
    }).catch(function (e) {
      /* 20 seconds of silence is an answer, not a hiccup: stop retrying and give him
         the button back. A quick drop still retries on its own. */
      if (e && e.to) { subStuck(); return; }
      retrySub(n);
    });
  }

  function prefetchWrongs() {
    api('wrongs', { attempt: S.attempt, token: S.token }).then(function (d) {
      if (d && d.ok) { S.wrongsCache = d.wrong; if (S.wrongsCache.length) $('wrongsBtn').style.display = ''; }
    }).catch(function () {});
  }

  function resumePending() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem('pendingSub') || 'null'); } catch (e) {}
    if (!p || !p.attempt) return;
    var showRecovered = function (d) {
      try { localStorage.removeItem('pendingSub'); } catch (e) {}
      if (!d || typeof d.score === 'undefined') return;
      var tot = d.total || S.qs.length || 15;
      setScore(d.score, tot);
      S.doneOk = (d.score === tot);
      $('doneTitle').textContent = S.doneOk ? t('resTitle') : t('resTitleLow');
      $('doneBody').textContent = t('resBody');
      if (d.score < tot) { $('wrongsBtn').style.display = ''; try { prefetchWrongs(); } catch (eW) {} }
      screen('s-done');
      showDone();
    };
    (function trySend(n) {
      if (n >= 12) { try { localStorage.removeItem('pendingSub'); } catch (eP) {} return; }
      api('submit', { attempt: p.attempt, token: p.token, ans: p.ans }).then(function (d) {
        if (d && d.ok && d.status === 'submitted') { showRecovered(d); }
        else if (d && d.ok && d.status === 'locked') { try { localStorage.removeItem('pendingSub'); } catch (e) {} }
        else { setTimeout(function () { trySend(n + 1); }, Math.min(1000 * Math.pow(2, n), 15000)); }
      }).catch(function () { setTimeout(function () { trySend(n + 1); }, Math.min(1000 * Math.pow(2, n), 15000)); });
    })(0);
  }

  /* ---------- wrong answers + note ---------- */
  function renderWrongs(list) {
    var h = '';
    if (!list.length) { h = '<p class="nowrong">' + esc(t('noWrongs')) + '</p>'; }
    list.forEach(function (w, i) {
      h += '<div class="rc"><div class="qq" dir="auto">' + (i + 1) + '. ' + fmtCode(w.q) + '</div>' +
        '<div class="line bad"><b>' + esc(t('yourAnswer')) + ':</b> ' + fmtCode(w.yours) + '</div>' +
        '<div class="line good"><b>' + esc(t('correctAnswer')) + ':</b> ' + fmtCode(w.right) + '</div>' +
        '<div class="exp" dir="auto"><b>' + esc(t('explanation')) + '</b> ' + fmtCode(w.e || '') + '</div></div>';
    });
    $('wrongsList').innerHTML = h;
    stopVid();
    $('s-done').style.display = 'none';
    $('s-wrongs').style.display = 'block';
    window.scrollTo(0, 0);
  }

  $('wrongsBtn').onclick = function () {
    if (S.wrongsCache) { renderWrongs(S.wrongsCache); return; }
    api('wrongs', { attempt: S.attempt, token: S.token }).then(function (d) {
      if (d && d.ok) { S.wrongsCache = d.wrong; renderWrongs(d.wrong); }
    }).catch(function () {});
  };
  $('backBtn').onclick = function () {
    $('s-wrongs').style.display = 'none';
    $('s-done').style.display = 'block';
    playVid();
    window.scrollTo(0, 0);
  };

  $('noteBtn').onclick = function () {
    var txt = $('noteTxt').value.trim();
    if (!txt) { $('noteMsg').className = 'notemsg warn'; $('noteMsg').textContent = t('noteEmpty'); return; }
    this.disabled = true; this.textContent = t('noteSending');
    var self = this;
    api('note', { attempt: S.attempt, token: S.token, text: txt }).then(function (d) {
      if (d && d.ok) {
        $('noteMsg').className = 'notemsg ok';
        $('noteMsg').textContent = t('noteSent');
        $('noteTxt').disabled = true;
        self.textContent = t('noteSentBtn');
      } else {
        self.disabled = false; self.textContent = t('noteBtn');
        $('noteMsg').className = 'notemsg warn';
        $('noteMsg').textContent = t('noteErr');
      }
    }).catch(function () {
      self.disabled = false; self.textContent = t('noteBtn');
      $('noteMsg').className = 'notemsg warn';
      $('noteMsg').textContent = t('noteErr');
    });
  };

  /* ---------- the sticker video (served in chunks by the backend) ---------- */
  var vidReq = false;
  function vidReady() { var v = $('doneVid'); return !!(v && v.getAttribute('src')); }
  function loadVideo() {
    if (vidReq || vidReady()) return;
    vidReq = true;
    var CH = 200000, parts = [], i = 0, guard = 0;
    function step() {
      if (guard++ > 40) { vidReq = false; return; }
      api('videoChunk', { i: i }).then(function (s) {
        if (typeof s !== 'string' || !s) { vidReq = false; return; }
        parts.push(s); i++;
        if (s.length === CH) { step(); return; }
        var joined = parts.join('');
        var v = $('doneVid');
        try { v.src = 'data:video/mp4;base64,' + joined; v.load(); } catch (e) {}
      }).catch(function () { vidReq = false; });
    }
    step();
  }

  function playVid() {
    var v = $('doneVid');
    if (!v || !v.getAttribute('src')) { loadVideo(); return; }
    v.currentTime = 0; v.muted = false;
    $('sndBtn').style.display = 'none';
    $('playBtn').style.display = 'none';
    function toMuted() {
      if (v.muted) return;
      v.muted = true;
      var p2 = v.play();
      if (p2 && p2.catch) { p2.catch(function () { $('playBtn').style.display = ''; }); }
      $('sndBtn').style.display = '';
    }
    var p = v.play();
    if (p && p.catch) { p.catch(toMuted); }
    setTimeout(function () { if (v.paused) toMuted(); }, 1500);
  }
  $('playBtn').onclick = function () {
    var v = $('doneVid'); this.style.display = 'none'; v.muted = false;
    var p = v.play();
    if (p && p.catch) { p.catch(function () { v.muted = true; v.play().catch(function () {}); $('sndBtn').style.display = ''; }); }
  };
  $('sndBtn').onclick = function () {
    var v = $('doneVid'); v.muted = false; v.currentTime = 0;
    v.play().catch(function () {}); this.style.display = 'none';
  };
  function stopVid() { var v = $('doneVid'); if (v) v.pause(); }

  /* ---------- anti-capture ---------- */
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('copy', function (e) { e.preventDefault(); });
  document.addEventListener('cut', function (e) { e.preventDefault(); });

  /* ---------- AI / automation flags (same rules as before) ---------- */
  (function () {
    try {
      var G = { shown: {}, rec: {}, sent: {}, q: [], t0: 0, pre: false, copies: 0, warnedS: false, warnedC: false, gaps: [] };
      function now() { return Date.now(); }
      function post(code) {
        if (G.sent[code]) return;
        G.sent[code] = 1;
        var tries = 0;
        (function go() {
          api('flag', { attempt: S.attempt, token: S.token, code: code }).then(function (d) {
            if (d && d.busy && tries < 3) { tries++; setTimeout(go, 2000 + Math.random() * 2000); }
          }).catch(function () { if (tries < 3) { tries++; setTimeout(go, 3000 + Math.random() * 3000); } });
        })();
      }
      function warn() {
        try {
          var d = document.getElementById('aiw');
          if (d) return;
          d = document.createElement('div'); d.id = 'aiw';
          d.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;background:var(--b-warn-soft);color:var(--b-warn-tx);border:1px solid var(--b-warn-line);border-radius:16px;padding:14px 16px;font-size:15px;line-height:1.7;text-align:center;box-shadow:var(--b-sh2)');
          d.textContent = t('aiWarn');
          var b = document.createElement('button');
          b.textContent = t('ok');
          b.setAttribute('style', 'display:block;margin:10px auto 0;padding:8px 24px;border:0;border-radius:12px;background:var(--b-brand);color:var(--b-on-brand);font-family:inherit;font-size:15px;font-weight:700');
          b.onclick = function () { if (d.parentNode) d.parentNode.removeChild(d); };
          d.appendChild(b);
          document.body.appendChild(d);
        } catch (e) {}
      }
      function strong(code) { post(code); if (!G.warnedS) { G.warnedS = true; warn(); } }
      function active() { return !!(S && S.attempt && !S.over); }
      function checkAuto() {
        try {
          var ua = String(navigator.userAgent || '');
          var de = document.documentElement;
          if (navigator.webdriver === true || /HeadlessChrome|PhantomJS|Puppeteer|Playwright/i.test(ua) || window.callPhantom || window._phantom || window.__nightmare || (de && (de.getAttribute('webdriver') || de.getAttribute('selenium') || de.getAttribute('driver')))) strong('auto');
        } catch (e) {}
      }
      function sd(a) { var m = 0, i; for (i = 0; i < a.length; i++) m += a[i]; m /= a.length; var v = 0; for (i = 0; i < a.length; i++) v += (a[i] - m) * (a[i] - m); return Math.sqrt(v / a.length); }
      function afterRender() {
        try {
          if (!active()) return;
          var k = S.cur;
          if (!G.t0) { G.t0 = now(); }
          if (G.shown[k] === undefined) { G.shown[k] = now(); if (typeof S.ans[k] === 'number' && S.ans[k] >= 0) { G.rec[k] = -1; G.pre = true; } }
          if (G.rec[k] === undefined && typeof S.ans[k] === 'number' && S.ans[k] >= 0) {
            var gap = (now() - G.shown[k]) / 1000; G.rec[k] = gap; G.gaps.push(gap);
            var fast = 0, i; for (i in G.rec) { if (G.rec[i] >= 0 && G.rec[i] < 2) fast++; }
            if (fast >= 3) strong('fast');
            if (G.gaps.length >= 8 && sd(G.gaps) < 0.25) strong('rhythm');
            var n = 0; for (i = 0; i < S.ans.length; i++) { if (S.ans[i] >= 0) n++; }
            if (n >= S.qs.length && !G.pre && (now() - G.t0) / 1000 < 90) strong('total');
          }
        } catch (e) {}
      }
      window.__qzAfterRender = afterRender;
      document.addEventListener('click', function (e) {
        try { if (active() && e.isTrusted === false && e.target && e.target.closest && e.target.closest('#opts')) strong('synth'); } catch (x) {}
      }, true);
      function cp() {
        try {
          if (!active()) return;
          G.copies++;
          if (G.copies >= 2) { post('copy'); if (!G.warnedC && !G.warnedS) { G.warnedC = true; warn(); } }
        } catch (e) {}
      }
      document.addEventListener('copy', cp, true);
      document.addEventListener('cut', cp, true);
      document.addEventListener('contextmenu', cp, true);
      setInterval(function () { if (active() && !G.sent.auto) checkAuto(); }, 2000);
    } catch (e) {}
  })();

  /* ---------- watermark + hide-on-blur ---------- */
  (function () {
    try {
      var st = document.createElement('style');
      st.textContent = "@media print{html,body{display:none!important}}#qtext,#opts,#s-quiz{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#aiwm{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9990;pointer-events:none;overflow:hidden}#aiwm span{position:absolute;white-space:nowrap;font-size:18px;color:#ffffff;opacity:.07;transform:rotate(-24deg);font-weight:700}#aihide{position:fixed;left:0;top:0;right:0;bottom:0;z-index:99998;background:var(--b-canvas);display:none}";
      document.head.appendChild(st);
      var wmOn = false;
      function name() { var n = document.getElementById('name'); return n ? String(n.value || '').trim() : ''; }
      function wm() {
        if (wmOn) return;
        if (!(S && S.attempt && !S.over)) return;
        wmOn = true;
        var d = document.createElement('div'); d.id = 'aiwm';
        var nm = name() || t('nameLbl');
        var r, c;
        for (r = 0; r < 9; r++) {
          for (c = 0; c < 3; c++) {
            var s = document.createElement('span');
            s.textContent = nm;
            s.style.top = (r * 13 - 4) + '%';
            s.style.left = (c * 38 - 6 + (r % 2) * 14) + '%';
            d.appendChild(s);
          }
        }
        document.body.appendChild(d);
      }
      var hd = document.createElement('div'); hd.id = 'aihide';
      document.body.appendChild(hd);
      function hideQ() { try { if (S && S.attempt && !S.over) hd.style.display = 'block'; } catch (e) {} }
      function showQ() { hd.style.display = 'none'; }
      window.addEventListener('blur', hideQ);
      window.addEventListener('focus', showQ);
      document.addEventListener('pointerdown', showQ, true);
      document.addEventListener('touchstart', showQ, true);
      document.addEventListener('selectstart', function (e) {
        try { if (S && S.attempt && !S.over && !(e.target && e.target.id === 'name')) e.preventDefault(); } catch (x) {}
      }, true);
      document.addEventListener('contextmenu', function (e) { try { if (S && S.attempt && !S.over) e.preventDefault(); } catch (x) {} }, true);
      document.addEventListener('keydown', function (e) {
        try {
          var k = String(e.key || '').toLowerCase();
          if ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's' || k === 'u')) e.preventDefault();
          if (k === 'printscreen') { hideQ(); }
        } catch (x) {}
      }, true);
      setInterval(function () { try { wm(); } catch (e) {} }, 1500);
    } catch (e) {}
  })();

  /* ---------- service worker + instant update check ---------- */
  var BUILD = (window.QZ_BUILD || '');
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(function () {});
    });
  }
  function checkVersion() {
    if (S.attempt && !S.over) { return; }
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.build && BUILD && j.build !== BUILD) {
          var key = 'qz_vr_' + j.build, tries = 0;
          try { tries = Number(sessionStorage.getItem(key) || 0); } catch (eT) {}
          if (tries >= 2) { return; }
          try { sessionStorage.setItem(key, String(tries + 1)); } catch (eT2) {}
          var u = new URL(location.href);
          u.searchParams.set('b', j.build);
          location.replace(u.toString());
        }
      })
      .catch(function () {});
  }
  setInterval(checkVersion, 60000); setTimeout(checkVersion, 1200);
  try { if ('serviceWorker' in navigator) { navigator.serviceWorker.getRegistration().then(function (r) { if (r) { r.update(); } }).catch(function () {}); } } catch (eSW) {}

  /* ---------- language switch ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.lng span'), function (s) {
    s.onclick = function () { applyLang(s.dataset.lang); };
  });
  if ($('reload')) { $('reload').onclick = function () { location.reload(); }; }

  /* ---------- نتيجتي: read-only look at a student's own result on this phone ---------- */
  (function () {
    function ready(fn) { if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', fn); } else { fn(); } }
    function did() { try { return localStorage.getItem('quiz_did') || ''; } catch (e) { return ''; } }
    ready(function () {
      var host = document.getElementById('s-start');
      if (!host) { return; }
      var btn = document.createElement('button');
      btn.id = 'myResultBtn';
      btn.type = 'button';
      btn.className = 'myrbtn';
      host.appendChild(btn);

      var wrap = document.createElement('div');
      wrap.id = 'myResWrap';
      wrap.innerHTML =
        '<div class="myrh" id="myResH"></div>' +
        '<div class="myrp" id="myResHint"></div>' +
        '<input id="myResName" type="text" class="myrin">' +
        '<div class="myrl" id="myResQuizLbl"></div>' +
        '<select id="myResQuiz" class="myrin"></select>' +
        '<button id="myResGo" type="button" class="myrgo"></button>' +
        '<div id="myResMsg" class="myrmsg"></div>' +
        '<div id="myResOut" class="myrout"></div>' +
        '<button id="myResBack" type="button" class="myrback"></button>';
      document.body.appendChild(wrap);

      var inp = wrap.querySelector('#myResName');
      var msg = wrap.querySelector('#myResMsg');
      var out = wrap.querySelector('#myResOut');
      var go = wrap.querySelector('#myResGo');
      var qsel = wrap.querySelector('#myResQuiz');

      function paint() {
        btn.textContent = t('myResult');
        wrap.querySelector('#myResH').textContent = t('myResult');
        wrap.querySelector('#myResHint').textContent = t('myResHint');
        inp.placeholder = t('myResNamePh');
        wrap.querySelector('#myResQuizLbl').textContent = t('myResQuizLbl');
        go.textContent = t('myResGo');
        wrap.querySelector('#myResBack').textContent = t('back');
      }
      paint();
      window.__qzPaintMyRes = paint;

      function fillQuizzes() {
        fetch(window.QZ_EXEC, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'quizList' }), redirect: 'follow', cache: 'no-store'
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok || !d.list || !d.list.length) { return; }
          qsel.innerHTML = d.list.map(function (q) {
            return '<option value="' + esc(q.id) + '">' + esc(q.title) + (q.live ? ' — ' + esc(t('myResQuizCur')) : '') + '</option>';
          }).join('');
          for (var i = 0; i < d.list.length; i++) { if (d.list[i].live) { qsel.value = d.list[i].id; } }
        }).catch(function () {});
      }
      btn.onclick = function () { wrap.style.display = 'flex'; msg.textContent = ''; out.innerHTML = ''; fillQuizzes(); inp.focus(); };
      wrap.querySelector('#myResBack').onclick = function () { wrap.style.display = 'none'; };

      go.onclick = function () {
        var n = String(inp.value || '').trim();
        if (n.length < 2) { msg.textContent = t('myResNameErr'); return; }
        go.disabled = true; go.textContent = t('myResGo') + '…'; msg.textContent = ''; out.innerHTML = '';
        fetch(window.QZ_EXEC, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'myresult', name: n, did: did(), quiz: (qsel ? qsel.value : '') }),
          redirect: 'follow', cache: 'no-store'
        }).then(function (r) { return r.json(); }).then(function (d) {
          go.disabled = false; go.textContent = t('myResGo');
          if (!d || !d.ok) { msg.textContent = (d && d.error) || t('myResErr'); return; }
          var h = '<div class="myrcard"><div class="myrname">' + esc(d.name) + '</div>' +
            '<div class="myrscore">' + esc(d.score) + ' / ' + esc(d.total) + '</div></div>';
          if (d.wrong && d.wrong.length) {
            h += '<div class="myrsub">' + esc(t('myResWrong')) + '</div>';
            d.wrong.forEach(function (w) {
              h += '<div class="myrw"><div class="myrq">' + esc(tf('myResQ', { n: w.n })) + '</div>' +
                '<div>' + esc(t('myResChose')) + esc(w.yours || t('myResNoAns')) + '</div>' +
                '<div class="myrok">' + esc(t('myResRight')) + esc(w.right) + '</div></div>';
            });
          } else if (d.wrong && !d.wrong.length) {
            h += '<div class="myrok">' + esc(t('myResAllRight')) + '</div>';
          }
          out.innerHTML = h;
        }).catch(function () {
          go.disabled = false; go.textContent = t('myResGo');
          msg.textContent = t('myResNet');
        });
      };
    });
  })();

  /* ---------- boot ---------- */
  function onStartScreen() {
    if (S.attempt) { return false; }
    var q = $('s-quiz');
    return !(q && q.style.display !== 'none');
  }
  applyLang(LANG);
  if (window.__qzPaintMyRes) { try { window.__qzPaintMyRes(); } catch (eP) {} }
  loadQuizPick();
  /* the state feed is a plain sheet read: no backend request, so it can run while a quiz is open */
  function quizOpenInFeed(d) {
    if (!d || !d.ok || !d.list) { return true; }
    for (var i = 0; i < d.list.length; i++) { if (d.list[i] && d.list[i].id === S_quiz) { return true; } }
    return false;
  }
  function checkLive() {
    if (!S.attempt || S.trial || !window.QZ_STATE_URL) { return; }
    /* without a quiz id there is nothing to compare against the feed, and an empty
       id used to read as "the teacher closed it", which threw him back to the entry
       screen seconds after a resume */
    if (!S_quiz) { return; }
    fetchState().then(function (d) {
      if (!d || !d.ok || !d.list) { return; }
      if (!quizOpenInFeed(d)) {
        if (!S.over) { S.closedByTeacher = true; showLocked(t('lkClosed')); }
        return;
      }
      if (S.closedByTeacher) { reopenAfterClose(); }
    }).catch(function () {});
  }
  function reopenAfterClose() {
    S.closedByTeacher = false; S.over = false; S.attempt = null; S.token = null; S.busy = false;
    S.qs = []; S.ans = []; S.cur = 0; S.progKey = ''; S.pq = null;
    var lk = $('s-locked'); if (lk) { lk.style.display = 'none'; }
    var qz = $('s-quiz'); if (qz) { qz.style.display = 'none'; }
    var st = $('s-start'); if (st) { st.style.display = ''; }
    paintState(true);
    S.pickBusy = false;
    var sb = $('startBtn'); if (sb) { sb.disabled = false; sb.textContent = t('start'); }
    loadQuizPick();
  }
  var POLL_START = window.QZ_STATE_URL ? 1200 : 15000;
  var POLL_LIVE = window.QZ_STATE_URL ? 3000 : 15000;
  (function pollLoop() {
    try {
      if (!document.hidden) {
        if (onStartScreen()) { loadQuizPick(); } else { checkLive(); }
      }
    } catch (e) {}
    setTimeout(pollLoop, document.hidden ? 15000 : (onStartScreen() ? POLL_START : POLL_LIVE));
  })();
  ['visibilitychange', 'focus', 'pageshow'].forEach(function (ev) {
    window.addEventListener(ev, function () {
      try {
        if (document.hidden) { return; }
        if (onStartScreen()) { S.pickBusy = false; loadQuizPick(); }
        else { checkLive(); }
      } catch (e) {}
    });
  });
  autoResume();
  resumePending();

  /* ---------- trial mode (no sheet row, nothing saved) ---------- */
  if (TRIAL) {
    S.trial = true;
    $('s-start').style.display = 'none';
    api('trial', { trial: TRIAL }).then(function (d) {
      if (!d || !d.ok) {
        S.trial = false;
        $('s-start').style.display = '';
        err(t('trialOff'));
        return;
      }
      S.qs = d.questions || [];
      S.key = d.key || [];
      S.ans = S.qs.map(function () { return -1; });
      S.cur = 0; S.pq = null; S.progKey = '';
      S.deadline = (d.serverNow + d.duration) * 1000;
      S.offset = d.serverNow * 1000 - Date.now();
      $('stname').textContent = t('trialName');
      $('stname').style.display = '';
      $('metaSub').style.display = 'none';
      screen('s-quiz');
      showTimer(true);
      var nb = document.createElement('div');
      nb.className = 'trialbanner';
      nb.textContent = t('trialNote');
      var wrapEl = $('s-quiz');
      if (wrapEl && wrapEl.firstChild) { wrapEl.insertBefore(nb, wrapEl.firstChild); } else if (wrapEl) { wrapEl.appendChild(nb); }
      render();
      S.tickT = setInterval(function () {
        var left = Math.max(0, S.deadline - (Date.now() + S.offset));
        var m = Math.floor(left / 60000), sec = Math.floor(left % 60000 / 1000);
        if ($('clockv')) { $('clockv').textContent = pad(m) + ':' + pad(sec); $('clock').className = 'clock' + (left < 60000 ? ' warn' : ''); }
        if (left <= 0 && !S.over) { doSubmit(true); }
      }, 500);
    }).catch(function () {
      S.trial = false;
      $('s-start').style.display = '';
      err(t('trialOff'));
    });
  }
})();

/* day / night switch on the entry screen: the choice is kept on the device and applies to every screen */
(function () {
  var KEY = 'qz_theme';
  var root = document.documentElement;
  var bs = document.querySelectorAll('.thmb');
  function paint(t) {
    for (var i = 0; i < bs.length; i++) {
      var on = bs[i].getAttribute('data-thm') === t;
      bs[i].className = 'thmb' + (on ? ' on' : '');
      bs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function apply(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem(KEY, t); } catch (e) {}
    var m = document.querySelector('meta[name=theme-color]');
    if (m) { m.setAttribute('content', t === 'light' ? '#0c7c8b' : '#003a44'); }
    paint(t);
  }
  for (var i = 0; i < bs.length; i++) {
    bs[i].addEventListener('click', function () { apply(this.getAttribute('data-thm')); });
  }
  paint(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
})();
