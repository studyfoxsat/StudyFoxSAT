(function(){
  function restore(){
    var header=document.querySelector('#root .sat-page-header');
    var button=header&&header.querySelector('.sat-upgrade-btn');
    if(header&&button){
      header.style.setProperty('display','block','important');
      button.style.setProperty('display','inline-flex','important');
      button.style.setProperty('visibility','visible','important');
      button.style.setProperty('pointer-events','auto','important');
      button.style.setProperty('z-index','8001','important');
    }
    var clone=document.querySelector('#root .sat-topnav .sf-upg-clone');
    if(clone)clone.style.setProperty('display','none','important');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',restore);else restore();
  new MutationObserver(restore).observe(document.documentElement,{childList:true,subtree:true});
})();
