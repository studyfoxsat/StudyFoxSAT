(function(){
var KEEP=['About the project','Tutor responses','Appearance','Default quiz difficulty','Exam date','Target score','Daily study goal','Daily study reminders','Reminder time','Export my progress','Help & Support','Change password','Log out'];
var busy=false;
function apply(){
  if(busy)return;busy=true;
  try{
    var pane=document.querySelector('.settings-pane');if(!pane)return;
    pane.querySelectorAll('.settings-row').forEach(function(r){
      var l=r.querySelector('.settings-row-label'),t=((l?l.textContent:r.textContent)||'').trim();
      var ok=KEEP.some(function(k){return t.indexOf(k)===0});
      r.style.display=ok?'':'none';
    });
    pane.querySelectorAll('.settings-card').forEach(function(c){
      var any=[].some.call(c.querySelectorAll('.settings-row'),function(r){return r.style.display!=='none'});
      c.style.display=any?'':'none';
      var p=c.previousElementSibling;
      if(p&&p.classList.contains('settings-section-label'))p.style.display=any?'':'none';
    });
    ['.settings-toolbar','.settings-tabs','.settings-search','.settings-version'].forEach(function(q){
      pane.querySelectorAll(q).forEach(function(e){e.style.display='none'});
    });
  }finally{busy=false}
}
new MutationObserver(apply).observe(document.documentElement,{childList:true,subtree:true});
apply();
})();
