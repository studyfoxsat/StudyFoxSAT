// true = ժյուրիի demo՝ առանց վճարման և community-ի
window.SF_DEMO = true;
/*CLAUDE-CHANGE 34: AI tutor settings in ONE place. Leave baseUrl empty to use only the Supabase function 'studyfox-ai'.
  baseUrl   : OpenAI-compatible proxy, e.g. 'https://your-domain.com/v1'
  apiKey    : WARNING, anything here is visible to every visitor. Prefer a proxy that needs no key from the browser and set requireKey:false.
  requireKey: true = the proxy is used only when apiKey is set (old behaviour)
  timeoutMs : after this time the proxy is abandoned and the Supabase function answers instead */
window.SF_AI = window.SF_AI || { baseUrl: '', apiKey: '', model: 'auto', requireKey: true, timeoutMs: 25000 };
if (window.SF_DEMO) document.documentElement.classList.add('sf-demo');
