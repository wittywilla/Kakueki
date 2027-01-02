// Stands in for a Kakueki server inside the page: the app asks as usual, and everything is answered from this device. Loaded before app.js.
import { createStore } from './store.js';
import { createStudy, Fail } from './study.js';
import { createVoice } from './voice.js';
const real = globalThis.fetch.bind(globalThis), here = new URL(location.href), file = async f => { const r = await real('/local/' + f); if (!r.ok) throw new Error(`${f} answered ${r.status}`); return r.json(); };
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } }), line = createVoice('/voice.bin', real); let starting = null;
const study = () => starting ??= Promise.all([file('course.json'), file('about.json')]).then(([course, about]) => createStudy({ course, about, file, store: createStore(), heard: line.has })).catch(e => { starting = null; throw e; });
// Out of sight, everything a parent opened locks again, whatever the page does.
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') starting?.then(s => s('POST', 'controls/close', {}, here)).catch(() => {}); });
// Asks the system not to clear progress when space runs low.
try { navigator.storage?.persist?.().catch(() => {}); } catch {}

// A line the owner of a connected server wrote. It comes from there the first time (client/sync.js), and stays here for when there's no connection.
async function written(text, kana, role) {
  const s = await study(), key = [text, kana, role || ''].join('|'), had = await s('GET', 'sync/line', {}, new URL('/?' + new URLSearchParams({ key }), here)); let got = had.data;
  if (!got) { got = await globalThis.kakuekiLine?.({ text, kana, role }).catch(() => null); if (!got?.data) return null; await s('POST', 'sync/line', { key, data: got }, here).catch(() => {}); }
  return new Response(Uint8Array.from(atob(got.data), c => c.charCodeAt(0)), { headers: { 'Content-Type': got.type } });
}
async function say(q) {
  const text = q.get('text') || '', kana = q.get('kana') || ''; if (!text || text.length > 400 || kana.length > 60 || !/^[ァ-ヶー'\/、]*$/.test(kana)) throw new Fail(400, 'Nothing to read out.');
  const b = await line(text, kana, q.get('role')) || await written(text, kana, q.get('role')); if (!b) throw new Fail(404, 'There\'s no recording of this yet.'); return b instanceof Response ? b : new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } });
}
const sorry = e => (e?.name === 'VersionError' ? 'Your progress was saved by a newer version of Kakueki. Update the app to open it.' : e?.name === 'QuotaExceededError' ? 'There isn\'t enough free space on this device to save that. Make some room, then try again.' : 'Something went wrong on this device. Close Kakueki and open it again.');
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input instanceof Request ? input.url : input, here); if (url.protocol !== here.protocol || url.host !== here.host) return real(input, init);
  if (/^\/strokes\/\w+\.json$/.test(url.pathname)) return real('/local' + url.pathname); if (!url.pathname.startsWith('/api/')) return real(input, init);
  try {
    const name = url.pathname.slice(5); if (name === 'content') { const own = await (await study())('GET', 'content', {}, url); return own ? new Response(own, { headers: { 'Content-Type': 'application/json' } }) : real('/local/content.json'); } if (name === 'tts') return await say(url.searchParams);
    return json(await (await study())(init.method || 'GET', name, init.body ? JSON.parse(init.body) : {}, url));
  } catch (e) { if (!e.status) console.error(e); return json({ error: e.status ? e.message : sorry(e), ...e.more, inside: true }, e.status || 500); }
};
