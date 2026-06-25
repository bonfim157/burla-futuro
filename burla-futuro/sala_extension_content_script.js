// Content script: injects page script and forwards messages to background
(function(){
  // inject script file hosted by the extension
  try{
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('sala_extension_injected.js');
    s.onload = function(){ this.remove(); };
    (document.head||document.documentElement).appendChild(s);
  }catch(e){ console.error('Injection failed', e); }

  window.addEventListener('message', event => {
    if (!event.data || event.data.type !== 'sala_intercept') return;
    // forward to background
    try{ chrome.runtime.sendMessage({ from: 'content', payload: event.data }); }catch(e){ }
  }, false);
})();
