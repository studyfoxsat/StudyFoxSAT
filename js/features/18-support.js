/* StudyFox Help & Support: very simple Q&A. Students send a question, it lands in Supabase,
   the owner answers from admin.html, and the answer shows up here. */
(function () {
  'use strict';
  if (window.sfSupport) return;
  var URL = String(window.SFX_SUPABASE_URL || '').replace(/\/+$/, '');
  var KEY = String(window.SFX_SUPABASE_ANON_KEY || '');
  var memId = '';
  var overlay, listEl, ta, statusEl, sendBtn, cooldown = false;

  function configured() { return /^https:\/\//.test(URL) && KEY && URL.indexOf('YOUR-') < 0 && KEY.indexOf('YOUR-') < 0; }
  function clientId() {
    try {
      var k = 'sfq_client_id', v = localStorage.getItem(k);
      if (!v) { v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(16).slice(2); localStorage.setItem(k, v); }
      return v;
    } catch (e) { if (!memId) memId = 'c' + Date.now() + Math.random().toString(16).slice(2); return memId; }
  }
  function me() {
    try {
      var sess = JSON.parse(localStorage.getItem('sb-mdbzntqdgejucyykeczs-auth-token'));
      var u = sess && sess.user;
      var md = (u && u.user_metadata) || {};
      return u ? { name: md.full_name || md.name || '', email: u.email || '' } : { name: '', email: '' };
    } catch (e) { return { name: '', email: '' }; }
  }
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(URL + path, opts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.status === 204 ? null : r.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fmt(d) { try { return new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } }

  var CSS = '.sfq-overlay{position:fixed;inset:0;z-index:9500;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(10,6,20,.55)}' +
    '.sfq-overlay.open{display:flex}' +
    '.sfq-card{width:100%;max-width:440px;max-height:86vh;display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--ink,#1d1033);border:1px solid var(--rule,#e2d9f3);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:inherit}' +
    '.sfq-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--rule,#e2d9f3)}' +
    '.sfq-head h3{margin:0;font-size:16px;font-weight:800}' +
    '.sfq-x{background:none;border:0;font-size:22px;line-height:1;cursor:pointer;color:inherit;padding:2px 6px}' +
    '.sfq-body{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:12px}' +
    '.sfq-ta{width:100%;min-height:84px;resize:vertical;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--rule,#cfc4e6);background:transparent;color:inherit;font:inherit;font-size:14px}' +
    '.sfq-row{display:flex;align-items:center;gap:10px}' +
    '.sfq-send{background:var(--red,#7a2ff0);color:#fff;border:0;border-radius:999px;padding:9px 18px;font-weight:700;font-size:14px;cursor:pointer}' +
    '.sfq-send:disabled{opacity:.55;cursor:default}' +
    '.sfq-status{font-size:12.5px;opacity:.8}.sfq-status.err{color:#c22c2c;opacity:1}' +
    '.sfq-h{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;opacity:.65;margin:4px 0 0}' +
    '.sfq-item{border:1px solid var(--rule,#e2d9f3);border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.5}' +
    '.sfq-q{white-space:pre-wrap;overflow-wrap:anywhere}.sfq-d{font-size:11.5px;opacity:.6;margin-top:2px}' +
    '.sfq-a{margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(122,47,240,.1);white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.sfq-wait{margin-top:8px;font-size:12.5px;opacity:.65;font-style:italic}';

  function build() {
    if (overlay) return;
    var st = el('style'); st.id = 'sfq-css'; st.textContent = CSS; document.head.appendChild(st);
    overlay = el('div', 'sfq-overlay');
    var card = el('div', 'sfq-card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Help and Support');
    var head = el('div', 'sfq-head'); head.appendChild(el('h3', '', 'Help & Support'));
    var x = el('button', 'sfq-x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = close; head.appendChild(x);
    var body = el('div', 'sfq-body');
    body.appendChild(el('div', 'sfq-status', 'Ask a question and we will reply right here.'));
    ta = el('textarea', 'sfq-ta'); ta.maxLength = 2000; ta.placeholder = 'Type your question\u2026'; body.appendChild(ta);
    var row = el('div', 'sfq-row');
    sendBtn = el('button', 'sfq-send', 'Send'); sendBtn.type = 'button'; sendBtn.onclick = send; row.appendChild(sendBtn);
    statusEl = el('span', 'sfq-status'); row.appendChild(statusEl); body.appendChild(row);
    body.appendChild(el('div', 'sfq-h', 'Your questions'));
    listEl = el('div'); listEl.style.cssText = 'display:flex;flex-direction:column;gap:10px'; body.appendChild(listEl);
    card.appendChild(head); card.appendChild(body); overlay.appendChild(card);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('open')) close(); });
    (document.querySelector('.sat-root') || document.body).appendChild(overlay);
  }
  function setStatus(msg, err) { statusEl.textContent = msg || ''; statusEl.className = 'sfq-status' + (err ? ' err' : ''); }

  function render(rows) {
    listEl.textContent = '';
    if (!rows || !rows.length) { listEl.appendChild(el('div', 'sfq-status', 'No questions yet.')); return; }
    rows.slice().reverse().forEach(function (r) {
      var it = el('div', 'sfq-item');
      it.appendChild(el('div', 'sfq-q', r.question));
      it.appendChild(el('div', 'sfq-d', fmt(r.created_at)));
      if (r.answer) { it.appendChild(el('div', 'sfq-a', r.answer)); it.appendChild(el('div', 'sfq-d', 'Answered ' + fmt(r.answered_at))); }
      else it.appendChild(el('div', 'sfq-wait', 'Waiting for a reply\u2026'));
      listEl.appendChild(it);
    });
  }
  function refresh() {
    if (!configured()) { listEl.textContent = ''; return Promise.resolve(); }
    return api('/rest/v1/rpc/my_support_messages', { method: 'POST', body: JSON.stringify({ cid: clientId() }) })
      .then(render).catch(function () { listEl.textContent = ''; listEl.appendChild(el('div', 'sfq-status err', "Couldn't load your questions. Check your connection.")); });
  }
  function send() {
    if (cooldown) return;
    var q = ta.value.trim();
    if (!q) { setStatus('Please type your question first.', true); return; }
    if (!configured()) { setStatus("Support isn't connected yet.", true); return; }
    sendBtn.disabled = true; setStatus('Sending\u2026');
    var u = me();
    api('/rest/v1/support_messages', { method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ client_id: clientId(), name: u.name || null, email: u.email || null, question: q.slice(0, 2000) }) })
      .then(function () { ta.value = ''; setStatus('Sent. Your answer will appear below.'); cooldown = true; setTimeout(function () { cooldown = false; sendBtn.disabled = false; }, 8000); return refresh(); })
      .catch(function () { sendBtn.disabled = false; setStatus("Couldn't send. Please try again.", true); });
  }
  function open() {
    build(); overlay.classList.add('open'); setStatus('');
    if (!configured()) setStatus("Support isn't connected yet.", true);
    refresh(); setTimeout(function () { try { ta.focus(); } catch (e) {} }, 50);
  }
  function close() { if (overlay) overlay.classList.remove('open'); }
  window.sfSupport = { open: open, close: close };
})();
