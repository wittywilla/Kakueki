// Lets the connect screen ask the desktop app for things. It looks like Android's side of mobile/shared/connect.js, which then needs no changes.
// Each question is a script that the app writes, because the screen's own rules allow nothing else. The key is new each time the app opens, and no other page can read it.
(() => {
  const key = document.querySelector('meta[name="kakueki-key"]').content;
  globalThis.KakuekiAndroid = { post(ask) { const s = document.createElement('script'); s.src = `app?key=${key}&ask=${encodeURIComponent(ask)}`; s.onload = s.onerror = () => s.remove(); document.head.append(s); } };
  // The phone's words name a phone's settings. Only the Mac app gives this reason.
  KakuekiAddress.say.network = 'We couldn\'t reach that address. Check that the server computer is awake and on the same network. Then look in System Settings > Privacy & Security > Local Network and make sure Kakueki Lite is turned on.';
})();
