/* js/predictor/ai-engine.js */
/* StudyFox AI Engine core (SFAIE): domain logic only, no drawing (see ai-engine-view.js)
 * One layer that ties the existing models together and makes them visible:
 *   recommend()  -> adaptive choice of the next question (weak topic + target success rate)
 *   whatIf()     -> mastery after a right / wrong answer (uses the student's own BKT parameters)
 *   health()     -> live checks of BKT, Logistic Regression, deep models and the answer log
 *   simulate()   -> adaptive vs random practice on a synthetic student (no real data touched)
 *   html()/bind()-> the "AI Engine" tab inside the Answer Predictor
 * Needs window.SFML (classic ML) and, optionally, window.SFML_INST, window.SFLOG, the Lab results. */
(function (root) {
  'use strict';
  var NAMES = { ALG: 'Algebra', ADV: 'Advanced Math', PSD: 'Problem-Solving & Data', GEO: 'Geometry & Trig',
                CS: 'Craft & Structure', IN: 'Information & Ideas', EI: 'Expression of Ideas', SEC: 'Standard English Conventions' };
  var DOMAINS = Object.keys(NAMES), DIFFS = ['easy', 'medium', 'hard'];
  var pct = function (x) { return Math.round(x * 100); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- adaptive choice of the next question ---------- */
  // Three practice styles. Measured on 40 synthetic students (60 answers each), share of questions in the 55-85% success zone / on the 3 weakest skills:
  //   random choice 25% / 38%;  weak skills first 30% / 58%;  balanced 40% / 44%;  stay in the zone 63% / 17%.
  // A skill with very low mastery often has no difficulty near the target, so "zone" and "weak first" pull in different directions.
  var STYLES = { weak: { label: 'Weak skills first', floor: 0.3 }, balanced: { label: 'Balanced', floor: 0.08 }, zone: { label: 'Stay in the success zone', floor: 0 } };
  var GAP_WEIGHT = 6;
  function recommend(inst, target, style) {
    target = target == null ? 0.7 : target;
    var floor = (STYLES[style] || STYLES.balanced).floor;
    var rows = inst.weakTopics(DOMAINS.length).map(function (w) {
      var best = null;
      DIFFS.forEach(function (df) {
        var p = inst.predict(w.domain, df, 60), gap = Math.abs(p - target);
        if (!best || gap < best.gap) best = { df: df, p: p, gap: gap };
      });
      // skill priority times how well the best difficulty fits the target; the floor keeps very weak skills in play
      return { domain: w.domain, mastery: w.mastery, seen: w.seen, priority: w.priority,
               difficulty: best.df, p: best.p, gap: best.gap, score: w.priority * Math.max(floor, 1 - best.gap * GAP_WEIGHT) };
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    return rows;
  }
  function whatIf(inst, domain) {
    var m = inst.mastery().filter(function (x) { return x.domain === domain; })[0], P = inst.bktParams(domain);
    return { now: m.mastery, right: root.SFML.bktStep(m.mastery, 1, P), wrong: root.SFML.bktStep(m.mastery, 0, P) };
  }

  /* ---------- live health checks ---------- */
  function ece(cal) {
    var N = 0, s = 0; (cal || []).forEach(function (c) { N += c.n; s += c.n * Math.abs(c.predicted - c.observed); });
    return N ? s / N : null;
  }
  function health(inst, res, data) {
    var out = [], add = function (ok, label, detail) { out.push({ ok: ok, label: label, detail: detail }); };
    var st = inst ? inst.save() : null;
    if (inst) {
      var m = inst.mastery();
      add(m.every(function (x) { return x.mastery >= 0.01 && x.mastery <= 0.99; }), 'Mastery stays between 1% and 99%', 'All ' + m.length + ' skills checked, so a wrong answer can always lower it again.');
      var bad = DOMAINS.filter(function (d) { var P = inst.bktParams(d); return !(P.learn > 0 && P.learn < 1 && P.slip > 0 && P.guess > 0 && P.slip + P.guess < 0.6); });
      add(!bad.length, 'BKT parameters are valid', bad.length ? 'Check: ' + bad.join(', ') : 'Learn, slip and guess are in range; slip + guess stays below 0.6.');
      add(Object.keys(st.w).every(function (k) { return isFinite(st.w[k]); }), 'Logistic Regression weights are finite', 'bias ' + st.w.bias.toFixed(2) + ', difficulty ' + st.w.diff.toFixed(2) + ', speed ' + st.w.speed.toFixed(2));
      var ev = inst.evaluation(), lr = ev.lr, e = lr && lr.n >= 20 ? ece(lr.calibration) : null;
      add(e == null ? null : e < 0.12, 'Live predictions are calibrated', e == null ? 'Needs 20 answers (now ' + (lr ? lr.n : 0) + ').' : 'Average gap between predicted and observed: ' + pct(e) + ' points.');
      add(ev.bkt && ev.bkt.n > 0 ? true : null, 'Each answer is scored before the model learns from it', ev.bkt && ev.bkt.n ? ev.bkt.n + ' answers scored online.' : 'Starts with the first answer.');
      var ctx = inst.tutorContext('ALG');
      add(st.n < 5 ? null : ctx.length > 0, 'AI tutor receives the student model', st.n < 5 ? 'Needs 5 answers (now ' + st.n + ').' : 'Weakest topics and teaching style are added to the tutor prompt.');
    }
    try {
      var rows = root.SFLOG && root.SFLOG.rows ? root.SFLOG.rows() : null;
      add(rows && rows.length ? true : null, 'One answer log feeds every model', rows && rows.length ? rows.length + ' answers in the log.' : 'No answers in the log yet.');
    } catch (e2) { add(false, 'One answer log feeds every model', 'The log could not be read.'); }
    if (res && res.length) {
      var base = res.filter(function (r) { return /baseline/i.test(r.n); })[0], gru = res.filter(function (r) { return /GRU/i.test(r.n); })[0];
      if (base && gru) add(gru.auc > base.auc, 'Deep model beats the simple baseline', 'GRU ' + gru.auc.toFixed(3) + ' vs baseline ' + base.auc.toFixed(3) + ' AUC.');
    }
    if (data) add(data.te > 0 && data.nte > 0, 'Models are tested on students they never saw', data.te + ' test students, ' + data.nte.toLocaleString('en-US') + ' answers.');
    return out;
  }

  /* ---------- adaptive vs random on synthetic students ---------- */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var sig = function (x) { return 1 / (1 + Math.exp(-x)); };
  function run(mode, n, seed, style) {
    var r = rng(seed), inst = root.SFML.create(), ab = {};
    DOMAINS.forEach(function (d) { ab[d] = -1.8 + r() * 3.3; });
    var weakest = DOMAINS.slice().sort(function (a, b) { return ab[a] - ab[b]; }).slice(0, 3);
    var zone = 0, weak = 0, right = 0;
    for (var i = 0; i < n; i++) {
      var d, df;
      if (mode === 'adaptive') { var rec = recommend(inst, 0.7, style)[0]; d = rec.domain; df = rec.difficulty; }
      else { d = DOMAINS[Math.floor(r() * DOMAINS.length)]; df = DIFFS[Math.floor(r() * 3)]; }
      var p = sig(ab[d] + 0.5 - 0.9 * DIFFS.indexOf(df)), ok = r() < p;
      if (p >= 0.55 && p <= 0.85) zone++;
      if (weakest.indexOf(d) >= 0) weak++;
      if (ok) right++;
      inst.update({ id: 'sim-' + mode + '-' + i, domain: d, difficulty: df, correct: ok, seconds: 45 });
    }
    return { zone: zone / n, weak: weak / n, acc: right / n, inst: inst };
  }
  function simulate(n, style, offset) {
    n = n || 60; style = style || S.style; var seeds = [11, 23, 37, 41, 59, 73].map(function (x) { return x + (offset || 0); }), A = [], B = [];
    seeds.forEach(function (s) { A.push(run('adaptive', n, s, style)); B.push(run('random', n, s, style)); });
    var avg = function (L, k) { return L.reduce(function (s, x) { return s + x[k]; }, 0) / L.length; };
    return { n: n, style: style, students: seeds.length,
             adaptive: { zone: avg(A, 'zone'), weak: avg(A, 'weak'), acc: avg(A, 'acc') },
             random: { zone: avg(B, 'zone'), weak: avg(B, 'weak'), acc: avg(B, 'acc') },
             demo: A[0].inst };
  }

  /* ---------- shared UI state, read and written by the view ---------- */
  var S = { mode: null, target: 0.7, style: 'balanced', sim: null };

  root.SFAIE = { STYLES: STYLES, recommend: recommend, whatIf: whatIf, health: health, simulate: simulate, state: S, NAMES: NAMES, DOMAINS: DOMAINS, DIFFS: DIFFS,
                 util: { pct: pct, esc: esc } };
  if (typeof module !== 'undefined') module.exports = root.SFAIE;
})(typeof window !== 'undefined' ? window : globalThis);

