// Auto-sync for the full app: when it runs, and the part of Settings that shows it. client/rounds.js does one round, and server/SYNCING.md has the rules.
import './address.js';
import { S, api, flush, loadAll, toast } from './core.js';
import { sync as writing } from './write.js';
import { round } from './rounds.js';
import { asksPin, besides, ready } from './parental.js';
const { say } = globalThis.KakuekiAddress, ABLE = / KakuekiJoin\/1/, SOON = 5000, OFTEN = 5 * 60000, HOME = /^(localhost|127\.0\.0\.1|\[::1\])$/;

// The phone apps and the desktop app each have their own way to carry a request. A phone that only visits a desktop app has none.
export const canSync = () => ABLE.test(navigator.userAgent) && !!(S.user?.inside || (S.user?.desktop && S.user.owner && HOME.test(location.hostname)));
export const app = (what, more = {}) => { const ios = globalThis.webkit?.messageHandlers?.kakuekiJoin; if (ios) return ios.postMessage({ what, ...more }); if (globalThis.KakuekiJoin?.ask) return globalThis.KakuekiJoin.ask({ what, ...more }); return what === 'call' ? api('carry', more) : what === 'remote' ? api('remote', more) : Promise.resolve({}); };
// One server, spoken to from here. at.cookie is the sign-in.
export async function call(at, path, body) {
  let r; try { r = await app('call', { url: at.url, method: body ? 'POST' : 'GET', path: '/api/' + path, body: body ? JSON.stringify(body) : null, cookie: at.cookie || null }); } catch { r = { failed: 'timeout' }; }
  if (r.failed) throw Object.assign(new Error(say[r.failed] || say.timeout), { lost: true, failed: r.failed }); if (r.cookie) at.cookie = r.cookie; let d = null; try { d = JSON.parse(r.body); } catch {}
  if (r.status >= 502 && r.status <= 504) throw Object.assign(new Error(say.asleep), { lost: true }); if (!d) throw Object.assign(new Error(say.other), { lost: true }); if (r.status >= 400) throw Object.assign(new Error(d.error || 'Something went wrong on the server. Please try again.'), { status: r.status, data: d }); return d;
}

// What this device knows about its server: null, or { url, name, user, auto, last, state, why, … }. `waiting` is how many things it hasn't sent.
let L = null, waiting = 0, busy = null, timer = 0, fails = 0, stale = false, lately = null;
export const linked = () => L, status = () => ({ link: L, waiting, busy: !!busy, problem: lately });
const shout = () => dispatchEvent(new Event('kk-sync'));
// Asks the connected server something. Other pages use this too, and there a server with parental controls may ask for its PIN.
const quiet = async (path, body) => { if (!L) throw new Error('This app isn\'t connected to a server.'); const at = { url: L.url, cookie: L.cookie }, got = await call(at, path, body); if (L && at.cookie !== L.cookie) { L.cookie = at.cookie; await api('sync/link', { link: { cookie: at.cookie } }); } return got; };
export const ask = asksPin(quiet); besides(() => L && { link: L, ask: quiet, sync: () => syncNow(true) });
export async function look() { const s = await api('sync'); L = s.link; waiting = s.waiting; if (S.data && s.era !== undefined) S.data.era = s.era; shout(); return s; }
// Answers still on their way go in first, or they'd be left out.
export async function settled() { await flush(); await writing(); let q = []; try { q = JSON.parse(localStorage.getItem('kk-queue-' + (S.user?.name || '').toLowerCase())) || []; } catch {} if (q.length) throw new Error('Your last few answers aren\'t saved yet. Close Kakueki, open it again, and then try this.'); }

// New progress from elsewhere shows up on quiet pages only. Lessons, games and typing are never interrupted.
const QUIET = /^#?\/?$|^#\/(progress|library|station|games|tests)\b/, calm = () => QUIET.test(location.hash) && !document.body.classList.contains('playing') && !document.querySelector('dialog[open]') && !document.querySelector('#app input:focus, #app textarea:focus, #app select:focus');
export async function refresh(again = false) {
  if (again) stale = 'lessons'; else stale ||= true; if (!calm()) return; if (stale === 'lessons') S.content = null; stale = false; const y = scrollY, held = document.activeElement?.closest?.('#app .page') ? null : document.activeElement;
  try { await loadAll(); } catch { stale = true; return; } if (!calm()) return; dispatchEvent(new Event('kk-line')); dispatchEvent(new Event('kk-fresh')); scrollTo(0, y); if (held?.isConnected && held !== document.body) held.focus({ preventScroll: true });
}
addEventListener('hashchange', () => stale && setTimeout(() => stale && refresh(), 50));

const later = ms => { clearTimeout(timer); if (L?.auto && L.state !== 'apart') timer = setTimeout(() => syncNow(), ms); };
const TOLD = { replaced: 'This device now has the progress you chose on another device.', reset: 'Your progress was reset on the server and on this device.' };
// pressed: they asked for it, so what happened is always shown.
export function syncNow(pressed = false) {
  if (!canSync() || !L) return Promise.resolve(); return busy ??= (async () => {
    clearTimeout(timer); shout(); let wait = OFTEN;
    try {
      await settled(); const r = await round(api, quiet); lately = null; fails = 0; if (r.told) { toast(TOLD[r.told]); await api('sync/link', { link: { told: { why: r.told, at: Date.now() } } }); } if (r.changed || r.lessons) await refresh(!!r.lessons); if (r.told === 'reset' && /^#\/settings/.test(location.hash)) { await loadAll(); dispatchEvent(new Event('kk-line')); const p = document.querySelector('.pts'), n = S.data.wallet.points; if (p) { p.lastChild.textContent = `${n.toLocaleString()} pt`; p.setAttribute('aria-label', `IC card, ${n} points`); } } // the old points would stay at the top
      if (r.apart) dispatchEvent(new Event('kk-apart')); if (r.changed) await ready(); // the server's locks may be new
    } catch (e) {
      // An ordinary lost connection isn't a problem: everything waits here, and it tries again by itself.
      const kind = e.status === 401 ? 'signin' : e.status === 404 ? 'old' : e.lost ? 'away' : e.status === 423 ? 'locked' : 'other'; lately = { kind, text: e.message }; wait = e.status === 429 ? 60000 : Math.min(600000, 30000 * 2 ** fails++);
    } finally { busy = null; try { await look(); } catch {} later(wait); }
    return lately;
  })();
}
export const setAuto = async on => { await api('sync/link', { link: { auto: on } }); await look(); if (on) syncNow(); else clearTimeout(timer); };
// Nothing else may sync while they choose a copy or disconnect.
export async function alone(run) { clearTimeout(timer); while (busy) await busy; let done; busy = new Promise(r => { done = r; }); try { return await run(); } finally { busy = null; done(); lately = null; fails = 0; try { await look(); } catch {} later(OFTEN); } }

export async function startSync() {
  if (!canSync()) return; try { await look(); } catch { return; } globalThis.kakuekiLine = want => (L?.using ? ask('sync/line', want) : Promise.resolve(null)); if (L?.state === 'apart') dispatchEvent(new Event('kk-apart')); else if (L?.auto) syncNow();
}
addEventListener('kk-saved', e => { if (!L || /^(sync|carry|join|restore)/.test(e.detail)) return; if (!busy && L.state !== 'apart') later(SOON); else waiting++; });
addEventListener('online', () => { fails = 0; if (L?.auto) later(500); }); globalThis.document?.addEventListener('visibilitychange', () => { if (L?.auto && document.visibilityState === 'visible') later(500); });
