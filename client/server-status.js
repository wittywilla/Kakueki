// Is everything all right, and what should be done next? The same answer fills the Status page and the signals in the menu.
import { h, fill, api, S, toast } from './core.js';
import { moodOf, office } from './server-art.js';
import { awayState, invitation } from './server-away.js';
import { act, call, clock, facts, icon, line, lower, near, note, panel, plural, restart, row, signal, size, table, when } from './server-ui.js';

// 'darwin arm64' in words people use. Anything we don't know is shown as it is.
const machine = s => { const [os, chip] = s.split(' '), name = { darwin: 'Mac', win32: 'Windows', linux: 'Linux' }[os]; return !name ? s : name + ({ arm64: os === 'darwin' ? ' (Apple silicon)' : ' (ARM)', x64: os === 'darwin' ? ' (Intel)' : '' }[chip] || ''); };

const DAY = 864e5, LOW = 5e9, FULL = 1e9, WORST = ['bad', 'look', 'wait', 'idle', 'ok'];
const go = (to, text) => h('a.btn', { href: '#/' + to }, text);
const backup = again => async b => { b.textContent = 'Backing up…'; try { await call('backup', { do: 'make' }); } finally { b.textContent = 'Back up now'; } toast('Backup made.'); await again(); };
// Others can get in if there's a link for phones, or if this page came from somewhere other than the server computer.
export const shared = (d, n) => !!n?.link || d.secure || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export const worst = tones => WORST.find(t => tones.includes(t)) || 'ok';

// parts: everything that can be all right or not. todo: what needs doing, each with its one action. page says where in the menu each belongs.
// v and n arrive a little later than the rest: undefined while they're on their way, null if they couldn't be found out.
export function check({ d, v, n }, again) {
  const fresh = settingUp({ d, v, n }), desk = S.user.desktop, parts = [], todo = [], put = (page, name, tone, says, to = page) => parts.push({ page, name, tone, says, to }), need = (page, tone, title, text, button) => todo.push({ page, tone, title, text, button });
  put('status', desk ? 'Kakueki' : 'Server', 'ok', `Running since ${near(d.started) === 'Today' ? clock(d.started) : `${lower(near(d.started))}, ${clock(d.started)}`}`, 'status/facts');
  if (d.free !== null) { const t = d.free < FULL ? 'bad' : d.free < LOW ? 'look' : 'ok'; put('status', 'Disk space', t, `${size(d.free)} free`, 'status/facts'); if (t !== 'ok') need('status', t, t === 'bad' ? 'The disk is almost full' : 'The disk is filling up', `There's ${size(d.free)} left. Kakueki needs room for answers and backups, so delete some old backups or clear other files from this computer.`, go('backups/saved', 'See backups')); }
  const open = d.signup && !d.envSignup && d.users.length > 1 && !desk, last = Math.max(0, ...d.users.map(u => u.last || 0)); put('people', 'People', open || d.erasures ? 'look' : 'ok', `${plural(d.users.length, 'account')}${d.erasures ? `, ${plural(d.erasures, 'request')}` : ''}${last && !desk ? `, last studied ${lower(near(last))}` : ''}`);
  if (open) need('people', 'look', 'New accounts are still open', 'Anyone who can open this server could join. Close them once everyone\'s in.', go('people/signup', 'Review'));
  if (d.erasures) need('people', 'look', `${plural(d.erasures, 'person is', 'people are')} waiting for your answer`, 'They asked to reset their progress or delete their account. Nothing is erased until you agree.', go('people/requests', 'See the request'));
  if (!desk) put('devices', 'Devices', n === undefined ? 'wait' : shared(d, n) ? 'ok' : 'idle', n === undefined ? 'Checking…' : shared(d, n) ? 'Other devices can connect' : 'This computer only');
  const far = !desk && d.remote?.on && awayState(d.remote); if (far?.look) need('devices', 'look', far.title, far.says, far.button(again));
  const errors = d.log.filter(l => l.level === 'error' && Date.now() - l.ts < DAY).length; put('problems', 'Problems', d.reports || errors ? 'look' : 'ok', [d.reports && `${plural(d.reports, 'report')} to read`, errors && `${plural(errors, 'error')} today`].filter(Boolean).join(', ') || 'None waiting');
  if (d.reports) need('problems', 'look', `${plural(d.reports, 'report')} to read`, desk ? 'You saved these to look at later.' : 'Someone told you about a problem or an idea.', go('problems/reports', 'Read'));
  if (errors) need('problems', 'look', `${plural(errors, 'error')} in the last day`, 'The log shows what happened. It may already be over.', go('problems/log', 'Open the log'));
  const b = d.backups[0], old = b && Date.now() - b.ts > 3 * DAY, none = !b && !d.autoBackup;
  put('backups', 'Backups', old || (none && !fresh) ? 'look' : b ? 'ok' : 'idle', b ? `Last one ${lower(near(b.ts))}` : d.autoBackup ? 'First one within the hour' : 'None yet');
  if (old) need('backups', 'look', 'The last backup is getting old', `It was made on ${when(b.ts)}.${d.autoBackup ? ' The daily backup hasn\'t worked since, and the log may say why.' : ' The daily backup is off.'}`, act('Back up now', backup(again)));
  else if (none && !fresh) need('backups', 'look', 'There\'s no backup yet', 'If something goes wrong, everyone\'s progress would be lost.', act('Back up now', backup(again)));
  const c = note.get('checked'), known = c && c.on === d.version && c.channel === d.channel ? c : null, out = known?.version;
  put('updates', 'Updates', out ? 'look' : known ? 'ok' : 'idle', out ? `${out} is out` : known ? `Up to date ${near(known.t) === 'Today' ? 'today' : 'on ' + near(known.t)}` : 'Not checked yet');
  if (out) need('updates', 'look', `Version ${out} is out`, 'Kakueki makes a backup and tries it out before switching over.', go('updates/check', 'See what\'s new'));
  const edited = d.lessons.filter(l => l.edited).length, made = d.own?.length || 0; put('lessons', 'Lessons', d.course.error ? 'bad' : 'ok', d.course.error ? 'A mistake to fix' : edited || made ? [made && `${plural(made, 'lesson')} made by you`, edited && `${plural(edited, 'file')} changed${made ? '' : ' by you'}`].filter(Boolean).join(', ') : 'The original course');
  if (d.course.error) need('lessons', 'bad', 'The course has a mistake in it', `${d.course.error} Everyone still sees the last version that worked.`, go('lessons', 'Open Lessons'));
  put('stamps', 'Stamps', d.designs ? 'ok' : 'idle', d.designs ? `${d.designs.toLocaleString('en')} made by you` : 'None made yet');
  const r = v?.recorded; put('options', 'Voice', v === undefined ? 'wait' : !v || r.busy ? 'idle' : r.ready ? (r.current || !r.available ? 'ok' : 'look') : r.error ? 'look' : 'idle', v === undefined ? 'Checking…' : !v ? 'Couldn\'t check' : r.busy ? 'Downloading' : r.ready ? (r.current || !r.available ? 'Voice is ready' : 'A newer voice is out') : v.voices ? 'Extra voices only' : 'No voice yet', 'options/recorded');
  if (r && !r.busy) { if (r.ready && !r.current && r.available) need('options', 'look', 'There\'s a newer recording of the voice', 'It has this version\'s lessons in it.', go('options/recorded', 'Get it')); else if (!r.ready && r.error) need('options', 'look', 'The voice didn\'t finish downloading', r.error, go('options/recorded', 'Try again')); else if (!r.ready && r.available && !v.voices && !fresh) need('options', 'look', 'Kakueki can\'t read aloud yet', 'The voice is one download, and then everyone can listen.', go('options/recorded', 'Get the voice')); }
  if (v?.held?.length) need('options', 'look', 'macOS is holding back the files you added', 'Get them from Settings instead, and there\'s nothing to approve.', go('options/extras', 'See how'));
  if (v?.extras?.some(x => x.fresh)) need('options', 'look', 'A download is ready to use', 'It starts working after a restart.', go(d.canRestart ? 'status/restart' : 'options/extras', d.canRestart ? 'Restart' : 'See how'));
  return { parts, todo: todo.sort((a, b) => WORST.indexOf(a.tone) - WORST.indexOf(b.tone)) };
}
export const isNew = d => note.get('setup') === 'on' || (Date.now() - d.users[0].created < 30 * DAY && note.get('setup') !== 'off');

const doneJobs = ({ d, v, n }) => ({ backup: d.backups.length > 0, voice: !!v?.recorded?.ready, ...(!S.user.desktop && { phone: n !== undefined && shared(d, n), ...(d.remote && { away: d.remote.on !== null }), family: d.users.length > 1 }) });
// While a new owner still has first jobs to do, those take the place of warnings about the same things.
const settingUp = X => isNew(X.d) && Object.entries(doneJobs(X)).some(([id, done]) => !done && !(note.get('skipped') || []).includes(id));

// A new owner's first jobs. Each ticks itself off from what the server says, and any can be skipped.
function firstJobs(X, again, redraw) {
  if (!settingUp(X)) return null;
  const { d, v } = X, ok = doneJobs(X), desk = S.user.desktop, skip = note.get('skipped') || [], COLS = ['Step', 'Why', ''], jobs = [
    ['backup', 'Make the first backup', 'A copy of every account and everyone\'s progress. After this, Kakueki makes one every day.', ok.backup, () => act('Back up now', backup(again))],
    ['voice', 'Get the voice', `Every lesson can be read aloud. It's one download${v?.recorded?.bytes ? ` of ${Math.round(v.recorded.bytes / 1e6)} MB` : ''}.`, ok.voice, () => go('options/recorded', 'Get the voice')],
    !desk && ['phone', 'Connect a phone', 'Scan a code, and study anywhere at home.', ok.phone, () => go('devices/phone', 'Connect')],
    !desk && d.remote && ['away', 'Choose where it can be used', 'At home only, or away from home too.', ok.away, () => go('devices/away', 'Choose')],
    !desk && ['family', 'Add your family', 'Everyone gets their own account, and their own progress.', ok.family, () => go('people/invite', 'Add a person')],
  ].filter(Boolean), left = jobs.filter(j => !j[3] && !skip.includes(j[0])), done = jobs.filter(j => j[3]).length;
  const hide = () => { note.set('setup', 'off'); redraw(); document.querySelector('.room').focus(); };
  return h('section.panel', { id: 'sv-setup' }, h('header.bar', h('h2', desk ? 'Set up Kakueki' : 'Set up your server'), h('p.muted', `${done} of ${jobs.length} done. Any order, and all optional.`), h('button.btn.quiet', { type: 'button', onclick: hide }, 'Hide')), table('Set-up steps', COLS, jobs.map(([id, title, text, ok, button]) => { const off = !ok && skip.includes(id), b = !ok && !off && button(); if (b && left[0][0] === id) b.classList.add('main');
    return row(COLS, [[signal(ok ? 'ok' : 'idle'), title], text, b ? h('div.acts', b, h('button.btn.quiet', { type: 'button', 'aria-label': 'Skip: ' + title, onclick: () => { note.set('skipped', [...skip, id]); if (id === 'away') { note.set('invited', true); api('admin/remote', { do: 'invited' }).catch(() => {}); } redraw(); (document.querySelector('#sv-setup td .btn') || document.querySelector('.room')).focus(); } }, 'Skip')) : h('span.muted', ok ? 'Done' : 'Skipped')]); })));
}

export async function status(d, again, page, arg, X) {
  const desk = S.user.desktop, head = h('header.head', { role: 'status' }), room = office(head), jobs = h('div.slot'), first = h('div.slot'), word = h('div.slot'), fine = h('div.slot'), COLS = ['Part', 'State', '']; let said = '';
  const draw = () => {
    const setup = firstJobs(X, again, draw), { parts, todo } = check(X, again), calm = parts.filter(p => p.tone !== 'bad' && p.tone !== 'look');
    const t = todo.length ? `${todo.length === 1 ? '1 thing needs' : todo.length + ' things need'} attention` : X.v === undefined || (X.n === undefined && !desk) ? 'Checking…' : setup ? (desk ? 'Kakueki is ready to set up' : 'Your server is ready to set up') : 'Everything is working';
    if (t !== said) fill(head, h('h1', said = t), h('p', todo.length ? (todo[0].tone === 'bad' ? 'Start at the top. Everything else is working.' : 'Nothing urgent. Everything else is working.') : setup ? desk ? 'You can already study. These steps keep your progress safe, and let you listen.' : 'Kakueki is already running. These steps make it safe and easy to reach.' : 'There\'s nothing you need to do.'));
    room.set(moodOf(todo, setup, X.v === undefined), parts); fill(jobs, setup);
    fill(first, todo.length > 0 && h('section.panel', { id: 'sv-todo' }, h('header.bar', h('h2', 'Needs attention')), h('ul.todo', todo.map((x, i) => { if (!i) x.button.classList.add('main'); return h('li', { 'data-tone': x.tone }, signal(x.tone), h('div', h('h3', x.title), h('p', x.text)), x.button); }))));
    fill(word, !desk && !setup && d.remote && d.remote.on === null && !d.remote.invited && !note.get('invited') && invitation(() => { note.set('invited', true); draw(); }));
    fill(fine, h('section.panel', h('header.bar', h('h2', todo.length ? 'Everything else' : 'All parts')), table('Parts of the server', COLS, calm.map(p => row(COLS, [[signal(p.tone), p.name], p.says, h('a.btn.quiet.go', { href: '#/' + p.to, 'aria-label': 'Open ' + p.name }, icon('arrow'))])))));
  };
  X.draw = draw; draw();
  return [room.el, h('div.cols', h('div', jobs, first, word, fine), h('div', h('section.panel.form', { id: 'sv-facts' }, h('h2', desk ? 'This app' : 'This server'), facts([!desk && ['Name', d.net.name || location.host], ['Version', d.version + (d.commit ? ` (${d.commit})` : '')], ['Running since', when(d.started)], d.free !== null && ['Free space', size(d.free)], ['Course', `${d.course.name}, version\u00a0${d.course.version}`], ['System', machine(d.system)]]), h('details', { id: 'sv-system' }, h('summary', 'Technical details'), facts([['System', d.system], d.node && ['Node', d.node]])),
    d.canRestart ? line('Restart', 'Takes a few seconds. Nobody loses their answers.', act('Restart…', () => restart(page), '', { id: 'sv-restart' })) : line('Restart', 'Stop Kakueki on the server computer, then start it again.')),
    (note.get('setup') === 'off' || (note.get('skipped') || []).length > 0) && h('p', h('button.link', { type: 'button', onclick: () => { note.set('setup', 'on'); note.set('skipped', null); draw(); document.querySelector('.room').focus(); scrollTo(0, 0); } }, 'Show the set-up steps again'))))];
}
