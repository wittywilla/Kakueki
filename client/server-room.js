// The server's control room: a page of its own at /server.html, with its own frame. The menu is a line map, and every stop on it shows how that part is doing.
import './hold.js';
import { ready } from './parental.js';
import './report.js';
import { h, add, fill, api, S, sheet } from './core.js';
import { mike } from './mascot.js';
import { icon, docs, guide, note, plural, signal } from './server-ui.js';
import { coming, corner, nook, outside, pic, wear } from './server-art.js';
import { roomPath } from './server.js';
import { check, status, worst } from './server-status.js';
import { people } from './server-people.js';
import { devices } from './server-devices.js';
import { problems } from './server-problems.js';
import { backups, updates } from './server-care.js';
import { lessons } from './server-lessons.js';
import { settings } from './server-settings.js';
import { stamps } from './server-stamps.js';

// view(d, again, page, arg, X) gives the page's contents. d is the answer from GET /api/admin, and again() fetches it once more and redraws. X also has v and n, from /voice and /nearby, once they're in.
// server: only where other devices can connect. about and desk: what the page is for, and how that reads in the desktop app. words: what else people might search for. main: a button beside the heading.
const PAGES = [
  { id: 'status', name: 'Status', view: status, words: 'overview home health start dashboard' },
  { id: 'people', name: 'People', view: people, about: 'Who has an account on this server.', desk: 'Who has an account on this computer.', guide: 'people', words: 'accounts users family members invite sign up join', main: ['people/invite', 'Add a person', true] },
  { id: 'devices', name: 'Devices', server: true, view: devices, about: 'How phones, tablets and other computers reach this server.', words: 'connect phone wifi network qr code https address tailscale caddy' },
  { id: 'problems', name: 'Problems', view: problems, about: 'What people have reported, and what the server has written down.', desk: 'Reports you\'ve saved, and what Kakueki has written down.', guide: 'reports', words: 'issues feedback bugs github errors log' },
  { id: 'backups', name: 'Backups', view: backups, about: 'Copies of every account and everyone\'s progress.', guide: 'backups', words: 'save restore copy download data' },
  { id: 'updates', name: 'Updates', view: updates, about: 'New versions of Kakueki. It only looks for them when you ask.', guide: 'updates', words: 'version upgrade new release go back' },
  { id: 'lessons', name: 'Lessons', view: lessons, about: 'Change what the course teaches.', guide: 'lessons', words: 'course words kanji grammar stories edit content' },
  { id: 'stamps', name: 'Stamps', view: stamps, about: 'Stamps you make for the people on this server.', desk: 'Stamps you make for the people on this computer.', guide: 'your-own-stamps', words: 'stamp maker reward badge design picture', main: ['stamps/new', 'Make a stamp'] },
  { id: 'options', name: 'Settings', view: settings, about: 'The voice, how these pages look, and choices for this server.', desk: 'The voice, how these pages look, and choices for this copy of Kakueki.', guide: 'settings', words: 'options preferences configuration voice' },
];
// Things inside pages that people look for: [what it's called, page/part, other words, needs a server]
const FINDS = [
  ['Back up now', 'backups/now', 'make save copy'], ['Restore a backup', 'backups/saved', 'undo bring back lost'], ['Bring one person back', 'backups/saved', 'undo removed deleted account person someone individual recover lost progress restore'], ['Back up every day', 'backups/daily', 'automatic daily'],
  ['Add a person', 'people/invite', 'invite family friend new account', true], ['Let people create accounts', 'people/signup', 'sign up ALLOW_SIGNUP register join'], ['Help someone back in', 'people/list', 'forgot password reset code locked out'], ['Parental controls', 'people/list', 'child kids family pin lock forgotten'], ['Remove someone', 'people/list', 'delete account user'], ['Who can reset or delete', 'people/erasing', 'erase progress account start again leave request approve'],
  ['Connect a phone', 'devices/phone', 'qr code scan mobile', true], ['Let my home network in', 'devices/phone', 'wifi lan home HOST', true], ['Set up https', 'devices/https', 'secure certificate caddy', true], ['Use it away from home', 'devices/tailscale', 'tailscale vpn outside internet', true], ['Use it away from home', 'devices/away', 'remote access outside internet router port forwarding home only', true], ['Use Tailscale', 'devices/tailscale', 'vpn away from home outside private network', true],
  ['Reports', 'problems/reports', 'problem idea mistake github'], ['Server log', 'problems/log', 'errors warnings messages'],
  ['Get the voice', 'options/recorded', 'download speech audio sound'], ['Sound-by-sound listening', 'options/listening', 'pronunciation speaking microphone'], ['Extra voices', 'options/extras', 'voicevox TTS_URL'], ['Speech recognition', 'options/extras', 'whisper STT_URL'],
  ['Check for updates', 'updates/check', 'new version'], ['Where updates come from', 'updates/channel', 'channel stable beta alpha nightly testing', true], ['Go back to the last version', 'updates/back', 'undo downgrade roll back'],
  ['Make a stamp', 'stamps/new', 'create design reward badge'],
  ['Change how these pages look', 'options/look', 'theme appearance style kawaii cute clean plain colours station office tidy desk dark light'], ['Server name', 'options/name', 'title rename call', true], ['Restart Kakueki', 'status/restart', 'reboot stop start'], ['Free space', 'status/facts', 'disk storage full'], ['Version', 'status/facts', 'system node about'],
  ['Port', 'options/port', 'PORT 4649 KAKUEKI_PORT', true], ['Who can reach the server', 'options/host', 'HOST KAKUEKI_BIND address', true], ['Where everything is saved', 'options/data', 'DATA_DIR folder', true], ['Only send sign-ins over https', 'options/secure', 'SECURE_COOKIE cookies', true], ['Your own voice programs', 'options/engines', 'TTS_URL STT_URL VOICE_ENGINES', true], ['A different course folder', 'options/content', 'CONTENT_DIR', true],
];
const here = x => !S.user.desktop || !(x.server || x[3]), pages = () => PAGES.filter(here), mac = /Mac|iPhone|iPad/.test(navigator.platform), named = () => (S.user.desktop ? 'Kakueki on this computer' : 'Kakueki Server');
const X = { d: null, v: undefined, n: undefined, draw: null }; let now = 'status', away = false, turn = 0, fetched = 0;

// ---- The frame. It's built once, and only the page inside it changes.
const line = outside(), nav = h('nav.map', { 'aria-label': 'Server pages' }), chip = h('a.chip', { href: '#/status' }), place = h('span.where'), here1 = h('span'), main = h('main.room', { tabindex: -1 });
function frame() {
  document.title = named(); 
  fill(document.getElementById('app'), h('a.skip', { href: '#main', onclick: e => { e.preventDefault(); main.focus(); } }, 'Skip to the page'),
    h('header.top', h('a.brand', { href: '#/status' }, h('img', { src: '/favicon.svg', width: 26, height: 26, alt: '' }), h('strong', S.user.desktop ? ['Kakueki', h('span.wide', ' on this computer')] : named())), place, chip, h('button.find', { type: 'button', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': mac ? 'Meta+K' : 'Control+K', onclick: find }, icon('search'), h('span', 'Search'), h('kbd', { 'aria-hidden': 'true' }, mac ? '⌘K' : 'Ctrl K')), h('a.leave', { href: '/', 'aria-label': 'Back to studying' }, icon('back'), h('span', 'Back', h('span.rest', ' to studying')))),
    h('div.side', nav, nook()), main, h('div.thumb', h('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: everything }, icon('menu'), h('span.vh', 'Menu. You\'re on: '), here1), h('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: find }, icon('search'), h('span', 'Search'))));
}
const stops = () => { const { parts, todo } = X.d ? check(X, () => {}) : { parts: [], todo: [] }; return pages().map(p => {
  const mine = parts.filter(x => x.page === p.id), tone = away ? 'wait' : p.id === 'status' ? worst(todo.map(t => t.tone)) : worst([...mine, ...todo.filter(t => t.page === p.id)].map(x => x.tone)), says = !X.d || away ? '' : p.id === 'status' ? (todo.length ? `${plural(todo.length, 'thing')} to check` : 'All working') : mine.map(x => x.says.split(', last ')[0]).join(', ');
  return h('li', h('a', { href: '#/' + p.id, 'aria-current': p.id === now ? 'page' : null }, signal(X.d ? tone : 'wait'), pic(p.id), h('span', h('strong', p.name), says && h('small', says))));
}); };
function drawFrame() {
  const on = nav.contains(document.activeElement) && document.activeElement.getAttribute('href'); fill(nav, h('ol', stops())); if (on) nav.querySelector(`[href="${on}"]`)?.focus();
  place.textContent = S.user.desktop ? '' : X.d?.name || X.d?.net.name || location.host; if (X.d) line.set(X.d.users);
  const todo = X.d && !away ? check(X, () => {}).todo : [], tone = away ? 'bad' : !X.d ? 'wait' : worst(todo.map(t => t.tone)); fill(chip, h('span.sig', { 'data-tone': tone, 'aria-hidden': 'true' }), away ? 'Not answering' : !X.d ? 'Checking' : todo.length ? `Running, ${plural(todo.length, 'thing')} to check` : 'Running');
  here1.textContent = pages().find(p => p.id === now)?.name || '';
}
// The voice and the network take longer to ask about, so their signals come on when they're ready.
function askMore() {
  if (Date.now() - fetched < 20000) return; fetched = Date.now(); const got = k => x => { X[k] = x; drawFrame(); X.draw?.(); };
  api('admin/voice').then(got('v'), () => got('v')(null)); if (!S.user.desktop) api('admin/nearby').then(got('n'), () => got('n')(null));
}

// ---- Showing a page
async function route() {
  const [, tab = '', ...rest] = location.hash.split('/'), old = tab === 'server'; if (old) return void location.replace(roomPath(rest[0] || 'status', rest.slice(1).join('/')));
  // Any other address belongs to the learning app. The desktop app's own menu uses them too.
  const p = location.hash ? pages().find(x => x.id === tab) : pages()[0]; if (!p) return void location.replace(PAGES.some(x => x.id === tab) ? '#/status' : '/' + location.hash);
  const me = ++turn, arg = rest.join('/'); let mine = true; now = p.id; X.draw = null; drawFrame(); document.querySelector('#sheet-root dialog')?.close();
  const page = h('div.page', { 'data-page': p.id }), body = h('div.body'), about = (S.user.desktop && p.desk) || p.about; if (p.about) add(page, h('header.head', { 'data-page': p.id }, corner(p.id), h('div', h('h1', p.name), h('p', about)), p.main && (!p.main[2] || !S.user.desktop) && !(p.id === 'stamps' && arg) && h('a.btn.main', { href: '#/' + p.main[0] }, p.main[1]))); add(page, body);
  document.title = `${p.name} – ${named()}`; main.setAttribute('aria-busy', 'true');
  const put = () => { if (me === turn && mine) { mine = false; fill(main, page, line.el); scrollTo(0, 0); } }, wait = setTimeout(() => { fill(body, h('div.load', h('p.vh', { role: 'status' }, 'Loading'), coming(), h('i'), h('i'), h('i'))); put(); }, 300), slow = setTimeout(() => me === turn && add(body, h('p.muted', { role: 'status' }, 'This is taking longer than usual. The server may be busy, so give it a moment.')), 6000);
  const again = async () => {
    const opened = [...body.querySelectorAll('details[open][id],[aria-expanded=true][id]')].map(x => x.id); let kids, lost = false, at;
    try { X.d = await api('admin'); away = false; if (X.d.look && X.d.look !== (note.get('look') || 'kawaii')) { note.set('look', X.d.look); wear(X.d.look); } } catch (e) { away = !e.status; kids = trouble(e, again, p.about ? 'h2' : 'h1'); }
    if (me !== turn) return;
    if (!kids) try { kids = [await p.view(X.d, again, page, arg && decodeURIComponent(arg), X)].flat(); kids.push(p.guide && guide(docs(X.d, 'SERVER', p.guide), 'Read more in the server guide')); askMore(); }
    catch (e) { if (!e.status && await fetch('/api/status', { cache: 'no-store' }).then(r => r.ok, () => false)) { console.error(e); e.ours = true; } kids = trouble(e, again, p.about ? 'h2' : 'h1'); }
    clearTimeout(wait); clearTimeout(slow); if (me !== turn) return; main.removeAttribute('aria-busy');
    const on = document.activeElement; lost = body.contains(on); at = lost && on.id; fill(body, ...[kids].flat()); put(); drawFrame();
    for (const id of opened) { const x = document.getElementById(id); if (x?.tagName === 'DETAILS') x.open = true; else if (x?.getAttribute('aria-expanded') === 'false') x.click(); } if (lost) ((at && document.getElementById(at)) || main).focus({ preventScroll: true });
  };
  await again(); if (me !== turn) return; const first = body.querySelector('[data-first]'); if (first) first.focus({ preventScroll: true }); else if (arg && p.id !== 'lessons') show(arg); else main.focus({ preventScroll: true });
}
function trouble(e, again, head) {
  const box = (title, text, ...more) => h('section.panel', { role: 'alert' }, h('div.empty', mike('oops', 72), h('div', h(head, title), h('p', text), ...more))), reload = (t, to) => h('button.btn.main', { type: 'button', onclick: () => (to ? location.assign(to) : location.reload()) }, t);
  if (e.status === 401) return box('You\'ve been signed out', 'Sign in again to carry on.', reload('Go to sign-in', '/#/server'));
  if (e.status === 403) return box('Only the server\'s owner can open this page', e.message, reload('Back to studying', '/'));
  // The server is fine, but this page couldn't be drawn: that's our mistake, not the network's.
  if (e.ours) return box('This page couldn\'t be shown', 'The server is running, and nothing was changed. Reload the page. If it happens again, please report it.', reload('Reload'));
  const retry = h('button.btn.main', { type: 'button', onclick: async () => { retry.disabled = true; retry.textContent = 'Trying…'; await again(); } }, 'Try again'), off = navigator.onLine === false, desk = S.user.desktop;
  return box(`${desk ? 'Kakueki' : 'The server'} ${e.status ? 'had a problem' : 'isn\'t answering'}`, e.status ? e.message : desk ? 'No progress has been lost. Close Kakueki and open it again, then come back to this page.' : off ? 'This device is offline. Connect it to your network, then try again.' : 'Nobody has lost any progress. Here\'s what to check:', !e.status && !off && !desk && h('ul', h('li', 'Is the server computer on, and awake?'), h('li', 'Is Kakueki still running on it?'), h('li', 'Is this device on the same network?')), retry);
}
// Goes to one part of a page, opens it if it's closed, and marks it for a moment.
function show(part) {
  const el = document.getElementById('sv-' + part); if (!el) return main.focus({ preventScroll: true }); const fold = document.getElementById(el.id + '-open'); if (fold?.getAttribute('aria-expanded') === 'false') fold.click();
  for (let x = el; x; x = x.parentElement?.closest('details')) if (x.tagName === 'DETAILS') x.open = true; const box = el.matches('tr') ? el : el.closest('label,.line,section,details') || el, can = 'button,input,a,summary,select';
  box.scrollIntoView({ block: box.offsetHeight > innerHeight * .7 ? 'start' : 'center' }); box.classList.add('found'); setTimeout(() => box.classList.remove('found'), 2400);
  const spot = el.matches(can) ? el : fold || el.querySelector(can) || el; if (spot === el && !el.matches(can)) el.tabIndex = -1; spot.focus({ preventScroll: true });
}

// ---- The menu on phones, and search
function everything() {
  sheet('Menu', h('nav.map', { 'aria-label': 'Server pages' }, h('ol', stops())), h('a.btn', { href: '/' }, icon('back'), 'Back to studying')); const d = document.querySelector('#sheet-root dialog'); d.classList.add('low'); d.querySelector('[aria-current]')?.focus();
}
function find() {
  const folk = (X.d?.users || []).filter(u => !u.owner).map(u => ({ t: u.name, in: 'People', to: 'people/u' + u.id, words: 'account' })), byId = id => PAGES.find(p => p.id === id);
  const all = [...pages().map(p => ({ t: p.name, in: 'Page', to: p.id, words: `${p.words} ${(S.user.desktop && p.desk) || p.about || ''}`, page: true })), ...FINDS.filter(x => here(x) && (x[1] !== 'options/name' || X.d?.name !== undefined) && (x[1] !== 'updates/back' || X.d?.canGoBack) && (!/^Use (it|Tail)/.test(x[0]) || !!X.d?.remote === (x[1] === 'devices/away' || x[0] === 'Use Tailscale'))).map(([t, to, words]) => ({ t, in: byId(to.split('/')[0]).name, to, words })), ...folk];
  const box = h('input.type', { id: 'sv-find', type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'sv-found', 'aria-autocomplete': 'list', 'aria-label': 'Search pages, people and settings', placeholder: 'Try "phone" or "password"', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'go' }), list = h('ul.hits', { role: 'listbox', id: 'sv-found', 'aria-label': 'Results' }), said = h('p.vh', { role: 'status' }), none = h('p.none', { hidden: true }); let hits = [], at = 0;
  const low = s => s.toLowerCase(), score = (x, q) => { const t = low(x.t); return t.startsWith(q) ? 0 : t.includes(' ' + q) ? 1 : t.includes(q) ? 2 : q.split(/\s+/).every(w => low(`${x.t} ${x.in} ${x.words}`).includes(w)) ? 3 : 9; };
  const mark = n => { at = n; [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === at))); const li = list.children[at]; if (li) { box.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else box.removeAttribute('aria-activedescendant'); };
  const pick = x => { if (!x) return; close(); const to = '#/' + x.to; if (location.hash === to) route(); else location.hash = to; };
  const look = () => { const q = low(box.value.trim()); hits = q ? all.map(x => [score(x, q), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 12) : all.filter(x => x.page); fill(list, hits.map((x, i) => h('li', { role: 'option', id: 'sv-hit' + i, onclick: () => pick(x), onpointermove: () => at !== i && mark(i) }, h('strong', x.t), h('small', x.in)))); none.hidden = hits.length > 0; none.textContent = hits.length ? '' : `Nothing called "${box.value.trim()}". Try a shorter word.`; said.textContent = q ? (hits.length ? `${hits.length} found` : none.textContent) : ''; list.scrollTop = 0; mark(0); };
  box.oninput = look; box.onkeydown = e => { const n = hits.length, to = { ArrowDown: (at + 1) % n, ArrowUp: (at - 1 + n) % n }[e.key]; if (n && to !== undefined) { e.preventDefault(); mark(to); } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[at]); } };
  const close = sheet('Search', box, list, none, said); document.querySelector('#sheet-root dialog').classList.add('finder'); look(); box.focus();
}
addEventListener('keydown', e => {
  if (!S.user || document.querySelector('dialog[open]')) return; const typing = e.target.closest?.('input:not([type=checkbox]):not([type=radio]),textarea,select');
  if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) { e.preventDefault(); find(); }
});
addEventListener('click', e => { const a = e.target.closest?.('a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash && !e.defaultPrevented) { e.preventDefault(); route(); } });

// Uses the theme chosen for studying, if this browser has opened that before.
async function boot() {
  wear(note.get('look'));
  try { document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('kk-state')).settings.theme || 'auto'; } catch {}
  let st = null; try { st = await api('status'); } catch {} if (st && !st.user) return void location.replace('/#/server');
  S.user = { name: st?.user.name || '', desktop: !!st?.desktop, owner: true }; await ready(); frame(); addEventListener('hashchange', route); route();
}
boot();
