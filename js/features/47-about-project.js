(function(){
var css='#sfa{box-sizing:border-box;width:min(720px,94vw);max-height:88vh;overflow:auto;padding:0;border:1px solid var(--rule,#e2d9f3);border-radius:20px;background:var(--surface,#fff);color:var(--ink,#1d1033);font:14.5px/1.6 var(--font-body,Inter,system-ui,sans-serif);box-shadow:0 24px 60px rgba(29,16,51,.45)}'
+'#sfa::backdrop{background:rgba(18,10,34,.7);backdrop-filter:blur(4px)}'
+'#sfa .bar{position:sticky;top:0;height:0;z-index:2}#sfa .bar .x{position:absolute!important;right:12px;top:12px;width:34px;height:34px;min-height:0;padding:0;margin:0;border:1px solid rgba(255,255,255,.5);border-radius:50%;background:#7a2ff0;color:#fff;font-size:20px;line-height:1;cursor:pointer}'
+'#sfa header{padding:30px 60px 26px 26px;background:var(--sf-grad,linear-gradient(135deg,#7a2ff0,#9a5cff 62%,#67adff));color:#fff}'
+'#sfa h2{font:700 28px/1.2 var(--font-display,inherit);margin:0 0 8px;color:#fff}#sfa header p{margin:0;color:#fff;max-width:52ch}'
+'#sfa h3{font:700 17px/1.3 var(--font-display,inherit);margin:28px 0 10px;color:var(--ink,#1d1033)}#sfa p{margin:6px 0}#sfa main{padding:0 26px 26px}'
+'#sfa .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}'
+'#sfa .c{background:var(--surface-alt,#f1ebfc);border:1px solid var(--rule,#e2d9f3);border-top:3px solid #9a5cff;border-radius:14px;padding:12px 14px;color:var(--ink-soft,#6b5f82)}#sfa .c b{display:block;margin-bottom:2px;color:var(--ink,#1d1033)}'
+'#sfa ol{list-style:none;counter-reset:s;margin:0;padding:0}#sfa ol li{counter-increment:s;display:flex;gap:12px;align-items:center;margin:8px 0}'
+'#sfa ol li::before{content:counter(s);flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--sf-grad,#7a2ff0);color:#fff;font-weight:700}'
+'#sfa ul{margin:6px 0;padding-left:20px}#sfa li::marker{color:#9a5cff}'
+'#sfa small{display:block;margin-top:24px;padding-top:14px;border-top:1px solid var(--rule,#e2d9f3);color:var(--ink-soft,#6b5f82)}'
+'#sfa .c img{display:block;width:72px;height:72px;object-fit:contain;margin-bottom:6px}#sfa .hf{float:right;width:110px;height:110px;object-fit:contain;margin:0 0 6px 12px}@media(max-width:520px){#sfa .hf{width:78px;height:78px}}'
+'#sfa details{border:1px solid var(--rule,#e2d9f3);border-radius:12px;padding:10px 14px;margin:8px 0;background:var(--surface-alt,#f1ebfc)}#sfa summary{cursor:pointer;font-weight:600}#sfa details[open] summary{margin-bottom:4px}'
+'#sfa[open]{animation:sfa-in .22s ease-out}@keyframes sfa-in{from{opacity:0;transform:translateY(12px)}}@media(prefers-reduced-motion:reduce){#sfa[open]{animation:none}}'
+'@media(max-width:520px){#sfa{width:100vw;max-width:100vw;max-height:92vh;margin-bottom:0;border-radius:20px 20px 0 0}#sfa header{padding-left:18px}#sfa main{padding:0 18px 22px}}'
+'#sfa button:focus-visible{outline:3px solid #67adff;outline-offset:2px}';
var cards=function(a){return '<div class="g">'+a.map(function(x){return '<div class="c"><b>'+x[0]+'</b>'+x[1]+'</div>'}).join('')+'</div>'};
var html='<div class="bar"><button type="button" class="x" data-x aria-label="Close">\u00d7</button></div><header><img class="hf" alt="" data-f="5"><h2>StudyFox</h2><p>SAT practice with an AI tutor. Learn, practice and understand your mistakes in one place.</p></header><main>'
+'<h3>What is StudyFox?</h3><p>StudyFox is a web platform for students preparing for the Digital SAT. It brings lessons, vocabulary, practice questions, timed tests and an AI tutor together, so you do not have to jump between different sites.</p>'
+'<h3>Who it is for</h3><p>Students taking the SAT for the first time, and those who want to raise an earlier score by working on weak topics.</p>'
+'<h3>Why we built it</h3>'+cards([['<img alt="" data-f="0">The problem','Personal SAT help is often expensive, and study materials are scattered.'],['<img alt="" data-f="13">Our goal','Give every student clear explanations and a visible path of progress.']])
+'<h3>What you can do</h3>'+cards([['<img alt="" data-f="3">Lessons','Step-by-step Math and English lessons, from number basics to advanced topics.'],['<img alt="" data-f="1">Vocabulary','Words with definitions and example sentences.'],['<img alt="" data-f="2">Practice questions','Reading & Writing and Math questions by topic and difficulty.'],['<img alt="" data-f="7">Practice tests','Timed, Bluebook-style tests to rehearse exam day.'],['<img alt="" data-f="12">AI tutor','Ask questions and work through problems with Fox.'],['<img alt="" data-f="10">Progress tracking','See your scores and how they change over time.'],['<img alt="" data-f="6">Achievements and levels','Earn rewards as you study and stay motivated.'],['<img alt="" data-f="8">Your study plan settings','Set your exam date, target score, daily goal and reminders.']])
+'<h3>A simple way to study</h3><ol><li>Set your exam date and target score.</li><li>Learn a topic in a lesson.</li><li>Practice it with questions and read the explanations.</li><li>Ask the AI tutor about anything still unclear.</li><li>Take a timed test and choose what to work on next.</li></ol>'
+'<h3>How the AI tutor works</h3><ol><li>You ask a question.</li><li>It is sent with tutoring instructions to the Claude Sonnet 4.6 model.</li><li>The answer appears in the chat.</li></ol><p>AI can make mistakes, so check important answers.</p>'
+'<h3>What we plan next</h3><ul><li>Review the accuracy of questions and explanations</li><li>Test the app with students and collect feedback</li><li>Build personal study plans around weak topics</li></ul>'
+'<h3>Common questions</h3>'+[['Is StudyFox an official College Board product?','No. It is an independent study tool, and its practice questions are not official test items.'],['Is it free?','There is a free tier with a daily limit on AI tutor questions. Pro and Premium plans offer more.'],['Does it work offline?','The AI tutor and sign-in need an internet connection.'],['What language does the tutor use?','Explanations are in English.']].map(function(x){return '<details><summary>'+x[0]+'</summary><p>'+x[1]+'</p></details>'}).join('')
+'<small>StudyFox is independent and not affiliated with or endorsed by College Board. Practice questions are not official test items.</small></main>';
function init(){
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var d=document.createElement('dialog');d.id='sfa';d.lang='en';d.innerHTML=html;
d.querySelectorAll('img[data-f]').forEach(function(i){var u=(window.SFXI||[])[i.dataset.f];if(u)i.src=u;else i.remove()});
document.body.appendChild(d);
function open(){var root=document.querySelector('.sat-root')||document.body;if(d.parentNode!==root)root.appendChild(d);d.showModal();d.scrollTop=0}
function addRow(){
var pane=document.querySelector('.settings-pane');if(!pane||pane.querySelector('#sfa-card'))return;
var card=document.createElement('div');card.id='sfa-card';card.className='settings-card';card.style.marginTop='18px';
card.innerHTML='<button type="button" class="settings-row"><div class="settings-row-icon" aria-hidden="true"><b>i</b></div><div class="settings-row-body"><div class="settings-row-label">About the project</div><div class="settings-row-sub">What StudyFox is and how it helps</div></div><div class="settings-row-right" aria-hidden="true">\u203a</div></button>';
card.firstChild.onclick=open;
var acct=pane.querySelector('.sx-acct');
if(acct)acct.parentNode.insertBefore(card,acct);else pane.appendChild(card);
}
new MutationObserver(addRow).observe(document.documentElement,{childList:true,subtree:true});addRow();
d.querySelector('[data-x]').onclick=function(){d.close()};
d.addEventListener('click',function(e){if(e.target===d)d.close()});
d.addEventListener('keydown',function(e){e.stopPropagation()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
