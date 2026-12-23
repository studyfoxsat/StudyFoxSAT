(function(){
  var errs=[];
  window.addEventListener('error',function(e){errs.push((e.message||'error')+(e.lineno?' @'+e.lineno+':'+e.colno:''))});
  window.addEventListener('unhandledrejection',function(e){errs.push('promise: '+(e.reason&&e.reason.message||e.reason))});
  function esc(x){return String(x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function show(why){
    var r=document.getElementById('root');
    if(r&&r.childNodes.length)return;
    var d=document.createElement('div');
    d.style.cssText='font:16px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;padding:24px;max-width:560px;margin:0 auto;color:#1d1033';
    d.innerHTML='<h2 style="margin:0 0 8px">StudyFox could not start</h2>'+
      '<p>Your browser may be too old or blocked something. Please update iOS / your browser, open the app from its https:// link in Safari (not from a downloaded file), and turn off Private Browsing.</p>'+
      '<p style="font-size:13px;color:#6b5a8a;word-break:break-word">'+esc(why)+'<br>'+(errs.map(esc).join('<br>')||'no error captured')+'<br>'+esc(navigator.userAgent)+'</p>'+
      '<button onclick="location.reload()" style="padding:10px 18px;border-radius:999px;border:0;background:#7a2ff0;color:#fff;font-size:15px">Reload</button>';
    document.body.appendChild(d);
  }
  window.addEventListener('load',function(){setTimeout(function(){show('Startup check')},6000)});
  if(!('noModule' in HTMLScriptElement.prototype)){document.addEventListener('DOMContentLoaded',function(){show('Browser too old (no ES modules)')})}
})();
