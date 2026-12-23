/* Softens EVERY heavy white/ink border and hard "ink" drop-shadow anywhere in the app (all pages, all inner cards),
   no matter which CSS rule created it. Runs after each UI change. */
(function(){
  var SOFT='color-mix(in srgb, var(--rule, #3a2a66) 45%, transparent)';
  var obs,probe,ink='',timer=0,SIDES=['Top','Right','Bottom','Left'];
  function rgba(c){var m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;var p=m[1].split(/[ ,\/]+/).map(parseFloat);return{r:p[0],g:p[1],b:p[2],a:p.length>3&&!isNaN(p[3])?p[3]:1}}
  function heavy(c){var o=rgba(c);if(!o||o.a<.5)return false;
    if(ink&&c.replace(/\s/g,'')===ink)return true;           // exactly the --ink colour
    return o.r>225&&o.g>225&&o.b>225;}                         // (near) white
  function getInk(){if(!probe){probe=document.createElement('i');probe.style.cssText='position:absolute;visibility:hidden;color:var(--ink)';}
    var root=document.querySelector('#root .sat-root')||document.body;root.appendChild(probe);
    ink=getComputedStyle(probe).color.replace(/\s/g,'');}
  function scan(){
    timer=0;var root=document.getElementById('root');if(!root)return;getInk();
    var els=root.querySelectorAll('*');
    for(var i=0;i<els.length;i++){var e=els[i];
      if(e.namespaceURI!=='http://www.w3.org/1999/xhtml'||e===probe||e.classList.contains('qb-chip'))continue; /* chips are styled by CSS */
      var cs=getComputedStyle(e),ch=false;
      for(var s=0;s<4;s++){var side=SIDES[s];
        if(parseFloat(cs['border'+side+'Width'])>0&&cs['border'+side+'Style']!=='none'&&heavy(cs['border'+side+'Color'])){
          e.style.setProperty('border-'+side.toLowerCase()+'-color',SOFT,'important');ch=true}}
      var bs=cs.boxShadow;
      if(bs&&bs!=='none'&&/\)\s+0px\s+[1-9]\d*px\s+0px(\s+0px)?(,|$)/.test(bs.split(/,(?![^(]*\))/).map(function(x){return x.trim()}).join(',')) && bs.replace(/\s/g,'').indexOf(ink)>-1){
        e.style.setProperty('box-shadow','none','important')}
    }
    if(probe&&probe.parentNode)probe.parentNode.removeChild(probe);
    if(obs)obs.takeRecords(); /* our own probe must not retrigger the scan (endless loop) */
  }
  function later(){if(!timer)timer=setTimeout(scan,350)}
  function start(){
    (obs=new MutationObserver(function(m){for(var i=0;i<m.length;i++){if(m[i].target&&m[i].target.id==='sf-soften-borders')continue;later();break}}))
      .observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-theme']});
    later();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
