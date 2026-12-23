(function(){if(!window.SF_DEMO)return;const b=document.createElement('button');b.id='sf-demo-login';b.type='button';b.textContent='Demo login';
b.onclick=function(){let n='';try{n=(prompt('Student name','Demo Student')||'').trim()}catch(e){}n=n||'Demo Student';try{sessionStorage.setItem('sf_demo_user',JSON.stringify({id:'demo-'+n.toLowerCase(),name:n,email:'demo@studyfox.local',provider:'demo',role:'student'}));location.reload()}catch(e){b.textContent='This browser blocks demo login'}};
function sync(){const want=!!document.querySelector('.mk-root,.auth-form-panel');if(want&&!b.isConnected)document.body.append(b);else if(!want&&b.isConnected)b.remove()}
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});sync()})();
