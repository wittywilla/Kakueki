// What the server's pages share: dates and sizes, asking for the password, buttons, panels, confirmations and pictures.
import { h, api, S, sheet, toast, copyText } from './core.js';
import { keyFor } from './account.js';
import { mike } from './mascot.js';
import { watching } from './server-art.js';

export const when = t => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'), day = t => (t ? new Date(t).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : 'Not yet'), clock = t => new Date(t).toLocaleTimeString('en-GB', { timeStyle: 'short' });
const midnight = t => new Date(t).setHours(0, 0, 0, 0);
// "Today", "Yesterday", a weekday, then the date.
export const near = t => { if (!t) return 'Not yet'; const n = Math.round((midnight(Date.now()) - midnight(t)) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }) : day(t); };
export const lower = t => t.replace(/^(Today|Yesterday)$/, x => x.toLowerCase());
export const size = b => (b > 1e9 ? (b / 1e9).toFixed(b > 1e10 ? 0 : 1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(b > 1e7 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
export const plural = (n, w, many = w + 's') => `${n.toLocaleString('en')} ${n === 1 ? w : many}`;
// Small things remembered on this device only, such as a hidden checklist. Nothing here matters if it's lost.
export const note = { get: k => { try { return JSON.parse(localStorage.getItem('kk-sv-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kk-sv-' + k, JSON.stringify(v)); } catch {} } };

// Asks for the password only when the server wants it, then carries on with what was being done.
function unlock() {
  return new Promise(done => {
    let ok = false; const pw = h('input.type', { type: 'password', autocomplete: 'current-password', id: 'sv-pw', required: true }), err = h('p.err', { role: 'alert' }), go = h('button.btn.main.wide', 'Continue');
    const close = sheet('Confirm it\'s you', h('form.form.report', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; go.disabled = true; go.textContent = 'Checking…'; try { await api('admin/unlock', { key: await keyFor(S.user.name, pw.value) }); ok = true; close(); } catch (x) { err.textContent = x.status ? x.message : 'The server isn\'t answering. Try again in a moment.'; pw.select(); } finally { go.disabled = false; go.textContent = 'Continue'; } } }, watching('conductor', '.peek'), h('h2', 'Confirm it\'s you'), h('p.muted', 'Enter your password to make changes. You won\'t be asked again for 15 minutes.'), h('input', { type: 'text', autocomplete: 'username', value: S.user.name, hidden: true }), h('label', { for: 'sv-pw' }, 'Password'), pw, err, go));
    cancel(); document.querySelector('#sheet-root dialog').addEventListener('close', () => done(ok)); pw.focus();
  });
}
const cancel = () => { const b = document.querySelector('#sheet-root .sheet-in>.btn:last-child'); b.textContent = 'Cancel'; return b; };
export async function call(path, body) { try { return await api('admin/' + path, body); } catch (e) { if (e.status === 423 && e.data?.need !== 'pin' && await unlock()) return api('admin/' + path, body); throw e; } }
// 423 means the password box was closed, so there's nothing to say.
export const oops = e => { if (e.status !== 423) toast(e.status ? e.message : 'The server isn\'t answering. Nothing was changed.'); };
// A button that's switched off while it works can't take the focus back, so it's handed back afterwards, to the same button on a page that was drawn again.
const refocus = b => { const at = document.activeElement, x = b.isConnected ? b : b.id && document.getElementById(b.id); if (x && (!at || at === document.body || at.classList.contains('room'))) x.focus({ preventScroll: true }); };
export const act = (label, fn, cls = '', more = {}) => h('button.btn' + cls, { type: 'button', ...more, onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await fn(b); } catch (x) { oops(x); } finally { b.disabled = false; refocus(b); } } }, label);
export const panel = (title, ...kids) => h('section.panel.form', h('h2', title), ...kids), facts = rows => h('dl.facts', rows.filter(Boolean).map(([k, v]) => h('div', h('dt', k), h('dd', v))));
// A short list to choose one thing from. Each is [title, what about it, value].
export const choose = (title, text, list) => new Promise(done => {
  let got = null; const close = sheet(title, h('div.ask', h('h2', title), text && h('p', text), h('ul.choices', list.map(([t, about, v]) => h('li', h('button.btn', { type: 'button', onclick: () => { got = v; close(); } }, h('span', h('strong', t), h('small', about)), icon('arrow')))))));
  cancel(); const box = document.querySelector('#sheet-root dialog'); box.addEventListener('close', () => done(got)); box.querySelector('.choices .btn').focus();
});
// Every change that can't simply be changed back says what will happen first. danger: red, and the safe button has the focus. type: a name to type, for the few that lose something.
export const ask = (title, text, yes, { points = [], danger, type, above } = {}) => new Promise(done => {
  let ok = false; const word = type && h('input.type', { id: 'sv-word', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, oninput: () => { go.disabled = word.value.trim().toLowerCase() !== type.toLowerCase(); } }), go = h('button.btn.main.wide' + (danger ? '.danger' : ''), { disabled: !!type });
  go.append(yes); const close = sheet(title, h('form.ask', { onsubmit: e => { e.preventDefault(); ok = true; close(); } }, !danger && watching('think', '.peek'), h('h2', title), above, text && h('p', text), points.length > 0 && h('ul.points', points.map(([good, t]) => h('li', { class: good ? 'good' : 'mind' }, icon(good ? 'check' : 'alert'), h('span', t)))), type && [h('label', { for: 'sv-word' }, 'Type ', h('strong', type), ' to confirm'), word], go));
  const no = cancel(); document.querySelector('#sheet-root dialog').addEventListener('close', () => done(ok)); (word || (danger ? no : go)).focus();
});
export const toggle = (id, title, help, on, save, more) => h('label.switch', h('input', { type: 'checkbox', id, checked: on, ...more, onchange: async e => { const b = e.target, want = b.checked; b.disabled = true; try { await save(want); } catch (x) { b.checked = !want; oops(x); } finally { b.disabled = false; refocus(b); } } }), h('span', h('strong', title), h('small', help)));

const STEPS = 'The server is restarting. This page comes back by itself, usually in a few seconds.';
export async function comeBack(page, msg) {
  const say = h('p', STEPS), box = h('section.panel.wait', { role: 'status' }, watching(), h('div.spin', { 'aria-hidden': 'true' }), h('h1', msg), say); page.replaceChildren(box); page.focus({ preventScroll: true });
  await new Promise(r => setTimeout(r, 2500)); for (let i = 0; i < 90; i++) { if (!box.isConnected) return; if (await fetch('/api/status', { cache: 'no-store' }).then(r => r.ok, () => false)) return location.reload(); if (i === 20) say.textContent = 'Still waiting. A big update can take a minute.'; await new Promise(r => setTimeout(r, 1000)); }
  box.replaceChildren(h('h1', 'Kakueki hasn\'t come back yet'), h('p', 'Look at its window on the server computer. If it has stopped, start it again there, then try this page.'), h('button.btn.main', { type: 'button', onclick: () => location.reload() }, 'Try again'));
}
export async function restart(page) { if (!await ask('Restart Kakueki?', null, 'Restart', { points: [[0, 'Anyone studying loses the connection for a few seconds.'], [1, 'Their answers are kept, and sent when it\'s back.']] })) return; await call('restart', {}); comeBack(page, 'Restarting…'); }

// Links out, and text to copy. Without https the clipboard may be missing, so the text is selected instead.
export const out = (at, ...text) => h('a', { href: at, target: '_blank', rel: 'noopener' }, ...text, h('span.vh', ' (opens in a new tab)')), guide = (at, text) => h('p.guide', out(at, text));
export const docs = (d, file, at = '') => `https://github.com/wittywilla/Kakueki/blob/${['nightly', 'testing'].includes(d.channel) ? d.channel : 'alpha'}/docs/${file}.md${at && '#' + at}`;
export const copyBtn = (text, what, pre) => h('button.btn', { type: 'button', 'aria-label': 'Copy ' + what, onclick: async () => { if (await copyText(text)) toast('Copied'); else { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Now copy it.'); } } }, 'Copy');
export const code = (text, what) => { const pre = h('pre.code', { tabindex: 0, role: 'group', 'aria-label': what }, text); return h('div.copy', pre, copyBtn(text, what, pre)); };
export const empty = (title, text, ...more) => h('div.empty', mike('conductor', 72), h('div', h('h3', title), h('p', text), ...more));

// Pictures: one pen, 24 units square, drawn for these pages.
const ICONS = {
  search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500l5.500 5.500"/>', menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>', back: '<path d="M10 5l-7 7l7 7M3.500 12H21"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', alert: '<path d="M12 3.5L2.5 20h19zM12 10v4.5M12 17.4v.1"/>', cross: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', dash: '<path d="M7 12h10"/>', down: '<path d="M6 9l6 6l6-6"/>', arrow: '<path d="M9 6l6 6l-6 6"/>',
};
export const icon = k => { const s = h('span.icon', { 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[k]}</svg>`; return s; };
// A signal. Its shape and its words say the same as its colour. ok: a disc. look: a diamond. bad: a square. idle and wait: a ring.
export const SAYS = { ok: 'Working', look: 'Needs a look', bad: 'Problem', idle: 'Not in use', wait: 'Checking' };
export const signal = tone => h('span.sig', { 'data-tone': tone }, h('span.vh', SAYS[tone] + ': '));

// A table that folds into short blocks on a phone. Roles are spelled out, because changing how a table is laid out can make a browser forget it's one.
export const table = (label, cols, ...rows) => h('table.tbl', { role: 'table', 'aria-label': label }, h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, cols.map(c => h('th', { role: 'columnheader', scope: 'col' }, c || h('span.vh', 'Actions'))))), h('tbody', { role: 'rowgroup' }, rows));
// cells: the first names the row. more: what "Manage" opens below it. id: where search and links can land.
export function row(cols, cells, { id, tone, more, open = 'Manage', name } = {}) {
  const cell = (c, i) => h(i ? 'td' : 'th.first', { role: i ? 'cell' : 'rowheader', scope: i ? null : 'row', 'data-label': i ? cols[i] : null }, c);
  if (!more) return h('tr', { role: 'row', id, 'data-tone': tone }, cells.map(cell));
  const under = h('tr.more', { role: 'row', hidden: true }, h('td', { role: 'cell', colspan: cols.length }, h('div.under', more))), b = h('button.btn.fold', { type: 'button', id: id + '-open', 'aria-expanded': 'false', onclick: () => { under.hidden = !under.hidden; b.setAttribute('aria-expanded', String(!under.hidden)); } }, open, h('span.vh', ': ' + name), icon('down'));
  return [h('tr', { role: 'row', id, 'data-tone': tone }, [...cells, b].map(cell)), under];
}
// One action, and what it's for, side by side.
export const line = (title, text, ...act) => h('div.line', h('div', h('strong', title), text && h('p', text)), ...act);
