// What the server's pages share: dates and sizes, asking for the password, buttons, panels, confirmations and pictures.
import { h, api, S, sheet, toast, copyText } from './core.js';
import { keyFor } from './account.js';
import { animal } from './art.js';
import { friendAt } from './diorama.js';

export const when = t => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'), day = t => (t ? new Date(t).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : 'Not yet'), clock = t => new Date(t).toLocaleTimeString('en-GB', { timeStyle: 'short' });
const midnight = t => new Date(t).setHours(0, 0, 0, 0);
// "Today", "Yesterday", a weekday, then the date.
export const near = t => { if (!t) return 'Not yet'; const n = Math.round((midnight(Date.now()) - midnight(t)) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }) : day(t); };
export const size = b => (b > 1e9 ? (b / 1e9).toFixed(b > 1e10 ? 0 : 1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(b > 1e7 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
export const plural = (n, w, many = w + 's') => `${n.toLocaleString('en')} ${n === 1 ? w : many}`;
// Small things remembered on this device only, such as a hidden checklist. Nothing here matters if it's lost.
export const note = { get: k => { try { return JSON.parse(localStorage.getItem('kk-sv-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kk-sv-' + k, JSON.stringify(v)); } catch {} } };

// Asks for the password only when the server wants it, then carries on with what was being done.
function unlock() {
  return new Promise(done => {
    let ok = false; const pw = h('input.type', { type: 'password', autocomplete: 'current-password', id: 'sv-pw', required: true }), err = h('p.err', { role: 'alert' }), go = h('button.btn.main.wide', 'Continue');
    const close = sheet('Confirm it\'s you', h('form.form.report', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; go.disabled = true; go.textContent = 'Checking…'; try { await api('admin/unlock', { key: await keyFor(S.user.name, pw.value) }); ok = true; close(); } catch (x) { err.textContent = x.status ? x.message : 'The server isn\'t answering. Try again in a moment.'; pw.select(); } finally { go.disabled = false; go.textContent = 'Continue'; } } }, h('h2', 'Confirm it\'s you'), h('p.muted', 'Enter your password to make changes. You won\'t be asked again for 15 minutes.'), h('input', { type: 'text', autocomplete: 'username', value: S.user.name, hidden: true }), h('label', { for: 'sv-pw' }, 'Password'), pw, err, go));
    cancel(); document.querySelector('#sheet-root dialog').addEventListener('close', () => done(ok)); pw.focus();
  });
}
const cancel = () => { const b = document.querySelector('#sheet-root .sheet-in>.btn:last-child'); b.textContent = 'Cancel'; return b; };
export async function call(path, body) { try { return await api('admin/' + path, body); } catch (e) { if (e.status === 423 && await unlock()) return api('admin/' + path, body); throw e; } }
// 423 means the password box was closed, so there's nothing to say.
export const oops = e => { if (e.status !== 423) toast(e.status ? e.message : 'The server isn\'t answering. Nothing was changed.'); };
// A button that's switched off while it works can't take the focus back, so it's handed back afterwards, to the same button on a page that was drawn again.
const refocus = b => { const at = document.activeElement, x = b.isConnected ? b : b.id && document.getElementById(b.id); if (x && (!at || at === document.body || at.classList.contains('page'))) x.focus({ preventScroll: true }); };
export const act = (label, fn, cls = '', more = {}) => h('button.btn' + cls, { type: 'button', ...more, onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await fn(b); } catch (x) { oops(x); } finally { b.disabled = false; refocus(b); } } }, label);
export const panel = (title, ...kids) => h('section.panel.form', h('h2', title), ...kids), facts = rows => h('dl.facts', rows.filter(Boolean).map(([k, v]) => h('div', h('dt', k), h('dd', v))));
// Every change that can't simply be changed back says what will happen first. danger: red, and the safe button has the focus. type: a name to type, for the few that lose something.
export const ask = (title, text, yes, { points = [], danger, type, above } = {}) => new Promise(done => {
  let ok = false; const word = type && h('input.type', { id: 'sv-word', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, oninput: () => { go.disabled = word.value.trim().toLowerCase() !== type.toLowerCase(); } }), go = h('button.btn.main.wide' + (danger ? '.svred' : ''), { disabled: !!type });
  go.append(yes); const close = sheet(title, h('form.svask', { onsubmit: e => { e.preventDefault(); ok = true; close(); } }, h('h2', title), above, text && h('p', text), points.length > 0 && h('ul.svpoints', points.map(([good, t]) => h('li', { class: good ? 'good' : 'mind' }, icon(good ? 'check' : 'alert'), h('span', t)))), type && [h('label', { for: 'sv-word' }, 'Type ', h('strong', type), ' to confirm'), word], go));
  const no = cancel(); document.querySelector('#sheet-root dialog').addEventListener('close', () => done(ok)); (word || (danger ? no : go)).focus();
});
export const toggle = (id, title, help, on, save, more) => h('label.switch', h('input', { type: 'checkbox', id, checked: on, ...more, onchange: async e => { const b = e.target, want = b.checked; b.disabled = true; try { await save(want); } catch (x) { b.checked = !want; oops(x); } finally { b.disabled = false; refocus(b); } } }), h('span', h('strong', title), h('small', help)));

const STEPS = 'The server is restarting. This page comes back by itself, usually in a few seconds.';
export async function comeBack(page, msg) {
  const say = h('p', STEPS), box = h('section.panel.svwait', { role: 'status' }, h('div.svspin', { 'aria-hidden': 'true' }), h('h1', msg), say); page.replaceChildren(box); page.focus({ preventScroll: true });
  await new Promise(r => setTimeout(r, 2500)); for (let i = 0; i < 90; i++) { if (!box.isConnected) return; if (await fetch('/api/status', { cache: 'no-store' }).then(r => r.ok, () => false)) return location.reload(); if (i === 20) say.textContent = 'Still waiting. A big update can take a minute.'; await new Promise(r => setTimeout(r, 1000)); }
  box.replaceChildren(h('h1', 'Kakueki hasn\'t come back yet'), h('p', 'Look at its window on the server computer. If it has stopped, start it again there, then try this page.'), h('button.btn.main', { type: 'button', onclick: () => location.reload() }, 'Try again'));
}
export async function restart(page) { if (!await ask('Restart Kakueki?', null, 'Restart', { points: [[0, 'Anyone studying loses the connection for a few seconds.'], [1, 'Their answers are kept, and sent when it\'s back.']] })) return; await call('restart', {}); comeBack(page, 'Restarting…'); }

// Links out, and text to copy. Without https the clipboard may be missing, so the text is selected instead.
export const out = (at, ...text) => h('a', { href: at, target: '_blank', rel: 'noopener' }, ...text, h('span.vh', ' (opens in a new tab)')), guide = (at, text) => h('p.svguide', out(at, text));
export const docs = (d, file, at = '') => `https://github.com/wittywilla/Kakueki/blob/${['nightly', 'testing'].includes(d.channel) ? d.channel : 'alpha'}/docs/${file}.md${at && '#' + at}`;
export const copyBtn = (text, what, pre) => h('button.btn', { type: 'button', 'aria-label': 'Copy ' + what, onclick: async () => { if (await copyText(text)) toast('Copied'); else { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Now copy it.'); } } }, 'Copy');
export const code = (text, what) => { const pre = h('pre.svcode', { tabindex: 0, role: 'group', 'aria-label': what }, text); return h('div.svcopy', pre, copyBtn(text, what, pre)); };
export const ruby = (base, kana) => h('ruby', { lang: 'ja' }, base, h('rt', kana));
export const empty = (face, title, text, ...more) => h('div.panel.svempty', face, h('h2', title), h('p', text), ...more);

// Pictures: one pen, 24 units square, drawn for these pages.
const ICONS = {
  overview: '<rect x="7" y="2.500" width="10" height="14" rx="5"/><circle cx="12" cy="7" r="1.300"/><circle cx="12" cy="12" r="1.300"/><path d="M12 16.500v5M8.500 21.500h7"/>', people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20q0-6.500 6.500-6.500t6.500 6.500M16 5q3 .5 3 3.300t-3 3.200M18 14.300q3.500 1 3.500 5.700"/>',
  connect: '<rect x="4" y="2.500" width="10" height="19" rx="2.500"/><path d="M8 18.500h2M17 8q2.200 4 0 8M20 5.500q3.500 6.500 0 13"/>', reports: '<path d="M4 4h16q1.500 0 1.500 1.500v10q0 1.500-1.500 1.500h-8l-5 4v-4H4q-1.500 0-1.500-1.500v-10Q2.500 4 4 4zM12 7.500v3.500M12 13.800v.1"/>',
  lessons: '<path d="M12 6q-3.500-2.500-9-2v14.500q5.500-.5 9 2q3.500-2.500 9-2V4q-5.500-.5-9 2zM12 6v14.500"/>', voice: '<path d="M4 9.500v5h3.500l5 4v-13l-5 4zM16 9q2 3 0 6M18.800 6.500q4 5.500 0 11"/>', backups: '<path d="M4 8v10.500q0 1.500 1.500 1.500h13q1.500 0 1.500-1.500V8M2.500 4h19v4h-19zM12 11v5.500M9.500 14.200l2.500 2.500l2.500-2.500"/>',
  updates: '<path d="M20.500 12a8.500 8.500 0 1 1-2.600-6.100M20.500 3v4.500H16M12 8v7.500M9 12.700l3 3l3-3"/>', log: '<path d="M5 2.500h14v19H5zM8.500 7.500h7M8.500 12h7M8.500 16.500h4"/>', settings: '<path d="M3 7h8M17 7h4M3 17h4M13 17h8"/><circle cx="14" cy="7" r="2.800"/><circle cx="10" cy="17" r="2.800"/>',
  search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500l5.500 5.500"/>', menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>', back: '<path d="M10 5l-7 7l7 7M3.500 12H21"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', alert: '<path d="M12 5v9M12 18.500v.1"/>', cross: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', dash: '<path d="M7 12h10"/>', space: '<path d="M3 13l3-8h12l3 8v6H3zM3 13h18M16.500 16h1"/>', server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.500h.1M7 16.500h.1"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500q0-2.500 2.500-2.500t2.500 2.300q0 1.700-2.500 2.700v1.500M12 16.800v.1"/>',
};
export const icon = k => { const s = h('span.svicon', { 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[k]}</svg>`; return s; };
// A signal lamp. Its shape and its words say the same as its colour. ok: a round tick. look: a diamond. bad: a square cross. idle: a ring.
const LAMP = { ok: ['check', 'All right'], look: ['alert', 'Needs a look'], bad: ['cross', 'Something\'s wrong'], idle: ['dash', 'Not in use'], wait: ['dash', 'Checking'] };
export const lamp = tone => h('span.svlamp', { 'data-tone': tone }, icon(LAMP[tone][0]), h('span.vh', LAMP[tone][1] + ': '));
// Everyone on the server is one of the friends from the train, the same one each time.
export const face = u => { const s = h('span.svface', { 'aria-hidden': 'true', 'data-n': u.id % 4 }); s.innerHTML = `<svg viewBox="-36 -42 72 72">${animal(friendAt(u.id - 1), 0, 0)}</svg>`; return s; };
