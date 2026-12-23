
/* Data layer: local log first, optional Supabase sync. Never writes into the model's log. */
(function(){
  var cloud={},status='Saved in this browser only',busy=false,again=false;
  function session(){try{var k=Object.keys(localStorage).find(function(k){return /^sb-.*-auth-token$/.test(k)});var s=JSON.parse(localStorage.getItem(k));s=s.currentSession||s;return s.access_token&&s.user?s:null;}catch(e){return null;}}
  function local(){return window.SFLOG?window.SFLOG.rows():[];}
  function id(r){return r.q+'|'+r.t;}
  function note(t){status=t;window.dispatchEvent(new Event('sf-data'));}
  async function sync(){
    var s=session(),url=window.SFX_SUPABASE_URL,anon=window.SFX_SUPABASE_ANON_KEY;
    if(!s||!url||!anon)return note('Saved in this browser only');
    if(busy){again=true;return;}busy=true;
    var uid=s.user.id,base=url.replace(/\/+$/,'')+'/rest/v1/answer_log',head={apikey:anon,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},mark='sf.sync:'+uid;
    try{
      var since=+localStorage.getItem(mark)||0,top=since,m=new Map();
      window.SFLOG.rows(uid).forEach(function(r){if(r.t&&r.t>since-60000){top=Math.max(top,r.t);m.set(id(r),{user_id:uid,question_id:r.q,ts:r.t,domain:r.d,difficulty:r.df,correct:r.c,seconds:r.sec});}});
      var out=Array.from(m.values());
      for(var i=0;i<out.length;i+=500){
        var p=await fetch(base+'?on_conflict=user_id,question_id,ts',{method:'POST',headers:Object.assign({Prefer:'resolution=merge-duplicates,return=minimal'},head),body:JSON.stringify(out.slice(i,i+500))});
        if(!p.ok)throw new Error(p.status);
      }
      localStorage.setItem(mark,top);
      var all=[],page;
      do{var g=await fetch(base+'?select=question_id,ts,domain,difficulty,correct,seconds&order=ts.asc,question_id.asc&limit=1000&offset='+all.length,{headers:head});
        if(!g.ok)throw new Error(g.status);page=await g.json();all=all.concat(page);}while(page.length===1000);
      cloud[uid]=all.map(function(x){return{q:x.question_id,t:+x.ts,d:x.domain,df:x.difficulty,c:x.correct,sec:x.seconds};});
      note('Synced with your account');
    }catch(e){note('Sync unavailable, showing this browser’s data');}
    finally{busy=false;if(again){again=false;sync();}}
  }
  window.SFData={sync:sync,status:function(){return status;},
    rows:function(){var s=session(),m=new Map();((s&&cloud[s.user.id])||[]).concat(local()).forEach(function(r){m.set(id(r),r);});return Array.from(m.values());}};
  var timer;window.addEventListener('sf-log',function(){clearTimeout(timer);timer=setTimeout(sync,3000);});
  window.addEventListener('online',sync);
})();
