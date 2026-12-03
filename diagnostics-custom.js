/* diagnostics-custom.js - the Custom Diagnostic builder page
   The student ticks topics, picks a length, and starts. The test itself is built by the test page from the link. */
(function () {
    'use strict';
    var h = DX.h;
    var $ = function (id) { return document.getElementById(id); };
    var preview = DX.isPreview();
    var previewSuffix = preview ? '&preview=1' : '';

    /* Ready-made sets. Unit parts follow a common way of splitting units; each shows its topic range so a student can match it to their class. */
    var PRESETS = [
        { n: 'Units 0 to 2', s: 'Semester review', units: ['Unit 0', 'Unit 1', 'Unit 2'] },
        { n: 'Units 3 to 5', s: 'Second half of the course', units: ['Unit 3', 'Unit 4', 'Unit 5'] },
        { n: 'All units', s: 'A sample of everything', units: ['Unit 0', 'Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'] },
        { n: 'Unit 0', s: 'Scientific Foundations', t: '0.1,0.2,0.3,0.4,0.5,0.6' },
        { n: 'Unit 1A', s: 'Nervous System and Brain, topics 1.1 to 1.4', t: '1.1,1.2,1.3,1.4' },
        { n: 'Unit 1B', s: 'Consciousness and Sensation, topics 1.5 and 1.6', t: '1.5,1.6' },
        { n: 'Unit 2A', s: 'Perception and Memory, topics 2.1 to 2.7', t: '2.1,2.2,2.3,2.4,2.5,2.6,2.7' },
        { n: 'Unit 2B', s: 'Intelligence, topic 2.8', t: '2.8' },
        { n: 'Unit 3A', s: 'Development, topics 3.1, 3.2, 3.4, 3.6', t: '3.1,3.2,3.4,3.6' },
        { n: 'Unit 3B', s: 'Learning, topics 3.5, 3.7 to 3.9', t: '3.5,3.7,3.8,3.9' },
        { n: 'Unit 4A', s: 'Social Psychology, topics 4.1 to 4.3', t: '4.1,4.2,4.3' },
        { n: 'Unit 4B', s: 'Motivation, Personality, Emotion, topics 4.4 to 4.7', t: '4.4,4.5,4.6,4.7' },
        { n: 'Unit 5', s: 'Mental and Physical Health', t: '5.1,5.2,5.3,5.4,5.5' }
    ];

    var ctx, counts, groups = [], SEL = {}, WANT = 20, PICKED = false, LEN = 0, TIMED = false;

    function unitNum(u) { return parseInt(String(u).replace('Unit ', ''), 10); }
    function setSel(ids) { SEL = {}; ids.forEach(function (id) { if (counts[id] > 0) { SEL[id] = true; } }); }
    function selected() {
        var out = [];
        groups.forEach(function (g) { g.items.forEach(function (t) { if (SEL[t.id]) { out.push(t); } }); });
        return out;
    }
    function presetIds(p) {
        if (p.t) { return p.t.split(','); }
        var ids = [];
        groups.forEach(function (g) { if (p.units.indexOf(g.unit) >= 0) { g.items.forEach(function (t) { if (t.n > 0) { ids.push(t.id); } }); } });
        return ids;
    }

    function buildGroups() {
        var byUnit = {}, order = [];
        Object.keys(ctx.topics).forEach(function (id) {
            var t = ctx.topics[id];
            if (!byUnit[t.unit]) { byUnit[t.unit] = { unit: t.unit, title: ctx.unitTitles[t.unit] || t.unit, items: [] }; order.push(t.unit); }
            byUnit[t.unit].items.push({ id: id, title: t.title, n: counts[id] || 0 });
        });
        order.sort(function (a, b) { return unitNum(a) - unitNum(b); });
        groups = order.map(function (u) { return byUnit[u]; });
        groups.forEach(function (g) {
            g.items.sort(function (a, b) {
                var x = a.id.split('.'), y = b.id.split('.');
                return (parseInt(x[1], 10) - parseInt(y[1], 10));
            });
        });
    }

    function renderUnits() {
        var host = $('dxUnits');
        host.textContent = '';
        groups.forEach(function (g) {
            var n = unitNum(g.unit);
            var usable = g.items.filter(function (t) { return t.n > 0; });
            var allOn = usable.length > 0 && usable.every(function (t) { return SEL[t.id]; });
            var all = h('input', { type: 'checkbox', 'data-all': g.unit });
            all.checked = allOn;
            all.disabled = !usable.length;
            all.addEventListener('change', function () {
                usable.forEach(function (t) { if (all.checked) { SEL[t.id] = true; } else { delete SEL[t.id]; } });
                update(true);
            });
            var box = h('div', { class: 'dx-ug', style: '--c: var(--dx-u' + n + ')' });
            box.appendChild(h('div', { class: 'dx-uh' }, [
                h('span', { class: 'dx-badge', text: String(n), 'aria-hidden': 'true', style: '--c: var(--dx-u' + n + ')' }),
                h('h3', { text: g.unit + ': ' + g.title }),
                h('label', {}, [all, document.createTextNode(' Select all')])
            ]));
            g.items.forEach(function (t) {
                var off = t.n === 0;
                var cb = h('input', { type: 'checkbox', 'data-t': t.id });
                cb.checked = !!SEL[t.id];
                cb.disabled = off;
                cb.addEventListener('change', function () { if (cb.checked) { SEL[t.id] = true; } else { delete SEL[t.id]; } update(true); });
                var weight = ctx.weights[t.id] && ctx.weights[t.id].avg;
                var note = off ? (weight === 0 ? 'Not tested on the AP exam' : 'No questions yet') : t.n + ' questions';
                var thin = !off && t.n <= 6;
                box.appendChild(h('label', { class: 'dx-tr' + (off ? ' off' : ''), style: '--c: var(--dx-u' + n + ')' }, [
                    cb,
                    h('span', {}, [h('span', { class: 'tid', text: t.id }), document.createTextNode(t.title)]),
                    h('span', { class: 'qn' + (thin ? ' thin' : ''), text: note })
                ]));
            });
            host.appendChild(box);
        });
    }

    function selKey() { return Object.keys(SEL).sort().join(','); }

    function renderSets() {
        var host = $('sets');
        host.textContent = '';
        var clear = h('button', { type: 'button', class: 'dx-clear', text: 'Clear all' });
        clear.addEventListener('click', function () { SEL = {}; update(true); });
        host.appendChild(h('div', { class: 'dx-sethead' }, [h('h2', { id: 'sets-title', text: 'Ready-made sets' }), clear]));
        host.appendChild(h('p', { class: 'dx-help', text: 'Many classes cover a unit in parts, so some sets are half a unit. Pick the one that matches what you have studied and the topics above are ticked for you. You can still add or remove topics afterwards.' }));
        var row = h('div', { class: 'dx-pkrow' });
        PRESETS.forEach(function (p) {
            var ids = presetIds(p).filter(function (id) { return counts[id] > 0; });
            if (!ids.length) { return; }
            var b = h('button', { type: 'button', class: 'dx-pk', 'aria-pressed': String(ids.slice().sort().join(',') === selKey()) }, [h('b', { text: p.n }), h('span', { text: p.s })]);
            b.addEventListener('click', function () {
                setSel(ids);
                update(true);
                $('dxUnits').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            row.appendChild(b);
        });
        host.appendChild(row);
    }

    function currentSpec() {
        var s = selected();
        return {
            topics: s.map(function (t) { return t.id; }),
            n: LEN,
            name: $('dxName').value.replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40),
            timed: TIMED
        };
    }

    function update(rerender) {
        var s = selected();
        var avail = s.reduce(function (a, t) { return a + t.n; }, 0);
        if (rerender) { renderUnits(); }
        renderSets();
        $('dxAvail').textContent = String(avail);
        $('dxTopicCount').textContent = s.length ? (s.length + ' topic' + (s.length === 1 ? '' : 's') + ' selected') : 'No topics selected';
        var max = Math.min(avail, DX.CUSTOM_MAX);
        var need = s.length * DX.JUDGE_MIN;
        /* Until the student picks a length, suggest the shortest one that can score every topic */
        if (!PICKED) {
            var starts = DX.CUSTOM_LENGTHS.filter(function (o) { return o >= Math.max(20, need); });
            WANT = starts.length ? starts[0] : DX.CUSTOM_MAX;
        }
        var fits = DX.CUSTOM_LENGTHS.filter(function (o) { return o <= max; });
        var okLens = fits.filter(function (o) { return o <= WANT; });
        LEN = !max ? 0 : (okLens.length ? okLens[okLens.length - 1] : (fits.length ? fits[0] : max));
        var box = $('dxLenOpts');
        box.textContent = '';
        DX.CUSTOM_LENGTHS.forEach(function (o) {
            var b = h('button', { type: 'button', text: String(o), 'aria-pressed': String(o === LEN) });
            b.disabled = o > max;
            b.addEventListener('click', function () { WANT = o; PICKED = true; update(false); });
            box.appendChild(b);
        });
        $('dxLenHelp').textContent = max
            ? (max < 10 ? 'Only ' + max + ' questions are available for these topics, so that is what you will get.' : 'Up to ' + max + ' for these topics.')
            : 'Select at least one topic to begin.';
        var split = $('dxSplit');
        if (LEN && s.length) {
            var sp = DX.customSplit(ctx, s.map(function (t) { return t.id; }), LEN);
            var vals = s.map(function (t) { return sp[t.id]; });
            var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
            if (mn >= DX.JUDGE_MIN) {
                split.textContent = (mn === mx ? 'About ' + mn : 'About ' + mn + ' to ' + mx) + ' questions per topic, enough to give you a score on every topic.';
            } else if (need <= max) {
                var bigger = DX.CUSTOM_LENGTHS.filter(function (o) { return o >= need && o <= max; })[0];
                split.textContent = 'At ' + LEN + ' questions, some topics get only ' + mn + ', which is too few for a score. ' +
                    (bigger ? 'Choose ' + bigger + ' or more to get a score on every topic.' : 'Choose fewer topics to get a score on every topic.');
            } else {
                split.textContent = 'A score needs ' + DX.JUDGE_MIN + ' questions per topic, and one test holds up to ' + DX.CUSTOM_MAX + '. With this many topics, some will be too thin to score. For a full read on each topic, choose fewer topics, such as one part of a unit.';
            }
        } else { split.textContent = ''; }
        $('dxTmHelp').textContent = LEN ? ('About ' + Math.round(LEN * 72 / 60) + ' minutes, the real exam pace of 72 seconds a question.') : '';
        var note = $('dxThin');
        var thin = s.filter(function (t) { return t.n <= 6; });
        if (thin.length && avail <= DX.CUSTOM_MAX) {
            note.hidden = false;
            note.textContent = (thin.length > 1 ? 'Topics ' : 'Topic ') + thin.map(function (t) { return t.id + ' (' + t.n + ')'; }).join(', ') +
                ' ha' + (thin.length > 1 ? 've' : 's') + ' few questions, so a retake will repeat some questions.';
        } else { note.hidden = true; }
        var ok = s.length > 0 && LEN > 0;
        $('dxGo').disabled = !ok;
        $('dxCopy').disabled = !ok;
        $('dxLinkRow').hidden = true;
        $('dxCopied').textContent = '';
    }

    function shareUrl() {
        return new URL(DX.customHref(currentSpec()), location.href).href;
    }

    DX.load().then(function (c) {
        ctx = c;
        counts = DX.customCounts(ctx);
        buildGroups();

        /* A link such as diagnostic-custom?topics=1.1,1.2 opens with those topics ticked */
        var pre = DX.param('topics');
        if (pre) { setSel(pre.split(',').map(function (x) { return x.trim(); })); }
        var preN = parseInt(DX.param('n'), 10);
        if (preN > 0) { WANT = preN; PICKED = true; }

        $('dxName').addEventListener('input', function () { $('dxLinkRow').hidden = true; $('dxCopied').textContent = ''; });
        document.querySelectorAll('input[name="dxTm"]').forEach(function (r) {
            r.addEventListener('change', function () { TIMED = r.value === 'on' && r.checked; });
        });
        $('dxGo').addEventListener('click', function () {
            var spec = currentSpec();
            if (!spec.topics.length) { return; }
            location.href = DX.customHref(spec, previewSuffix);
        });
        $('dxCopy').addEventListener('click', function () {
            var u = shareUrl(), inp = $('dxLink');
            inp.value = u;
            $('dxLinkRow').hidden = false;
            function manual() { inp.focus(); inp.select(); $('dxCopied').textContent = 'Select the link above and copy it.'; }
            try {
                navigator.clipboard.writeText(u).then(function () {
                    $('dxCopied').textContent = 'Link copied. Save it to take this test again, or send it to a classmate.';
                }, manual);
            } catch (e) { manual(); }
        });
        $('dxToSets').addEventListener('click', function (e) { e.preventDefault(); $('sets').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        if (!DX.checkStorage()) {
            $('dxNotices').appendChild(h('div', { class: 'dx-notice warn' }, [h('p', { text: 'This browser is blocking saved data, so your results will not be saved.' })]));
        }
        update(true);
    }).catch(function (err) {
        $('dxUnits').textContent = '';
        $('dxUnits').appendChild(h('div', { class: 'dx-notice warn' }, [h('p', { text: 'The topics could not be loaded. Please refresh the page.' })]));
        if (window.console) { console.error(err); }
    });
})();
