(function(){
var bar=document.getElementById('sf-offline');function net(){bar.hidden=navigator.onLine!==false}
addEventListener('online',net);addEventListener('offline',net);net();
var queued=false;function label(){queued=false;
document.querySelectorAll('.sat-topnav .sat-nav-item').forEach(function(b){var t=b.querySelector('.sat-nav-item-label');if(t&&!b.getAttribute('aria-label')){b.setAttribute('aria-label',t.textContent);b.title=t.textContent}});
var c=document.querySelector('.composer-input');if(c&&!c.getAttribute('aria-label'))c.setAttribute('aria-label','Message to the SAT tutor');
var m=document.getElementById('mlx');if(m&&!m.getAttribute('aria-label'))m.setAttribute('aria-label','Answer Predictor')}
new MutationObserver(function(){if(!queued){queued=true;requestAnimationFrame(label)}}).observe(document.body,{childList:true,subtree:true});label()})();
