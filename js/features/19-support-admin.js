/* Support admin: open  https://YOUR-SITE/#admin  and log in with your Supabase admin email. */
(function () {
  'use strict';
  var URL_ = String(window.SFX_SUPABASE_URL || '').replace(/\/+$/, ''), KEY_ = String(window.SFX_SUPABASE_ANON_KEY || '');
  var root, token = '', filter = 'open', rows = [], timer;
  try { token = sessionStorage.getItem('sfq_admin_token') || ''; } catch (e) {}
  function $(s) { return root.querySelector(s); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function fmt(d) { try { return new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } }
  function hdr(x) { return Object.assign({ apikey: KEY_, Authorization: 'Bearer ' + (token || KEY_), 'Content-Type': 'application/json' }, x || {}); }
  function saveTok(v) { token = v; try { v ? sessionStorage.setItem('sfq_admin_token', v) : sessionStorage.removeItem('sfq_admin_token'); } catch (e) {} }
  var CSS = '#sfa-root{position:fixed;inset:0;z-index:99999;overflow:auto;background:#f6f2fd;color:#1d1033;font:15px/1.5 -apple-system,Segoe UI,Roboto,sans-serif}' +
    '@media(prefers-color-scheme:dark){#sfa-root{background:#0d0719;color:#f3f0fc}#sfa-root .sfa-card{background:#17102a;border-color:#2d2347}#sfa-root input,#sfa-root textarea,#sfa-root .ghost{border-color:#2d2347}}' +
    '#sfa-root *{box-sizing:border-box}#sfa-root main{max-width:720px;margin:0 auto;padding:20px 16px 60px}#sfa-root h1{font-size:20px;margin:0 0 14px}' +
    '#sfa-root .sfa-card{background:#fff;border:1px solid #e2d9f3;border-radius:14px;padding:14px;margin-bottom:12px}' +
    '#sfa-root input,#sfa-root textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid #e2d9f3;background:transparent;color:inherit;font:inherit}' +
    '#sfa-root textarea{min-height:80px;resize:vertical;margin-top:8px}' +
    '#sfa-root button{background:#7a2ff0;color:#fff;border:0;border-radius:999px;padding:9px 18px;font-weight:700;cursor:pointer;font-size:14px}' +
    '#sfa-root button.ghost{background:transparent;color:inherit;border:1px solid #e2d9f3}#sfa-root button.on{background:#7a2ff0;color:#fff;border-color:#7a2ff0}#sfa-root button:disabled{opacity:.55}' +
    '#sfa-root .bar{display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap}#sfa-root .sp{flex:1}' +
    '#sfa-root .meta{font-size:12px;opacity:.65}#sfa-root .q{white-space:pre-wrap;overflow-wrap:anywhere;font-weight:600}' +
    '#sfa-root .a{white-space:pre-wrap;margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(122,47,240,.12)}#sfa-root .err{color:#c22c2c;font-size:13px;margin:8px 0}';
  function build() {
    if (root) return;
    var st = el('style'); st.id = 'sfa-css'; st.textContent = CSS; document.head.appendChild(st);
    root = el('div'); root.id = 'sfa-root';
    root.innerHTML = '<main><h1>StudyFox Support</h1>' +
      '<div class="sfa-card" id="sfa-login"><input id="sfa-em" type="email" placeholder="Admin email" autocomplete="username"><div style="height:8px"></div>' +
      '<input id="sfa-pw" type="password" placeholder="Password" autocomplete="current-password"><div class="err" id="sfa-lerr"></div><button id="sfa-lbtn">Log in</button></div>' +
      '<div id="sfa-app" hidden><div class="bar"><button class="ghost on" id="sfa-t-open">Unanswered</button><button class="ghost" id="sfa-t-all">All</button><span class="sp"></span>' +
      '<button class="ghost" id="sfa-refresh">Refresh</button><button class="ghost" id="sfa-home">Back to app</button><button class="ghost" id="sfa-logout">Log out</button></div>' +
      '<div class="err" id="sfa-err"></div><div id="sfa-list"></div></div></main>';
    document.body.appendChild(root);
    $('#sfa-lbtn').onclick = login;
    $('#sfa-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
    $('#sfa-logout').onclick = function () { saveTok(''); view(); };
    $('#sfa-home').onclick = function () { location.hash = ''; };
    $('#sfa-refresh').onclick = load;
    $('#sfa-t-open').onclick = function () { filter = 'open'; tabs(); draw(); };
    $('#sfa-t-all').onclick = function () { filter = 'all'; tabs(); draw(); };
  }
  function tabs() { $('#sfa-t-open').classList.toggle('on', filter === 'open'); $('#sfa-t-all').classList.toggle('on', filter === 'all'); }
  function view() { var on = !!token; $('#sfa-login').hidden = on; $('#sfa-app').hidden = !on; if (on) load(); }
  function login() {
    if (!/^https:\/\//.test(URL_) || URL_.indexOf('YOUR-') >= 0) { $('#sfa-lerr').textContent = 'Supabase URL/key are not set in index.html.'; return; }
    $('#sfa-lerr').textContent = ''; $('#sfa-lbtn').disabled = true;
    fetch(URL_ + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY_, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#sfa-em').value.trim(), password: $('#sfa-pw').value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error_description || j.msg || 'Login failed'); return j; }); })
      .then(function (j) { saveTok(j.access_token); $('#sfa-pw').value = ''; view(); })
      .catch(function (e) { $('#sfa-lerr').textContent = e.message; })
      .then(function () { $('#sfa-lbtn').disabled = false; });
  }
  function load() {
    $('#sfa-err').textContent = '';
    fetch(URL_ + '/rest/v1/support_messages?select=*&order=created_at.desc&limit=200', { headers: hdr() })
      .then(function (r) { if (r.status === 401 || r.status === 403) { saveTok(''); view(); $('#sfa-lerr').textContent = 'Session expired. Log in again.'; throw new Error('Session expired'); } if (!r.ok) throw new Error('Could not load (' + r.status + ')'); return r.json(); })
      .then(function (j) { rows = j; draw(); })
      .catch(function (e) { $('#sfa-err').textContent = e.message; });
  }
  function draw() {
    var box = $('#sfa-list'); box.textContent = '';
    var shown = rows.filter(function (r) { return filter === 'all' || !r.answer; });
    if (!shown.length) { box.appendChild(el('div', 'meta', filter === 'open' ? 'No unanswered questions.' : 'No questions yet.')); return; }
    shown.forEach(function (r) {
      var c = el('div', 'sfa-card');
      c.appendChild(el('div', 'meta', fmt(r.created_at) + (r.name ? ' \u00b7 ' + r.name : '') + (r.email ? ' \u00b7 ' + r.email : '')));
      c.appendChild(el('div', 'q', r.question));
      if (r.answer) c.appendChild(el('div', 'a', r.answer));
      var ta = el('textarea'); ta.placeholder = r.answer ? 'Edit your answer\u2026' : 'Write your answer\u2026'; ta.value = r.answer || ''; c.appendChild(ta);
      var b = el('button', '', r.answer ? 'Update answer' : 'Send answer'); b.style.marginTop = '8px';
      b.onclick = function () {
        var v = ta.value.trim(); if (!v) return; b.disabled = true;
        fetch(URL_ + '/rest/v1/support_messages?id=eq.' + encodeURIComponent(r.id), { method: 'PATCH', headers: hdr({ Prefer: 'return=minimal' }), body: JSON.stringify({ answer: v, answered_at: new Date().toISOString() }) })
          .then(function (res) { if (!res.ok) throw new Error('Could not save (' + res.status + ')'); load(); })
          .catch(function (e) { $('#sfa-err').textContent = e.message; b.disabled = false; });
      };
      c.appendChild(b); box.appendChild(c);
    });
  }
  function route() {
    if (location.hash === '#admin') { build(); root.hidden = false; view(); clearInterval(timer); timer = setInterval(function () { if (token && !root.hidden) load(); }, 60000); }
    else if (root) { root.hidden = true; clearInterval(timer); }
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();
