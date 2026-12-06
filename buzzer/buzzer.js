(function () {
  'use strict';
  var MAXB = 10, CAP = 20;
  var COLORS = ['#e74c3c', '#3498db', '#27ae60', '#f39c12', '#9b59b6', '#16a085', '#e84393', '#95a5a6', '#d35400', '#4cc9f0'];
  var PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>';
  var MINUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>';
  var $ = function (id) { return document.getElementById(id); };
  var DATA = JSON.parse($('bbData').textContent);
  var KEY = 'psychBuzzerV1';

  var P = { n: 4, start: MAXB, pos: 'bottom', order: 'slide', set: '', mode: '', teams: [] };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }
  function loadPrefs() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s) {
        P.n = Math.min(10, Math.max(2, parseInt(s.n, 10) || 4));
        P.start = s.start === 0 ? 0 : MAXB;
        P.pos = (s.pos === 'right' || s.pos === 'left') ? s.pos : 'bottom';
        P.order = s.order === 'shuffle' ? 'shuffle' : 'slide';
        P.set = s.set || ''; P.mode = s.mode || '';
        if (s.teams) P.teams = s.teams.slice(0, 10).map(function (t) {
          return { name: String(t.name || '').slice(0, 30), score: Math.min(CAP, Math.max(0, parseInt(t.score, 10) || 0)) };
        });
      }
    } catch (e) {}
    while (P.teams.length < 10) { P.teams.push({ name: '', score: P.start }); }
    P.teams.forEach(function (t, i) { if (!t.name) t.name = 'Team ' + (i + 1); });
  }

  /* ---------- question set handling ---------- */
  var setNames = Object.keys(DATA.sets);
  var cur = { list: [], i: 0, revealed: false };

  function modesFor(set) { return ['easy', 'hard'].filter(function (m) { return DATA.sets[set] && DATA.sets[set][m]; }); }
  function sectionOf(q) { return /^TIEBREAKER/i.test(q.tag) ? 'Tiebreakers' : q.tag; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function fillSelect(sel, items, value) {
    sel.innerHTML = '';
    items.forEach(function (it) { var o = document.createElement('option'); o.value = it.value; o.textContent = it.label; sel.appendChild(o); });
    sel.value = value;
  }

  function buildControls() {
    if (setNames.indexOf(P.set) < 0) P.set = setNames[0];
    var modes = modesFor(P.set);
    if (modes.indexOf(P.mode) < 0) P.mode = modes[0];
    fillSelect($('selSet'), setNames.map(function (s) { return { value: s, label: 'Set ' + s }; }), P.set);
    fillSelect($('selMode'), modes.map(function (m) { return { value: m, label: m === 'easy' ? 'Easy (4 choices)' : 'Hard (recall)' }; }), P.mode);
    $('selSet').parentNode.style.display = setNames.length > 1 ? '' : 'none';
    var qs = DATA.sets[P.set][P.mode].questions;
    var secs = [];
    qs.forEach(function (q) { var s = sectionOf(q); if (secs.indexOf(s) < 0) secs.push(s); });
    var items = [{ value: '', label: 'All questions (' + qs.length + ')' }].concat(secs.map(function (s) {
      var n = qs.filter(function (q) { return sectionOf(q) === s; }).length;
      return { value: s, label: s + ' (' + n + ')' };
    }));
    fillSelect($('selSec'), items, '');
    $('selMode').parentNode.style.display = modes.length > 1 ? '' : 'none';
    buildList();
  }

  function buildList() {
    var qs = DATA.sets[P.set][P.mode].questions, sec = $('selSec').value;
    var list = qs.filter(function (q) { return !sec || sectionOf(q) === sec; });
    cur.list = P.order === 'shuffle' ? shuffle(list) : list;
    cur.i = 0; cur.revealed = false;
    renderQ();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function renderQ() {
    var q = cur.list[cur.i], easy = P.mode === 'easy';
    var st = $('qBody');
    if (!q) { st.innerHTML = '<p class="empty">No questions in this section.</p>'; $('btnShow').disabled = $('btnNext').disabled = $('btnBack').disabled = true; $('counter').textContent = ''; return; }
    var h = '<div class="pill">' + esc(q.tag) + '</div><p class="question' + (easy ? '' : ' big') + '">' + esc(q.q) + '</p>';
    if (easy) {
      h += '<div class="opts">' + q.opts.map(function (o, k) {
        var L = 'ABCD'.charAt(k);
        var cls = 'opt' + (cur.revealed ? (k === q.ans ? ' correct' : ' dim') : '');
        return '<div class="' + cls + '"><span class="badge">' + L + '</span><span>' + esc(o) + '</span></div>';
      }).join('') + '</div>';
    }
    var term = '<span class="term">' + (easy ? '<span class="ltr">' + 'ABCD'.charAt(q.ans) + '</span>' : '') + esc(q.term) + '</span>';
    h += '<div class="answer' + (cur.revealed ? ' show' : '') + (easy ? '' : ' hard-first') + '" aria-live="polite">' + term +
         '<p class="defn">' + esc(q.defn || '') + '</p>' + (q.also ? '<p class="also">Also accept: ' + esc(q.also) + '</p>' : '') + '</div>';
    st.innerHTML = h;
    $('counter').textContent = 'Question ' + (cur.i + 1) + ' of ' + cur.list.length;
    $('btnBack').disabled = cur.i === 0;
    $('btnNext').disabled = cur.i >= cur.list.length - 1;
    $('btnShow').disabled = false;
    $('btnShow').textContent = cur.revealed ? 'Hide answer' : 'Show answer';
  }
  function toggleReveal() { if (!cur.list.length) return; cur.revealed = !cur.revealed; renderQ(); }
  function go(d) { var n = cur.i + d; if (n < 0 || n >= cur.list.length) return; cur.i = n; cur.revealed = false; renderQ(); }

  /* ---------- scoreboard ---------- */
  function renderTeams() {
    var el = $('teams'); el.innerHTML = '';
    el.style.setProperty('--cols', P.n);
    var side = P.n <= 4 ? 1 : 2;
    el.style.setProperty('--cols-side', side);
    el.style.setProperty('--rows', Math.ceil(P.n / side));
    for (var i = 0; i < P.n; i++) el.appendChild(card(i));
  }
  function card(i) {
    var t = P.teams[i], c = document.createElement('div');
    c.className = 'team'; c.style.setProperty('--tc', COLORS[i]);
    var b = ''; for (var k = 0; k < MAXB; k++) b += '<span class="brain">🧠</span>';
    c.innerHTML = '<input class="team-name" type="text" maxlength="30" aria-label="Team ' + (i + 1) + ' name">' +
      '<div class="brains" aria-hidden="true">' + b + '</div><div class="score" aria-live="polite"></div>' +
      '<div class="tbtns"><button type="button" class="pm minus">' + MINUS + '</button><button type="button" class="pm plus">' + PLUS + '</button></div>';
    var input = c.querySelector('.team-name'), minus = c.querySelector('.minus'), plus = c.querySelector('.plus'), score = c.querySelector('.score');
    input.value = t.name;
    function paint() {
      var bs = c.querySelectorAll('.brain');
      for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('off', k >= Math.min(t.score, MAXB));
      score.innerHTML = Math.min(t.score, MAXB) + ' of ' + MAXB + (t.score > MAXB ? '<span class="bonus">+' + (t.score - MAXB) + '</span>' : '');
      minus.disabled = t.score <= 0; plus.disabled = t.score >= CAP;
      minus.setAttribute('aria-label', 'Remove a brain from ' + t.name); plus.setAttribute('aria-label', 'Add a brain to ' + t.name);
    }
    input.addEventListener('input', function () { t.name = input.value; save(); paint(); });
    input.addEventListener('blur', function () { if (!input.value.trim()) { input.value = t.name = 'Team ' + (i + 1); save(); paint(); } });
    minus.addEventListener('click', function () { if (t.score > 0) { t.score--; save(); paint(); } });
    plus.addEventListener('click', function () { if (t.score < CAP) { t.score++; save(); paint(); } });
    paint(); return c;
  }

  /* ---------- settings, layout, fullscreen ---------- */
  function applyLayout() {
    document.body.classList.toggle('layout-right', P.pos === 'right');
    document.body.classList.toggle('layout-left', P.pos === 'left');
    document.body.classList.toggle('layout-side', P.pos !== 'bottom');
  }
  var armT = null, resetBtn = $('btnReset');
  function disarm() { resetBtn.classList.remove('armed'); resetBtn.textContent = 'Reset scores'; clearTimeout(armT); armT = null; }

  function init() {
    loadPrefs();
    document.title = DATA.title + ' | Psych Review Hub';
    $('brandTitle').textContent = DATA.title; $('brandSub').textContent = DATA.subtitle || '';
    buildControls(); renderTeams(); applyLayout();
    $('setTeams').value = String(P.n); $('setStart').value = String(P.start); $('setPos').value = P.pos; $('setOrder').value = P.order;

    $('selSet').addEventListener('change', function () { P.set = this.value; var m = modesFor(P.set); if (m.indexOf(P.mode) < 0) P.mode = m[0]; save(); buildControls(); });
    $('selMode').addEventListener('change', function () { P.mode = this.value; save(); buildControls(); });
    $('selSec').addEventListener('change', buildList);
    $('btnShow').addEventListener('click', toggleReveal);
    $('btnNext').addEventListener('click', function () { go(1); });
    $('btnBack').addEventListener('click', function () { go(-1); });
    $('btnSettings').addEventListener('click', function () { var s = $('settings'); var o = s.classList.toggle('open'); this.setAttribute('aria-expanded', o); });
    document.addEventListener('click', function (e) { var s = $('settings'); if (s.classList.contains('open') && !s.contains(e.target) && e.target !== $('btnSettings')) { s.classList.remove('open'); $('btnSettings').setAttribute('aria-expanded', 'false'); } });
    $('setTeams').addEventListener('change', function () { P.n = parseInt(this.value, 10); save(); renderTeams(); });
    $('setStart').addEventListener('change', function () { P.start = parseInt(this.value, 10); save(); });
    $('setPos').addEventListener('change', function () { P.pos = this.value; save(); applyLayout(); });
    $('setOrder').addEventListener('change', function () { P.order = this.value; save(); buildList(); });
    resetBtn.addEventListener('click', function () {
      if (!armT) { resetBtn.classList.add('armed'); resetBtn.textContent = 'Click again to reset'; armT = setTimeout(disarm, 3000); return; }
      disarm(); P.teams.forEach(function (t) { t.score = P.start; }); save(); renderTeams();
    });

    var ro = $('rulesOverlay');
    function renderRules() {
      var list = (DATA.rules && (DATA.rules[P.mode] || DATA.rules.easy)) || [];
      $('rulesList').innerHTML = list.map(function (r) { return '<li><span>' + esc(r) + '</span></li>'; }).join('');
      $('rulesSub').textContent = DATA.title + ' · ' + (P.mode === 'hard' ? 'Hard Mode' : 'Easy Mode');
    }
    function rulesOpen(o) {
      if (o) renderRules();
      ro.classList.toggle('open', o);
      if (o) $('rulesClose').focus(); else $('btnRules').focus();
    }
    if (!DATA.rules) $('btnRules').style.display = 'none';
    $('btnRules').addEventListener('click', function () { rulesOpen(!ro.classList.contains('open')); });
    $('rulesClose').addEventListener('click', function () { rulesOpen(false); });
    ro.addEventListener('click', function (e) { if (e.target === ro) rulesOpen(false); });

    var fs = $('btnFs');
    function fsSync() { fs.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; }
    if (!document.documentElement.requestFullscreen) { fs.style.display = 'none'; }
    fs.addEventListener('click', function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); });
    document.addEventListener('fullscreenchange', fsSync);

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (e.key === 'Escape' && ro.classList.contains('open')) { rulesOpen(false); return; }
      if (ro.classList.contains('open')) { if (e.key === 'r' || e.key === 'R') rulesOpen(false); return; }
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if ((e.key === ' ' || e.key === 'Enter') && tag !== 'BUTTON') { e.preventDefault(); if (cur.revealed) go(1); else toggleReveal(); }
      else if (e.key === 'f' || e.key === 'F') { fs.click(); }
      else if (e.key === 'r' || e.key === 'R') { rulesOpen(true); }
    });
  }
  init();
})();
