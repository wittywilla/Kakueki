// Gives Kakueki's page window.kakuekiDevice. Only the main frame has it.
// The page can't call the app. It leaves a question here and rings; the app then reads the questions itself, and decides what to answer.
(() => {
  if (window.top !== window || window.kakuekiDevice) return;
  const waiting = new Map(), asks = []; let n = 0;
  // Another page may open at the same moment and drown out the ring, so it rings until somebody has come.
  const ring = () => { if (!asks.length) return; location.href = 'kakueki-ask:'; setTimeout(ring, 1000); };
  const ask = (what, more) => new Promise((yes, no) => { const id = ++n; waiting.set(id, [yes, no]); asks.push({ id, what, more }); if (asks.length === 1) ring(); });
  const fixed = (on, k, value) => Object.defineProperty(on, k, { value });
  fixed(window, 'kakuekiDevice', Object.freeze({
    reminds: 'open', // only while the app is running
    permissions: () => ask('permissions'), ask: name => ask('ask', String(name)), openSettings: name => ask('openSettings', String(name)),
    setReminders: ({ on, time, days } = {}) => ask('setReminders', { on, time, days }), studied: day => ask('studied', String(day)),
  }));
  fixed(window, '__kakuekiAsks', () => asks.splice(0, 8));
  fixed(window, '__kakuekiAnswer', (id, ok, value) => { const w = waiting.get(id); waiting.delete(id); if (w) ok ? w[0](value) : w[1](new TypeError(value)); });
})();
