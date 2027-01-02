// Something's wrong: what people have reported, and what the server has written down.
import { h, fill, toast, copyText } from './core.js';
import { reports } from './server-reports.js';
import { act, day, docs, empty, near, out, plural } from './server-ui.js';

export const problems = async (d, again) => h('div.cols.even', h('div', await reports(again)), h('div', log(d, again)));

const LEVEL = { info: ['', ''], warn: ['Warning', 'look'], error: ['Error', 'bad'] }; let only = false;
function log(d, again) {
  const wrap = (...x) => h('section.panel', { id: 'sv-log' }, h('header.bar', h('h2', 'Server log'), h('p.muted', out(docs(d, 'SERVER', 'log'), 'About the log'))), ...x);
  const list = h('ol.log', { tabindex: 0, 'aria-label': 'Log' }), find = h('input.type', { type: 'search', id: 'sv-logfind', placeholder: 'Find in the log', 'aria-label': 'Find in the log' }), tell = h('p.muted', { role: 'status' }), bad = d.log.filter(l => l.level !== 'info').length, text = ls => ls.map(l => `${new Date(l.ts).toLocaleTimeString('en-GB')} ${l.level === 'info' ? '' : l.level.toUpperCase() + ' '}${l.text}`).join('\n'); let shown = [];
  if (!d.log.length) return wrap(empty('Nothing yet', 'Kakueki hasn\'t written anything down since it started.'));
  const draw = () => { const q = find.value.trim().toLowerCase(); shown = d.log.filter(l => (!only || l.level !== 'info') && (!q || l.text.toLowerCase().includes(q))); fill(list, shown.map((l, i) => [(!i || day(l.ts) !== day(shown[i - 1].ts)) && h('li.logday', near(l.ts)), h('li', { 'data-tone': LEVEL[l.level][1] || null }, h('time', new Date(l.ts).toLocaleTimeString('en-GB')), h('span', LEVEL[l.level][0] && h('b', LEVEL[l.level][0] + ' '), l.text))])); list.hidden = !shown.length; tell.textContent = !shown.length ? (only && !q ? 'No warnings or errors.' : 'Nothing matches.') : `${plural(shown.length, 'line')}. The newest is at the bottom.`; list.scrollTop = list.scrollHeight; };
  find.oninput = draw; setTimeout(() => { list.scrollTop = list.scrollHeight; }); draw();
  return wrap(h('div.form', h('div.logbar', find, h('label.switch', h('input', { type: 'checkbox', id: 'sv-only', checked: only, onchange: e => { only = e.target.checked; draw(); } }), h('span', h('strong', 'Only problems'), h('small', bad ? plural(bad, 'warning or error', 'warnings and errors') : 'None so far')))), tell, list, h('div.acts', act('Refresh', again, '', { id: 'sv-logagain' }), h('button.btn', { type: 'button', onclick: async () => { toast(await copyText(text(shown)) ? `Copied ${plural(shown.length, 'line')}` : 'Couldn\'t copy. Select the lines instead.'); } }, 'Copy these lines')), h('small', 'Addresses, email addresses and folder names are hidden. It\'s kept in memory only, and starts again when Kakueki does.')));
}
