// The moving parts of the guides: search, the menu, copy buttons and "On this page". Without this file, every guide can still be read.
import { search, tidy } from './search.js';
const $ = s => document.querySelector(s), up = document.body.dataset.up, root = document.documentElement;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
// On a Kakueki server, the guides follow the light or dark look chosen in the app.
try { const t = JSON.parse(localStorage.getItem('kk-state') || '{}')?.settings?.theme; if (t === 'light' || t === 'dark') root.dataset.theme = t; } catch {}
root.classList.add('js');

// The list of guides is always beside the page on a wide screen, and behind a button on a narrow one.
const menu = $('.menu'), side = $('.side'), found = $('.found'), form = $('.find'), box = $('#q'), list = $('.found ul'), count = $('#count');
const openMenu = on => { side.classList.toggle('open', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Guides'; root.classList.toggle('held', on); if (on) { shut(); side.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); } };
menu.hidden = false; menu.onclick = () => { const on = menu.getAttribute('aria-expanded') !== 'true'; openMenu(on); if (on) side.querySelector('a').focus({ preventScroll: true }); };

// Search. The words come down the first time someone needs them.
let rows = null, asking = null; form.hidden = false;
const load = () => (asking ||= fetch(up + 'search.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { rows = d; }, () => { asking = null; throw new Error('Search isn\'t working right now. Check your connection, then try again.'); }));
const mark = (text, words) => { const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'); return text.split(re).filter(Boolean).map((t, i) => (words.includes(t.toLowerCase()) ? el('mark', '', t) : t)); };
function shut() { found.hidden = true; root.classList.remove('finding'); }
async function look() {
  const q = box.value; if (!tidy(q)) return shut(); openMenu(false); try { await load(); } catch (e) { list.replaceChildren(); count.textContent = e.message; found.hidden = false; return; } if (q !== box.value) return;
  const hits = search(rows, q), words = tidy(q).split(' '); found.hidden = false; root.classList.add('finding'); count.textContent = tidy(q).length < 2 && !hits.length ? 'Keep typing…' : hits.length ? `${hits.length === 12 ? 'The best 12' : hits.length} ${hits.length === 1 ? 'result' : 'results'}` : `Nothing found for “${q.trim()}”. Try a shorter or simpler word.`;
  list.replaceChildren(...hits.map(h => { const a = el('a', '', el('strong', '', ...mark(h.head, words)), el('small', '', h.guide), el('span', '', ...mark(h.text, words))); a.href = up + h.path + (h.id ? '#' + h.id : ''); return el('li', '', a); })); found.scrollTop = 0;
}
box.addEventListener('focus', () => { load().catch(() => {}); if (box.value) look(); }); box.addEventListener('input', look);
form.addEventListener('submit', e => { e.preventDefault(); list.querySelector('a')?.click(); });
addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); box.focus(); box.select(); return; }
  if (e.key === 'Escape') { if (!found.hidden) { shut(); box.focus(); shut(); } else if (side.classList.contains('open')) { openMenu(false); menu.focus(); } return; }
  const links = [...list.querySelectorAll('a')], at = links.indexOf(document.activeElement); if (found.hidden || !['ArrowDown', 'ArrowUp'].includes(e.key) || (at < 0 && document.activeElement !== box)) return;
  e.preventDefault(); const next = at + (e.key === 'ArrowDown' ? 1 : -1); (next < 0 ? box : links[Math.min(next, links.length - 1)])?.focus();
});
list.addEventListener('click', e => { if (e.target.closest('a')) shut(); });
document.addEventListener('click', e => { if (!found.hidden && !e.target.closest('.found,.find')) shut(); if (e.target.closest('.side a')) openMenu(false); });
document.addEventListener('focusin', e => { if (!found.hidden && !e.target.closest('.found,.find')) shut(); });

// Copy buttons. The older way still works over plain http, where a page isn't given the clipboard.
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch {} const t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); try { return document.execCommand('copy'); } catch { return false; } finally { t.remove(); } }
const said = el('p', 'vh'); said.setAttribute('role', 'status'); document.body.append(said);
for (const b of document.querySelectorAll('.copy')) { b.hidden = false; b.onclick = async () => { const pre = b.parentNode.querySelector('pre'), ok = await copy(pre.textContent); b.focus({ preventScroll: true }); if (!ok) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } said.textContent = b.textContent = ok ? 'Copied' : 'Selected'; setTimeout(() => { b.textContent = 'Copy'; said.textContent = ''; }, 2000); }; }

// "On this page" is open where there's room for it, and shows where you are.
const toc = $('.toc'); if (toc) {
  const wide = matchMedia('(min-width:1240px)'), set = () => { toc.open = wide.matches; }; set(); wide.addEventListener('change', set); toc.addEventListener('click', e => { if (e.target.closest('a') && !wide.matches) toc.open = false; });
  const links = new Map([...toc.querySelectorAll('a')].map(a => [decodeURIComponent(a.hash.slice(1)), a])), heads = [...links.keys()].map(id => document.getElementById(id)); let on = null, due = false;
  const spy = () => { due = false; let now = null; for (const h of heads) { if (h.getBoundingClientRect().top > innerHeight * .3) break; now = h; } const a = now && links.get(now.id); if (a === on) return; on?.removeAttribute('aria-current'); (on = a)?.setAttribute('aria-current', 'true'); };
  addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(spy); } }, { passive: true }); spy();
}
// A link to something folded away unfolds it first.
const unfold = () => { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))), d = t?.closest('details:not(.toc)'); if (d && !d.open) { d.open = true; t.scrollIntoView(); } }; addEventListener('hashchange', unfold); unfold();
