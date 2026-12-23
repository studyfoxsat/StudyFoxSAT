(function(){var off=['Analytics','University Analyzer','Reports'],queued=false;
function hide(){queued=false;document.querySelectorAll('.sat-root button').forEach(function(b){if(/sat-nav/.test(b.className)&&off.indexOf(b.textContent.trim())>=0)b.style.setProperty('display','none','important')})}
new MutationObserver(function(){if(!queued){queued=true;requestAnimationFrame(hide)}}).observe(document.body,{childList:true,subtree:true});hide()})();
