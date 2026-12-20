chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;
  if (msg.type === 'playMeow') {
    globalThis.PosturePalSound?.playMeow();
    sendResponse({ ok: true });
  }
});
