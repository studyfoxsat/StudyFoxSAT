/* js/predictor/ai-engine-view.js */
/* AI Engine view: composes the "AI Engine" page of the Answer Predictor from SFAIE (logic) and SFVIZ (charts).
 * Layers:  data (SFML, SFLOG, Lab results)  ->  SFAIE (recommend / whatIf / health / simulate)  ->  view models below  ->  SFVIZ components  ->  HTML.
 * Public API (unchanged for the Lab): SFAIE.html(ctx), SFAIE.bind(main, ctx), SFAIE.css(). */
(function (root) {
  'use strict';
  var A = root.SFAIE, V = root.SFVIZ, S = A.state, N = A.NAMES, esc = A.util.esc, pct = A.util.pct;
  var SHORT = { ALG: 'Algebra', ADV: 'Adv. Math', PSD: 'Data', GEO: 'Geometry', CS: 'Craft', IN: 'Ideas', EI: 'Expression', SEC: 'Conventions' };
  var COL = [V.PAL.base, V.PAL.lr, V.PAL.mlp, V.PAL.gru];
  var clean = function (n) { return String(n).replace(/^(ML|DL):\s*/, '').replace('Deep Knowledge Tracing', 'DKT'); };
  var fmt = function (n) { return (+n).toLocaleString('en-US'); };

  /* ---------- view models ---------- */
  function models(res) {
    return (res || []).map(function (r, i) { return { n: clean(r.n), full: r.n, auc: r.auc, ci: r.ci || [r.auc, r.auc], acc: r.acc, ll: r.ll, rmse: r.rmse, roc: r.roc || [], cal: r.cal || [], color: COL[i] || '#999' }; });
  }
  function bestOf(ms) { var b = -1; ms.forEach(function (m, i) { if (b < 0 || m.auc > ms[b].auc) b = i; }); return b; }

  /* ---------- sections ---------- */
  function hero(ms, h, data, inst) {
    var okN = h.filter(function (x) { return x.ok === true; }).length, tot = h.filter(function (x) { return x.ok !== null; }).length, b = ms[bestOf(ms)];
    var kpi = function (ic, v, l, s) { return '<div class="ax-kpi"><i>' + ic + '</i><b>' + v + '</b><span>' + l + '</span><small>' + s + '</small></div>'; };
    return '<section class="ax-hero"><div class="ax-hero-l"><span class="ax-eyebrow">StudyFox intelligence</span><h2>AI Engine</h2>' +
      '<p>One engine links the answer log, five models and the recommender, so every answer you give sharpens what you practise next.</p>' +
      '<div class="ax-seg" role="group" aria-label="Data source"><button data-ae="mode" data-v="mine" aria-pressed="' + (S.mode === 'mine') + '">My answers</button><button data-ae="mode" data-v="demo" aria-pressed="' + (S.mode === 'demo') + '">Demo student</button></div></div>' +
      '<div class="ax-hero-r"><div class="ax-health-ring">' + V.ring(tot ? okN / tot : 0, { size: 132, stroke: 13, color: '#fff', color2: '#e6d6ff', center: okN + '/' + tot, sub: 'checks pass', fs: 30, aria: okN + ' of ' + tot + ' live checks pass' }) + '</div>' +
      '<div class="ax-kpis">' + (b ? kpi('◆', b.auc.toFixed(3), 'Best AUC', esc(b.n)) : '') + (data ? kpi('▤', fmt(data.nte), 'Test answers', 'never seen in training') : '') + (data ? kpi('●', fmt(data.te), 'Unseen students', 'held out for testing') : '') + '</div></div></section>';
  }

  function architecture(inst, rec, ms) {
    var st = inst ? inst.save() : { n: 0, bkt: {} }, logN = 0;
    try { logN = S.mode === 'demo' ? st.n : (root.SFLOG ? root.SFLOG.rows().length : 0); } catch (e) { }
    var by = function (re) { var m = ms.filter(function (x) { return re.test(x.full); })[0]; return m ? 'AUC ' + m.auc.toFixed(3) : 'offline model'; };
    var cols = [
      [{ t: 'Answer log', v: logN + ' answers · one source', c: '#8f84b3' }],
      [{ t: 'BKT mastery', v: '8 skills · live', c: V.PAL.base }, { t: 'Logistic Regression', v: by(/logistic/i), c: V.PAL.lr }, { t: 'MLP network', v: by(/MLP/i), c: V.PAL.mlp }, { t: 'GRU (DKT)', v: by(/GRU/i), c: V.PAL.gru }, { t: 'LSTM (ONNX)', v: 'Math · in browser', c: V.PAL.lstm }],
      [{ t: 'Recommender', v: rec && rec[0] ? SHORT[rec[0].domain] + ' · ' + rec[0].difficulty : 'needs answers', c: '#9a5cff' }],
      [{ t: 'Next question', v: 'weak skill, right level', c: '#34d3a0' }, { t: 'AI tutor', v: 'knows your weak topics', c: '#ff8a3d' }]
    ];
    return sec('Architecture', 'How an answer travels through the engine', '<div class="ax-card ax-flowcard">' + V.flow(cols) + '</div>');
  }

  function skillMap(inst, rec) {
    if (!inst || !inst.save().n) return sec('Skill map', 'What to practise next', '<div class="ax-empty"><b>No answers yet</b><p>Answer questions in the Question Bank and this map fills in, or switch to the demo student.</p></div>');
    var best = rec[0], tgt = S.target, M = {};
    inst.mastery().forEach(function (m) { M[m.domain] = m.mastery; });
    var axes = A.DOMAINS.map(function (d) { return { label: SHORT[d], v: M[d], g: A.whatIf(inst, d).right }; });
    var hi = A.DOMAINS.indexOf(best.domain);
    var next = '<div class="ax-card ax-next"><span class="ax-eyebrow dark">Next best question</span><h3>' + esc(N[best.domain]) + ' <em>' + best.difficulty + '</em></h3>' +
      '<div class="ax-next-row">' + V.ring(best.p, { size: 104, stroke: 11, center: pct(best.p) + '%', sub: 'expected', fs: 24, aria: 'Expected chance of a right answer ' + pct(best.p) + '%' }) +
      '<p>Mastery is <b>' + pct(best.mastery) + '%</b> after ' + best.seen + ' answers. At <b>' + best.difficulty + '</b> the model expects a ' + pct(best.p) + '% chance of a right answer. ' +
      (best.gap <= 0.1 ? 'That is close to your ' + pct(tgt) + '% target.' : 'This is the level nearest your ' + pct(tgt) + '% target, but still ' + (best.p < tgt ? 'harder' : 'easier') + ' than asked, so start with a worked example.') + '</p></div>' +
      '<label class="ax-tg" for="ae-t">Target success rate <b id="ae-tv">' + pct(tgt) + '%</b></label><input id="ae-t" type="range" min="55" max="90" step="5" value="' + pct(tgt) + '"><small>Lower is gentler, higher is harder.</small>' +
      '<div class="ax-sty" role="group" aria-label="Practice style">' + Object.keys(A.STYLES).map(function (k) { return '<button data-ae="style" data-v="' + k + '" aria-pressed="' + (S.style === k) + '">' + A.STYLES[k].label + '</button>'; }).join('') + '</div></div>';
    var radar = '<div class="ax-card ax-radar"><div class="ax-card-h"><b>Skill radar</b><span><i class="k1"></i>mastery <i class="k2"></i>after a right answer</span></div>' + V.radar(axes, { ghost: true, hi: hi }) + '</div>';
    var cards = rec.map(function (r, i) {
      var w = A.whatIf(inst, r.domain), ps = A.DIFFS.map(function (df) { return inst.predict(r.domain, df, 60); });
      return '<div class="ax-skill' + (i === 0 ? ' top' : '') + '"><span class="ax-rk">' + (i + 1) + '</span><div class="ax-sk-t"><b>' + esc(N[r.domain]) + '</b><small>' + r.seen + ' answers · right ▲ ' + pct(w.right) + '% · wrong ▼ ' + pct(w.wrong) + '%</small></div>' +
        '<div class="ax-sk-g">' + V.ring(r.mastery, { size: 56, stroke: 7, center: pct(r.mastery), fs: 15, aria: N[r.domain] + ' mastery ' + pct(r.mastery) + '%' }) + '</div>' + V.curve(ps, tgt, A.DIFFS.indexOf(r.difficulty)) + '</div>';
    }).join('');
    return sec('Skill map', 'What to practise next, ranked', '<div class="ax-grid2">' + radar + next + '</div><div class="ax-skills">' + cards + '</div><p class="ax-note">Each curve shows the chance of a right answer on easy, medium and hard. The green band is the 55–85% learning zone, the dashed line is your target.</p>');
  }

  function metricCell(v, vals, hiBetter, text) {
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), t = hi === lo ? 0.5 : (v - lo) / (hi - lo), g = hiBetter ? t : 1 - t, on = g === 1;
    return '<td class="' + (on ? 'best' : '') + '" style="--h:' + g.toFixed(2) + '">' + text + '</td>';
  }
  function modelsSection(ms) {
    if (!ms.length) return '';
    var bi = bestOf(ms), b = ms[bi], base = ms[0], pr = ms.filter(function (m) { return m.roc.length; });
    var col = function (k) { return ms.map(function (m) { return m[k]; }); };
    var table = '<div class="ax-tscroll"><table class="ax-mt"><thead><tr><th>Model</th><th>AUC</th><th>Accuracy</th><th>Log loss</th><th>RMSE</th></tr></thead><tbody>' + ms.map(function (m) {
      return '<tr><th scope="row"><i style="background:' + m.color + '"></i>' + esc(m.n) + '</th>' + metricCell(m.auc, col('auc'), true, m.auc.toFixed(3)) + metricCell(m.acc, col('acc'), true, pct(m.acc) + '%') + metricCell(m.ll, col('ll'), false, m.ll.toFixed(3)) + metricCell(m.rmse, col('rmse'), false, m.rmse.toFixed(3)) + '</tr>'; }).join('') + '</tbody></table></div>';
    var bn = root.SF_BENCH, v2 = bn ? '<div class="ax-card ax-v2"><div class="ax-card-h"><b>SFML v2 · online predictor</b><span>' + bn.students + ' simulated students</span></div><div class="ax-v2g">' +
      [['AUC', bn.v1.auc, bn.v2.auc, 1], ['Brier', bn.v1.brier, bn.v2.brier, 0], ['Calibration gap', bn.v1.ece, bn.v2.ece, 0]].map(function (x) { var good = x[3] ? x[2] > x[1] : x[2] < x[1];
        return '<div><small>' + x[0] + '</small><b>' + x[2].toFixed(3) + '</b><span class="' + (good ? 'up' : 'dn') + '">' + (good ? '▲' : '▼') + ' from ' + x[1].toFixed(3) + '</span></div>'; }).join('') + '</div></div>' : '';
    return sec('Model intelligence', 'Every model was tested on students it never saw',
      '<div class="ax-lead"><b>' + esc(b.n) + '</b> leads with AUC <b>' + b.auc.toFixed(3) + '</b>, <b>' + (b.auc - base.auc).toFixed(3) + '</b> above the ' + esc(base.n.toLowerCase()) + ' baseline. AUC is the chance that a right answer gets a higher score than a wrong one: 0.50 is a coin flip, 1.00 is perfect.</div>' +
      '<div class="ax-grid2"><div class="ax-card"><div class="ax-card-h"><b>ROC curves</b><span>higher and further left is better</span></div>' + V.roc(pr, { best: pr.indexOf(b) }) + '<div class="ax-leg">' + ms.map(function (m) { return '<span><i style="background:' + m.color + '"></i>' + esc(m.n) + '</span>'; }).join('') + '</div></div>' +
      '<div class="ax-card"><div class="ax-card-h"><b>AUC with 95% interval</b><span>overlap means the gap may be chance</span></div>' + V.forest(ms.map(function (m) { return { n: m.n, auc: m.auc, ci: m.ci, color: m.color }; })) + '</div></div>' +
      '<div class="ax-grid2"><div class="ax-card"><div class="ax-card-h"><b>Calibration</b><span>dot size = number of answers</span></div><div class="ax-rel">' + V.reliab(ms.slice(1).filter(function (m) { return m.cal.length; })) + '</div></div>' +
      '<div class="ax-card"><div class="ax-card-h"><b>Scores side by side</b><span>best in each column is outlined</span></div>' + table + '</div></div>' + v2);
  }

  function simSection() {
    var body;
    if (!S.sim) body = '<button class="ax-btn" data-ae="sim">Run simulation</button><p class="ax-note">Six synthetic students answer 60 questions with the chosen style and with random choice.</p>';
    else { var a = S.sim.adaptive, r = S.sim.random;
      body = '<div class="ax-card">' + V.pairs([{ label: 'Questions in the 55–85% success zone', a: a.zone, b: r.zone, aLabel: 'Adaptive', bLabel: 'Random' }, { label: 'Questions on the 3 weakest skills', a: a.weak, b: r.weak, aLabel: 'Adaptive', bLabel: 'Random' }, { label: 'Answered correctly (target 70%)', a: a.acc, b: r.acc, aLabel: 'Adaptive', bLabel: 'Random' }]) +
        '<p class="ax-note">Style: ' + A.STYLES[S.sim.style].label + '. Average of ' + S.sim.students + ' simulated students. A check of the mechanism, not a result about real learning.</p><button class="ax-btn" data-ae="sim">Run again</button></div>'; }
    return sec('Adaptive vs random', 'Does choosing questions with the model help?', body);
  }

  var ICON = { true: '✓', false: '✕', null: '…' };
  function healthSection(h) {
    return sec('Health checks', 'Live self-tests of the engine', '<div class="ax-health">' + h.map(function (x) {
      return '<div class="ax-h ' + (x.ok === true ? 'ok' : x.ok === false ? 'bad' : 'wait') + '"><i>' + ICON[x.ok] + '</i><div><b>' + esc(x.label) + '</b><small>' + esc(x.detail) + '</small></div></div>'; }).join('') + '</div>');
  }
  function sec(t, s, body) { return '<section class="ax-sec"><header class="ax-sec-h"><h3>' + esc(t) + '</h3><p>' + esc(s) + '</p></header>' + body + '</section>'; }

  /* ---------- page ---------- */
  function html(ctx) {
    var real = root.SFML_INST, hasReal = real && real.save().n > 0;
    if (S.mode == null) S.mode = hasReal ? 'mine' : 'demo';
    if (S.mode === 'demo' && !S.sim) S.sim = A.simulate(60, S.style);
    var inst = S.mode === 'demo' ? (S.sim && S.sim.demo) : real, ms = models(ctx.res);
    var rec = inst && inst.save().n ? A.recommend(inst, S.target, S.style) : null, h = A.health(inst, ctx.res, ctx.data);
    return '<div class="ax">' + hero(ms, h, ctx.data, inst) + architecture(inst, rec, ms) + skillMap(inst, rec) + (root.SFPD ? root.SFPD.section(S.mode === 'mine' ? real : null) : '') + modelsSection(ms) + simSection() + healthSection(h) + '</div>';
  }

  function bind(main, ctx) {
    var redraw = function () { var y = main.scrollTop, w = root.scrollY; main.innerHTML = html(ctx); wire(); };
    var wire = function () {
      var t = main.querySelector('#ae-t');
      if (t) { t.oninput = function () { S.target = t.value / 100; var v = main.querySelector('#ae-tv'); if (v) v.textContent = t.value + '%'; }; t.onchange = function () { S.target = t.value / 100; redraw(); var n = main.querySelector('#ae-t'); if (n) n.focus(); }; }
      main.querySelectorAll('[data-ae]').forEach(function (b) {
        b.onclick = function () {
          var k = b.dataset.ae;
          if (k === 'mode') { S.mode = b.dataset.v; if (S.mode === 'demo' && !S.sim) S.sim = A.simulate(60, S.style); }
          if (k === 'style') { S.style = b.dataset.v; S.sim = A.simulate(60, S.style); }
          if (k === 'sim') S.sim = A.simulate(60, S.style, 1 + Math.floor(Math.random() * 100000));
          if (k === 'ans') { root.SFPD.answer(b); return; }
          if (k === 'chk') { root.SFPD.report(main.querySelector('[data-out]')); return; }
          if (k === 'exp') { root.SFPD.download(); return; }
          if (k === 'imp') { root.SFPD.pickFile(); return; }
          redraw();
        };
      });
    };
    wire();
  }

  /* ---------- styles ---------- */
  var CSS = [
    '#mlx .ax{--r:22px;--shadow:0 18px 40px -28px rgba(80,40,160,.55);max-width:1120px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:34px;color:var(--ink,#1a1530)}',
    '#mlx .ax svg:not(.mlx-ring){background:none!important;border:0!important;border-radius:0!important;padding:0!important;box-shadow:none!important;display:block;margin:0;max-width:100%;height:auto}',
    '#mlx .ax svg.sv-ring:not(.mlx-ring){width:auto;flex:none}#mlx .ax svg.sv-radar:not(.mlx-ring),#mlx .ax svg.sv-roc:not(.mlx-ring),#mlx .ax svg.sv-forest:not(.mlx-ring){width:100%;margin:0 auto}#mlx .ax svg.sv-flow-svg:not(.mlx-ring){width:100%;max-width:none;min-width:820px}',
    '#mlx .ax h2,#mlx .ax h3{margin:0}',
    '#mlx .ax-hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:28px;align-items:center;padding:34px;border-radius:28px;color:#fff;background:radial-gradient(520px 260px at 92% -20%,rgba(255,255,255,.28),transparent 70%),linear-gradient(135deg,#6d28e8 0%,#9a5cff 55%,#5b8dff 100%);box-shadow:0 30px 60px -34px rgba(90,40,200,.8)}',
    '#mlx .ax-hero h2{font-size:42px;line-height:1.05;letter-spacing:-.02em;font-weight:800;margin:8px 0 10px}#mlx .ax-hero p{margin:0 0 18px;max-width:46ch;opacity:.92;font-size:15.5px;line-height:1.55}',
    '#mlx .ax-eyebrow{font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.85}#mlx .ax-eyebrow.dark{color:#9a5cff;opacity:1}',
    '#mlx .ax-seg{display:inline-flex;padding:4px;border-radius:14px;background:rgba(255,255,255,.18);gap:2px}#mlx .ax-seg button{border:0;background:transparent;color:#fff;box-shadow:none;height:36px;border-radius:10px}#mlx .ax-seg button[aria-pressed=true]{background:#fff;color:#5b21d6}',
    '#mlx .ax-hero-r{display:flex;align-items:center;gap:22px;justify-content:flex-end;flex-wrap:wrap}#mlx .ax-health-ring svg text{fill:#fff!important}',
    '#mlx .ax-kpis{display:grid;gap:10px;min-width:210px}#mlx .ax-kpi{display:grid;grid-template-columns:auto 1fr;column-gap:12px;align-items:center;padding:10px 14px;border-radius:16px;background:rgba(255,255,255,.16);backdrop-filter:blur(6px)}',
    '#mlx .ax-kpi i{grid-row:1/3;font-style:normal;font-size:18px;opacity:.9}#mlx .ax-kpi b{font-size:22px;line-height:1.1}#mlx .ax-kpi span{display:none}#mlx .ax-kpi small{opacity:.85;font-size:12px}',
    '#mlx .ax-sec-h{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap;margin:0 0 14px}#mlx .ax-sec-h h3{font-size:24px;letter-spacing:-.01em}#mlx .ax-sec-h p{margin:0;color:var(--ink-soft,#6b5f82);font-size:14.5px}',
    '#mlx .ax-card{background:var(--surface,#fff);border:1px solid var(--rule,#e2d9f3);border-radius:var(--r);padding:20px;box-shadow:var(--shadow);min-width:0}',
    '#mlx .ax-card-h{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline;margin-bottom:10px}#mlx .ax-card-h b{font-size:16px}#mlx .ax-card-h span{font-size:12.5px;color:var(--ink-soft,#6b5f82)}',
    '#mlx .ax-card-h i{display:inline-block;width:18px;height:3px;border-radius:2px;margin:0 6px 3px 10px}#mlx .ax-card-h i.k1{background:#9a5cff}#mlx .ax-card-h i.k2{background:repeating-linear-gradient(90deg,#34d3a0 0 5px,transparent 5px 8px)}',
    '#mlx .ax-grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-bottom:18px}#mlx .ax-grid2:last-child{margin-bottom:0}',
    '#mlx .ax-grid2>.ax-card{display:flex;flex-direction:column}#mlx .ax-grid2>.ax-card>svg.sv-forest:not(.mlx-ring){margin:auto 0}',
    '#mlx .ax-flowcard{padding:22px 18px;overflow-x:auto}',
    '#mlx .sv-flow{stroke-dasharray:5 7;animation:ax-flow 2.4s linear infinite;opacity:.75}@keyframes ax-flow{to{stroke-dashoffset:-48}}',
    '#mlx .sv-line{stroke-dasharray:1;stroke-dashoffset:1;animation:ax-draw 1.2s ease forwards}@keyframes ax-draw{to{stroke-dashoffset:0}}',
    '#mlx .sv-arc{animation:ax-grow 1s ease both}@keyframes ax-grow{from{stroke-dasharray:0 999}to{stroke-dasharray:var(--len) 999}}',
    '#mlx .sv-pulse{transform-box:fill-box;transform-origin:center;animation:ax-pulse 2s ease-in-out infinite}@keyframes ax-pulse{50%{transform:scale(1.7);opacity:0}}',
    '#mlx .sv-poly{transform-box:fill-box;transform-origin:center;animation:ax-pop .8s cubic-bezier(.2,.8,.2,1) both}@keyframes ax-pop{from{transform:scale(.2);opacity:0}}',
    '@media(prefers-reduced-motion:reduce){#mlx .sv-flow,#mlx .sv-line,#mlx .sv-arc,#mlx .sv-pulse,#mlx .sv-poly{animation:none!important}#mlx .sv-line{stroke-dashoffset:0}}',
    '#mlx .ax-next{display:grid;gap:12px;align-content:start;border-color:rgba(154,92,255,.55);background:linear-gradient(180deg,rgba(154,92,255,.09),transparent 46%),var(--surface,#fff)}#mlx .ax-next h3{font-size:30px;letter-spacing:-.02em}#mlx .ax-next h3 em{font-style:normal;color:#9a5cff;text-transform:capitalize}',
    '#mlx .ax-next-row{display:flex;gap:16px;align-items:center}#mlx .ax-next-row p{margin:0;font-size:14px;line-height:1.55;color:var(--ink-soft,#6b5f82)}#mlx .ax-next-row p b{color:var(--ink,#1a1530)}',
    '#mlx .ax-tg{display:flex;justify-content:space-between;font-weight:700;font-size:14px;margin-top:4px}#mlx .ax-tg b{color:#9a5cff}#mlx .ax-next input[type=range]{width:100%;accent-color:#9a5cff}#mlx .ax-next small{color:var(--ink-soft,#6b5f82)}',
    '#mlx .ax-sty{display:flex;flex-wrap:wrap;gap:6px}#mlx .ax-sty button,#mlx .ax-btn{height:36px}',
    '#mlx .ax-radar svg:not(.mlx-ring){max-width:480px}',
    '#mlx .ax-skills{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
    '#mlx .ax-skill{display:grid;grid-template-columns:30px minmax(0,1fr) 56px 150px;gap:12px;align-items:center;padding:12px 16px;border-radius:18px;background:var(--surface,#fff);border:1px solid var(--rule,#e2d9f3)}#mlx .ax-skill.top{border-color:#9a5cff;box-shadow:0 0 0 3px rgba(154,92,255,.14)}',
    '#mlx .ax-rk{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--bg-deep,#efe8fb);font-weight:800;font-size:13px}#mlx .ax-skill.top .ax-rk{background:#9a5cff;color:#fff}',
    '#mlx .ax-sk-t{min-width:0}#mlx .ax-sk-t b{display:block;font-size:14.5px}#mlx .ax-sk-t small{color:var(--ink-soft,#6b5f82);font-size:12px}#mlx .ax-sk-g svg:not(.mlx-ring){width:56px}',
    '#mlx .ax-note{color:var(--ink-soft,#6b5f82);font-size:13px;margin:12px 0 0}#mlx .ax-lead{margin:0 0 16px;font-size:15px;line-height:1.6;max-width:90ch;color:var(--ink-soft,#6b5f82)}#mlx .ax-lead b{color:var(--ink,#1a1530)}',
    '#mlx .ax-leg{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px;font-size:12.5px;color:var(--ink-soft,#6b5f82)}#mlx .ax-leg i,#mlx .ax-mt th i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}',
    '#mlx .ax-rel svg:not(.mlx-ring){max-width:380px;margin:0 auto}',
    '#mlx .ax-mt{width:100%;border-collapse:separate;border-spacing:0 6px;font-size:13.5px}#mlx .ax-mt th{text-align:left;font-weight:600;padding:8px 6px;color:var(--ink-soft,#6b5f82);font-size:12px}#mlx .ax-mt tbody th{color:var(--ink,#1a1530);font-size:13.5px;white-space:nowrap}',
    '#mlx .ax-mt td{padding:10px 8px;text-align:center;font-weight:700;background:rgba(154,92,255,calc(var(--h,0)*.2));border-radius:10px;font-variant-numeric:tabular-nums}#mlx .ax-mt td.best{outline:2px solid #9a5cff;outline-offset:-2px}',
    '#mlx .ax-v2{margin-top:18px}#mlx .ax-v2g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}#mlx .ax-v2g div{padding:12px 14px;border-radius:14px;background:var(--bg-deep,#f3edfc)}#mlx .ax-v2g small{display:block;color:var(--ink-soft,#6b5f82)}#mlx .ax-v2g b{font-size:26px}#mlx .ax-v2g span{display:block;font-size:12.5px;font-weight:700}',
    '#mlx .ax .up{color:#12a679}#mlx .ax .dn{color:#d9534f}',
    '#mlx .sv-pairs{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}#mlx .sv-pair-h{display:flex;justify-content:space-between;gap:8px;margin-bottom:10px;font-size:14px}#mlx .sv-pair-h span{font-weight:800;white-space:nowrap}',
    '#mlx .sv-bar{display:grid;grid-template-columns:62px 1fr 40px;gap:8px;align-items:center;font-size:12.5px;margin:6px 0}#mlx .sv-bar i{height:12px;border-radius:99px;background:var(--rule,#e2d9f3);overflow:hidden}#mlx .sv-bar u{display:block;height:100%;border-radius:99px;transition:width .8s ease}#mlx .sv-bar em{font-style:normal;font-weight:800;text-align:right}',
    '#mlx .ax-health{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#mlx .ax-h{display:flex;gap:12px;padding:13px 15px;border-radius:16px;background:var(--surface,#fff);border:1px solid var(--rule,#e2d9f3)}#mlx .ax-h>i{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;font-style:normal;font-weight:800;font-size:13px;color:#fff}',
    '#mlx .ax-h.ok>i{background:#12a679}#mlx .ax-h.bad>i{background:#d9534f}#mlx .ax-h.wait>i{background:#b9b0d0}#mlx .ax-h b{display:block;font-size:13.5px}#mlx .ax-h small{color:var(--ink-soft,#6b5f82);font-size:12px;line-height:1.4}',
    '#mlx .ax-empty{padding:28px;border:1.5px dashed var(--rule,#d6cbee);border-radius:20px;text-align:center;color:var(--ink-soft,#6b5f82)}#mlx .ax-empty b{color:var(--ink,#1a1530);font-size:17px}',
    '#mlx .ax-sec,#mlx .ax-hero>*{min-width:0}#mlx .ax-tscroll{overflow-x:auto}',
    '@media(max-width:980px){#mlx .ax-hero,#mlx .ax-grid2,#mlx .ax-skills,#mlx .sv-pairs,#mlx .ax-health,#mlx .ax-v2g{grid-template-columns:minmax(0,1fr)}#mlx .ax-hero{padding:24px}#mlx .ax-hero h2{font-size:34px}#mlx .ax-hero-r{justify-content:flex-start}#mlx .ax-skill{grid-template-columns:28px minmax(0,1fr) 56px}#mlx .ax-skill>svg.sv-curve:not(.mlx-ring){grid-column:1/-1;width:100%;max-width:300px}}'
  ].join('\n');
  function css() { if (document.getElementById('ae-css')) { document.getElementById('ae-css').textContent = CSS; return; } var s = document.createElement('style'); s.id = 'ae-css'; s.textContent = CSS; document.head.appendChild(s); }

  A.html = html; A.bind = bind; A.css = css; A.SHORT = SHORT;
  if (typeof document !== 'undefined') css();
})(typeof window !== 'undefined' ? window : globalThis);

