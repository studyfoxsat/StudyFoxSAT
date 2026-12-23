(function(){
function fix(){try{
document.querySelectorAll('button:not([aria-label])').forEach(function(b){if(!(b.textContent||'').trim()&&!b.getAttribute('title')&&!b.getAttribute('aria-labelledby')){var c=(b.className||'')+'';b.setAttribute('aria-label',/send/.test(c)?'Send message':/close|x/.test(c)?'Close':/nav|tab/.test(c)?'Navigation':'Button')}});
document.querySelectorAll('input[type=date]:not([aria-label])').forEach(function(i){i.setAttribute('aria-label','Date')});
}catch(e){}}
var t;new MutationObserver(function(){clearTimeout(t);t=setTimeout(fix,150)}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;var d=document.querySelector('[role=dialog]');if(!d)return;var b=d.querySelector('[aria-label*=lose i],[class*=close],[class*=modal-x]');if(b){b.click();}});
})();
