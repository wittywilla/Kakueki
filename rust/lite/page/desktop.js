// Lets the connect screen ask the desktop app for things. It looks like Android's side of mobile/shared/connect.js, which then needs no changes.
// Each question is a script that the app writes, because the screen's own rules allow nothing else. The key is new each time the app opens, and no other page can read it.
(() => {
  const key = document.querySelector('meta[name="kakueki-key"]').content;
  globalThis.KakuekiAndroid = { post(ask) { const s = document.createElement('script'); s.src = `app?key=${key}&ask=${encodeURIComponent(ask)}`; s.onload = s.onerror = () => s.remove(); document.head.append(s); } };
  // On Linux the page starts before the window has its size. WebKit then keeps the heights that words had in a tiny window, so nothing is laid out until there's room.
  const all = document.documentElement.style, room = () => { if (innerWidth >= 300) { all.display = ''; removeEventListener('resize', room); } }; if (innerWidth < 300) { all.display = 'none'; addEventListener('resize', room); setTimeout(() => { all.display = ''; }, 3000); }
  // The phone's words name a phone's settings. Only the Mac app gives this reason.
  const why = KakuekiAddress.say.network = 'We couldn\'t reach that address. Check that the server computer is awake and on the same network. If it is, look in System Settings > Privacy & Security > Local Network, and check that Kakueki Lite is turned on.';
  // A way there, under those words, wherever the screen shows them.
  addEventListener('DOMContentLoaded', () => { for (const p of [document.getElementById('problem'), document.getElementById('why')]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Open System Settings'; b.hidden = true; b.onclick = () => KakuekiAndroid.post(JSON.stringify({ id: 0, what: 'settings' })); p.after(b);
    new MutationObserver(() => { b.hidden = p.hidden || p.textContent !== why; }).observe(p, { childList: true, attributes: true, characterData: true, subtree: true });
  } });
})();
