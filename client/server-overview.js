// The first page: is everything all right, and what should be done next?
import { h, add, fill, api, S } from './core.js';
import { plate } from './plate.js';
import { donatePanel } from './donate.js';
import { mike } from './mascot.js';
import { diorama } from './diorama.js';
import { train } from './train.js';
import { act, call, clock, face, facts, icon, lamp, near, note, panel, plural, restart, ruby, size, when } from './server-ui.js';

const HOUR = 36e5, DAY = 24 * HOUR, LOW = 5e9, FULL = 1e9;
const go = (to, text, cls = '.main') => h('a.btn' + cls, { href: '#/server/' + to }, text);
const backup = again => async b => { b.textContent = 'Backing up…'; try { await call('backup', { do: 'make' }); } finally { b.textContent = 'Back up now'; } await again(); };
// Others can get in if there's a link for phones, or if this page came from somewhere other than the server computer.
export const shared = (d, n) => !!n?.link || d.secure || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

// The lamps, and anything that needs doing, worked out from what the server says. v and n arrive a little later than the rest: undefined while they're on their way, null if they couldn't be found out.
export function check(d, v, n, again, fresh) {
  const desk = S.user.desktop, lamps = [], todo = [], put = (to, i, name, tone, says) => lamps.push({ to, icon: i, name, tone, says }), need = (tone, title, text, button) => todo.push({ tone, title, text, button });
  put('overview/facts', 'server', desk ? 'Kakueki' : 'Server', 'ok', `Running since ${near(d.started).toLowerCase() === 'today' ? clock(d.started) : near(d.started)}`);
  put('lessons', 'lessons', 'Course', d.course.error ? 'bad' : 'ok', d.course.error ? 'Has a mistake in it' : `${d.course.stops} stops open`);
  if (d.course.error) need('bad', 'The course has a mistake in it', `${d.course.error} Everyone still sees the last version that worked.`, go('lessons', 'Open Lessons'));
  const last = d.backups[0], old = last && Date.now() - last.ts > 3 * DAY;
  put('backups', 'backups', 'Backups', old || (!last && !d.autoBackup) ? 'look' : last ? 'ok' : 'idle', last ? `Last one ${near(last.ts).replace(/^(Today|Yesterday)$/, x => x.toLowerCase())}` : d.autoBackup ? 'First one within the hour' : 'None yet');
  if (old) need('look', 'The last backup is getting old', `It was made on ${when(last.ts)}.${d.autoBackup ? ' The daily backup hasn\'t worked since, and the log may say why.' : ' The daily backup is off.'}`, act('Back up now', backup(again), '.main'));
  else if (!last && !d.autoBackup && !fresh) need('look', 'There\'s no backup yet', 'If something goes wrong, everyone\'s progress would be lost.', act('Back up now', backup(again), '.main'));
  if (d.free !== null) { const t = d.free < FULL ? 'bad' : d.free < LOW ? 'look' : 'ok'; put('overview/facts', 'space', 'Space', t, `${size(d.free)} free`); if (t !== 'ok') need(t, t === 'bad' ? 'The disk is almost full' : 'The disk is filling up', `There's ${size(d.free)} left. Kakueki needs room for answers and backups, so delete some old backups or clear other files from this computer.`, go('backups/saved', 'See the backups')); }
  const r = v?.recorded; put('voice', 'voice', 'Voice', v === undefined ? 'wait' : !v || r.busy ? 'idle' : r.ready ? (r.current || !r.available ? 'ok' : 'look') : r.error ? 'look' : 'idle', v === undefined ? 'Checking…' : !v ? 'Couldn\'t check' : r.busy ? 'Downloading now' : r.ready ? (r.current || !r.available ? 'Ready to read aloud' : 'A newer one is out') : v.voices ? 'Extra voices only' : 'Not added yet');
  if (r && !r.busy) { if (r.ready && !r.current && r.available) need('look', 'There\'s a newer recording of the voice', 'It has this version\'s lessons in it.', go('voice/recorded', 'Get it')); else if (!r.ready && r.error) need('look', 'The voice didn\'t finish downloading', r.error, go('voice/recorded', 'Open Voice')); else if (!r.ready && r.available && !v.voices && !fresh && !note.get('novoice')) need('look', 'Kakueki can\'t read aloud yet', 'The voice is one download, and then everyone can listen.', go('voice/recorded', 'Get the voice')); }
  if (v?.held?.length) need('look', 'macOS is holding back the files you added', 'Get them from the Voice page instead, and there\'s nothing to approve.', go('voice/extras', 'Open Voice'));
  if (v?.extras?.some(x => x.fresh)) need('look', 'A download is ready to use', 'It starts working after a restart.', d.canRestart ? go('overview/restart', 'Restart') : go('voice/extras', 'Open Voice'));
  if (!desk) put('connect', 'connect', 'Other devices', n === undefined ? 'wait' : shared(d, n) ? 'ok' : 'idle', n === undefined ? 'Checking…' : shared(d, n) ? 'They can connect' : 'This computer only');
  const c = note.get('checked'), known = c && c.on === d.version && c.channel === d.channel ? c : null, fits = known?.version;
  put('updates', 'updates', 'Updates', fits ? 'look' : known ? 'ok' : 'idle', fits ? `${known.version} is out` : known ? `Up to date ${near(known.t) === 'Today' ? 'today' : 'on ' + near(known.t)}` : 'Not checked yet');
  if (fits) need('look', `Version ${known.version} is out`, 'Kakueki makes a backup and tries it out before switching over.', go('updates/check', 'See what\'s new'));
  const bad = d.log.filter(l => l.level === 'error' && Date.now() - l.ts < DAY).length; if (bad) { put('log', 'log', 'Log', 'look', plural(bad, 'error') + ' today'); need('look', `${plural(bad, 'error')} in the last day`, 'The log shows what happened. It may already be over.', go('log', 'Read the log')); }
  if (d.reports) need('look', `${plural(d.reports, 'report')} to read`, desk ? 'You saved these to look at later.' : 'Someone told you about a problem or an idea.', go('reports', 'Read ' + (d.reports === 1 ? 'it' : 'them')));
  if (d.signup && !d.envSignup && d.users.length > 1 && !desk) need('look', 'New accounts are still open', 'Anyone who can open this server could join. Close them once everyone\'s in.', go('people/signup', 'Go to the switch'));
  const rank = { bad: 0, look: 1 }; return { lamps, todo: todo.sort((a, b) => rank[a.tone] - rank[b.tone]) };
}

// A new owner's first jobs. Each ticks itself off from what the server says, and any can be skipped.
function firstJobs(d, v, n, again, redraw) {
  const desk = S.user.desktop, skip = note.get('skipped') || [], jobs = [
    ['backup', 'Make your first backup', 'A copy of every account and everyone\'s progress. After this, Kakueki makes one every day.', d.backups.length > 0, () => act('Back up now', backup(again), '.main')],
    ['voice', 'Give Kakueki its voice', `Hear every lesson read aloud. It's one download${v?.recorded?.bytes ? ` of ${Math.round(v.recorded.bytes / 1e6)} MB` : ''}.`, !!v?.recorded?.ready, () => go('voice/recorded', 'Get the voice')],
    !desk && ['phone', 'Open it on your phone', 'Scan a code, and study on the sofa or the train.', n !== undefined && shared(d, n), () => go('connect/phone', 'Connect a phone')],
    !desk && ['family', 'Invite your family', 'Everyone gets their own account, and their own progress.', d.users.length > 1, () => go('people/invite', 'Invite someone')],
  ].filter(Boolean), left = jobs.filter(j => !j[3] && !skip.includes(j[0])), done = jobs.filter(j => j[3]).length;
  if (note.get('setup') === 'off' || !left.length) return null;
  const hide = () => { note.set('setup', 'off'); redraw(); document.querySelector('.svboard')?.focus(); };
  return h('section.panel.svjobs', { 'aria-labelledby': 'sv-jobs' }, h('header', h('div', h('h2', { id: 'sv-jobs' }, 'Get your station ready'), h('p.muted', `${done} of ${jobs.length} done. Do them in any order, or not at all.`)), h('button.btn.quiet', { type: 'button', onclick: hide }, 'Hide this list')),
    h('ol', jobs.map(([id, title, text, ok, button]) => { const off = !ok && skip.includes(id), first = left[0][0] === id, b = !ok && !off && button(); if (b && !first) b.classList.remove('main'); return h('li', { 'data-done': ok || off ? '' : null }, h('span.svjob', { 'aria-hidden': 'true' }, ok ? icon('check') : off ? icon('dash') : String(jobs.findIndex(j => j[0] === id) + 1)), h('div', h('h3', title, h('span.vh', ok ? ': done' : off ? ': skipped' : '')), h('p', text)), b ? h('div.svacts', b, h('button.btn.quiet', { type: 'button', 'aria-label': 'Skip: ' + title, onclick: () => { note.set('skipped', [...skip, id]); redraw(); (document.querySelector('.svjobs li .btn') || board()).focus(); } }, 'Skip')) : h('span.svtag', ok ? 'Done' : 'Skipped')); })));
}

const board = () => document.querySelector('.svboard');
export async function overview(d, again, page) {
  let v, n; const desk = S.user.desktop, owner = d.users[0], fresh = () => note.get('setup') === 'on' || (Date.now() - owner.created < 30 * DAY && note.get('setup') !== 'off'), box = h('div.svview');
  // The view from the control room: the line outside, the train with everyone on it, and the board that says how things are.
  const sign = h('div.svboard', { role: 'status', tabindex: -1 }), cat = h('div.svcat'), windowed = diorama('N4', '.svwindow', 4), carriage = h('span.svtrain', { 'aria-hidden': 'true' }); carriage.innerHTML = train(Math.min(d.users.length, 6), 2); // only ever our own drawing
  add(windowed, h('i.dio-plat'), carriage, cat, sign); let mood = '', said = '';
  const next = h('div.svslot'), seenBox = h('div.svslot'), lights = h('section.svpanel', { 'aria-labelledby': 'sv-line' }), jobs = h('div.svslot');
  const draw = () => {
    const first = fresh() ? firstJobs(d, v, n, again, draw) : null, { lamps, todo } = check(d, v, n, again, !!first), bad = todo.some(t => t.tone === 'bad'), waiting = v === undefined || (n === undefined && !desk);
    const [jp, title, text, pose] = bad ? [[ruby('点検', 'てんけん')], 'Something needs you', 'Start with the first thing below.', 'surprised'] : todo.length ? [[ruby('注意', 'ちゅうい')], todo.length === 1 ? 'One thing to look at' : `${todo.length} things to look at`, 'Nothing urgent. Whenever you have a minute.', 'think'] : first ? [[ruby('準備中', 'じゅんびちゅう')], 'Welcome, stationmaster', `Kakueki is running. ${desk ? 'A couple of jobs' : 'A few small jobs'} and it's ready.`, 'wave'] : waiting ? [[ruby('確認中', 'かくにんちゅう')], 'Checking the line…', 'This only takes a moment.', 'conductor'] : [[ruby('異常', 'いじょう'), h('span', { lang: 'ja' }, 'なし')], 'All clear', 'Everything\'s running, and there\'s nothing you need to do.', 'conductor'];
    if (pose !== mood) fill(cat, mike(mood = pose, 132)); if (title !== said) { said = title; fill(sign, h('p.svjp', jp), h('h2', title), h('p', text)); } sign.dataset.tone = bad ? 'bad' : todo.length || first ? 'look' : 'ok'; box.classList.toggle('both', todo.length > 0);
    fill(lights, h('h2', { id: 'sv-line' }, 'How things are'), h('ul', lamps.map(l => h('li', { 'data-tone': l.tone }, h('a', { href: '#/server/' + l.to }, lamp(l.tone), h('span', h('strong', l.name), h('small', l.says)))))));
    fill(jobs, first);
    const seen = [...d.users].filter(u => u.last).sort((a, b) => b.last - a.last), rest = d.users.length - seen.length;
    const item = (t, i) => { if (i) t.button.classList.remove('main'); return h('li', { 'data-tone': t.tone }, lamp(t.tone), h('div', h('h3', t.title), h('p', t.text)), t.button); }, some = todo.length > 5 ? 4 : 5;
    fill(next, todo.length > 0 && h('section.panel.svtodo', { 'aria-labelledby': 'sv-todo' }, h('h2', { id: 'sv-todo' }, 'What to do next'), h('ol', todo.slice(0, some).map(item)), todo.length > some && h('details.svmore', { id: 'sv-more' }, h('summary', `${todo.length - some} more`), h('ol', todo.slice(some).map((t, i) => item(t, i + 1))))));
    fill(seenBox, h('section.panel.svseen', { 'aria-labelledby': 'sv-seen' }, h('h2', { id: 'sv-seen' }, desk && d.users.length === 1 ? 'Last studied' : 'Who\'s been studying'), seen.length ? h('ul', seen.slice(0, 6).map(u => h('li', face(u), h('strong', u.name), h('span', near(u.last))))) : h('p', 'Nobody has studied yet. The first lesson takes about five minutes.'), rest > 0 && seen.length > 0 && h('p.muted', `${plural(rest, 'person has', 'people have')}n't started yet.`), !desk && h('small', 'Only the day is shown. What people study, and how it goes, stays with them.'), !desk && d.users.length > 1 && go('people', 'See everyone', '')));
  };
  draw(); api('admin/voice').then(x => { v = x; }, () => { v = null; }).then(() => box.isConnected && draw()); if (!desk) api('admin/nearby').then(x => { n = x; }, () => { n = null; }).then(() => box.isConnected && draw());
  const edited = d.lessons.filter(l => l.edited).length;
  const restartPart = d.canRestart ? act('Restart Kakueki', () => restart(page), '', { id: 'sv-restart' }) : h('p.muted', { id: 'sv-restart' }, 'To restart, stop Kakueki on the server computer and start it again.');
  return add(box, windowed, jobs, lights, next, h('div.svgrid', seenBox, h('section.panel.form', { id: 'sv-facts' }, h('h2', desk ? 'This app' : 'This server'), facts([['Version', d.version + (d.commit ? ` (${d.commit})` : '')], ['Running since', when(d.started)], d.free !== null && ['Free space', size(d.free)], ['System', `${d.system}, Node ${d.node}`]]), restartPart),
    panel('The course', facts([['Course', `${d.course.name}, version ${d.course.version}`], ['Inside', `${d.course.items.toLocaleString('en')} words, kanji and grammar points, ${d.course.stops} stops and ${d.course.stories} stories`], ['Changed by you', edited ? plural(edited, 'file') : 'Nothing yet']]), go('lessons', 'Open Lessons', '')), donatePanel()),
    note.get('setup') === 'off' || (note.get('skipped') || []).length ? h('p.svguide', h('button.linkish', { type: 'button', onclick: () => { note.set('setup', 'on'); note.set('skipped', null); draw(); (document.querySelector('.svjobs li .btn') || board()).focus(); scrollTo(0, 0); } }, 'Show the set-up list again')) : null, plate());
}
