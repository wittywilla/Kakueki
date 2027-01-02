// When an answer from the server says a stamp was earned, it's pressed onto a slip of paper at the edge of the screen. It never stops what you're doing, and waits until a lesson or a game is over.
import { h, S } from './core.js';
import { sfx } from './sound.js';
import { find, print, special } from './my-stamps.js';
import { jp } from './core.js';
const waiting = []; let slip = null, timer = 0;
const busy = () => document.body.classList.contains('playing') || document.querySelector('dialog[open]') || document.hidden;
addEventListener('kk-stamps', e => {
  if (!S.data || !S.content) return; for (const r of e.detail) { (S.data.stamps ??= {})[r.id] ??= r.ts; if (r.stamp) { const l = S.data.ownStamps?.list; if (l && !l.some(s => s.id === r.id)) l.push(r.stamp); } waiting.push(r.id); } next();
});
function next() {
  clearTimeout(timer); if (slip || !waiting.length) return; if (busy()) { timer = setTimeout(next, 700); return; }
  // The end of a side quest already shows its own stamp landing.
  const ids = waiting.splice(0), on = new Set([...document.querySelectorAll('[data-stamp-shown]')].map(x => x.dataset.stampShown)), fresh = ids.filter(id => !on.has(id)).map(find).filter(Boolean); if (!fresh.length) return;
  if (fresh.length > 3) return show(h('div.slipbody', h('span.slipfan', fresh.slice(-3).map(s => print(s))), h('div', h('p.kicker', 'Your stamp book'), h('strong', `${fresh.length} stamps are waiting for you`), h('p', 'You’ve earned them all already.'))), '#/stamps/front', 'Open your stamp book', fresh.some(special));
  const s = fresh.shift(); waiting.unshift(...fresh.map(x => x.id)); show(h('div.slipbody', h('span.slam', print(s)), h('div', h('p.kicker', special(s) ? `New stamp in ${special(s).toLowerCase()}!` : 'New stamp!'), s.ja && h('strong', { lang: 'ja' }, jp(s.ja)), h(s.ja ? 'p' : 'strong', s.en))), '#/stamps/see/' + encodeURIComponent(s.id), 'See it in your book', !!special(s));
}
function show(body, href, label, shiny) {
  const close = () => { clearTimeout(end); slip?.remove(); slip = null; timer = setTimeout(next, 350); }; let end = 0; const wait = () => { clearTimeout(end); end = setTimeout(close, 9000); };
  slip = h('aside.slip' + (shiny ? '.shiny' : ''), { 'aria-label': 'New stamp', onpointerenter: () => clearTimeout(end), onpointerleave: wait, onfocusin: () => clearTimeout(end), onfocusout: wait, onkeydown: e => e.key === 'Escape' && close() }, h('div', { role: 'status' }), h('a.btn', { href, onclick: close }, label), h('button.slipx', { type: 'button', 'aria-label': 'Close', onclick: close }, '×'));
  document.body.append(slip); requestAnimationFrame(() => slip?.firstChild.append(body)); // into a region that's already there, so screen readers say it
  sfx(shiny ? 'stamp-gold' : 'stamp-thud'); wait();
}
document.addEventListener('visibilitychange', next);
