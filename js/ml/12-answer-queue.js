window.SFIE_API_URL="";
/* SFIE client: times answers and queues them per user. Never throws into the app. */
(function (w) {
  var shown = {}, busy = false;
  function session() {
    try {
      var k = Object.keys(localStorage).find(function (k) { return /^sb-.*-auth-token$/.test(k); });
      return k ? JSON.parse(localStorage.getItem(k)) : null;
    } catch (e) { return null; }
  }
  function key(uid) { return 'sfie:' + uid + ':outbox'; }
  function read(uid) { try { return JSON.parse(localStorage.getItem(key(uid))) || []; } catch (e) { return []; } }
  function write(uid, q) { try { localStorage.setItem(key(uid), JSON.stringify(q.slice(-2000))); } catch (e) {} }
  function flush() {
    var s = session(), url = w.SFIE_API_URL;
    if (busy || !url || !s || !s.user || !s.access_token) return;
    var uid = s.user.id, batch = read(uid).slice(0, 100);
    if (!batch.length) return;
    busy = true;
    fetch(url + '/v1/attempts', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + s.access_token }, body: JSON.stringify({ attempts: batch }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) write(uid, read(uid).filter(function (a) { return d.accepted.indexOf(a.attempt_id) < 0; })); })
      .catch(function () {})
      .then(function () { busy = false; });
  }
  document.addEventListener('visibilitychange', function () {
    Object.keys(shown).forEach(function (id) {
      var t = shown[id];
      if (document.hidden) { if (t.from !== null) { t.ms += performance.now() - t.from; t.from = null; } }
      else if (t.from === null) t.from = performance.now();
    });
  });
  w.SFIE = {
    shown: function (id) { shown = {}; shown[id] = { ms: 0, from: performance.now() }; },
    answer: function (q, choice, correct) {
      try {
        var s = session(); if (!s || !s.user) return; // guests are not recorded
        var t = shown[q.id], ms = t ? Math.round(t.ms + (t.from === null ? 0 : performance.now() - t.from)) : null;
        delete shown[q.id];
        var list = read(s.user.id);
        list.push({ attempt_id: crypto.randomUUID(), item_id: String(q.id), domain: q.domain, subtopic: q.sub || q.skill || null,
          difficulty: q.difficulty, context: 'bank', correct: !!correct, chosen_index: choice,
          total_ms: ms === null ? null : Math.min(ms, 600000), ts: Date.now() });
        write(s.user.id, list); flush();
      } catch (e) {}
    },
    flush: flush
  };
  setInterval(flush, 30000);
})(window);
