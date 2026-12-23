
/* Question-level adaptive plan + student data backup, import and quality check */
(function(root){
  var DOM=['ALG','ADV','PSD','GEO','CS','IN','EI','SEC'], LB={easy:-0.8,medium:0,hard:0.8};
  function plan(inst,bank,done,k,target){
    k=k||10; target=target||0.7;
    var rec=root.SFAIE.recommend(inst,target,'balanced'), used={}, out=[];
    // cold start first: skills with fewer than 3 answers, then by recommendation score
    var order=rec.filter(function(r){return r.seen<3;}).concat(rec.filter(function(r){return r.seen>=3;}));
    function best(r){var c=null,g=9;bank.forEach(function(q){if(q.domain!==r.domain||done[q.id]||used[q.id])return;
      var d=q.difficulty||'medium',x=Math.abs(inst.predict(r.domain,d,60,q.id)-target);if(x<g){g=x;c=q;}});return c;}
    for(var round=0;out.length<k&&round<k;round++){var added=0;
      order.forEach(function(r){if(out.length>=k)return;var q=best(r);if(!q)return;used[q.id]=1;added++;
        out.push({id:q.id,domain:r.domain,difficulty:q.difficulty||'medium',reason:r.seen<3?'diagnose':'practice'});});
      if(!added)break;}
    return out;
  }
  function valid(r){return Array.isArray(r)&&r.length>=6&&DOM.indexOf(r[1])>=0&&Object.prototype.hasOwnProperty.call(LB,r[2])&&(r[3]===0||r[3]===1)&&isFinite(r[4])&&r[4]>=0&&isFinite(r[5]);}
  function merge(a,b){var seen={},out=[],bad=0,dup=0;a.concat(b).forEach(function(r){if(!valid(r)){bad++;return;}var k=r[0]+'|'+r[3]+'|'+r[5];if(seen[k]){dup++;return;}seen[k]=1;out.push(r);});
    out.sort(function(x,y){return x[5]-y[5];});return{rows:out.slice(-5000),bad:bad,duplicates:dup};}
  function quality(rows){var m=merge(rows,[]),per={};DOM.forEach(function(d){per[d]=0;});m.rows.forEach(function(r){per[r[1]]++;});
    return{total:rows.length,valid:m.rows.length,invalid:m.bad,duplicates:m.duplicates,perDomain:per,thin:DOM.filter(function(d){return per[d]<3;})};}
  function rebuild(rows){var i=root.SFML.create(null);rows.forEach(function(r){if(r[7]===0)return;i.update({id:r[0],domain:r[1],difficulty:r[2],correct:!!r[3],seconds:r[4]});});return i.save();}
  function uid(){return (root.__sfWho&&root.__sfWho().id)||'';}
  function rows(){try{var L=JSON.parse(localStorage.getItem('sf.log:'+(uid()||'guest'))||'[]');return Array.isArray(L)?L:[];}catch(e){return[];}}
  function download(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'studyfox',version:1,log:rows()})],{type:'application/json'}));a.download='studyfox-my-data.json';document.body.appendChild(a);a.click();a.remove();}
  function restore(text){var f=JSON.parse(text);if(!f||f.app!=='studyfox'||!Array.isArray(f.log))throw new Error('This is not a StudyFox data file.');
    var m=merge(rows(),f.log);localStorage.setItem('sf.log:'+(uid()||'guest'),JSON.stringify(m.rows));localStorage.setItem('sf.ml'+(uid()?':'+uid():''),JSON.stringify(rebuild(m.rows)));return m;}
  function bank(){var m={};['SFX_HARD','SFX_MED','SFX_GEN','SFX_GEN2'].forEach(function(k){(root[k]||[]).forEach(function(q){m[q.id]=q;});});
    if(root.__sfxG&&root.__sfxG.forEach)root.__sfxG.forEach(function(a){a.forEach(function(q){m[q.id]=q;});});return Object.keys(m).map(function(k){return m[k];});}
  function section(inst){
    var h='<div class="ax-card"><div class="ax-card-h"><b>My next 10 questions</b></div>';
    if(inst){var done={};rows().forEach(function(r){done[r[0]]=1;});var p=plan(inst,bank(),done,10);
      h+=p.length?'<ol>'+p.map(card).join('')+'</ol>':'<p class="ax-note">No unanswered questions are loaded.</p>';}
    var q=quality(rows());
    return h+'<p class="ax-note">My data: '+q.valid+' valid answers, '+q.invalid+' invalid, '+q.duplicates+' duplicates.</p><button class="ax-btn" data-ae="exp">Download my data</button> <button class="ax-btn" data-ae="imp">Restore from file</button> <button class="ax-btn" data-ae="chk">Check models on my answers</button><p class="ax-note" data-out style="white-space:pre-line"></p></div>';
  }
  function pickFile(){var i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=function(){i.files[0].text().then(function(t){try{restore(t);location.reload();}catch(e){var n=document.querySelector('[data-ae="imp"]');if(n)n.textContent='Could not read that file';}});};i.click();}
  function score(a){var n=a.length;return n?{n:n,acc:a.filter(function(x){return (x[0]>=.5)===!!x[1];}).length/n,ll:-a.reduce(function(s,x){var p=Math.min(1-1e-6,Math.max(1e-6,x[0]));return s+Math.log(x[1]?p:1-p);},0)/n}:null;}
  function evaluateMine(list){
    var L=list.filter(function(r){return valid(r)&&r[7]!==0;}), i=root.SFML.create(null), lr=[], bk=[];
    L.forEach(function(r){var m=i.mastery().filter(function(x){return x.domain===r[1];})[0].mastery;
      lr.push([i.predict(r[1],r[2],r[4],r[0]),r[3],r[1]]);bk.push([root.SFML.bktPredict(m,i.bktParams(r[1])),r[3],r[1]]);
      i.update({id:r[0],domain:r[1],difficulty:r[2],correct:!!r[3],seconds:r[4]});});
    var math=L.filter(function(r){return DOM.indexOf(r[1])<4;});
    var all={answers:L.length,lr:score(lr),bkt:score(bk)};
    if(!root.SF_DKT||math.length<2)return Promise.resolve(all);
    return root.SF_DKT.run(math.map(function(r){return{d:r[1],c:r[3]};})).then(function(o){
      var p=[];for(var t=1;t<math.length&&o.length===math.length;t++)p.push([o[t-1].p[math[t][1]],math[t][3]]);
      var same=function(a){return score(a.filter(function(x){return DOM.indexOf(x[2])<4;}).slice(1));};
      all.math={lstm:score(p),lr:same(lr),bkt:same(bk)};return all;},function(){return all;});
  }
  function report(el){var L=rows();if(L.length<30){el.textContent='Answer at least 30 questions first (now '+L.length+').';return;}
    el.textContent='Calculating…';evaluateMine(L).then(function(e){var f=function(n,x){return x?n+': accuracy '+Math.round(x.acc*100)+'%, log loss '+x.ll.toFixed(3)+' ('+x.n+' answers)':'';};
      var out=[f('All skills · Logistic Regression',e.lr),f('All skills · BKT',e.bkt)];if(e.math)out.push(f('Math · LSTM',e.math.lstm),f('Math · Logistic Regression',e.math.lr),f('Math · BKT',e.math.bkt));
      el.textContent=out.filter(Boolean).join('\n');});}
  function esc(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function card(x){var q=bank().filter(function(b){return String(b.id)===String(x.id);})[0];var t=root.SFAIE.NAMES[x.domain]+' · '+x.difficulty+' · '+x.reason;
    if(!q||!q.choices)return'<li>'+t+'</li>';
    return'<li><details><summary>'+t+'</summary><p>'+esc(q.question)+'</p>'+q.choices.map(function(c,i){return'<button class="ax-btn" style="display:block;margin:4px 0;text-align:left" data-ae="ans" data-q="'+esc(q.id)+'" data-i="'+i+'">'+esc(c)+'</button>';}).join('')+'<p></p></details></li>';}
  function answer(b){var q=bank().filter(function(x){return String(x.id)===b.dataset.q;})[0];if(!q)return;var ok=+b.dataset.i===q.correct_index,s={};
    try{s=JSON.parse(localStorage.getItem('sf.bank')||'{}')||{};}catch(e){}
    s.solved=s.solved||{};s.missed=s.missed||{};(ok?s.solved:s.missed)[q.id]=true;localStorage.setItem('sf.bank',JSON.stringify(s));
    var d=b.parentNode;d.querySelectorAll('button').forEach(function(n){n.disabled=true;});d.lastChild.textContent=(ok?'Correct. ':'Not correct. Answer: '+q.choices[q.correct_index]+'. ')+(q.explanation||'');}
  root.SFPD={evaluateMine:evaluateMine,report:report,answer:answer,plan:plan,merge:merge,quality:quality,rebuild:rebuild,restore:restore,download:download,section:section,pickFile:pickFile};
})(typeof window!=='undefined'?window:globalThis);
