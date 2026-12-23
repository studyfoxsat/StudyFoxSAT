(function(){
  'use strict';
  var rootSelector = '#root .studyfox-auth-root';
  function modeFor(root){
    var h = root.querySelector('.auth-header h1');
    var title = (h && h.textContent || '').trim().toLowerCase();
    if (title.indexOf('forgot password') >= 0) return 'forgot';
    if (title.indexOf('reset password') >= 0) return 'reset';
    if (title.indexOf('create account') >= 0) return 'register';
    return 'login';
  }
  function setHidden(el, hidden){
    if(!el) return;
    if(hidden) el.setAttribute('data-sf-mode-hidden','1');
    else el.removeAttribute('data-sf-mode-hidden');
  }
  function apply(){
    document.querySelectorAll(rootSelector).forEach(function(root){
      var mode = modeFor(root);
      root.querySelectorAll('.auth-email-login-form').forEach(function(el){setHidden(el,mode!=='login');});
      root.querySelectorAll('.auth-account-switch').forEach(function(el){setHidden(el,mode!=='login');});
      root.querySelectorAll('form').forEach(function(form){
        var id = form.querySelector('#login-email') ? 'login' : form.querySelector('#register-name') ? 'register' : form.querySelector('#forgot-email') ? 'forgot' : form.querySelector('#reset-code') ? 'reset' : '';
        if(id) setHidden(form,id!==mode);
      });
      root.querySelectorAll('.auth-google-area, .auth-divider').forEach(function(el){
        var parent = el.parentElement;
        if(!parent) return;
        var hasRegister = !!parent.querySelector('#register-name');
        var hasLogin = !!parent.querySelector('#login-email');
        if(hasRegister) setHidden(el,mode!=='register');
        else if(hasLogin) setHidden(el,mode!=='login');
      });
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',apply,{once:true}); else apply();
  new MutationObserver(apply).observe(document.documentElement,{childList:true,subtree:true});
})();
