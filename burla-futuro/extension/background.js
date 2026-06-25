// Background service worker: collect intercepted events and export JSON on action click
let store = [];

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.from === 'content' && msg.payload) {
    const entry = { payload: msg.payload, url: sender.tab ? sender.tab.url : null, received_at: Date.now() };
    store.push(entry);
    // keep store bounded
    if (store.length > 10000) store.shift();
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  try{
    const data = { exported_at: Date.now(), items: store };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const filename = `sala_intercepts_${Date.now()}.json`;
    // Use downloads API
    chrome.downloads.download({ url, filename }, id => {
      // revoke after a short delay
      setTimeout(()=>URL.revokeObjectURL(url), 20000);
    });
  }catch(e){ console.error(e); }
});
