/* diagnostics-hub.js - the Diagnostic Tests landing page */
(function () {
    'use strict';
    var h = DX.h;
    var preview = DX.isPreview();
    var previewSuffix = preview ? '&preview=1' : '';

    function notice(kind, nodes) {
        var box = h('div', { class: 'dx-notice' + (kind === 'warn' ? ' warn' : '') }, nodes);
        document.getElementById('dxNotices').appendChild(box);
        return box;
    }

    function familyOf(t) { return String(t.test_id).replace(/-v\d+$/, ''); }

    function attemptsFor(history, t) {
        var fam = familyOf(t);
        return history.filter(function (a) { return familyOf({ test_id: a.testId }) === fam; })
            .sort(function (a, b) { return b.submittedAt - a.submittedAt; });
    }

    function scoreOf(ctx, a) {
        var c = 0;
        a.qids.forEach(function (id) { var q = ctx.questions[id]; if (q && a.answers && a.answers[id] === q.answer) { c++; } });
        return { c: c, n: a.qids.length };
    }

    function renderHistory(ctx) {
        var box = document.getElementById('dxHistory');
        box.textContent = '';
        var history = DX.getHistory().slice().sort(function (a, b) { return b.submittedAt - a.submittedAt; });
        if (!history.length) {
            box.appendChild(h('p', { class: 'dx-empty', text: 'No saved results yet. Finish a test and it will appear here.' }));
        } else {
            var table = h('table', { class: 'dx-history' });
            table.appendChild(h('thead', {}, [h('tr', {}, ['Date', 'Test', 'Score', 'Time', ''].map(function (x) { return h('th', { scope: 'col', text: x }); }))]));
            var tb = h('tbody');
            var LIMIT = 5;
            history.forEach(function (a, idx) {
                var s = scoreOf(ctx, a);
                var tr = h('tr', {}, [
                    h('td', { text: DX.fmtDate(a.submittedAt) }),
                    h('td', { text: a.name || a.testId }),
                    h('td', { text: s.c + ' of ' + s.n + ' (' + DX.pct(s.c, s.n) + '%)' }),
                    h('td', { text: a.timed ? DX.fmtDuration(a.activeMs) + ' (timed)' : DX.fmtDuration(a.activeMs) }),
                    h('td', {}, [h('a', { href: 'diagnostic-results?attempt=' + encodeURIComponent(a.id) + previewSuffix, text: 'View results' })])
                ]);
                if (idx >= LIMIT) { tr.hidden = true; tr.className = 'dx-more'; }
                tb.appendChild(tr);
            });
            table.appendChild(tb);
            box.appendChild(h('div', { class: 'dx-histwrap' }, [table]));
            if (history.length > LIMIT) {
                var moreBtn = h('button', { type: 'button', class: 'dx-btn quiet', text: 'Show all ' + history.length + ' results' });
                var expanded = false;
                moreBtn.addEventListener('click', function () {
                    expanded = !expanded;
                    Array.prototype.forEach.call(tb.querySelectorAll('.dx-more'), function (r) { r.hidden = !expanded; });
                    moreBtn.textContent = expanded ? 'Show only the latest ' + LIMIT : 'Show all ' + history.length + ' results';
                });
                box.appendChild(h('p', {}, [moreBtn]));
            }
        }

        var row = h('div', { class: 'dx-clear-row' });
        var confirmBox = h('span');
        var clearBtn = h('button', { type: 'button', class: 'dx-btn quiet', text: 'Clear history' });
        clearBtn.addEventListener('click', function () {
            confirmBox.textContent = '';
            confirmBox.appendChild(h('span', { class: 'dx-note', text: 'This deletes every saved result and any unfinished test from this browser. It cannot be undone. ' }));
            var yes = h('button', { type: 'button', class: 'dx-btn warm', text: 'Yes, delete everything' });
            var no = h('button', { type: 'button', class: 'dx-btn quiet', text: 'Cancel' });
            yes.addEventListener('click', function () { DX.clearAll(); location.reload(); });
            no.addEventListener('click', function () { confirmBox.textContent = ''; clearBtn.focus(); });
            confirmBox.appendChild(yes);
            confirmBox.appendChild(document.createTextNode(' '));
            confirmBox.appendChild(no);
            yes.focus();
        });
        row.appendChild(clearBtn);
        row.appendChild(confirmBox);
        box.appendChild(row);
        box.appendChild(h('p', { class: 'dx-note', text: 'Saved in this browser only. On a shared or school computer, use Clear history when you are done.' }));
    }

    DX.load().then(function (ctx) {
        if (!DX.checkStorage()) {
            notice('warn', [h('p', { text: 'This browser is blocking saved data, so your progress and results will be lost when you leave the page. Try a regular (not private) window.' })]);
        }
        if (preview) {
            var probs = DX.validate(ctx);
            var box = notice('warn', [h('p', { text: 'Preview mode: draft and reviewed questions are included. Students do not see these.' })]);
            if (probs.length) {
                var det = h('details', {}, [h('summary', { text: probs.length + ' content check item' + (probs.length === 1 ? '' : 's') })]);
                var ul = h('ul');
                probs.slice(0, 80).forEach(function (p) { ul.appendChild(h('li', { text: p.id + ': ' + p.msg })); });
                det.appendChild(ul);
                box.appendChild(det);
            } else {
                box.appendChild(h('p', { text: 'Content checks: no problems found.' }));
            }
            ctx.tests.filter(DX.isDraw).forEach(function (t) {
                var rows = DX.poolReport(ctx, t);
                var short = rows.filter(function (r) { return r.have < r.need; }).length;
                var det = h('details', {}, [h('summary', { text: 'Question pool: ' + t.name + (short ? ' (' + short + ' slot' + (short === 1 ? '' : 's') + ' short)' : ' (ready)') })]);
                var ul = h('ul');
                rows.forEach(function (r) {
                    var depth = r.need ? Math.round((r.have / r.need) * 10) / 10 : 0;
                    ul.appendChild(h('li', { text: r.label + ': ' + r.have + ' ' + (r.have === 1 ? r.unit.replace(/s$/, '') : r.unit) + ' for ' + r.need + ' needed (' + depth + 'x)' }));
                });
                det.appendChild(ul);
                box.appendChild(det);
            });
        }


        var history = DX.getHistory();
        var progress = DX.listProgress();
        var ready = DX.latestTests(ctx);
        var DAY = 86400000;
        var UNITS = ['Unit 0', 'Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'];
        var NEEDS_WORK = 70;

        function find(type, unit) {
            return ready.filter(function (x) { return x.type === type && (!unit || x.unit === unit); });
        }
        function progFor(t) { return progress.filter(function (p) { return familyOf({ test_id: p.testId }) === familyOf(t); })[0]; }
        function testHref(t) { return 'diagnostic-test?test=' + encodeURIComponent(t.test_id) + previewSuffix; }
        function resultsHref(a, hash) { return 'diagnostic-results?attempt=' + encodeURIComponent(a.id) + previewSuffix + (hash || ''); }
        function pctOf(a) { var s = scoreOf(ctx, a); return { s: s, pct: DX.pct(s.c, s.n) }; }
        function qNum(p) { return Math.min((p.idx || 0) + 1, (p.qids || []).length); }
        function unitNo(u) { return parseInt(String(u).replace('Unit ', ''), 10); }
        function shortUnit(u) { return u + ', ' + (ctx.unitTitles[u] || ''); }

        /* ---- facts about this student ---- */
        var info = UNITS.map(function (u) {
            var t = find('unit', u)[0];
            if (!t) { return { u: u, n: unitNo(u), t: null }; }
            var mine = attemptsFor(history, t);
            var p = progFor(t);
            return { u: u, n: unitNo(u), t: t, mine: mine, last: mine[0] || null, lastPct: mine[0] ? pctOf(mine[0]).pct : null, prog: p };
        });
        var attempted = info.filter(function (x) { return x.last; });
        var weak = attempted.filter(function (x) { return x.lastPct < NEEDS_WORK; }).sort(function (a, b) { return a.lastPct - b.lastPct; })[0] || null;
        var sortedHist = history.slice().sort(function (a, b) { return b.submittedAt - a.submittedAt; });
        var lastAny = sortedHist[0] || null;
        var quick = find('quick')[0] || null;
        var exams = find('full').sort(function (a, b) { return String(a.test_id).localeCompare(String(b.test_id)); });

        /* ---- the one recommended next step: first rule that applies wins ---- */
        function recommend() {
            var inProg = progress.filter(function (p) { return ready.some(function (t) { return familyOf(t) === familyOf({ test_id: p.testId }); }); })
                .sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); })[0];
            var inCustom = progress.filter(function (p) { return p.custom && p.qids; })
                .sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); })[0];
            if (inCustom && (!inProg || (inCustom.savedAt || 0) > (inProg.savedAt || 0))) {
                return { eyebrow: 'Pick up where you left off', title: 'Resume ' + (inCustom.name || 'your custom test'),
                    why: 'You are on question ' + qNum(inCustom) + ' of ' + inCustom.qids.length + '. Your answers are saved.',
                    primary: { label: 'Resume test', href: DX.customHref(inCustom.custom, previewSuffix) } };
            }
            if (inProg) {
                var t0 = ready.filter(function (t) { return familyOf(t) === familyOf({ test_id: inProg.testId }); })[0];
                return { eyebrow: 'Pick up where you left off', title: 'Resume ' + (t0.type === 'unit' ? (ctx.unitTitles[t0.unit] || t0.name) : t0.name),
                    why: 'You are on question ' + qNum(inProg) + ' of ' + inProg.qids.length + '. Your answers are saved.',
                    primary: { label: 'Resume test', href: testHref(t0) } };
            }
            if (!history.length) { return null; }
            if (quick && attempted.length >= 4 && lastAny && (Date.now() - lastAny.submittedAt) >= 14 * DAY) {
                var days = Math.floor((Date.now() - lastAny.submittedAt) / DAY);
                return { eyebrow: 'Welcome back', title: 'Retake the Quick Diagnostic',
                    why: 'It has been ' + days + ' days since your last test. A mixed check across all units shows how much you have grown.',
                    primary: { label: 'Start the Quick Diagnostic', href: testHref(quick) } };
            }
            if (weak) {
                return { eyebrow: 'Your next step', title: 'Review ' + weak.u + ', then retake it',
                    why: shortUnit(weak.u) + ', is your lowest at ' + weak.lastPct + '%. The study plan lists the topics to focus on first.',
                    primary: { label: 'Open the ' + weak.u + ' study plan', href: resultsHref(weak.last, '#plan') },
                    secondary: { label: 'Retake ' + weak.u, href: testHref(weak.t) } };
            }
            var maxN = attempted.reduce(function (m, x) { return Math.max(m, x.n); }, -1);
            var avail = info.filter(function (x) { return x.t && !x.last; });
            var next = avail.filter(function (x) { return x.n > maxN; })[0] || avail[0];
            if (next) {
                return { eyebrow: 'Your next step', title: 'Try the ' + next.u + ' test',
                    why: 'You have taken ' + attempted.length + ' of ' + info.filter(function (x) { return x.t; }).length + ' unit tests. ' + shortUnit(next.u) + ', is next in the course.',
                    primary: { label: 'Start the ' + next.u + ' test', href: testHref(next.t) } };
            }
            var untaken = exams.filter(function (t) { return !attemptsFor(history, t).length; })[0];
            if (untaken) {
                return { eyebrow: 'Your next step', title: 'Take ' + untaken.name,
                    why: 'Every unit is at ' + NEEDS_WORK + '% or higher. A full practice exam is the next step.',
                    primary: { label: 'Start ' + untaken.name, href: testHref(untaken) } };
            }
            var A = DX.analyze(ctx);
            var pri = DX.priorities(ctx, A);
            if (pri.length && A.current) {
                return { eyebrow: 'Your next step', title: 'Work on ' + DX.topicLabel(ctx, pri[0].id),
                    why: 'This topic has the most room to improve at ' + pri[0].pct + '% correct.',
                    primary: { label: 'Open your study plan', href: resultsHref(A.current, '#plan') } };
            }
            if (quick) {
                return { eyebrow: 'Your next step', title: 'Check your progress',
                    why: 'You have finished every unit and both practice exams. The Quick Diagnostic shows where you stand now.',
                    primary: { label: 'Start the Quick Diagnostic', href: testHref(quick) } };
            }
            return null;
        }

        /* ---- start row ---- */
        var start = document.getElementById('dxStart');
        start.textContent = '';
        var rec = recommend();
        var topCard = h('div', { class: 'dx-top' });
        var picked = null;
        var pickBtns = [];
        var pickGo = null;

        if (rec) {
            topCard.appendChild(h('p', { class: 'dx-eyebrow', text: rec.eyebrow }));
            topCard.appendChild(h('h2', { text: rec.title }));
            topCard.appendChild(h('p', { class: 'dx-why', text: rec.why }));
            var br = h('div', { class: 'dx-btnrow' }, [h('a', { class: 'dx-btn lite', href: rec.primary.href, text: rec.primary.label })]);
            if (rec.secondary) { br.appendChild(h('a', { class: 'dx-btn line', href: rec.secondary.href, text: rec.secondary.label })); }
            topCard.appendChild(br);
        } else {
            topCard.appendChild(h('p', { class: 'dx-eyebrow', text: 'Start here' }));
            topCard.appendChild(h('h2', { text: 'Which unit are you studying now?' }));
            topCard.appendChild(h('p', { text: 'Pick your unit and we start you with that unit\'s test.' }));
            var saved = DX.getPref('unit');
            if (typeof saved === 'number' && info[saved] && info[saved].t) { picked = saved; }
            var picker = h('div', { class: 'dx-picker', role: 'group', 'aria-label': 'Choose your current unit' });
            info.forEach(function (x) {
                if (!x.t) { return; }
                var b = h('button', { type: 'button', class: 'dx-pick', 'data-n': String(x.n), 'aria-pressed': 'false', style: '--c: var(--dx-u' + x.n + ')' }, [
                    h('span', { class: 'd', text: String(x.n) }), document.createTextNode(ctx.unitTitles[x.u] || x.u)
                ]);
                pickBtns.push(b);
                picker.appendChild(b);
            });
            topCard.appendChild(picker);
            pickGo = h('a', { class: 'dx-btn lite', href: '#', 'aria-disabled': 'true', text: 'Pick a unit to begin' });
            topCard.appendChild(h('div', { class: 'dx-btnrow' }, [pickGo]));
            topCard.appendChild(h('p', { class: 'dx-altlink' }, [document.createTextNode('Studying only part of a unit? '), h('a', { href: 'diagnostic-custom' + (previewSuffix ? '?' + previewSuffix.slice(1) : ''), text: 'Build a custom test.' })]));
        }
        start.appendChild(topCard);

        var side = h('div', { class: 'dx-side' });
        if (history.length) {
            var withScores = attempted.map(function (x) { return x.lastPct; });
            var avg = withScores.length ? Math.round(withScores.reduce(function (a, b) { return a + b; }, 0) / withScores.length) : 0;
            var totalUnits = info.filter(function (x) { return x.t; }).length;
            side.appendChild(h('h3', { text: 'Your progress' }));
            side.appendChild(h('div', { class: 'dx-stats' }, [
                h('div', { class: 'dx-stat' }, [h('b', { text: attempted.length + ' of ' + totalUnits }), h('span', { text: 'units attempted' })]),
                h('div', { class: 'dx-stat' }, [h('b', { text: attempted.length ? avg + '%' : 'None yet' }), h('span', { text: 'average across units' })]),
                h('div', { class: 'dx-stat' }, [h('b', { text: String(history.length) }), h('span', { text: history.length === 1 ? 'test taken' : 'tests taken' })])
            ]));
            if (weak) {
                side.appendChild(h('p', { class: 'dx-weak' }, [document.createTextNode('Biggest room to grow: '), h('b', { text: shortUnit(weak.u) }), document.createTextNode(' (' + weak.lastPct + '%).')]));
            } else if (attempted.length) {
                side.appendChild(h('p', { class: 'dx-weak', text: 'Every unit you have tried is at ' + NEEDS_WORK + '% or higher.' }));
            }
            var A0 = DX.analyze(ctx);
            if (A0.current) { side.appendChild(h('a', { class: 'dx-btn solid', href: resultsHref(A0.current, '#plan'), text: 'Open your study plan' })); }
        } else {
            side.appendChild(h('h3', { text: 'How it works' }));
            side.appendChild(h('ol', { class: 'dx-howlist' }, [
                h('li', {}, [h('span', { class: 'n', text: '1' }), h('span', {}, [h('b', { text: 'Take a test' }), document.createTextNode('Four answer choices, just like the AP exam. Flag questions and come back to them.')])]),
                h('li', {}, [h('span', { class: 'n', text: '2' }), h('span', {}, [h('b', { text: 'See where you stand' }), document.createTextNode('Results by unit, skill and topic. Topics with too few questions are marked, not guessed.')])]),
                h('li', {}, [h('span', { class: 'n', text: '3' }), h('span', {}, [h('b', { text: 'Follow your study plan' }), document.createTextNode('Each priority links to a study guide, flashcards, quiz questions and a game.')])])
            ]));
        }
        start.appendChild(side);

        /* ---- unit rows ---- */
        var unitGrid = document.getElementById('dxUnitGrid');
        function paintUnits() {
            unitGrid.textContent = '';
            info.forEach(function (x) {
                var title = ctx.unitTitles[x.u] || x.u;
                var row = h('div', { class: 'dx-ur' + (picked === x.n && !rec ? ' picked' : ''), style: '--c: var(--dx-u' + x.n + ')' });
                row.appendChild(h('div', { class: 'dx-badge', text: String(x.n), 'aria-hidden': 'true' }));
                if (!x.t) {
                    row.appendChild(h('div', { class: 'dx-rt' }, [h('h3', { text: title }), h('p', { class: 'dx-rsub', text: x.u })]));
                    row.appendChild(h('div'));
                    row.appendChild(h('div', { class: 'dx-rstatus', text: 'Coming soon' }));
                    row.appendChild(h('div'));
                    unitGrid.appendChild(row);
                    return;
                }
                var count = DX.testSize(x.t);
                var mins = x.t.time_limit_minutes || Math.round(count * 72 / 60);
                row.appendChild(h('div', { class: 'dx-rt' }, [
                    h('h3', { text: title }),
                    h('p', { class: 'dx-rsub' }, [document.createTextNode(x.u), h('span', { class: 'm', text: ' · ' + count + ' questions · about ' + mins + ' min' })])
                ]));
                row.appendChild(h('ul', { class: 'dx-meta' }, [h('li', { text: count + ' questions' }), h('li', { text: 'about ' + mins + ' min' })]));
                var st = h('div', { class: 'dx-rstatus' });
                if (x.prog) {
                    st.appendChild(h('b', { text: 'In progress' }));
                    st.appendChild(document.createTextNode(', question ' + qNum(x.prog) + ' of ' + x.prog.qids.length));
                } else if (x.last) {
                    st.appendChild(document.createTextNode('Last score '));
                    st.appendChild(h('b', { text: x.lastPct + '%' }));
                    if (x.lastPct < NEEDS_WORK) { st.appendChild(h('span', { class: 'dx-pill', text: 'Needs work' })); }
                    st.appendChild(h('div', { class: 'dx-rbar', 'aria-hidden': 'true' }, [h('i', { style: 'width:' + x.lastPct + '%' })]));
                    st.appendChild(h('a', { href: resultsHref(x.last), text: 'View results' }));
                } else {
                    st.appendChild(document.createTextNode('Not started'));
                }
                row.appendChild(st);
                var label = x.prog ? 'Resume' : (x.last ? 'Retake' : 'Start');
                row.appendChild(h('div', { class: 'dx-ract' }, [h('a', { class: 'dx-btn ' + (x.last && !x.prog ? 'outline' : 'solid'), href: testHref(x.t), 'aria-label': label + ' ' + title, text: label })]));
                unitGrid.appendChild(row);
            });
        }
        paintUnits();

        if (pickBtns.length) {
            function syncPick() {
                pickBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(parseInt(b.getAttribute('data-n'), 10) === picked)); });
                if (picked === null) {
                    pickGo.setAttribute('aria-disabled', 'true'); pickGo.setAttribute('href', '#'); pickGo.textContent = 'Pick a unit to begin';
                } else {
                    pickGo.removeAttribute('aria-disabled'); pickGo.setAttribute('href', testHref(info[picked].t)); pickGo.textContent = 'Start the Unit ' + picked + ' test';
                }
                paintUnits();
            }
            pickBtns.forEach(function (b) {
                b.addEventListener('click', function () { picked = parseInt(b.getAttribute('data-n'), 10); DX.setPref('unit', picked); syncPick(); });
            });
            pickGo.addEventListener('click', function (e) { if (pickGo.getAttribute('aria-disabled') === 'true') { e.preventDefault(); } });
            syncPick();
        }

        /* ---- custom + quick diagnostic, side by side ---- */
        var customBox = document.getElementById('dxCustomCard');
        customBox.textContent = '';
        customBox.appendChild(h('p', { class: 'dx-eyebrow', text: 'Build your own' }));
        customBox.appendChild(h('h2', { id: 'custom-test', text: 'Custom Diagnostic' }));
        customBox.appendChild(h('p', { text: 'Choose the topics you have studied, from one unit or several. Handy when your class covers a unit in parts.' }));
        customBox.appendChild(h('ul', { class: 'dx-meta' }, [h('li', { text: 'You pick the topics' }), h('li', { text: '10 to 40 questions' })]));
        customBox.appendChild(h('span', { class: 'dx-sp' }));
        customBox.appendChild(h('a', { class: 'dx-btn solid', href: 'diagnostic-custom' + (previewSuffix ? '?' + previewSuffix.slice(1) : ''), text: 'Choose topics' }));

        var quickBox = document.getElementById('dxQuickGrid');
        quickBox.textContent = '';
        if (quick) {
            var qn = DX.testSize(quick), qm = quick.time_limit_minutes || Math.round(qn * 72 / 60);
            var qMine = attemptsFor(history, quick), qProg = progFor(quick);
            quickBox.appendChild(h('p', { class: 'dx-eyebrow', text: 'Mixed review' }));
            quickBox.appendChild(h('h2', { id: 'quick-test', text: 'Quick Diagnostic' }));
            quickBox.appendChild(h('p', { text: 'A short check across every unit. Best once you have covered most of the course.' }));
            quickBox.appendChild(h('ul', { class: 'dx-meta' }, [h('li', { text: qn + ' questions' }), h('li', { text: 'about ' + qm + ' min' }), h('li', { text: 'All units' })]));
            if (qProg) { quickBox.appendChild(h('p', { class: 'dx-qlast', text: 'In progress, question ' + qNum(qProg) + ' of ' + qProg.qids.length + '.' })); }
            else if (qMine.length) {
                var qs = pctOf(qMine[0]);
                quickBox.appendChild(h('p', { class: 'dx-qlast' }, [document.createTextNode('Last result: ' + qs.s.c + ' of ' + qs.s.n + ' (' + qs.pct + '%) on ' + DX.fmtDate(qMine[0].submittedAt) + '. '), h('a', { href: resultsHref(qMine[0]), text: 'Last results' })]));
            }
            quickBox.appendChild(h('span', { class: 'dx-sp' }));
            quickBox.appendChild(h('a', { class: 'dx-btn outline', href: testHref(quick), text: qProg ? 'Resume quick check' : (qMine.length ? 'Take it again' : 'Start quick check') }));
        } else {
            quickBox.hidden = true;
            document.getElementById('dxPair').classList.add('single');
        }

        /* ---- exams ---- */
        var fullGrid = document.getElementById('dxFullGrid');
        fullGrid.textContent = '';
        if (exams.length) {
            exams.forEach(function (t) {
                var n = DX.testSize(t), m = t.time_limit_minutes || Math.round(n * 72 / 60);
                var mine = attemptsFor(history, t), p = progFor(t);
                var card = h('div', { class: 'dx-ex' }, [
                    h('h3', { text: t.name }),
                    h('div', { class: 'dx-nums' }, [h('div', {}, [h('b', { text: String(n) }), h('span', { text: 'questions' })]), h('div', {}, [h('b', { text: String(m) }), h('span', { text: 'minutes' })])])
                ]);
                if (p) {
                    card.appendChild(h('p', { class: 'dx-exlast on', text: 'In progress: question ' + qNum(p) + ' of ' + p.qids.length }));
                } else if (mine.length) {
                    var s = pctOf(mine[0]);
                    card.appendChild(h('p', { class: 'dx-exlast' }, [document.createTextNode('Last result: ' + s.s.c + ' of ' + s.s.n + ' (' + s.pct + '%) on ' + DX.fmtDate(mine[0].submittedAt) + '. '), h('a', { href: resultsHref(mine[0]), text: 'Last results' })]));
                } else {
                    card.appendChild(h('p', { class: 'dx-exlast', text: 'Not taken yet' }));
                }
                card.appendChild(h('a', { class: 'dx-btn', href: testHref(t), text: p ? 'Resume exam' : (mine.length ? 'Take again' : 'Start exam') }));
                fullGrid.appendChild(card);
            });
        } else {
            fullGrid.appendChild(h('div', { class: 'dx-ex soon' }, [h('h3', { text: 'Full practice exams' }), h('p', { class: 'dx-exlast', text: 'Coming soon. 75 questions each, timed or untimed.' })]));
        }

        renderHistory(ctx);
        var histPanel = document.getElementById('dxHistPanel');
        if (histPanel) { histPanel.hidden = !(history.length || progress.length); }
    }).catch(function (err) {
        document.getElementById('dxUnitGrid').textContent = '';
        notice('warn', [h('p', { text: 'The tests could not be loaded. Please refresh the page, and let me know if it keeps happening.' })]);
        if (window.console) { console.error(err); }
    });
})();
