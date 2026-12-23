(function(){
  var t=0;
  function sync(){
    t=0;
    var nav=document.querySelector('#root .sat-topnav'); if(!nav)return;
    var orig=document.querySelector('#root .sat-page-header .sat-upgrade-btn');
    var clone=nav.querySelector('.sf-upg-clone');
    if(!orig){ if(clone)clone.remove(); return; }
    if(!clone){
      clone=document.createElement('button'); clone.type='button';
      clone.className=orig.className+' sf-upg-clone';
      clone.innerHTML=orig.innerHTML;
      clone.addEventListener('click',function(e){
        e.preventDefault();
        var o=document.querySelector('#root .sat-page-header .sat-upgrade-btn'); if(o)o.click();
      });
      nav.appendChild(clone);
    }
  }
  function later(){ if(!t)t=setTimeout(sync,150); }
  function start(){
    new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true});
    later(); setInterval(later,2000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start); else start();
})();
