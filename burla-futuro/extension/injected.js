// Injected into page context (to capture page's fetch/XHR).
(function(){
  try{
    const origFetch = window.fetch;
    window.fetch = function(input, init){
      try{ window.postMessage({ type: 'sala_intercept', kind: 'fetch', url: typeof input === 'string' ? input : (input && input.url), init: init || null, timestamp: Date.now() }, '*'); }catch(e){}
      return origFetch.apply(this, arguments);
    };

    const origXOpen = XMLHttpRequest.prototype.open;
    const origXSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url){ this._sala_method = method; this._sala_url = url; return origXOpen.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function(body){
      try{ window.postMessage({ type: 'sala_intercept', kind: 'xhr', method: this._sala_method || null, url: this._sala_url || null, body: body || null, timestamp: Date.now() }, '*'); }catch(e){}
      return origXSend.apply(this, arguments);
    };

    // Also capture fetch responses (best-effort): wrap Response.prototype.text to observe body
    const OrigResponseText = Response.prototype.text;
    Response.prototype.text = function(){
      const p = OrigResponseText.apply(this, arguments);
      p.then(t=>{
        try{ window.postMessage({ type: 'sala_intercept', kind: 'response', url: this.url, status: this.status, body_snippet: t && t.slice(0,2000), timestamp: Date.now() }, '*'); }catch(e){}
      }).catch(()=>{});
      return p;
    };
  }catch(e){ console.error('Injection error', e); }
})();
