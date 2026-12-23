/*CLAUDE-CHANGE 8*/window.__sfWho=function(){try{var k=Object.keys(localStorage).find(function(k){return /^sb-.*-auth-token$/.test(k)});var s=k&&JSON.parse(localStorage.getItem(k));var u=s&&(s.user||(s.currentSession&&s.currentSession.user));if(u&&u.id){var m=u.user_metadata||{};return{id:u.id,email:u.email||'',name:m.full_name||m.name||(u.email||'').split('@')[0]||'Student',pic:m.avatar_url||m.picture||''}}}catch(e){}/*CLAUDE-CHANGE 37: in demo mode the demo login is the student (same id the Lab and the app use)*/try{if(window.SF_DEMO){var du=JSON.parse(sessionStorage.getItem('sf_demo_user')||'null');if(du&&du.id)return{id:du.id,email:du.email||'',name:du.name||'Student',pic:''}}}catch(e){}return{id:'',email:'',name:'Guest',pic:''}};
/* StudyFox adaptive ML module (classical ML, runs fully in the browser, no external deps).
 * 1) Online logistic regression  -> P(student answers a question correctly)
 * 2) Bayesian Knowledge Tracing  -> per-domain mastery estimate
 * 3) Weak-topic ranking + next-question difficulty selection (target ~70% success)
 * Attempt format: {id, domain:'ALG', difficulty:'easy'|'medium'|'hard', correct:true|false, seconds:42, ts:Date.now()}
 * Usage: const m = SFML.create(); m.update(attempt); m.weakTopics(); m.nextDifficulty('ALG');
 * State is plain JSON: m.save() / SFML.create(savedState)  (store it in Supabase or localStorage). */
(function (root) {
  const DOMAINS = ['ALG', 'ADV', 'PSD', 'GEO', 'CS', 'IN', 'EI', 'SEC'];
  const DIFF = { easy: 0, medium: 1, hard: 2 };
  const sigmoid = z => 1 / (1 + Math.exp(-z));
  /*CLAUDE-CHANGE 36: ONE Bayesian Knowledge Tracing implementation for the whole app (js/55 and js/60 call these instead of their own copies)*/
  const BKT0 = { learn: 0.12, slip: 0.1, guess: 0.22 };
  const bktStep = (pL, ok, P) => { P = P || BKT0;
    const post = ok ? (pL * (1 - P.slip)) / (pL * (1 - P.slip) + (1 - pL) * P.guess)
                    : (pL * P.slip) / (pL * P.slip + (1 - pL) * (1 - P.guess));
    return Math.min(0.99, Math.max(0.01, post + (1 - post) * P.learn)); };   // posterior after the answer, then learning step, kept inside 1..99%
  const bktPredict = (pL, P) => { P = P || BKT0; return pL * (1 - P.slip) + (1 - pL) * P.guess; };   // chance that the next answer is right

  function create(saved) {
    const st = saved || {
      w: { bias: 0.5, diff: -0.9, speed: 0.0, item: 0.6 },          // logistic regression weights
      dom: {},                                            // per-domain BKT + counters
      n: 0
    };
    DOMAINS.forEach(d => { st.dom[d] = st.dom[d] || { pL: 0.3, w: 0, seen: 0, right: 0, secs: 0 }; /*CLAUDE-CHANGE 6 (bug fix): clamp saved mastery*/st.dom[d].pL = Math.min(0.99, Math.max(0.01, st.dom[d].pL)); });
    /*CLAUDE-CHANGE 19*/ st.w.item = st.w.item == null ? 0.6 : st.w.item; st.item = st.item || {}; st.bkt = st.bkt || {}; st.seq = st.seq || {}; st.w.item = Math.min(2, Math.max(0, st.w.item));
    // BKT default parameters; per domain they are REFITTED from the student's own answers (grid search, max likelihood)
    const P0 = { learn: 0.12, slip: 0.1, guess: 0.22 };
    const PP = d => st.bkt[d] || P0;
    const LB = { easy: -0.8, medium: 0, hard: 0.8 };
    // calibrated item difficulty (Elo/Rasch style). Returns deviation from the label's prior; 0 for unseen questions.
    const itemB = (id, df) => (id && st.item[id]) ? st.item[id].b - (LB[df] ?? 0) : 0;
    function fitBKT(ys) {
      let best = null;
      [0.04, 0.08, 0.12, 0.18, 0.26].forEach(l => [0.04, 0.1, 0.18, 0.28].forEach(sl => [0.08, 0.16, 0.24, 0.32].forEach(g => {
        if (sl + g > 0.55) return;
        const Q = { learn: l, slip: sl, guess: g }; let pL = 0.3, ll = 0;
        for (const y of ys) {
          const pc = bktPredict(pL, Q); ll += Math.log(Math.max(1e-6, y ? pc : 1 - pc));
          pL = bktStep(pL, y, Q);
        }
        /*AUDIT 5: Gaussian prior around the defaults, so a short sequence cannot push a parameter to the edge of the grid*/
        const pen = 0.5 * (Math.pow((l - P0.learn) / 0.06, 2) + Math.pow((sl - P0.slip) / 0.06, 2) + Math.pow((g - P0.guess) / 0.08, 2));
        const score = ll - pen;
        if (!best || score > best.score) best = { learn: l, slip: sl, guess: g, ll: +ll.toFixed(2), score, n: ys.length };
      })));
      if (best) delete best.score;
      return best;
    }

    /*AUDIT 6: running log loss, Brier score and calibration of the live predictions (LR and BKT)*/
    st.ev = st.ev || {};
    function record(k, p, y) {
      const e = st.ev[k] || (st.ev[k] = { n: 0, ll: 0, br: 0, bins: [] });
      const q = Math.min(1 - 1e-6, Math.max(1e-6, p));
      e.n++; e.ll += -(y ? Math.log(q) : Math.log(1 - q)); e.br += (p - y) * (p - y);
      const b = Math.min(9, Math.floor(p * 10)), c = e.bins[b] || (e.bins[b] = [0, 0, 0]); c[0]++; c[1] += p; c[2] += y;
    }
    function evaluation() {
      const out = {};
      Object.keys(st.ev).forEach(k => { const e = st.ev[k];
        out[k] = { n: e.n, logLoss: e.n ? +(e.ll / e.n).toFixed(4) : null, brier: e.n ? +(e.br / e.n).toFixed(4) : null,
                   calibration: e.bins.map((c, i) => c ? { bin: i / 10, predicted: +(c[1] / c[0]).toFixed(3), observed: +(c[2] / c[0]).toFixed(3), n: c[0] } : null).filter(Boolean) }; });
      return out;
    }

    function features(domain, difficulty, seconds) {
      const d = st.dom[domain];
      return { dom: d.w, diff: DIFF[difficulty] ?? 1, speed: Math.min(seconds || 60, 180) / 60 };
    }
    function predict(domain, difficulty, seconds, id) {
      const f = features(domain, difficulty, seconds), d = st.dom[domain];
      const z = st.w.bias + st.w.diff * f.diff + st.w.speed * (f.speed - 1) + 2.0 * (d.pL - 0.5) - st.w.item * itemB(id, difficulty);
      return sigmoid(z);
    }
    function update(a) {
      const d = st.dom[a.domain]; if (!d) return;
      const P = PP(a.domain), p = predict(a.domain, a.difficulty, a.seconds, a.id), y = a.correct ? 1 : 0, lr = 0.08;
      const bBefore = itemB(a.id, a.difficulty);   /*AUDIT 4: item difficulty as known BEFORE seeing this label*/
      /*AUDIT 6: score the prediction against the real answer BEFORE learning from it (online evaluation)*/
      record('lr', p, y); record('bkt', bktPredict(d.pL, P), y);
      const f = features(a.domain, a.difficulty, a.seconds), err = y - p;   // SGD step on log-loss
      st.w.bias += lr * err;
      st.w.diff += lr * err * f.diff;
      st.w.speed += lr * err * (f.speed - 1);
      /*CLAUDE-CHANGE 19*/ if (a.id) { const it = st.item[a.id] || (st.item[a.id] = { b: LB[a.difficulty] ?? 0, n: 0 });
        it.b = Math.max(-3, Math.min(3, it.b + 0.3 / Math.sqrt(1 + it.n) * (p - y))); it.n++;   // wrong when expected right => harder
        st.w.item = Math.min(2, Math.max(0, st.w.item + 0.01 * err * -bBefore)); }
      // BKT posterior update
      /*CLAUDE-CHANGE 7 (bug fix): mastery cannot reach 0 or 1, so wrong answers can lower it again*/d.pL = bktStep(d.pL, y, P);
      d.w = Math.log(d.pL / (1 - d.pL)) * 0.5;
      d.seen++; d.right += y; d.secs += (a.seconds || 0); st.n++;
      /*CLAUDE-CHANGE 19: refit BKT parameters every 20 answers per domain (needs >= 40)*/
      const sq = st.seq[a.domain] || (st.seq[a.domain] = []); sq.push(y); if (sq.length > 400) sq.shift();
      if (sq.length >= 60 && sq.length % 20 === 0) { const f = fitBKT(sq);
        if (f) { st.bkt[a.domain] = f;
          if (sq.length < 400) { let L = 0.3; for (const v of sq) L = bktStep(L, v, f); d.pL = L; d.w = Math.log(L / (1 - L)) * 0.5; } } }   /*AUDIT 5: mastery is recomputed with the new parameters*/
    }
    function mastery() {
      return DOMAINS.map(k => ({ domain: k, mastery: +st.dom[k].pL.toFixed(3), seen: st.dom[k].seen,
        accuracy: st.dom[k].seen ? +(st.dom[k].right / st.dom[k].seen).toFixed(3) : null }));
    }
    // weakest first; domains with few attempts get an uncertainty bonus so they are explored
    function weakTopics(k) {
      const r = mastery().map(x => ({ ...x, priority: (1 - x.mastery) + 0.25 / Math.sqrt(1 + x.seen) }));
      r.sort((a, b) => b.priority - a.priority);
      return r.slice(0, k || 3);
    }
    // pick the difficulty whose predicted success is closest to the target (zone of proximal development)
    function nextDifficulty(domain, target) {
      target = target == null ? 0.7 : target;
      let best = 'medium', gap = 9;
      Object.keys(DIFF).forEach(df => {
        const g = Math.abs(predict(domain, df, 60) - target);
        if (g < gap) { gap = g; best = df; }
      });
      return best;
    }
    // Estimate of the Digital SAT module-2 path (rules-free, from predicted accuracy over a mixed set)
    /*AUDIT 3: the two Digital SAT sections are judged separately and only from domains the student has actually practised (>= 3 answers)*/
    const SECTIONS = { math: ['ALG', 'ADV', 'PSD', 'GEO'], rw: ['CS', 'IN', 'EI', 'SEC'] };
    function sectionPath(sec) {
      const ds = SECTIONS[sec].filter(k => st.dom[k].seen >= 3); if (!ds.length) return null;
      const avg = ds.reduce((s, k) => s + st.dom[k].pL, 0) / ds.length;
      return avg >= 0.6 ? 'harder' : 'easier';
    }
    function module2Paths() { return { math: sectionPath('math'), rw: sectionPath('rw') }; }
    function module2Path(sec) {
      if (sec) return sectionPath(sec) || 'easier';
      const v = [sectionPath('math'), sectionPath('rw')].filter(Boolean);
      return v.length && v.every(x => x === 'harder') ? 'harder' : 'easier';   // legacy single value: harder only if every assessed section is on the harder path
    }

    // ---- AI tutor control -------------------------------------------------------------
    const NAMES = { ALG: 'Algebra', ADV: 'Advanced Math', PSD: 'Problem-Solving & Data', GEO: 'Geometry & Trig',
                    CS: 'Craft & Structure', IN: 'Information & Ideas', EI: 'Expression of Ideas', SEC: 'Standard English Conventions' };
    // How the tutor should teach, derived from the student's mastery of the topic being discussed
    function tutorPolicy(domain) {
      const m = st.dom[domain] ? st.dom[domain].pL : 0.3, seen = st.dom[domain] ? st.dom[domain].seen : 0;
      if (seen < 5) return { level: 'unknown', style: 'Diagnose first: ask one short question to see what the student already knows before explaining.' };
      if (m < 0.35) return { level: 'beginner', style: 'Explain from the basics with one simple example, give a full worked solution, check understanding with one easy question.' };
      if (m < 0.7)  return { level: 'developing', style: 'Give a hint first, let the student try, then confirm and explain the key rule or trap.' };
      return { level: 'advanced', style: 'Be concise. Ask a guiding question instead of giving the answer; challenge with a harder variant or a common trap.' };
    }
    // Text block to append to the tutor system prompt (personalization from the models above)
    function tutorContext(domain) {
      if (st.n < 5) return '';
      const weak = weakTopics(3).map(x => NAMES[x.domain] + ' (mastery ' + Math.round(x.mastery * 100) + '%)').join(', ');
      const strong = mastery().filter(x => x.seen >= 5).sort((a, b) => b.mastery - a.mastery).slice(0, 2)
                       .map(x => NAMES[x.domain] + ' (' + Math.round(x.mastery * 100) + '%)').join(', ');
      let t = '\n\nSTUDENT MODEL (computed by the app from the student\'s real answers; use it, do not recite it):\n' +
              '- Weakest topics: ' + weak + '\n' + (strong ? '- Strongest topics: ' + strong + '\n' : '') +
              '- Module-2 trajectory (Math): ' + (module2Paths().math === null ? 'not enough practice yet' : module2Paths().math === 'harder' ? 'on track for the harder adaptive module' : 'needs foundational work') + '\n' +
              '- Module-2 trajectory (Reading & Writing): ' + (module2Paths().rw === null ? 'not enough practice yet' : module2Paths().rw === 'harder' ? 'on track for the harder adaptive module' : 'needs foundational work') + '\n';
      if (domain && st.dom[domain]) {
        const pol = tutorPolicy(domain);
        t += '- Current topic: ' + NAMES[domain] + ', level: ' + pol.level + '. Teaching style: ' + pol.style + '\n' +
             '- Suggested next practice difficulty: ' + nextDifficulty(domain) + '\n';
      }
      t += 'When it fits naturally, suggest practicing the weakest topic. Never invent statistics beyond those above.';
      return t;
    }
    return { bktParams: d => Object.assign({}, PP(d)), update, predict, mastery, weakTopics, nextDifficulty, module2Path, module2Paths, evaluation, tutorContext, tutorPolicy,
             save: () => JSON.parse(JSON.stringify(st)), params: () => JSON.parse(JSON.stringify(st.bkt)), itemDifficulty: id => st.item[id] ? st.item[id].b : null, DOMAINS };
  }
  const api = { create, bktStep, bktPredict, BKT0 };
  if (typeof module !== 'undefined') module.exports = api; else root.SFML = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ===== StudyFox ML glue: learns from question-bank answers and personalizes the AI tutor ===== */
(function(){
  try{
    if(!window.SFML) return;
    var WHO=window.__sfWho(), KEY='sf.ml'+(WHO.id?':'+WHO.id:''), saved=null;
    try{saved=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}
    /*CLAUDE-CHANGE 9: each student gets an own model; old shared data goes to the first account that opens the app*/
    try{if(!saved&&WHO.id&&!localStorage.getItem('sf.ml.claimed')){saved=JSON.parse(localStorage.getItem('sf.ml')||'null');if(saved)localStorage.setItem('sf.ml.claimed',WHO.id);}}catch(e){}
    setInterval(function(){try{if(window.__sfWho().id!==WHO.id)location.reload();}catch(e){}},2000);
    var inst=SFML.create(saved); window.SFML_INST=inst; var lastDomain=null, lastT=Date.now();
    /*CLAUDE-CHANGE 19: anonymised per-answer log for the pilot (stays in this browser; exported as CSV only by the student/owner)*/
    var LOGK='sf.log:'+(WHO.id||'guest');
    function hid(x){var h=2166136261;x=String(x||'guest');for(var i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619);}return 's'+(h>>>0).toString(36);}
    /*CLAUDE-CHANGE 37: ONE answer log per student, key sf.log:<id>. It replaces sf_lab_attempts (Lab) and sf.dkt.hist (DKT panel).
      Row = [question id, domain, difficulty, correct 0/1, seconds, time in ms, skill, m].
      m=1: the answer also updated the model and belongs to the DKT history. m=0: extra attempt only (a question answered again with the same result).
      Old rows have no skill and no m; they count as m=1.*/
    var lastAT=Date.now();
    function readLog(k){try{var L=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(L)?L:[];}catch(e){return[];}}
    function writeLog(k,L){try{if(L.length>5000)L=L.slice(-5000);rawSet.call(localStorage,k,JSON.stringify(L));}catch(e){}}
    function secOf(){var now=Date.now(),gap=(now-lastAT)/1000;lastAT=now;return (gap>=3&&gap<=300)?Math.min(180,gap):60;}
    function logA(id,q,ok,sec,ts,m){var L=readLog(LOGK);L.push([id,q.domain,q.difficulty||'medium',ok?1:0,Math.round(sec),ts,q.sub||'',m===0?0:1]);writeLog(LOGK,L);try{window.dispatchEvent(new Event('sf-log'));}catch(e){}}
    // the model just learned from this answer: mark the attempt row that the Question Bank already wrote (or write it now)
    function markRow(id,ok,sec,now,q){try{var L=readLog(LOGK);for(var i=L.length-1;i>=0&&i>=L.length-30;i--){var r=L[i];
      if(r[0]===id&&r[3]===(ok?1:0)&&Math.abs((r[5]||0)-now)<15000){r[4]=Math.round(sec);r[6]=r[6]||q.sub||'';r[7]=1;writeLog(LOGK,L);try{window.dispatchEvent(new Event('sf-log'));}catch(e){}return true;}}}catch(e){}return false;}
    function bankHas(id,ok){try{var s=JSON.parse(rawGet.call(localStorage,'sf.bank')||'null')||{};return !!((ok?s.solved:s.missed)||{})[id];}catch(e){return false;}}
    // one time: bring the old Lab store sf_lab_attempts into the per-student logs (the old store itself is left untouched as a backup)
    function migrateLegacy(){try{
      var A=JSON.parse(localStorage.getItem('sf_lab_attempts')||'[]'); if(!Array.isArray(A)||!A.length) return;
      var by={}; A.forEach(function(r){var u=r.student_id||'guest';(by[u]=by[u]||[]).push(r);});
      Object.keys(by).forEach(function(u){
        var fk='sf.log.mig1:'+u; if(localStorage.getItem(fk)) return;
        var K='sf.log:'+u, L=readLog(K), ix={}, add=[];
        L.forEach(function(x){var k=x[0]+'|'+x[3];(ix[k]=ix[k]||[]).push(x);});
        by[u].forEach(function(r){var ts=Date.parse(r.time)||0, ok=+r.correct?1:0, hit=null, c=ix[r.question_id+'|'+ok]||[];
          for(var i=0;i<c.length;i++){if(Math.abs((c[i][5]||0)-ts)<10000){hit=c[i];break;}}
          if(hit){hit[6]=hit[6]||r.skill||'';if(hit[7]===undefined)hit[7]=1;}
          else add.push([r.question_id,r.domain||'',String(r.difficulty||'medium').toLowerCase(),ok,0,ts,r.skill||'',0]);});
        L=L.concat(add).sort(function(a,b){return (a[5]||0)-(b[5]||0);}); writeLog(K,L); rawSet.call(localStorage,fk,'1');
      });
    }catch(e){}}
    function normRow(r,i){return{q:r[0],d:r[1],df:r[2],c:r[3]?1:0,sec:r[4]||0,t:r[5]||0,s:r[6]||'',m:r[7]===0?0:1,i:i};}
    window.SFLOG={
      attempt:function(q,ok){try{ if(!q||!q.domain) return; var m=(qIndex()[q.id]&&!bankHas(q.id,ok))?1:0; logA(q.id,q,ok,secOf(),Date.now(),m);}catch(e){} },   // called by the Question Bank for every click
      rows:function(uid){return readLog('sf.log:'+(uid==null?(WHO.id||'guest'):(uid||'guest'))).map(normRow);},
      all:function(){var out=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('sf.log:')===0){var u=k.slice(7);readLog(k).forEach(function(r,j){var o=normRow(r,j);o.u=u;out.push(o);});}}return out;}
    };
    window.sfExportLog=function(){try{var L=JSON.parse(localStorage.getItem(LOGK)||'[]'),sid=hid(WHO.id),rows=['student_id,skill,correct,time,question_id,difficulty,ts'];
      L.forEach(function(r){if(r[7]===0)return;rows.push([sid,r[1],r[3],r[4],r[0],r[2],r[5]].join(','));});
      var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));a.download='studyfox-pilot-'+sid+'.csv';document.body.appendChild(a);a.click();a.remove();return L.length;}catch(e){return 0;}};
    if(/[?&]pilot\b/.test(location.search)){document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('button');b.textContent='Export pilot data (CSV)';b.style.cssText='position:fixed;right:10px;bottom:10px;z-index:99999;font:600 12px Inter,system-ui;padding:7px 11px;border-radius:9px;border:1px solid #ccc;background:#fff;opacity:.75;cursor:pointer';b.onclick=function(){var n=window.sfExportLog();b.textContent='Exported '+n+' answers';};document.body.appendChild(b);});}
    var rawSet=Storage.prototype.setItem, rawGet=Storage.prototype.getItem; migrateLegacy();
    function persist(){try{rawSet.call(localStorage,KEY,JSON.stringify(inst.save()));}catch(e){}}
    function qIndex(){ // id -> question, from the app's own loaded question lists
      var m={}; ['SFX_HARD','SFX_MED','SFX_GEN','SFX_GEN2'].forEach(function(k){(window[k]||[]).forEach(function(q){m[q.id]=q;});});
      if(window.__sfxG&&window.__sfxG.forEach){window.__sfxG.forEach(function(arr){arr.forEach(function(q){m[q.id]=q;});});}
      return m;
    }
    function bankDiff(oldS,newS){
      var idx=qIndex(); oldS=oldS||{solved:{},missed:{}}; newS=newS||{};
      function rec(id,ok){var q=idx[id]; if(!q||!q.domain) return;
        var now=Date.now(),gap=(now-lastT)/1000; lastT=now; var sec=(gap>=3&&gap<=300)?Math.min(180,gap):60;   /*CLAUDE-CHANGE 19: real time between answers (was fixed 60)*/
        inst.update({id:id,domain:q.domain,difficulty:q.difficulty||'medium',correct:ok,seconds:sec}); if(!markRow(id,ok,sec,now,q))logA(id,q,ok,sec,now,1); lastDomain=q.domain;}
      Object.keys(newS.solved||{}).forEach(function(id){ if(!(oldS.solved||{})[id]) rec(id,true); });
      Object.keys(newS.missed||{}).forEach(function(id){ if(!(oldS.missed||{})[id]) rec(id,false); });
      persist();
    }
    window.sfRecordAnswer=function(a){try{var now=Date.now(),gap=(now-lastT)/1000;lastT=now;var sec=(gap>=3&&gap<=300)?Math.min(180,gap):60;
      inst.update({domain:a.domain,difficulty:a.difficulty,correct:!!a.correct,seconds:sec});var k='pq-'+hid(a.question);try{var M=JSON.parse(localStorage.getItem('sf.pq')||'{}');M[k]={question:a.question,choices:a.choices,correct_index:a.correct_index,explanation:a.explanation};rawSet.call(localStorage,'sf.pq',JSON.stringify(M));}catch(e){}logA(k,a,a.correct,sec,now);lastDomain=a.domain;persist();}catch(e){}};
    Storage.prototype.setItem=function(k,v){
      try{ if(this===window.localStorage && k==='sf.bank'){
        var oldS=null; try{oldS=JSON.parse(rawGet.call(this,'sf.bank')||'null');}catch(e){}
        var newS=null; try{newS=JSON.parse(v);}catch(e){}
        if(newS) bankDiff(oldS,newS);
      }}catch(e){}
      return rawSet.apply(this,arguments);
    };
    var KW=[['ALG',/\b(linear|system of equations|slope|intercept|inequalit|algebra)/i],['ADV',/\b(quadratic|exponent|polynomial|function|nonlinear|parabola|radical)/i],
      ['PSD',/\b(percent|ratio|probability|mean|median|standard deviation|data|scatter|survey|rate)/i],['GEO',/\b(triangle|circle|angle|area|volume|trig|sine|cosine|geometry)/i],
      ['SEC',/\b(comma|semicolon|colon|apostrophe|subject.?verb|agreement|punctuation|pronoun|tense|grammar)/i],['EI',/\b(transition|concise|revise|rhetorical|notes?)/i],
      ['CS',/\b(vocabulary|word in context|tone|structure|purpose|craft)/i],['IN',/\b(main idea|inference|evidence|central idea|data from|graph in)/i]];
    window.__sfmlTutorExtra=function(messages){
      try{
        var txt=''; for(var i=(messages||[]).length-1;i>=0;i--){var m=messages[i]; if(m&&m.role==='user'){
          txt=typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(function(c){return c&&c.text||'';}).join(' '):''); break;}}
        var d=null; for(var j=0;j<KW.length;j++){ if(KW[j][1].test(txt)){d=KW[j][0];break;} }
        return inst.tutorContext(d||lastDomain);
      }catch(e){return '';}
    };
  }catch(e){ try{console.warn('SFML glue failed',e);}catch(_){} }
})();
