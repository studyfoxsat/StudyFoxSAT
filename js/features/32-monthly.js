
(function(){
  var NAMES={ALG:'Algebra',ADV:'Advanced math',PSD:'Problem solving and data',GEO:'Geometry',CS:'Craft and structure',IN:'Ideas',EI:'Expression',SEC:'Conventions'};
  var host=null,sample=false,sel=null;
  function key(t){var x=new Date(t);return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();}
  function ago(n){var x=new Date();return new Date(x.getFullYear(),x.getMonth(),x.getDate()-n).getTime();}
  function demo(){var o=[],d=Object.keys(NAMES);for(var a=75;a>=0;a--){if(a%6===3)continue;for(var i=0;i<5+a%7;i++)o.push({d:d[(i+a)%8],c:(i*37+a*11)%100<80-a/3?1:0,sec:45+a%30,t:ago(a)+36e5});}return o;}
  function group(rows,fn){var g={};rows.forEach(function(r){if(!r.t)return;var k=fn(r.t),b=g[k]||(g[k]={n:0,ok:0,sec:0,d:{}});b.n++;b.ok+=r.c;b.sec+=r.sec||0;var q=b.d[r.d]||(b.d[r.d]=[0,0]);q[0]++;q[1]+=r.c;});return g;}
  function pct(b){return Math.round(100*b.ok/b.n);}
  function delta(a,b){if(!a||!b)return 'nothing to compare yet';var v=pct(a)-pct(b);return (v>0?'+':'')+v+' points';}
  function date(t,o){return new Date(t).toLocaleDateString('en-US',o);}
  function draw(){
    if(!host||!host.isConnected)return;
    var rows=sample?demo():(window.SFData?window.SFData.rows():[]);
    var days=group(rows,key),mon=group(rows,function(t){var x=new Date(t);return new Date(x.getFullYear(),x.getMonth(),1).getTime();});
    var day=sel==null?ago(0):sel,cur=days[day];
    var past=Object.keys(days).map(Number).filter(function(k){return k<day;}).sort(function(a,b){return b-a;}),prev=days[past[0]];
    var x=new Date(day),week={n:0,ok:0};
    for(var i=1;i<=7;i++){var w=days[new Date(x.getFullYear(),x.getMonth(),x.getDate()-i).getTime()];if(w){week.n+=w.n;week.ok+=w.ok;}}
    var streak=0,s=days[ago(0)]?0:1;while(days[ago(s)]){streak++;s++;}
    var max=1,list=[];for(var j=29;j>=0;j--){var t=ago(j);list.push(t);if(days[t])max=Math.max(max,days[t].n);}
    var diff=function(a,b){if(!a||!b)return '<span class="big">–</span><small>Nothing to compare yet</small>';var v=pct(a)-pct(b);return '<span class="big '+(v>0?'up':v<0?'down':'')+'">'+(v>0?'▲ +':v<0?'▼ ':'')+v+'</span><small>percentage points</small>';};
    var wk=week.n?week:null,head=!cur?'Your trail starts with one question':!prev?'First day on the trail':pct(cur)>pct(prev)?'You are climbing':pct(cur)<pct(prev)?'A tougher day. Review the misses':'Holding steady';
    if(!cur&&rows.length)head='No answers on this day';
    var h='<div class="mr">'+(sample?'<p><b>Sample data for demonstration, not a real student.</b></p>':'')+
      '<div class="hero"><div class="ring" style="--p:'+(cur?pct(cur):0)+'"><div><b>'+(cur?pct(cur)+'%':'–')+'</b><small>correct</small></div></div><div>'+
      '<small>'+date(day,{weekday:'long',month:'long',day:'numeric'})+'</small><h2>'+head+'</h2><div class="chips"><span>'+(cur?cur.n:0)+' answers</span><span>'+Math.round(cur?cur.sec/60:0)+' min</span><span>🔥 '+streak+' day streak</span></div></div></div>'+
      '<div class="grid"><div class="card"><h3>Previous active day</h3>'+diff(cur,prev)+'</div><div class="card"><h3>Previous 7 days</h3>'+diff(cur,wk)+'</div></div>'+
      '<div class="card"><h3>Last 30 days</h3><small>Taller means more answers. Select a day.</small><div class="days">'+
      list.map(function(t){var b=days[t],l=date(t,{month:'short',day:'numeric'})+(b?': '+b.n+' answers, '+pct(b)+'% correct':': no answers');
        return '<button type="button" data-d="'+t+'" title="'+l+'" aria-label="'+l+'" aria-pressed="'+(t===day)+'"><i class="'+(b?'on':'')+'"'+(b?' style="height:'+100*b.n/max+'%"':'')+'></i></button>';}).join('')+'</div></div>';
    var keys=Object.keys(mon).map(Number).sort(function(a,b){return b-a;});
    h+='<div class="card"><h3>Month by month</h3>'+(keys.length?keys.map(function(k,n){var b=mon[k],p=mon[keys[n+1]];
      return '<div class="month"><b>'+date(k,{month:'short',year:'numeric'})+'</b><div class="bar"><span style="width:'+pct(b)+'%"></span></div><b>'+pct(b)+'%</b><small>'+b.n+' answers, '+Math.round(b.sec/60)+' min'+(p?', '+delta(b,p)+' from '+date(keys[n+1],{month:'long'}):'')+'</small></div>';}).join(''):'<small>No answers yet. Solve a question in the Question Bank.</small>')+'</div>';
    var m=window.SFML_INST;
    if(!sample&&m&&rows.length)h+='<div class="card"><h3>Focus next</h3>'+m.weakTopics(3).map(function(w){var v=Math.round(w.mastery*100);return '<div class="month"><b>'+(NAMES[w.domain]||w.domain)+'</b><div class="bar"><span style="width:'+v+'%"></span></div><b>'+v+'%</b></div>';}).join('')+'</div>';
    host.innerHTML=h+'<button type="button" class="alt" data-s="1">'+(sample?'Show my results':'Show sample data')+'</button> <small>'+(window.SFData?window.SFData.status():'')+'</small></div>';
  }
  window.SFMonthly={mount:function(el){
    if(host!==el){host=el;sel=null;sample=false;el.onclick=function(e){var b=e.target.closest('[data-d],[data-s]');if(!b)return;if(b.dataset.s){sample=!sample;sel=null;}else sel=+b.dataset.d;draw();};}
    draw();if(window.SFData&&!el.dataset.synced){el.dataset.synced=1;window.SFData.sync();}}};
  window.addEventListener('sf-data',draw);window.addEventListener('sf-log',draw);window.addEventListener('storage',draw);
})();
