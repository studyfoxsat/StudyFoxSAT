(function(){'use strict';
var sig='';
function build(){return;var pane=document.querySelector('.sfx-pane');if(!pane)return;
var hero=pane.querySelector('.sfx-hero'),fill=pane.querySelector('.sfx-fill'),lv=pane.querySelector('.sfx-lv'),sub=pane.querySelector('.sfx-sub'),nm=pane.querySelector('.sfx-name');
if(!hero||!fill||!lv||!sub)return;
var T=window.SFXT||[],m=lv.textContent.match(/(\d+)\s*\/\s*(\d+)/);if(!m)return;
var L=+m[1]-1,total=+m[2],last=L===total-1,pct=parseInt(fill.style.width)||0,xp=0,need=0,next='';
var s=sub.textContent,a=s.match(/^(\d[\d,]*)\s*XP total/),b=s.match(/^(\d[\d,]*)\s*XP to (.+?)\s*·/);
if(a){xp=+a[1].replace(/,/g,'')}else if(b){need=+b[1].replace(/,/g,'');next=b[2];xp=(T[L+1]||0)-need}
var unlocked=pane.querySelectorAll('.sfx-card.done,.sfx-card.cur').length;
var key=[L,pct,xp,unlocked].join('|'),box=pane.querySelector('.sfx-stats');
if(box&&key===sig)return;sig=key;
if(!box){box=document.createElement('div');box.className='sfx-stats';hero.insertAdjacentElement('afterend',box)}
box.innerHTML='<div class="sfx-stat"><div class="sfx-ring" style="--p:'+(+pct||0)+'"><b>'+(+pct||0)+'%</b></div><div><span>Level progress</span><strong>'+(last?'Exam ready':need+' XP left')+'</strong></div></div>'
+'<div class="sfx-stat"><div><span>Total XP</span><strong>'+xp.toLocaleString()+'</strong></div></div>'
+'<div class="sfx-stat"><div><span>Ranks unlocked</span><strong>'+unlocked+' / '+total+'</strong></div></div>'
+'<div class="sfx-stat"><div><span>'+(last?'Final rank':'Next rank')+'</span><strong>'+(last?(nm?nm.textContent:'King Fox'):next)+'</strong></div></div>'}
new MutationObserver(function(){build()}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('click',function(){setTimeout(build,120)});setTimeout(build,400)})();
