/* StudyFox experimental DKT panel.
 * Runs models/dkt.onnx (LSTM trained in studyfox_dkt.ipynb on ASSISTments) in the browser with onnxruntime-web.
 * Hidden unless dkt.onnx, skill_map.json and a domain mapping exist. Never shows a made-up number. */
(function () {
  'use strict';
  var HK = 'sf.dkt.hist', MAXH = 200, CFG = 'models/dkt-config.json';
  var NAMES = { ALG: 'Algebra', ADV: 'Advanced Math', PSD: 'Problem-Solving & Data', GEO: 'Geometry & Trig', CS: 'Craft & Structure', IN: 'Information & Ideas', EI: 'Expression of Ideas', SEC: 'Standard English Conventions' };
  var map_names = {};

  function hk() { var w = window.__sfWho ? window.__sfWho() : { id: '' }; return HK + (w.id ? ':' + w.id : ''); }
  /*CLAUDE-CHANGE 37: the DKT history is no longer stored separately. It is read from the single answer log (SFLOG), only answers that also updated the model.
    Entries of the old private history that are older than the log are kept once as a frozen prefix (sf.dkt.pre:<id>).*/
  function modelRows() { return window.SFLOG ? window.SFLOG.rows().filter(function (r) { return r.m; }) : []; }
  function prefix() { try {
      var u = (window.__sfWho ? window.__sfWho().id : '') || 'guest', pk = 'sf.dkt.pre:' + u, v = localStorage.getItem(pk);
      if (v != null) return JSON.parse(v) || [];
      var old = legacyHist(), k = Math.max(0, old.length - modelRows().length), pre = old.slice(0, k);
      localStorage.setItem(pk, JSON.stringify(pre)); return pre;
    } catch (e) { return []; } }
  function loadHist() { try { return prefix().concat(modelRows().map(function (r) { return { d: r.d, c: r.c }; })).slice(-MAXH); } catch (e) { return []; } }
  function legacyHist() { try { var k = hk(), raw = localStorage.getItem(k);
    if (raw == null && k !== HK && !localStorage.getItem('sf.dkt.claimed')) { raw = localStorage.getItem(HK); if (raw) localStorage.setItem('sf.dkt.claimed', k); }
    var h = JSON.parse(raw || '[]'); return Array.isArray(h) ? h : []; } catch (e) { return []; } }
  prefix(); window.addEventListener('sf-log', function () { try { schedule(); } catch (e) {} });

  // Refresh the panel when the ML module learns from an answer (the history itself comes from SFLOG)
  function hook() {
    var inst = window.SFML_INST;
    if (!inst || inst.__dktHooked) return !!inst;
    var orig = inst.update;
    inst.update = function (a) {
      try { if (a && a.domain) schedule(); } catch (e) {}
      return orig.apply(this, arguments);
    };
    inst.__dktHooked = true; return true;
  }

  var session = null, skills = null, map = null, S = 0, panel = null, btn = null, timer = null, ort = null;

  function getJSON(u) { if (window.SF_EMBED && window.SF_EMBED.json[u]) return Promise.resolve(window.SF_EMBED.json[u]); return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
  function loadScript(src) {
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
  }

  // Pure function: history -> {domain: probability}. Exposed for testing.
  function predict(hist, run) {
    var seq = [];
    hist.forEach(function (x) { var sid = map[x.d]; if (sid == null) return; var i = skills.indexOf(sid); if (i >= 0) seq.push(i * 2 + x.c + 1); });
    seq = seq.slice(-MAXH);
    if (!seq.length) return Promise.resolve(null);
    return run(seq).then(function (out) {          // out: Float32Array [T*S]
      var last = (seq.length - 1) * S, res = {};
      Object.keys(map).forEach(function (d) { var i = skills.indexOf(map[d]); if (map[d] != null && i >= 0) res[d] = out[last + i]; });
      return { n: seq.length, p: res };
    });
  }
  function runOrt(seq) {
    var t = new ort.Tensor('int64', BigInt64Array.from(seq.map(function (v) { return BigInt(v); })), [1, seq.length]);
    return session.run({ history: t }).then(function (o) { return o.p_correct.data; });
  }

  /* CLAUDE-CHANGE 23: the Lab's live DL tab uses this same model */
  window.SF_DKT = { run: function (h) { /* one model run returns the prediction after every answer */
      if (!session || !skills) return Promise.reject(new Error('not ready'));
      var seq = []; h.forEach(function (x) { var i = skills.indexOf(map[x.d]); if (i >= 0) seq.push(i * 2 + x.c + 1); });
      if (!seq.length) return Promise.resolve([]);
      return runOrt(seq).then(function (out) { return seq.map(function (_, t) { var p = {}; Object.keys(map).forEach(function (d) { var i = skills.indexOf(map[d]); if (i >= 0) p[d] = out[t * S + i]; }); return { p: p }; }); }); }, mine: function () { return loadHist(); } };

  /* ===== CLAUDE-CHANGE 8: ML/DL Lab (personal per student) ===== */
  var DOMS = ['ALG', 'ADV', 'PSD', 'GEO', 'CS', 'IN', 'EI', 'SEC'];
  var SHORT = { ALG: 'Algebra', ADV: 'Adv. Math', PSD: 'Data', GEO: 'Geometry', CS: 'Craft', IN: 'Ideas', EI: 'Expression', SEC: 'Conventions' };
  var sel = 'ALG', simN = 7, lastG = null, opened = false;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CX = 180, CY = 180, RR = 124;

  function who() { return window.__sfWho ? window.__sfWho() : { id: '', name: 'Student', email: '', pic: '' }; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function q(s) { return panel.querySelector(s); }
  function pct(x) { return Math.round(x * 100); }
  function ang(i) { return -Math.PI / 2 + i * Math.PI / 4; }
  function pt(i, f) { return [CX + Math.cos(ang(i)) * RR * f, CY + Math.sin(ang(i)) * RR * f]; }
  function tween(ms, fn, done) {
    if (reduce || !ms) { fn(1); if (done) done(); return; }
    var t0 = performance.now();
    (function f(t) { var k = Math.min(1, (t - t0) / ms); fn(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(f); else if (done) done(); })(t0);
  }
  /*CLAUDE-CHANGE 36: uses the shared SFML.bktStep with this domain's own fitted parameters (the same ones that give the mastery numbers)*/
  function bkt(pL, ok, d) { var i = window.SFML_INST; return SFML.bktStep(pL, ok, i && d ? i.bktParams(d) : SFML.BKT0); }
  function pastCurve(d, now) {
    var pL = .3, out = [pL];
    loadHist().forEach(function (x) { if (x.d === d) { pL = bkt(pL, x.c, d); out.push(pL); } });
    out = out.slice(-28); out[out.length - 1] = now; return out;
  }
  function gather(r) {
    var inst = window.SFML_INST, ms = inst ? inst.mastery() : [], p = r ? r.p : {}, out = {}, tot = 0;
    DOMS.forEach(function (d) {
      var m = ms.filter(function (x) { return x.domain === d; })[0] || { mastery: .3, seen: 0, accuracy: null }, pr = null, src = null;
      if (p[d] != null) { pr = p[d]; src = 'DKT'; } else if (m.seen >= 5 && inst) { pr = inst.predict(d, 'medium', 60); src = 'LR'; }
      tot += m.seen;
      out[d] = { m: m.mastery, seen: m.seen, acc: m.accuracy, p: pr, src: src, diff: inst ? inst.nextDifficulty(d) : 'medium', lvl: inst ? inst.tutorPolicy(d).level : 'unknown' };
    });
    out._tot = tot; return out;
  }
  function overall(g) { var s = 0; DOMS.forEach(function (d) { s += g[d].m; }); return s / DOMS.length; }

  function launcher(v) {
    if (!btn) return;
    var c = 2 * Math.PI * 9;
    btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + (c * v).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 12 12)"/></svg><span>ML/DL Lab</span>';
  }
  function updateLauncher() { var i = window.SFML_INST; if (!i) return; var s = 0; i.mastery().forEach(function (x) { s += x.mastery; }); launcher(s / DOMS.length); }

  var CSS = '.sfl-btn{position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:8px;padding:7px 14px 7px 9px;border:0;border-radius:999px;color:#fff;font:700 13px var(--font-body,Inter,system-ui);cursor:pointer;background:linear-gradient(120deg,#7a2ff0,#9a5cff 62%,#67adff);box-shadow:0 6px 22px rgba(122,47,240,.45);transition:transform .2s}' +
    '.sfl-btn:hover{transform:translateY(-2px)}.sfl-btn:focus-visible,.sfl button:focus-visible,.sfl-node:focus-visible{outline:3px solid #9a5cff;outline-offset:2px}' +
    '.sfl-wrap{position:fixed;inset:0;z-index:10000;display:none;overflow:auto;background:rgba(10,5,22,.78);backdrop-filter:blur(8px);padding:16px;overscroll-behavior:contain}' +
    '.sfl{max-width:1040px;margin:0 auto;color:var(--ink,#1d1033);font:14px/1.45 var(--font-body,Inter,system-ui)}.sfl h2,.sfl h3,.sfl p{margin:0}' +
    '.sfl-head{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:20px;background:linear-gradient(120deg,rgba(154,92,255,.22),rgba(122,47,240,.28)),var(--surface,#fff);border:1px solid var(--rule,#ddd)}' +
    '.sfl-av{width:48px;height:48px;border-radius:50%;flex:none;display:grid;place-items:center;font:800 20px var(--font-display,inherit);color:#fff;background:linear-gradient(135deg,#7a2ff0,#9a5cff 62%,#67adff);overflow:hidden}.sfl-av img{width:100%;height:100%;object-fit:cover}' +
    '.sfl-who{flex:1;min-width:0}.sfl-who h2{font:800 20px var(--font-display,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sfl-who p{opacity:.75;font-size:13px}' +
    '.sfl-badge{padding:5px 11px;border-radius:99px;font-weight:700;font-size:12px;background:rgba(122,47,240,.2);border:1px solid rgba(122,47,240,.5)}' +
    '.sfl-x{width:40px;height:40px;border-radius:50%;border:1px solid var(--rule,#ccc);background:var(--surface,#fff);color:inherit;font-size:20px;cursor:pointer}' +
    '.sfl-grid{display:grid;grid-template-columns:1fr;gap:14px;margin-top:14px}@media(min-width:860px){.sfl-grid{grid-template-columns:1.05fr .95fr}.sfl-sim{grid-column:1/-1}}' +
    '.sfl-card{padding:16px;border-radius:20px;background:var(--surface,#fff);border:1px solid var(--rule,#ddd)}.sfl-card h3{font:700 15px var(--font-display,inherit);margin-bottom:8px}' +
    '.sfl-radar{width:100%;max-width:440px;display:block;margin:0 auto;overflow:visible}.sfl-ring{fill:none;stroke:var(--rule,#999);stroke-opacity:.55}.sfl-spoke{stroke:var(--rule,#999);stroke-opacity:.4}' +
    '.sfl-shape{fill:url(#sflf);stroke:#9a5cff;stroke-width:2;stroke-linejoin:round}.sfl-lab{font:600 11px var(--font-body,Inter,system-ui);fill:currentColor;opacity:.8}.sfl-node{cursor:pointer;outline:none}' +
    '.sfl-node .d{stroke:#fff;stroke-width:2}.sfl-node.on .h{animation:sflp 1.8s ease-in-out infinite}@keyframes sflp{50%{r:20;opacity:.15}}.sfl-pc{font:700 10px var(--font-body,Inter,system-ui);fill:#fff;pointer-events:none}' +
    '.sfl-key{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;font-size:12px;opacity:.85;margin-top:6px}.sfl-key i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}' +
    '.sfl-dtl{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.sfl-gauge{position:relative;width:118px;height:118px;flex:none}.sfl-gauge b{position:absolute;inset:0;display:grid;place-items:center;font:800 26px var(--font-display,inherit)}.sfl-gauge small{position:absolute;left:0;right:0;bottom:22px;text-align:center;font-size:10px;opacity:.65}' +
    '.sfl-dl{flex:1;min-width:150px;display:grid;grid-template-columns:auto auto;gap:5px 12px;font-size:13px}.sfl-dl dt{opacity:.65}.sfl-dl dd{margin:0;font-weight:700;text-align:right}' +
    '.sfl-chip{display:inline-block;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:700;color:#fff;margin-left:6px;vertical-align:2px}' +
    '.sfl-note{font-size:12px;opacity:.7;margin-top:10px}.sfl-chart{width:100%;height:auto;display:block}.sfl-chart path{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}' +
    '.sfl-sl{display:flex;align-items:center;gap:12px;margin:10px 0}.sfl-sl input{flex:1;accent-color:#9a5cff;height:28px}.sfl-big{font:800 28px var(--font-display,inherit);color:#9a5cff}' +
    '.sfl-coach p+p{margin-top:8px}.sfl-foot{font-size:12px;opacity:.65;margin:14px 4px 4px;text-align:center}@media(prefers-reduced-motion:reduce){.sfl-node.on .h,.sfl-btn{animation:none;transition:none}}';

  function build() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var rings = [.25, .5, .75, 1].map(function (f) { return '<polygon class="sfl-ring" points="' + DOMS.map(function (_, i) { return pt(i, f).join(','); }).join(' ') + '"/>'; }).join('');
    var spokes = DOMS.map(function (_, i) { var p = pt(i, 1); return '<line class="sfl-spoke" x1="' + CX + '" y1="' + CY + '" x2="' + p[0] + '" y2="' + p[1] + '"/>'; }).join('');
    var nodes = DOMS.map(function (d, i) {
      var l = pt(i, 1.2), a = Math.cos(ang(i));
      return '<g class="sfl-node" data-d="' + d + '" tabindex="0" role="button"><circle class="h" r="14" opacity=".28"/><circle class="d" r="11"/><text class="sfl-pc" text-anchor="middle" dy="3.5"></text>' +
        '<text class="sfl-lab" x="' + (l[0] - CX) + '" y="' + (l[1] - CY + 4) + '" text-anchor="' + (a > .3 ? 'start' : a < -.3 ? 'end' : 'middle') + '">' + SHORT[d] + '</text></g>';
    }).join('');
    panel.className = 'sfl-wrap'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'ML/DL learning lab');
    panel.innerHTML = '<div class="sfl"><div class="sfl-head"><div class="sfl-av"></div><div class="sfl-who"><h2></h2><p></p></div><span class="sfl-badge"></span><button class="sfl-x" aria-label="Close">×</button></div>' +
      '<div class="sfl-grid"><div class="sfl-card"><h3>Your knowledge map</h3><svg class="sfl-radar" viewBox="-30 -10 420 380" role="img" aria-label="Mastery per SAT domain"><defs><linearGradient id="sflf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a5cff" stop-opacity=".55"/><stop offset="1" stop-color="#67adff" stop-opacity=".35"/></linearGradient></defs>' +
      rings + spokes + '<polygon class="sfl-shape"/><g class="sfl-nodes">' + nodes + '</g></svg><div class="sfl-key"><span><i style="background:#2f7fe0"></i>Deep learning (LSTM)</span><span><i style="background:#8b5cf6"></i>BKT + regression</span><span><i style="background:#8a8a99"></i>Not enough answers</span></div></div>' +
      '<div><div class="sfl-card sfl-detail"></div><div class="sfl-card sfl-coach" style="margin-top:14px"></div></div><div class="sfl-card sfl-sim"></div></div>' +
      '<div class="sfl-card sfl-eval" style="margin-top:14px"></div>' +
      '<p class="sfl-foot">Models run only in your browser and are saved separately for each student account. The LSTM is trained on school math (ASSISTments), not SAT data, so treat it as an estimate.</p></div>';
    panel.addEventListener('click', function (e) { if (e.target === panel || e.target.closest('.sfl-x')) close(); var n = e.target.closest('.sfl-node'); if (n) pick(n.getAttribute('data-d')); });
    panel.addEventListener('keydown', function (e) { var n = e.target.closest && e.target.closest('.sfl-node'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(n.getAttribute('data-d')); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && opened) close(); });
  }
  function ui() {
    btn = document.createElement('button'); btn.className = 'sfl-btn'; btn.title = 'Your personal ML/DL analysis';
    panel = document.createElement('div'); panel.style.display = 'none';
    btn.onclick = function () { opened ? close() : open(); };
    document.body.appendChild(btn); document.body.appendChild(panel); build(); launcher(.3); updateLauncher();
  }
  function open() { opened = true; panel.style.display = 'block'; document.documentElement.style.overflow = 'hidden'; render(true); q('.sfl-x').focus(); }
  function close() { opened = false; panel.style.display = 'none'; document.documentElement.style.overflow = ''; btn.focus(); }
  function pick(d) { sel = d; if (lastG) { fillRadar(lastG, false); fillDetail(lastG, true); fillSim(lastG, true); } }

  /*AUDIT 6: live accuracy of the models, measured on each real answer BEFORE the model learned from it*/
  function evalHTML(inst) {
    var ev = inst && inst.evaluation ? inst.evaluation() : {}, C = { lr: '#8b5cf6', bkt: '#2f7fe0' }, N = { lr: 'Logistic regression', bkt: 'Bayesian Knowledge Tracing' };
    var keys = ['lr', 'bkt'].filter(function (k) { return ev[k] && ev[k].n; });
    if (!keys.length) return '<h3>How good are the predictions?</h3><p class="sfl-note">Answer a few questions and charts of your model accuracy will appear here.</p>';
    /* 1. log loss bars against a coin flip (0.693) */
    var bars = keys.map(function (k, i) { var v = ev[k].logLoss, w = Math.min(100, v / 0.9 * 100), good = v < 0.693;
      return '<text x="0" y="' + (14 + i * 34) + '" font-size="11" fill="currentColor">' + N[k] + ' — ' + v.toFixed(3) + ' (Brier ' + ev[k].brier.toFixed(3) + ', ' + ev[k].n + ' predictions)</text>' +
        '<rect x="0" y="' + (20 + i * 34) + '" width="300" height="9" rx="4" fill="rgba(128,128,128,.2)"/><rect x="0" y="' + (20 + i * 34) + '" width="' + (w * 3).toFixed(0) + '" height="9" rx="4" fill="' + (good ? C[k] : '#fb7185') + '"/>'; }).join('');
    var cx = 300 * 0.693 / 0.9, H = 20 + keys.length * 34;
    var bar = '<svg viewBox="0 0 300 ' + H + '" width="100%" role="img" aria-label="Log loss per model">' + bars + '<line x1="' + cx.toFixed(0) + '" x2="' + cx.toFixed(0) + '" y1="10" y2="' + (H - 4) + '" stroke="#fbbf24" stroke-dasharray="3 3"/><text x="' + (cx - 3).toFixed(0) + '" y="' + (H + 8) + '" font-size="9" text-anchor="end" fill="#fbbf24">coin flip 0.693</text></svg>';
    /* 2. calibration: predicted chance vs what really happened */
    var S = 200, g = '<rect x="0" y="0" width="' + S + '" height="' + S + '" fill="none" stroke="rgba(128,128,128,.35)"/><line x1="0" y1="' + S + '" x2="' + S + '" y2="0" stroke="rgba(128,128,128,.6)" stroke-dasharray="4 4"/>';
    keys.forEach(function (k) { var pts = ev[k].calibration; if (!pts.length) return;
      g += '<polyline fill="none" stroke="' + C[k] + '" stroke-width="2" points="' + pts.map(function (b) { return (b.predicted * S).toFixed(1) + ',' + ((1 - b.observed) * S).toFixed(1); }).join(' ') + '"/>' +
        pts.map(function (b) { return '<circle cx="' + (b.predicted * S).toFixed(1) + '" cy="' + ((1 - b.observed) * S).toFixed(1) + '" r="' + Math.min(7, 2 + Math.sqrt(b.n)).toFixed(1) + '" fill="' + C[k] + '" fill-opacity=".75"/>'; }).join(''); });
    var cal = '<svg viewBox="-28 -8 244 236" width="100%" style="max-width:260px" role="img" aria-label="Calibration chart">' + g +
      '<text x="' + S / 2 + '" y="222" font-size="10" text-anchor="middle" fill="currentColor">predicted chance of a correct answer</text><text transform="translate(-16 ' + S / 2 + ') rotate(-90)" font-size="10" text-anchor="middle" fill="currentColor">what really happened</text></svg>';
    /* 3. fitted BKT parameters per domain */
    var pr = inst && inst.params ? inst.params() : {}, dk = Object.keys(pr), prm = '';
    if (dk.length) prm = '<h4 style="margin:14px 0 6px;font-size:13px">BKT parameters fitted from your answers</h4>' + dk.map(function (d) { var f = pr[d];
      return '<div style="display:grid;grid-template-columns:42px 1fr;gap:8px;align-items:center;font-size:11px;margin:3px 0"><b>' + esc(d) + '</b><span>' + [['learn', f.learn, '#34d399'], ['slip', f.slip, '#fb7185'], ['guess', f.guess, '#fbbf24']].map(function (a) {
        return '<span style="display:inline-block;margin-right:8px">' + a[0] + ' ' + a[1] + '<i style="display:block;height:5px;width:' + Math.round(a[1] / 0.35 * 60) + 'px;background:' + a[2] + ';border-radius:3px"></i></span>'; }).join('') + '</span></div>'; }).join('');
    return '<h3>How good are the predictions?</h3>' + bar +
      '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-top:10px">' + cal + '<p class="sfl-note" style="flex:1;min-width:180px;margin:0">Dots on the dashed diagonal mean the model is honest: when it says 70%, you really get about 70% right. Each prediction is checked against your real next answer <i>before</i> the model learns from it. Lower log loss is better; the yellow line is a coin flip.</p></div>' + prm;
  }
  window.sfEvalHTML = evalHTML;
  function fillEval(inst) { var el = q('.sfl-eval'); if (el) el.innerHTML = evalHTML(inst); }
  function fillHead(g) {
    var w = who(), av = q('.sfl-av'), o = overall(g), tot = g._tot, inst = window.SFML_INST;
    av.innerHTML = w.pic ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(w.pic) + '">' : esc((w.name || 'S').charAt(0).toUpperCase());
    var im = av.querySelector('img'); if (im) im.onerror = function () { av.textContent = (w.name || 'S').charAt(0).toUpperCase(); };
    q('.sfl-who h2').textContent = w.name;
    q('.sfl-who p').textContent = tot ? 'Personal model built from ' + tot + ' answers · overall mastery ' + pct(o) + '%' : 'Your personal model starts empty and learns from every answer.';
    var mp = inst && inst.module2Paths ? inst.module2Paths() : null, sl = function (v) { return v === 'harder' ? 'harder module' : v === 'easier' ? 'building foundations' : 'not enough practice'; };
    q('.sfl-badge').textContent = tot < 5 ? 'Warming up' : (mp ? 'Math: ' + sl(mp.math) + ' · Reading & Writing: ' + sl(mp.rw) : (inst && inst.module2Path() === 'harder' ? 'On track for the harder module' : 'Building foundations'));
    fillEval(inst);
    launcher(o);
  }
  function fillRadar(g, animate) {
    var shape = q('.sfl-shape'), nodes = panel.querySelectorAll('.sfl-node');
    function paint(t) {
      var pts = [];
      DOMS.forEach(function (d, i) {
        var f = Math.max(.1, g[d].m) * t, p = pt(i, f); pts.push(p.join(','));
        var n = nodes[i]; n.setAttribute('transform', 'translate(' + p[0] + ' ' + p[1] + ')');
        n.querySelector('.h').setAttribute('r', 10 + 8 * g[d].m * t);
      });
      shape.setAttribute('points', pts.join(' '));
    }
    DOMS.forEach(function (d, i) {
      var n = nodes[i], c = g[d].src === 'DKT' ? '#2f7fe0' : g[d].src === 'LR' ? '#8b5cf6' : '#8a8a99';
      n.querySelector('.d').setAttribute('fill', c); n.querySelector('.h').setAttribute('fill', c);
      n.querySelector('.sfl-pc').textContent = g[d].seen ? pct(g[d].m) : '';
      n.setAttribute('aria-label', NAMES[d] + ', mastery ' + pct(g[d].m) + ' percent'); n.classList.toggle('on', d === sel);
    });
    if (animate) tween(1300, paint); else paint(1);
  }
  function gauge(p) {
    var c = 2 * Math.PI * 48;
    return '<svg viewBox="0 0 118 118" width="118" height="118"><circle cx="59" cy="59" r="48" fill="none" stroke="var(--rule,#ccc)" stroke-width="10" opacity=".6"/><circle class="sfl-arc" cx="59" cy="59" r="48" fill="none" stroke="' + (p == null ? 'transparent' : '#9a5cff') + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 ' + c.toFixed(1) + '" transform="rotate(-90 59 59)"/></svg>';
  }
  function fillDetail(g, animate) {
    var x = g[sel], c = 2 * Math.PI * 48, box = q('.sfl-detail');
    var chip = x.src ? '<span class="sfl-chip" style="background:' + (x.src === 'DKT' ? '#2f7fe0' : '#8b5cf6') + '">' + (x.src === 'DKT' ? 'LSTM' : 'LR') + '</span>' : '';
    var note = x.src === 'DKT' ? 'Deep Knowledge Tracing reads your whole answer sequence. Proxy skill: ' + (map_names[sel] || 'n/a') + '.' :
      x.src === 'LR' ? 'Estimated by logistic regression on top of Bayesian Knowledge Tracing mastery (Reading & Writing has no LSTM yet).' :
      'Answer ' + Math.max(1, 5 - x.seen) + ' more ' + SHORT[sel] + ' question' + (5 - x.seen === 1 ? '' : 's') + ' to unlock a prediction.';
    box.innerHTML = '<h3>' + esc(NAMES[sel]) + chip + '</h3><div class="sfl-dtl"><div class="sfl-gauge">' + gauge(x.p) + '<b>–</b><small>next correct</small></div><dl class="sfl-dl">' +
      '<dt>Mastery</dt><dd>' + pct(x.m) + '%</dd><dt>Accuracy</dt><dd>' + (x.acc == null ? '–' : pct(x.acc) + '%') + '</dd><dt>Answers</dt><dd>' + x.seen + '</dd><dt>Best next level</dt><dd>' + x.diff + '</dd><dt>Tutor mode</dt><dd>' + x.lvl + '</dd></dl></div><p class="sfl-note">' + esc(note) + '</p>';
    var arc = box.querySelector('.sfl-arc'), b = box.querySelector('.sfl-gauge b');
    if (x.p != null) tween(animate ? 900 : 1, function (t) { arc.setAttribute('stroke-dasharray', (c * x.p * t).toFixed(1) + ' ' + c.toFixed(1)); b.textContent = pct(x.p * t) + '%'; });
  }
  function fillSim(g, animate) {
    var x = g[sel], box = q('.sfl-sim');
    box.innerHTML = '<h3>What if… ' + esc(NAMES[sel]) + '</h3><p>If you get <b class="sfl-n">' + simN + '</b> of your next 10 answers right, mastery moves from <b>' + pct(x.m) + '%</b> to <span class="sfl-big">–</span></p>' +
      '<div class="sfl-sl"><span>0</span><input type="range" min="0" max="10" value="' + simN + '" aria-label="Correct answers out of the next 10"><span>10</span></div><svg class="sfl-chart" viewBox="0 0 640 170" role="img" aria-label="Mastery history and projection"></svg>';
    var inp = box.querySelector('input');
    function chart(drawIn) {
      var past = pastCurve(sel, x.m), fut = [x.m], pL = x.m, i;
      for (i = 0; i < 10; i++) { pL = bkt(pL, Math.floor((i + 1) * simN / 10) > Math.floor(i * simN / 10), sel); fut.push(pL); } /* correct answers spread evenly, so order does not skew the result */
      var tot = past.length + 10, X = function (k) { return 12 + k * (616 / (tot - 1)); }, Y = function (v) { return 150 - v * 135; };
      var pp = past.map(function (v, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
      var fp = fut.map(function (v, k) { return (k ? 'L' : 'M') + X(past.length - 1 + k).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
      var gl = [.25, .5, .75].map(function (f) { return '<line x1="12" x2="628" y1="' + Y(f) + '" y2="' + Y(f) + '" stroke="var(--rule,#999)" stroke-opacity=".4" stroke-dasharray="3 5"/>'; }).join('');
      box.querySelector('.sfl-chart').innerHTML = gl + '<path d="' + pp + '" pathLength="1" stroke="#9a5cff"/><path class="sfl-f" d="' + fp + '" pathLength="1" stroke="#67adff" stroke-dasharray="0.03 0.025"/><circle cx="' + X(past.length - 1) + '" cy="' + Y(x.m) + '" r="6" fill="#9a5cff" stroke="#fff" stroke-width="2"/><circle cx="' + X(tot - 1) + '" cy="' + Y(pL) + '" r="6" fill="#67adff" stroke="#fff" stroke-width="2"/>' +
        '<text x="12" y="166" class="sfl-lab">your past answers</text><text x="628" y="166" class="sfl-lab" text-anchor="end">next 10 answers (projection)</text>';
      var ps = box.querySelectorAll('.sfl-chart path');
      if (drawIn) { tween(1100, function (t) { ps[0].style.strokeDasharray = '1'; ps[0].style.strokeDashoffset = 1 - t; ps[1].style.opacity = t; }); }
      var big = box.querySelector('.sfl-big'); big.textContent = pct(pL) + '%'; big.style.color = pL >= x.m ? '#22c55e' : '#ef4444';
    }
    inp.oninput = function () { simN = +inp.value; box.querySelector('.sfl-n').textContent = simN; chart(false); };
    chart(animate);
  }
  function fillCoach(g) {
    var inst = window.SFML_INST, box = q('.sfl-coach');
    if (!inst || g._tot < 5) { box.innerHTML = '<h3>Next best move</h3><p>Answer at least 5 questions in any topic. Then the models can find your weakest area and pick the right difficulty.</p>'; return; }
    var w = inst.weakTopics(1)[0], d = inst.nextDifficulty(w.domain), pp = inst.predict(w.domain, d, 60), sn = g[w.domain].seen;
    if (sn < 5) { box.innerHTML = '<h3>Next best move</h3><p>Explore <b>' + esc(NAMES[w.domain]) + '</b>. You have only ' + sn + ' answer' + (sn === 1 ? '' : 's') + ' there, so the models cannot judge it yet.</p><p>Try a short set of <b>medium</b> questions to teach the model how you think.</p>'; return; }
    box.innerHTML = '<h3>Next best move</h3><p>Practice <b>' + esc(NAMES[w.domain]) + '</b> (mastery ' + pct(w.mastery) + '%) with <b>' + d + '</b> questions.</p><p>The model expects about <b>' + pct(pp) + '%</b> success there. Around 70% is the sweet spot: hard enough to grow, easy enough to stay motivated.</p>';
  }
  function render(first) {
    if (!panel) return;
    var keep = panel.scrollTop;
    Promise.resolve().then(function () { return predict(loadHist(), runOrt); }).catch(function () { return null; }).then(function (r) {
      var g = lastG = gather(r);
      if (g[sel] && !g[sel].seen) { var best = DOMS.filter(function (d) { return g[d].seen; }).sort(function (a, b) { return g[b].seen - g[a].seen; })[0]; if (first && best) sel = best; }
      fillHead(g); fillRadar(g, first); fillDetail(g, first); fillSim(g, first); fillCoach(g); panel.scrollTop = keep;
    });
  }
  function schedule() { updateLauncher(); if (!panel || !opened) return; clearTimeout(timer); timer = setTimeout(function () { render(false); }, 400); }

  /* ===== CLAUDE-CHANGE 10: animation layer (stars, sweep, pop-in, delta chips, confetti) ===== */
  var prevM = null, cv = null, raf = 0;
  var FXCSS = '.sfl-wrap::before{content:"";position:fixed;inset:-15%;pointer-events:none;background:radial-gradient(38% 38% at 18% 22%,rgba(154,92,255,.22),transparent),radial-gradient(42% 42% at 82% 72%,rgba(122,47,240,.28),transparent),radial-gradient(30% 30% at 60% 10%,rgba(103,173,255,.18),transparent);animation:sfldrift 16s ease-in-out infinite alternate}' +
    '@keyframes sfldrift{to{transform:translate3d(4%,-3%,0) scale(1.12)}}.sfl{position:relative}' +
    '.sfl-head{position:relative;overflow:hidden;background:var(--surface,#fff)}.sfl-head>*{position:relative;z-index:1}' +
    '.sfl-head::before{content:"";position:absolute;inset:0;z-index:0;background:linear-gradient(115deg,rgba(154,92,255,.34),rgba(122,47,240,.4),rgba(103,173,255,.28),rgba(154,92,255,.34)) 0 50%/300% 100%;animation:sflaur 10s linear infinite alternate}@keyframes sflaur{to{background-position:100% 50%}}' +
    '.sfl-in{animation:sflin .85s cubic-bezier(.2,.9,.25,1.15) both}@keyframes sflin{from{opacity:0;transform:translateY(34px) scale(.95);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}' +
    '.sfl-rwrap{position:relative}.sfl-cv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.sfl-radar{position:relative}' +
    '.sfl-sweep{position:absolute;left:50%;top:50%;width:60%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);opacity:0;pointer-events:none;background:conic-gradient(from 0deg,transparent 0 70%,rgba(154,92,255,.55) 98%,rgba(255,255,255,.9) 100%)}' +
    '.sfl-sweep.go{animation:sflsweep 2s .35s cubic-bezier(.4,.1,.3,1) both}@keyframes sflsweep{0%{opacity:.95;transform:translate(-50%,-50%) rotate(0)}85%{opacity:.7}100%{opacity:0;transform:translate(-50%,-50%) rotate(560deg)}}' +
    '.sfl-node .o{display:none;fill:none;stroke:#9a5cff;stroke-width:2;stroke-dasharray:3 5}.sfl-node.on .o{display:block;transform-box:fill-box;transform-origin:center;animation:sflspin 7s linear infinite}@keyframes sflspin{to{transform:rotate(360deg)}}' +
    '.sfl-node .h{transition:r .3s}.sfl-node:hover .d{stroke:#9a5cff}.sfl-shape{filter:drop-shadow(0 0 10px rgba(154,92,255,.55))}' +
    '.sfl-arc{filter:drop-shadow(0 0 6px rgba(154,92,255,.75))}.sfl-swap>*{animation:sflsw2 .55s cubic-bezier(.2,.9,.25,1.1) both}.sfl-swap>*:nth-child(2){animation-delay:.08s}.sfl-swap>*:nth-child(3){animation-delay:.16s}@keyframes sflsw2{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}' +
    '.sfl-f{animation:sflmarch 1.4s linear infinite}@keyframes sflmarch{to{stroke-dashoffset:-.055}}.sfl-chart circle:last-of-type{transform-box:fill-box;transform-origin:center;animation:sflpulse 1.7s ease-in-out infinite}@keyframes sflpulse{50%{transform:scale(1.7);opacity:.55}}' +
    '.sfl-btn{animation:sflbreath 3.2s ease-in-out infinite}@keyframes sflbreath{50%{box-shadow:0 6px 36px rgba(154,92,255,.75)}}' +
    '.sfl-dc{position:absolute;z-index:3;transform:translate(-50%,-50%);padding:2px 9px;border-radius:99px;font:800 13px var(--font-body,Inter,system-ui);color:#fff;pointer-events:none;animation:sflrise 2s ease-out forwards}@keyframes sflrise{0%{opacity:0;transform:translate(-50%,-30%) scale(.6)}15%{opacity:1;transform:translate(-50%,-90%) scale(1.15)}100%{opacity:0;transform:translate(-50%,-280%) scale(1)}}' +
    '.sfl-p{position:absolute;z-index:3;width:7px;height:7px;border-radius:2px;pointer-events:none;animation:sflpart 1.5s cubic-bezier(.1,.7,.3,1) both}@keyframes sflpart{from{opacity:1;transform:translate(0,0) rotate(0)}to{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 46px)) rotate(560deg) scale(.4)}}' +
    '.sfl-toast{position:absolute;z-index:4;left:50%;top:6px;transform:translateX(-50%);padding:7px 16px;border-radius:99px;font-weight:800;color:#fff;white-space:nowrap;background:linear-gradient(120deg,#7a2ff0,#9a5cff 62%,#67adff);box-shadow:0 8px 26px rgba(122,47,240,.5);animation:sfltoast 3.4s cubic-bezier(.2,.9,.25,1.2) forwards}@keyframes sfltoast{0%{opacity:0;transform:translate(-50%,-30px) scale(.7)}12%,82%{opacity:1;transform:translate(-50%,0) scale(1)}100%{opacity:0;transform:translate(-50%,-18px)}}' +
    '@media(prefers-reduced-motion:reduce){.sfl *,.sfl-btn,.sfl-wrap::before{animation:none!important}}';

  function backOut(k) { var c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  function npos(i, m) { var p = pt(i, Math.max(.1, m)); return [(p[0] + 30) / 420 * 100, (p[1] + 10) / 380 * 100]; }
  function burst(wrap, lx, ty, n, big) {
    if (reduce) return;
    var cols = ['#9a5cff', '#8b5cf6', '#2f7fe0', '#ff8a3d', '#ffffff'];
    for (var k = 0; k < n; k++) {
      var s = document.createElement('i'), a = Math.random() * 6.283, d = (big ? 70 : 34) + Math.random() * (big ? 100 : 40);
      s.className = 'sfl-p'; s.style.cssText = 'left:' + lx + '%;top:' + ty + '%;--dx:' + (Math.cos(a) * d).toFixed(0) + 'px;--dy:' + (Math.sin(a) * d - 24).toFixed(0) + 'px;background:' + cols[k % 5] + ';animation-delay:' + (Math.random() * .12).toFixed(2) + 's';
      wrap.appendChild(s); setTimeout((function (e) { return function () { e.remove(); }; })(s), 1800);
    }
  }
  /* CLAUDE-CHANGE 20: same look as the rest of the app */
  function syncTheme() {
    var root = document.querySelector('.sat-root'); if (!root) return;
    var cs = getComputedStyle(root);
    ['--bg-deep', '--surface', '--ink', '--ink-soft', '--rule'].forEach(function (v) { panel.style.setProperty(v, cs.getPropertyValue(v)); });
    panel.setAttribute('data-theme', root.getAttribute('data-theme') || 'light');
  }
  var APPCSS = '.sfl-wrap{--line:color-mix(in srgb,var(--rule,#d9e0ea) 72%,rgba(255,255,255,.42));--glow:0 24px 60px -30px rgba(42,10,94,.5),0 1px 0 rgba(255,255,255,.7) inset;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:var(--bg-deep,#f6f8fb);backdrop-filter:none}' +
    '.sfl-wrap[data-theme=dark]{--glow:0 24px 60px -30px rgba(0,0,0,.8),0 1px 0 rgba(255,255,255,.05) inset}.sfl-wrap::before{content:none}.sfl{z-index:1;font-family:inherit}' +
    '.sfl-bg{position:fixed;inset:0;overflow:hidden;pointer-events:none}.sfl-bg i{position:absolute;width:46vmax;height:46vmax;border-radius:50%;filter:blur(80px);opacity:.28;animation:sflA 20s ease-in-out infinite alternate}' +
    '.sfl-bg i:nth-child(1){background:#9a5cff;top:-18vmax;left:-12vmax}.sfl-bg i:nth-child(2){background:#ff8a3d;bottom:-24vmax;right:-14vmax;opacity:.2;animation-duration:24s;animation-delay:-6s}.sfl-bg i:nth-child(3){background:#8b5cf6;top:30%;left:45%;width:30vmax;height:30vmax;opacity:.16;animation-duration:28s;animation-delay:-12s}' +
    '.sfl-wrap[data-theme=dark] .sfl-bg i{mix-blend-mode:screen;opacity:.38}.sfl-bg span{position:absolute;bottom:-60px;font:700 clamp(20px,2.4vw,34px) Georgia,serif;color:rgba(154,92,255,.2);text-shadow:0 0 18px rgba(80,150,255,.35);animation:sflR linear infinite}' +
    '@keyframes sflA{0%{transform:translate(0,0) scale(1)}50%{transform:translate(8vmax,5vmax) scale(1.15)}100%{transform:translate(-6vmax,9vmax) scale(.95)}}@keyframes sflR{0%{transform:translateY(0) rotate(0);opacity:0}12%,88%{opacity:1}100%{transform:translateY(-115vh) rotate(360deg);opacity:0}}' +
    '.sfl-wrap .sfl-card,.sfl-wrap .sfl-head{background:color-mix(in srgb,var(--surface,#fff) 82%,transparent);backdrop-filter:blur(14px) saturate(130%);border:1px solid var(--line);box-shadow:var(--glow);transition:border-color .22s,box-shadow .22s}' +
    '.sfl-wrap .sfl-head{border-radius:26px;padding:22px 24px;background:radial-gradient(120% 140% at 0 0,rgba(154,92,255,.16),transparent 58%),radial-gradient(80% 120% at 100% 100%,rgba(255,138,61,.1),transparent 62%),color-mix(in srgb,var(--surface,#fff) 88%,transparent)}.sfl-wrap .sfl-head::before{content:none}' +
    '.sfl-wrap .sfl-card{padding:22px;border-radius:22px}.sfl-wrap .sfl-card:hover{border-color:rgba(154,92,255,.6);box-shadow:0 30px 70px -34px rgba(122,47,240,.55),0 0 0 1px rgba(154,92,255,.25)}' +
    '.sfl-wrap h2,.sfl-wrap h3{font-family:inherit;font-weight:800;letter-spacing:-.02em;color:var(--ink,#16243a)}' +
    '.sfl-wrap .sfl-who h2{background:linear-gradient(90deg,var(--ink,#16243a),#9a5cff,var(--ink,#16243a)) 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:sflS 5s linear infinite}@keyframes sflS{to{background-position:-200% 0}}' +
    '.sfl-wrap .sfl-big,.sfl-wrap .sfl-gauge b{font-family:inherit;font-variant-numeric:tabular-nums}.sfl-wrap .sfl-av{box-shadow:0 0 0 4px var(--surface,#fff),0 0 0 6px rgba(154,92,255,.35),0 14px 28px -12px rgba(154,92,255,.6)}' +
    '.sfl-wrap .sfl-x{border-radius:12px;border-color:var(--line);transition:transform .18s}.sfl-wrap .sfl-x:hover{transform:translateY(-2px)}' +
    '.sfl-wrap .sfl-in{animation:sflin .6s cubic-bezier(.2,.8,.2,1) both}@keyframes sflin{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}' +
    '.sfl-btn{background:linear-gradient(135deg,#7a2ff0,#9a5cff 62%,#67adff)!important;overflow:hidden;animation:none;border:1px solid rgba(255,255,255,.18);border-radius:12px;box-shadow:0 18px 34px -19px rgba(122,47,240,.9),0 1px 0 rgba(255,255,255,.38) inset}' +
    '.sfl-btn::after{content:"";position:absolute;top:0;left:-80%;width:55%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:skewX(-20deg);animation:sflW 3.4s ease-in-out infinite;pointer-events:none}@keyframes sflW{0%{left:-80%}55%,100%{left:150%}}' +
    '.sfl-wrap .sfl-rwrap{margin-top:16px}@media(max-width:600px){.sfl-wrap .sfl-head{flex-wrap:wrap;padding:16px}.sfl-wrap .sfl-badge{order:1}}' +
    'body:has(.sat-root) .sfl-wrap{background:transparent}body:has(.sat-root) .sfl-bg{display:none}body:has(.sfl-wrap[style*="block"]) .sat-root :is(.sat-main,.sat-topnav){visibility:hidden}' +
    '@media(prefers-reduced-motion:reduce){.sfl-bg i,.sfl-bg span,.sfl-btn::after,.sfl-who h2{animation:none!important}.sfl-bg span,.sfl-btn::after{display:none}}';

  var _bd = build; build = function () {
    _bd();
    var st = document.createElement('style'); st.textContent = FXCSS; document.head.appendChild(st);
    var svg = q('.sfl-radar'), wr = document.createElement('div'), bg = document.createElement('div');
    wr.className = 'sfl-rwrap'; svg.parentNode.insertBefore(wr, svg); wr.appendChild(svg);
    bg.className = 'sfl-bg'; bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<i></i><i></i><i></i>' + ['\u03c0', '\u221a', '\u2211', 'x\u00b2', '\u222b', '\u0394'].map(function (c, k) { return '<span style="left:' + (6 + k * 17) + '%;animation-duration:' + (18 + k * 3) + 's;animation-delay:-' + (k * 5) + 's">' + c + '</span>'; }).join('');
    panel.insertBefore(bg, panel.firstChild);
    var app = document.createElement('style'); app.textContent = APPCSS; document.head.appendChild(app);
    panel.querySelectorAll('.sfl-node').forEach(function (n) { var o = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); o.setAttribute('class', 'o'); o.setAttribute('r', '19'); n.insertBefore(o, n.firstChild); });
  };
  var _op = open; open = function () {
    syncTheme(); _op();
    if (reduce) return;
    panel.querySelectorAll('.sfl-head,.sfl-card,.sfl-foot').forEach(function (e, i) { e.classList.remove('sfl-in'); void e.offsetWidth; e.style.animationDelay = (i * 60) + 'ms'; e.classList.add('sfl-in'); });
  };
  var _fr = fillRadar; fillRadar = function (g, animate) {
    _fr(g, animate);
    var nodes = panel.querySelectorAll('.sfl-node'), wr = q('.sfl-rwrap');
    if (animate && !reduce) {
      nodes.forEach(function (n) { n.querySelector('.d').setAttribute('r', 0); n.querySelector('.sfl-lab').style.opacity = 0; });
      tween(1700, function (t) {
        nodes.forEach(function (n, i) { var k = Math.max(0, Math.min(1, t * 1.7 - i * .1)); n.querySelector('.d').setAttribute('r', (11 * backOut(k)).toFixed(2)); n.querySelector('.sfl-lab').style.opacity = k * .8; });
      });
    } else { nodes.forEach(function (n) { n.querySelector('.d').setAttribute('r', 11); n.querySelector('.sfl-lab').style.opacity = ''; }); }
    if (prevM && !reduce) {
      DOMS.forEach(function (d, i) {
        var df = g[d].m - prevM[d], was = prevM[d];
        if (Math.abs(df) < .005) return;
        setTimeout(function () {
          if (!opened) return;
          var p = npos(i, g[d].m), c = document.createElement('span');
          c.className = 'sfl-dc'; c.textContent = (df > 0 ? '+' : '−') + Math.max(1, Math.round(Math.abs(df) * 100)) + '%'; c.style.cssText = 'left:' + p[0] + '%;top:' + p[1] + '%;background:' + (df > 0 ? '#16a34a' : '#dc2626');
          wr.appendChild(c); setTimeout(function () { c.remove(); }, 2100);
          if (df > 0) burst(wr, p[0], p[1], 10, false);
          if (df > 0 && was < .7 && g[d].m >= .7) {
            var t = document.createElement('div'); t.className = 'sfl-toast'; t.textContent = 'Level up · ' + SHORT[d] + ' passed 70%'; wr.appendChild(t); setTimeout(function () { t.remove(); }, 3500); burst(wr, 50, 50, 46, true);
          }
        }, animate ? 1900 + i * 160 : 0);
      });
    }
    prevM = {}; DOMS.forEach(function (d) { prevM[d] = g[d].m; });
  };
  var _fd = fillDetail; fillDetail = function (g, a) {
    _fd(g, a); var b = q('.sfl-detail');
    if (a && !reduce) { b.classList.remove('sfl-swap'); void b.offsetWidth; b.classList.add('sfl-swap'); }
  };
  var _fc = fillCoach; fillCoach = function (g) {
    _fc(g);
    if (!reduce) q('.sfl-coach').querySelectorAll('p').forEach(function (p, i) { p.style.animation = 'sflsw2 .7s ' + (.5 + i * .4) + 's both cubic-bezier(.2,.9,.25,1.1)'; });
  };

  function init() {
    getJSON(CFG).then(function (cfg) {
      map = cfg.map || {}; map_names = cfg.map_names || {};
      if (!Object.keys(map).some(function (k) { return map[k] != null; })) throw new Error('no domain mapping');
      return getJSON(cfg.skill_map).then(function (sm) {
        skills = sm.skills; S = skills.length;
        /* single-file build: model and wasm are embedded as base64 */
        return Promise.resolve().then(function () {
          var E = window.SF_EMBED, u8 = function (b) { var s = atob(b), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
          ort = window.ort; var wurl = URL.createObjectURL(new Blob([u8(E.wasm)], { type: 'application/wasm' })); ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': wurl, 'ort-wasm.wasm': wurl }; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
          return ort.InferenceSession.create(u8(E.onnx));
        })
          .then(function (s) { session = s; });
      });
    }).then(function () {
      var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 50) clearInterval(iv); }, 200);
      ui();
    }).catch(function (e) { try { console.info('[DKT] disabled:', e && e.message || e); } catch (_) {} });
  }

  window.SFDKT = { predict: function (hist, run, cfg) { map = cfg.map; skills = cfg.skills; S = skills.length; return predict(hist, run); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
