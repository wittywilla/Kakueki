// The frame around the server's pages: the menu, the search, loading and trouble. Each page is one entry in PAGES.
import { h, add, fill, api, S, sheet } from './core.js';
import { mike } from './mascot.js';
import { icon, docs, guide } from './server-ui.js';
import { overview } from './server-overview.js';
import { people, reports } from './server-people.js';
import { connect } from './server-connect.js';
import { voice } from './server-voice.js';
import { backups, updates, log } from './server-care.js';
import { settings } from './server-settings.js';
import { lessons } from './server-lessons.js';

// view(d, again, page, arg) gives the page's contents. d is the answer from GET /api/admin, and again() fetches it once more and redraws.
// server: only where other devices can connect. bar: has a place in the bar on phones, and on tablets if it's 2. about and desk: what the page is for, and how that reads in the desktop app. words: what else people might search for.
const PAGES = [
  { id: 'overview', name: 'Overview', icon: 'overview', bar: 1, view: overview, words: 'home status health start version space restart checklist' },
  { id: 'people', name: 'People', group: 'Who uses it', icon: 'people', bar: 1, view: people, about: 'Invite people, help them back in, or remove an account.', desk: 'Everyone with an account on this computer.', guide: 'people', words: 'accounts users family members invite sign up join' },
  { id: 'connect', name: 'Connect', group: 'Who uses it', icon: 'connect', bar: 2, server: true, view: connect, about: 'Open Kakueki on phones, tablets and other computers.', words: 'phone devices wifi network qr code https address tailscale caddy' },
  { id: 'reports', name: 'Reports', group: 'Who uses it', icon: 'reports', view: reports, about: 'Problems and ideas that people have sent you.', desk: 'Problems and ideas sent from this app. They stay here until you post them.', guide: 'reports', words: 'problem issues feedback bugs github' },
  { id: 'lessons', name: 'Lessons', group: 'What it teaches', icon: 'lessons', bar: 2, view: lessons, about: 'Change what the course teaches.', guide: 'lessons', words: 'course words kanji grammar stories edit content' },
  { id: 'voice', name: 'Voice', group: 'What it teaches', icon: 'voice', view: voice, about: 'What Kakueki can say aloud, and how well it can listen.', guide: 'natural-voices-and-speech-recognition', words: 'sound speech audio listening recording voicevox whisper' },
  { id: 'backups', name: 'Backups', group: 'Looking after it', icon: 'backups', bar: 1, view: backups, about: 'Copies of every account and everyone\'s progress.', guide: 'backups', words: 'save restore copy download data' },
  { id: 'updates', name: 'Updates', group: 'Looking after it', icon: 'updates', bar: 1, view: updates, about: 'New versions of Kakueki. It only looks for them when you ask.', guide: 'updates', words: 'version upgrade new release go back' },
  { id: 'log', name: 'Log', group: 'Looking after it', icon: 'log', view: log, about: 'What the server has said since it started, for when something\'s wrong.', desk: 'What Kakueki has said since it started, for when something\'s wrong.', guide: 'log', words: 'errors warnings messages debug' },
  { id: 'settings', name: 'Settings', group: 'Looking after it', icon: 'settings', view: settings, about: 'The choices for this server, in one place.', desk: 'The choices for this copy of Kakueki.', guide: 'settings', words: 'options preferences configuration' },
];
// Things inside pages that people look for: [what it's called, page/part, other words, needs a server]
const FINDS = [
  ['Back up now', 'backups/now', 'make save copy'], ['Restore a backup', 'backups/saved', 'undo bring back lost'], ['Back up every day', 'backups/daily', 'automatic daily'],
  ['Invite someone', 'people/invite', 'add family friend new account', true], ['Let people create accounts', 'people/signup', 'sign up ALLOW_SIGNUP register join'], ['Help someone back in', 'people/list', 'forgot password reset code locked out'], ['Parental controls', 'people/list', 'child kids family pin lock forgotten'], ['Remove someone', 'people/list', 'delete account'],
  ['Open it on your phone', 'connect/phone', 'qr code scan mobile', true], ['Let my home network in', 'connect/phone', 'wifi lan home HOST', true], ['Set up https', 'connect/https', 'secure certificate caddy', true], ['Use it away from home', 'connect/tailscale', 'tailscale vpn outside internet', true],
  ['Get the voice', 'voice/recorded', 'download speech audio'], ['Sound-by-sound listening', 'voice/listening', 'pronunciation speaking microphone'], ['Extra voices', 'voice/extras', 'voicevox TTS_URL'], ['Speech recognition', 'voice/extras', 'whisper STT_URL'],
  ['Check for updates', 'updates/check', 'new version'], ['Where updates come from', 'updates/channel', 'channel stable beta alpha nightly testing', true], ['Go back to the last version', 'updates/back', 'undo downgrade roll back'],
  ['Restart Kakueki', 'overview/restart', 'reboot stop start'], ['Free space', 'overview/facts', 'disk storage full'], ['Version', 'overview/facts', 'system node about'],
  ['Port', 'settings/port', 'PORT 4649 KAKUEKI_PORT', true], ['Who can reach the server', 'settings/host', 'HOST KAKUEKI_BIND address', true], ['Where everything is saved', 'settings/data', 'DATA_DIR folder', true], ['Https cookies', 'settings/secure', 'SECURE_COOKIE', true], ['Your own voice programs', 'settings/engines', 'TTS_URL STT_URL VOICE_ENGINES', true], ['A different course folder', 'settings/content', 'CONTENT_DIR', true],
];
const here = x => !S.user.desktop || !(x.server || x[3]), pages = () => PAGES.filter(here), mac = /Mac|iPhone|iPad/.test(navigator.platform), named = () => (S.user.desktop ? 'Manage Kakueki' : 'Your server');
const link = (p, now, n) => h('a', { href: '#/server/' + p.id, 'data-bar': p.bar || null, 'aria-current': p.id === now ? 'page' : null }, icon(p.icon), h('span', p.name), n > 0 && h('b.svcount', { 'aria-hidden': 'true' }, String(n)), n > 0 && h('span.vh', `, ${n} waiting`));

export async function open(page, tab, arg) {
  const all = pages(), p = all.find(x => x.id === tab) || all[0], root = page.parentNode, nav = h('nav.svnav', { 'aria-label': named() });
  const groups = [...new Set(all.map(x => x.group))], menu = h('button.svmenu', { type: 'button', 'aria-haspopup': 'dialog', onclick: () => everything(all, p.id, last) }, icon('menu'), h('span', 'Menu')); let last = null;
  if (!all.some(x => x.bar && x.id === p.id)) menu.setAttribute('aria-current', 'true');
  const draw = () => fill(nav, groups.map(g => h('div.svgroup', g && h('p.svnavh', g), all.filter(x => x.group === g).map(x => link(x, p.id, x.id === 'reports' ? last?.reports : 0)))), menu); draw();
  // These pages are a room of their own: their menu takes the place of the learner's tabs until someone goes back to studying.
  root.querySelector('.tabs')?.replaceWith(nav);
  root.querySelector('.top')?.replaceWith(h('header.top.svtop', h('a.brand', { href: '#/' }, h('img', { src: '/favicon.svg', width: 34, height: 34, alt: '' }), h('b', { lang: 'ja' }, '各駅'), h('span.brandname', ' Kakueki')), h('button.svsearch', { type: 'button', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': mac ? 'Meta+K' : 'Control+K', onclick: () => find(last) }, icon('search'), h('span', 'Search'), h('kbd', { 'aria-hidden': 'true' }, mac ? '⌘K' : 'Ctrl K')), h('a.svleave', { href: '#/' }, icon('back'), h('span', 'Back to studying'))));
  page.classList.add('svpage'); page.dataset.page = p.id;
  const about = (S.user.desktop && p.desk) || p.about, body = h('div.svbody', waiting()); add(page, p.about ? h('header.svhead', h('h1', p.name), h('p', about)) : h('h1.vh', named()), body);
  const slow = setTimeout(() => body.querySelector('.svslow')?.removeAttribute('hidden'), 6000);
  const again = async () => {
    const opened = [...body.querySelectorAll('details[open][id]')].map(x => x.id);
    let d; try { d = await api('admin'); } catch (e) { clearTimeout(slow); if (page.isConnected) fill(body, trouble(e, again)); return; }
    try {
      const kids = [await p.view(d, again, page, arg && decodeURIComponent(arg))].flat(); if (!page.isConnected) return; last = d; draw(); const on = document.activeElement, lost = body.contains(on), at = lost && on.id; fill(body, ...kids, p.guide && guide(docs(d, 'SERVER', p.guide), 'Read more in the server guide'));
      for (const id of opened) { const x = document.getElementById(id); if (x) x.open = true; } if (lost) ((at && document.getElementById(at)) || page).focus({ preventScroll: true });
    } catch (e) { if (!e.status && await fetch('/api/status', { cache: 'no-store' }).then(r => r.ok, () => false)) { console.error(e); e.ours = true; } if (page.isConnected) fill(body, trouble(e, again)); } finally { clearTimeout(slow); }
  };
  await again(); if (page.isConnected && arg) show(arg);
}
const waiting = () => h('div.svload', { 'aria-busy': 'true' }, h('p.vh', { role: 'status' }, 'Loading'), h('div.svbone.tall'), h('div.svbones', h('div.svbone'), h('div.svbone'), h('div.svbone')), h('p.svslow.muted', { role: 'status', hidden: true }, 'This is taking longer than usual. The server may be busy, so give it a moment.'));
function trouble(e, again) {
  if (e.status === 401) return h('div.panel.svempty', { role: 'alert' }, mike('sleepy', 110), h('h2', 'You\'ve been signed out'), h('p', 'Sign in again to carry on.'), h('button.btn.main', { type: 'button', onclick: () => location.reload() }, 'Go to sign-in'));
  // The server is fine, but this page couldn't be drawn: that's our mistake, not the network's.
  if (e.ours) return h('div.panel.svempty', { role: 'alert' }, mike('oops', 110), h('h2', 'This page couldn\'t be shown'), h('p', 'The server is running, and nothing was changed. Reload the page. If it happens again, please report it from Settings.'), h('button.btn.main', { type: 'button', onclick: () => location.reload() }, 'Reload'));
  const retry = h('button.btn.main', { type: 'button', onclick: async () => { retry.disabled = true; retry.textContent = 'Trying…'; await again(); } }, 'Try again');
  return h('div.panel.svempty', { role: 'alert' }, mike('oops', 110), h('h2', e.status ? 'The server had a problem' : 'The server isn\'t answering'), h('p', e.status ? e.message : navigator.onLine === false ? 'This device is offline. Connect it to your network, then try again.' : 'Nobody has lost any progress. Here\'s what to check:'), !e.status && navigator.onLine !== false && h('ul.svcheck', h('li', 'Is the server computer on, and awake?'), h('li', 'Is Kakueki still running on it?'), !S.user.desktop && h('li', 'Is this device on the same network?')), retry);
}
// Goes to one part of a page, opens it if it's closed, and lights it up for a moment.
function show(part) {
  const el = document.getElementById('sv-' + part); if (!el) return; const box = el.closest('label,.panel,details') || el; for (let x = el; x; x = x.parentElement?.closest('details')) if (x.tagName === 'DETAILS') x.open = true;
  box.scrollIntoView({ block: box.offsetHeight > innerHeight * .7 ? 'start' : 'center' }); box.classList.add('svfound'); setTimeout(() => box.classList.remove('svfound'), 2400);
  const spot = el.matches('button,input,a,summary,select') ? el : el.querySelector('summary,button,input,a') || el; if (spot === el && !el.matches('button,input,a,summary,select')) el.tabIndex = -1; spot.focus({ preventScroll: true });
}
// Everything there is, for phones.
function everything(all, now, last) {
  sheet('All pages', h('h2', named()), h('nav.svall', { 'aria-label': 'All pages' }, all.map(x => link(x, now, x.id === 'reports' ? last?.reports : 0))), h('div.svacts', h('button.btn', { type: 'button', onclick: () => find(last) }, icon('search'), 'Search'), h('a.btn', { href: '#/' }, icon('back'), 'Back to studying')));
  document.querySelector('#sheet-root .svall a[aria-current]')?.focus();
}

// Search: type, arrow keys, Enter.
function find(last) {
  const people = (last?.users || []).filter(u => !u.owner).map(u => ({ t: u.name, in: 'People', to: 'people/u' + u.id, words: 'account', icon: 'people' })), byId = id => PAGES.find(p => p.id === id);
  const all = [...pages().map(p => ({ t: p.name, in: 'Page', to: p.id, words: `${p.words} ${(S.user.desktop && p.desk) || p.about || ''}`, icon: p.icon, page: true })), ...FINDS.filter(here).map(([t, to, words]) => ({ t, in: byId(to.split('/')[0]).name, to, words, icon: byId(to.split('/')[0]).icon })), ...people];
  const box = h('input.type', { id: 'sv-find', type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'sv-found', 'aria-autocomplete': 'list', 'aria-label': 'Search pages and settings', placeholder: 'Try "phone" or "password"', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'go' }), list = h('ul.svresults', { role: 'listbox', id: 'sv-found', 'aria-label': 'Results' }), said = h('p.vh', { role: 'status' }), none = h('p.svnone', { hidden: true }); let hits = [], at = 0;
  const low = s => s.toLowerCase(), score = (x, q) => { const t = low(x.t); return t.startsWith(q) ? 0 : t.includes(' ' + q) ? 1 : t.includes(q) ? 2 : q.split(/\s+/).every(w => low(`${x.t} ${x.in} ${x.words}`).includes(w)) ? 3 : 9; };
  const mark = n => { at = n; [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === at))); const li = list.children[at]; if (li) { box.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else box.removeAttribute('aria-activedescendant'); };
  const pick = x => { if (!x) return; close(); const to = '#/server/' + x.to; if (location.hash === to) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = to; };
  const look = () => { const q = low(box.value.trim()); hits = q ? all.map(x => [score(x, q), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 12) : all.filter(x => x.page); fill(list, hits.map((x, i) => h('li', { role: 'option', id: 'sv-hit' + i, onclick: () => pick(x), onpointermove: () => at !== i && mark(i) }, icon(x.icon), h('span', h('strong', x.t), !x.page && h('small', x.in))))); none.hidden = hits.length > 0; none.textContent = hits.length ? '' : `Nothing called "${box.value.trim()}". Try a shorter word.`; said.textContent = q ? (hits.length ? `${hits.length} found` : none.textContent) : ''; list.scrollTop = 0; mark(0); };
  box.oninput = look; box.onkeydown = e => { const n = hits.length, to = { ArrowDown: (at + 1) % n, ArrowUp: (at - 1 + n) % n }[e.key]; if (n && to !== undefined) { e.preventDefault(); mark(to); } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[at]); } };
  const close = sheet('Search', h('div.svfind', box, list, none, said)); document.querySelector('#sheet-root dialog').classList.add('svfinder'); look(); box.focus();
}
// One listener for as long as the app is open. It does nothing away from these pages, or while a box is open.
addEventListener('keydown', e => {
  if (!document.querySelector('.svpage') || document.querySelector('dialog[open]')) return; const typing = e.target.closest?.('input:not([type=checkbox]):not([type=radio]),textarea,select');
  if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) { e.preventDefault(); document.querySelector('.svsearch')?.click(); }
});
