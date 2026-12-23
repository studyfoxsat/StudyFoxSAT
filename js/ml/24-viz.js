/* js/predictor/sf-viz.js */
/* SFVIZ: pure SVG chart components for the Answer Predictor. Each function takes plain data and returns an SVG/HTML string.
 * No DOM access, no app state: that keeps the charts testable and reusable. Colours come from CSS variables so dark mode works. */
(function (root) {
  'use strict';
  var uid = 0, f = function (x, d) { return (+x).toFixed(d == null ? 1 : d); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var INK = 'var(--ink,#1a1530)', SOFT = 'var(--ink-soft,#6b5f82)', RULE = 'var(--rule,#e2d9f3)', SURF = 'var(--surface,#fff)';
  var PAL = { base: '#8f84b3', lr: '#ff8a3d', mlp: '#34d3a0', gru: '#9a5cff', v2: '#4aa3ff', lstm: '#ec6aa8' };
  function grad(id, c, a0, a1) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity="' + a0 + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="' + a1 + '"/></linearGradient>'; }
  function smooth(pts) { // Catmull-Rom to cubic Bezier
    if (pts.length < 3) return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L');
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += 'C' + f(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f(p2[0]) + ' ' + f(p2[1]);
    }
    return d;
  }

  /* progress ring with a centre label */
  function ring(v, o) {
    o = o || {}; var s = o.size || 120, sw = o.stroke || 12, r = (s - sw) / 2, c = 2 * Math.PI * r, id = 'rg' + (++uid), col = o.color || '#9a5cff';
    v = Math.max(0, Math.min(1, v));
    return '<svg class="sv-ring" width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" role="img" aria-label="' + esc(o.aria || (o.label || '') + ' ' + Math.round(v * 100) + '%') + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + (o.color2 || '#c7a6ff') + '"/><stop offset="1" stop-color="' + col + '"/></linearGradient></defs>' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="' + RULE + '" stroke-width="' + sw + '"/>' +
      '<circle class="sv-arc" cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + f(c * v, 2) + ' ' + f(c, 2) + '" transform="rotate(-90 ' + s / 2 + ' ' + s / 2 + ')" style="--len:' + f(c * v, 2) + '"/>' +
      (o.center != null ? '<text x="50%" y="' + (o.sub ? '43%' : '52%') + '" text-anchor="middle" dominant-baseline="middle" font-size="' + (o.fs || s * 0.24) + '" font-weight="800" fill="' + INK + '">' + esc(o.center) + '</text>' : '') +
      (o.sub ? '<text x="50%" y="' + (50 + (o.fs || s * 0.24) / s * 55) + '%" text-anchor="middle" font-size="' + Math.max(10, s * 0.095) + '" fill="' + SOFT + '">' + esc(o.sub) + '</text>' : '') + '</svg>';
  }

  /* radar: axes = [{label, v, g}] values 0..1; g = ghost polygon (e.g. mastery after a right answer); hi = highlighted axis index */
  function radar(axes, o) {
    o = o || {}; var W = 470, H = 400, cx = W / 2, cy = 205, R = 138, n = axes.length, id = 'rd' + (++uid);
    var P = function (i, v) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
    var poly = function (key) { return axes.map(function (a, i) { return P(i, Math.max(0.02, a[key])).map(function (x) { return f(x); }).join(','); }).join(' '); };
    var rings = [0.25, 0.5, 0.75, 1].map(function (l) { return '<polygon points="' + axes.map(function (a, i) { return P(i, l).map(function (x) { return f(x); }).join(','); }).join(' ') + '" fill="none" stroke="' + RULE + '" stroke-width="' + (l === 1 ? 1.4 : 1) + '"' + (l < 1 ? ' stroke-dasharray="3 4"' : '') + '/>'; }).join('');
    var spokes = axes.map(function (a, i) { var p = P(i, 1); return '<line x1="' + cx + '" y1="' + cy + '" x2="' + f(p[0]) + '" y2="' + f(p[1]) + '" stroke="' + RULE + '"/>'; }).join('');
    var labels = axes.map(function (a, i) { var p = P(i, 1.2), an = p[0] < cx - 8 ? 'end' : p[0] > cx + 8 ? 'start' : 'middle', on = i === o.hi;
      return '<text x="' + f(p[0]) + '" y="' + f(p[1]) + '" text-anchor="' + an + '" dominant-baseline="middle" font-size="12.5" font-weight="' + (on ? 800 : 600) + '" fill="' + (on ? '#9a5cff' : INK) + '">' + esc(a.label) + '</text><text x="' + f(p[0]) + '" y="' + f(p[1] + 14) + '" text-anchor="' + an + '" font-size="11" fill="' + SOFT + '">' + Math.round(a.v * 100) + '%</text>'; }).join('');
    var dots = axes.map(function (a, i) { var p = P(i, Math.max(0.02, a.v)), on = i === o.hi;
      return (on ? '<circle class="sv-pulse" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="9" fill="#9a5cff" opacity=".25"/>' : '') + '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + (on ? 5.5 : 4) + '" fill="' + SURF + '" stroke="#9a5cff" stroke-width="2.5"/>'; }).join('');
    return '<svg class="sv-radar" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Skill radar: ' + esc(axes.map(function (a) { return a.label + ' ' + Math.round(a.v * 100) + '%'; }).join(', ')) + '">' +
      '<defs>' + grad(id, '#9a5cff', 0.55, 0.12) + '</defs>' + rings + spokes +
      (o.ghost ? '<polygon points="' + poly('g') + '" fill="none" stroke="#34d3a0" stroke-width="2" stroke-dasharray="5 4"/>' : '') +
      '<polygon class="sv-poly" points="' + poly('v') + '" fill="url(#' + id + ')" stroke="#9a5cff" stroke-width="2.6" stroke-linejoin="round"/>' + dots + labels + '</svg>';
  }

  /* ROC curves for several models. models = [{n, roc:[[fpr,tpr]...], color, auc}], best = index with filled area */
  function roc(models, o) {
    o = o || {}; var W = 560, H = 400, L = 52, B = 46, T = 18, Rr = 18, pw = W - L - Rr, ph = H - T - B, id = 'rc' + (++uid);
    var X = function (v) { return L + v * pw; }, Y = function (v) { return T + (1 - v) * ph; };
    var grid = [0, 0.25, 0.5, 0.75, 1].map(function (t) { return '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + f(Y(t)) + '" y2="' + f(Y(t)) + '" stroke="' + RULE + '" stroke-dasharray="' + (t ? '3 5' : '0') + '"/><text x="' + (L - 10) + '" y="' + f(Y(t) + 4) + '" text-anchor="end" font-size="11" fill="' + SOFT + '">' + t.toFixed(2).replace(/0$/, '') + '</text><text x="' + f(X(t)) + '" y="' + (H - B + 20) + '" text-anchor="middle" font-size="11" fill="' + SOFT + '">' + t.toFixed(2).replace(/0$/, '') + '</text>'; }).join('');
    var paths = models.map(function (m, k) {
      var pts = m.roc.map(function (p) { return [X(p[0]), Y(p[1])]; }), d = smooth(pts), best = k === o.best;
      return (best ? '<path d="' + d + 'L' + f(X(1)) + ' ' + f(Y(0)) + 'L' + f(X(0)) + ' ' + f(Y(0)) + 'Z" fill="url(#' + id + ')"/>' : '') +
        '<path class="sv-line" pathLength="1" d="' + d + '" fill="none" stroke="' + m.color + '" stroke-width="' + (best ? 3.4 : 2.4) + '" stroke-linecap="round" style="animation-delay:' + k * 0.12 + 's"><title>' + esc(m.n) + ' · AUC ' + f(m.auc, 3) + '</title></path>'; }).join('');
    return '<svg class="sv-roc" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ROC curves. ' + esc(models.map(function (m) { return m.n + ' AUC ' + f(m.auc, 3); }).join('; ')) + '"><defs>' + grad(id, models[o.best || 0].color, 0.35, 0.02) + '</defs>' + grid +
      '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(1) + '" y2="' + Y(1) + '" stroke="' + SOFT + '" stroke-dasharray="6 5" opacity=".7"/>' +
      '<text x="' + f(X(0.62)) + '" y="' + f(Y(0.5) + 20) + '" font-size="11" fill="' + SOFT + '" transform="rotate(-' + f(Math.atan(ph / pw) * 180 / Math.PI, 0) + ' ' + f(X(0.62)) + ' ' + f(Y(0.5) + 20) + ')">coin flip</text>' +
      paths + '<text x="' + f(L + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11.5" fill="' + SOFT + '">False positive rate</text><text transform="translate(14 ' + f(T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="11.5" fill="' + SOFT + '">True positive rate</text></svg>';
  }

  /* forest plot of AUC with 95% intervals. rows = [{n, auc, ci:[lo,hi], color}] */
  function forest(rows, o) {
    o = o || {}; var lo = o.lo || 0.5, hi = o.hi || 0.92, W = 560, rh = 46, L = 160, Rr = 50, T = 14, H = T + rows.length * rh + 34, pw = W - L - Rr;
    var X = function (v) { return L + (v - lo) / (hi - lo) * pw; };
    var ticks = []; for (var t = lo; t <= hi + 1e-9; t += 0.1) ticks.push(t);
    var g = ticks.map(function (t) { return '<line x1="' + f(X(t)) + '" x2="' + f(X(t)) + '" y1="' + T + '" y2="' + (H - 30) + '" stroke="' + RULE + '" stroke-dasharray="' + (Math.abs(t - 0.5) < 1e-6 ? '0' : '3 5') + '"/><text x="' + f(X(t)) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="' + SOFT + '">' + t.toFixed(1) + '</text>'; }).join('');
    var rs = rows.map(function (r, i) { var y = T + i * rh + rh / 2;
      return '<g><text x="' + (L - 14) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12.5" font-weight="600" fill="' + INK + '">' + esc(r.n) + '</text>' +
        '<line x1="' + f(X(r.ci[0])) + '" x2="' + f(X(r.ci[1])) + '" y1="' + y + '" y2="' + y + '" stroke="' + r.color + '" stroke-width="7" stroke-linecap="round" opacity=".28"/>' +
        '<circle cx="' + f(X(r.auc)) + '" cy="' + y + '" r="8" fill="' + r.color + '" stroke="' + SURF + '" stroke-width="3"><title>' + esc(r.n) + ': AUC ' + f(r.auc, 3) + ', 95% interval ' + f(r.ci[0], 3) + ' to ' + f(r.ci[1], 3) + '</title></circle>' +
        '<text x="' + f(X(r.ci[1]) + 12) + '" y="' + (y + 4) + '" font-size="12" font-weight="800" fill="' + INK + '">' + f(r.auc, 3) + '</text></g>'; }).join('');
    return '<svg class="sv-forest" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="AUC with 95% confidence intervals. ' + esc(rows.map(function (r) { return r.n + ' ' + f(r.auc, 3); }).join('; ')) + '">' + g + rs + '</svg>';
  }

  /* reliability diagram. models = [{n, cal:[[predicted, observed, count]...], color}] */
  function reliab(models) {
    var S = 360, L = 44, B = 40, T = 14, Rr = 14, pw = S - L - Rr, ph = S - T - B;
    var X = function (v) { return L + v * pw; }, Y = function (v) { return T + (1 - v) * ph; }, mx = 1;
    models.forEach(function (m) { m.cal.forEach(function (c) { mx = Math.max(mx, c[2]); }); });
    var grid = [0, 0.5, 1].map(function (t) { return '<line x1="' + L + '" x2="' + (S - Rr) + '" y1="' + f(Y(t)) + '" y2="' + f(Y(t)) + '" stroke="' + RULE + '"/><text x="' + (L - 8) + '" y="' + f(Y(t) + 4) + '" text-anchor="end" font-size="11" fill="' + SOFT + '">' + t + '</text><text x="' + f(X(t)) + '" y="' + (S - B + 18) + '" text-anchor="middle" font-size="11" fill="' + SOFT + '">' + t + '</text>'; }).join('');
    var body = models.map(function (m) { var pts = m.cal.map(function (c) { return [X(c[0]), Y(c[1]), c[2]]; });
      return '<path d="' + smooth(pts) + '" fill="none" stroke="' + m.color + '" stroke-width="2.2" opacity=".85"/>' + pts.map(function (p) { return '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(3 + 5 * Math.sqrt(p[2] / mx)) + '" fill="' + m.color + '" fill-opacity=".55" stroke="' + SURF + '" stroke-width="1.5"/>'; }).join(''); }).join('');
    return '<svg class="sv-rel" viewBox="0 0 ' + S + ' ' + S + '" role="img" aria-label="Calibration: predicted chance against observed rate for ' + esc(models.map(function (m) { return m.n; }).join(', ')) + '. Points on the diagonal are well calibrated.">' + grid +
      '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(1) + '" y2="' + Y(1) + '" stroke="' + SOFT + '" stroke-dasharray="6 5"/>' + body +
      '<text x="' + f(L + pw / 2) + '" y="' + (S - 4) + '" text-anchor="middle" font-size="11.5" fill="' + SOFT + '">Predicted chance</text><text transform="translate(12 ' + f(T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="11.5" fill="' + SOFT + '">What really happened</text></svg>';
  }

  /* difficulty curve: p for easy/medium/hard with the target and the 55-85% zone. ps=[p,p,p], pick = index chosen */
  function curve(ps, target, pick) {
    var W = 150, H = 62, xs = [18, 75, 132], Y = function (v) { return 8 + (1 - v) * 44; }, id = 'cv' + (++uid);
    var d = smooth(ps.map(function (p, i) { return [xs[i], Y(p)]; }));
    return '<svg class="sv-curve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Chance of a right answer: easy ' + Math.round(ps[0] * 100) + '%, medium ' + Math.round(ps[1] * 100) + '%, hard ' + Math.round(ps[2] * 100) + '%">' +
      '<rect x="0" y="' + f(Y(0.85)) + '" width="' + W + '" height="' + f(Y(0.55) - Y(0.85)) + '" rx="4" fill="#34d3a0" opacity=".16"/>' +
      '<line x1="0" x2="' + W + '" y1="' + f(Y(target)) + '" y2="' + f(Y(target)) + '" stroke="#9a5cff" stroke-dasharray="4 3" opacity=".8"/>' +
      '<path d="' + d + '" fill="none" stroke="' + SOFT + '" stroke-width="2" opacity=".6"/>' +
      ps.map(function (p, i) { var on = i === pick; return '<circle cx="' + xs[i] + '" cy="' + f(Y(p)) + '" r="' + (on ? 6 : 4) + '" fill="' + (on ? '#9a5cff' : SURF) + '" stroke="#9a5cff" stroke-width="2"/><text x="' + xs[i] + '" y="' + (H - 2) + '" text-anchor="middle" font-size="10" font-weight="' + (on ? 800 : 500) + '" fill="' + (on ? '#9a5cff' : SOFT) + '">' + 'EMH'[i] + ' ' + Math.round(p * 100) + '</text>'; }).join('') + '</svg>';
  }

  /* architecture flow diagram. cols = [[{t, v, s, c}]...] columns left to right, links drawn between neighbouring columns */
  function flow(cols) {
    var W = 1100, cw = 190, nh = 58, vg = 12, gap = (W - cols.length * cw) / (cols.length - 1), id = 'fl' + (++uid), H = Math.max.apply(null, cols.map(function (c) { return c.length * nh + (c.length - 1) * vg; })) + 36;
    cols.forEach(function (col, ci) { var tot = col.length * nh + (col.length - 1) * vg, y0 = (H - tot) / 2, x = ci * (cw + gap); col.forEach(function (n, ni) { n._x = x; n._y = y0 + ni * (nh + vg); }); });
    var links = '', k = 0;
    for (var c = 0; c < cols.length - 1; c++) cols[c].forEach(function (a) { cols[c + 1].forEach(function (b) {
      var x1 = a._x + cw, y1 = a._y + nh / 2, x2 = b._x, y2 = b._y + nh / 2, mx = (x1 + x2) / 2;
      links += '<path class="sv-flow" d="M' + f(x1) + ' ' + f(y1) + 'C' + f(mx) + ' ' + f(y1) + ' ' + f(mx) + ' ' + f(y2) + ' ' + f(x2) + ' ' + f(y2) + '" fill="none" stroke="url(#' + id + ')" stroke-width="2" style="animation-delay:-' + (k++ % 7) * 0.4 + 's"/>'; }); });
    var nodes = cols.map(function (col) { return col.map(function (n) {
      return '<g><rect x="' + f(n._x) + '" y="' + f(n._y) + '" width="' + cw + '" height="' + nh + '" rx="16" fill="' + SURF + '" stroke="' + (n.c || RULE) + '" stroke-width="' + (n.c ? 2 : 1) + '"/>' +
        '<rect x="' + f(n._x) + '" y="' + f(n._y + 13) + '" width="5" height="' + (nh - 26) + '" rx="2.5" fill="' + (n.c || SOFT) + '"/>' +
        '<text x="' + f(n._x + 20) + '" y="' + f(n._y + 23) + '" font-size="13.5" font-weight="800" fill="' + INK + '">' + esc(n.t) + '</text>' +
        '<text x="' + f(n._x + 20) + '" y="' + f(n._y + 42) + '" font-size="12" fill="' + SOFT + '">' + esc(n.v) + '</text></g>'; }).join(''); }).join('');
    return '<svg class="sv-flow-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Architecture: ' + esc(cols.map(function (c) { return c.map(function (n) { return n.t; }).join(' and '); }).join(' leads to ')) + '"><defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#c7a6ff"/><stop offset="1" stop-color="#9a5cff"/></linearGradient></defs>' + links + nodes + '</svg>';
  }

  /* paired comparison bars: rows = [{label, a, b, aLabel, bLabel}] values 0..1 */
  function pairs(rows) {
    return '<div class="sv-pairs">' + rows.map(function (r) { var lift = r.a - r.b;
      return '<div class="sv-pair"><div class="sv-pair-h"><b>' + esc(r.label) + '</b><span class="' + (lift >= 0 ? 'up' : 'dn') + '">' + (lift >= 0 ? '+' : '') + Math.round(lift * 100) + ' pts</span></div>' +
        '<div class="sv-bar"><span>' + esc(r.aLabel) + '</span><i><u style="width:' + Math.round(r.a * 100) + '%;background:linear-gradient(90deg,#c7a6ff,#9a5cff)"></u></i><em>' + Math.round(r.a * 100) + '%</em></div>' +
        '<div class="sv-bar"><span>' + esc(r.bLabel) + '</span><i><u style="width:' + Math.round(r.b * 100) + '%;background:#b9b0d0"></u></i><em>' + Math.round(r.b * 100) + '%</em></div></div>'; }).join('') + '</div>';
  }

  /* The Lab styles every `#mlx svg text` from CSS, which beats SVG attributes; inline style wins, so move font-size, fill and font-weight into style. */
  function T(svg) {
    return svg.replace(/<text\b([^>]*)>/g, function (m, a) {
      var st = [];
      a = a.replace(/\sfont-size="([^"]+)"/, function (_, v) { st.push('font-size:' + v + 'px'); return ''; })
           .replace(/\sfill="([^"]+)"/, function (_, v) { st.push('fill:' + v); return ''; })
           .replace(/\sfont-weight="([^"]+)"/, function (_, v) { st.push('font-weight:' + v); return ''; });
      return '<text' + a + ' style="' + st.join(';') + '">';
    });
  }
  var wrap = function (fn) { return function () { return T(fn.apply(null, arguments)); }; };
  var api = { PAL: PAL, ring: wrap(ring), radar: wrap(radar), roc: wrap(roc), forest: wrap(forest), reliab: wrap(reliab), curve: wrap(curve), flow: wrap(flow), pairs: pairs, smooth: smooth, esc: esc };
  if (typeof module !== 'undefined') module.exports = api; else root.SFVIZ = api;
})(typeof window !== 'undefined' ? window : globalThis);

