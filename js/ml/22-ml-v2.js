/* SFML v2: improved online predictor (see tests/benchmark.js) */
/* StudyFox ML v2: improved online predictor of P(correct).
 * Same inputs as SFML.create().predict/update, but instead of one fixed mastery coefficient it learns
 * how much to trust BKT mastery, recent accuracy, practice volume and the student's overall form.
 * Uses the app's own BKT (SFML.bktStep), so mastery stays identical across the app. */
(function (root) {
  'use strict';
  var core = (typeof module !== 'undefined' && typeof require === 'function') ? require('./sf-ml-core.js') : root.SFML;
  var DIFF = { easy: 0, medium: 1, hard: 2 }, LB = { easy: -0.8, medium: 0, hard: 0.8 };
  var sig = function (z) { return 1 / (1 + Math.exp(-z)); };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var NF = 7;
  function create(opts) {
    opts = opts || {};
    var w = [0.5, -0.9, 1.0, 0.8, 0.3, 0.6, 0.0];           // bias, difficulty, mastery logit, recent acc, volume, overall form, speed
    var dom = {}, item = {}, n = 0, glob = 0.6, ev = { n: 0, ll: 0, br: 0 };
    var P = opts.bkt || core.BKT0;
    function D(d) { return dom[d] || (dom[d] = { pL: 0.3, rec: 0.6, seen: 0 }); }
    function feats(d, df, sec, id) {
      var s = D(d), L = Math.log(s.pL / (1 - s.pL));
      var b = (id && item[id]) ? item[id].b - (LB[df] || 0) : 0;
      return [1, (DIFF[df] == null ? 1 : DIFF[df]) - 1 - b, L * 0.5, s.rec - 0.5, Math.log(1 + s.seen) / 3 - 0.5, glob - 0.5, (Math.min(sec || 60, 180) / 60) - 1];
    }
    function predict(d, df, sec, id) {
      var f = feats(d, df, sec, id), z = 0; for (var i = 0; i < NF; i++) z += w[i] * f[i];
      return clamp(sig(z), 0.02, 0.98);
    }
    function update(a) {
      var s = D(a.domain), y = a.correct ? 1 : 0, f = feats(a.domain, a.difficulty, a.seconds, a.id), p = predict(a.domain, a.difficulty, a.seconds, a.id);
      ev.n++; ev.ll += -(y ? Math.log(p) : Math.log(1 - p)); ev.br += (p - y) * (p - y);
      var lr = 0.12 / Math.sqrt(1 + n / 40), err = y - p;       // decaying SGD step on log loss
      for (var i = 0; i < NF; i++) w[i] += lr * (err * f[i] - 0.002 * (w[i] - [0.5, -0.9, 1.0, 0.8, 0.3, 0.6, 0][i]));   // pull toward the prior = L2
      w[1] = Math.min(-0.1, w[1]); w[2] = Math.max(0, w[2]);    // harder items cannot become easier; mastery cannot hurt
      if (a.id) { var it = item[a.id] || (item[a.id] = { b: LB[a.difficulty] || 0, n: 0 }); it.b = clamp(it.b + 0.3 / Math.sqrt(1 + it.n) * (p - y), -3, 3); it.n++; }
      s.pL = core.bktStep(s.pL, y, P); s.rec = 0.7 * s.rec + 0.3 * y; s.seen++; glob = 0.9 * glob + 0.1 * y; n++;
    }
    return { predict: predict, update: update, weights: function () { return w.slice(); }, mastery: function (d) { return D(d).pL; },
             evaluation: function () { return { n: ev.n, logLoss: ev.n ? ev.ll / ev.n : null, brier: ev.n ? ev.br / ev.n : null }; } };
  }
  var api = { create: create };
  if (typeof module !== 'undefined') module.exports = api; else root.SFML2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

