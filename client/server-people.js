// Who has an account: adding someone, helping them back in, and removing them.
import { h, S, sheet, toast, copyText } from './core.js';
import { qrPicture } from './qr.js';
import { face } from './server-art.js';
import { act, ask, call, copyBtn, day, line, near, plural, row, table, toggle } from './server-ui.js';
import { family } from './server-family.js';
import { bringWhen } from './server-care.js';
import { here, nearby } from './server-devices.js';
import { choices, requests } from './server-erase.js';

const signup = (d, again) => toggle('sv-signup', 'Let people create accounts', d.envSignup ? 'Always on, because this server was started with the ALLOW_SIGNUP setting.' : d.signup ? 'Anyone who can open this server can join. Turn it off once everyone\'s in.' : 'Nobody new can join until you turn this on.', d.signup, async on => { await call('settings', { signup: on }); toast(on ? 'New accounts are open.' : 'New accounts are closed.'); await again(); }, { disabled: d.envSignup });

export async function people(d, again, page, arg, X) {
  const desk = S.user.desktop, n = desk ? {} : await nearby(X), link = here() ? n.link : location.origin + '/', shown = link && h('strong.addr', link), COLS = ['Name', 'Last studied', 'Joined', ''];
  const add = h('section.panel.form', { id: 'sv-invite' }, h('h2', desk ? 'New accounts' : 'Add a person'), desk ? signup(d, again) : h('ol.steps',
    h('li', h('h3', 'Open new accounts'), signup(d, again)),
    h('li', h('h3', 'Send them this address'), link ? h('div.qrbox', qrPicture(link, 'QR code for ' + link), h('div', h('p', shown), copyBtn(link, 'the address', shown), h('p.muted', here() || link.startsWith('http:') ? 'It works for anyone on your home network.' : 'It works wherever this address does.'))) : [h('p', 'Other devices can\'t open this server yet.'), h('a.btn', { href: '#/devices/phone' }, 'Connect a device first')]),
    h('li', h('h3', 'Close new accounts again'), h('p.muted', d.signup && !d.envSignup ? 'They\'re open now. Come back here when everyone has joined.' : 'Once everyone has joined, turn the switch off so nobody else can.'))));
  const reset = u => async () => {
    if (!await ask(`Help ${u.name} back in?`, 'Kakueki makes a code for you to give them. They use it to choose a new password on their own device.', 'Make a code', { points: [[1, 'All their progress is kept.'], [1, 'You never see their password.'], [1, 'Their old password works until they use the code.'], [0, 'Anyone who has the code can get into their account, so give it only to them.']] })) return;
    const r = await call('user', { id: u.id, do: 'reset' }); sheet('Reset code', h('div.ask', h('h2', `Reset code for ${u.name}`), h('p.pass', { translate: 'no', id: 'sv-code' }, r.code), h('button.btn', { type: 'button', onclick: async () => toast(await copyText(r.code) ? 'Copied' : 'Couldn\'t copy it. Write it down instead.') }, 'Copy the code'), h('p', 'On the sign-in page, they choose "I forgot my password".'), h('p.muted', 'It works once, for 24 hours, and is only shown now.')));
  };
  const remove = u => async () => {
    if (!await ask(`Remove ${u.name}?`, null, `Remove ${u.name}`, { danger: true, type: u.name, points: [[0, `Their account, progress and settings are deleted${u.last ? `. They last studied on ${day(u.last)}` : ''}.`], [0, 'They\'re signed out everywhere, straight away.'], [1, 'Kakueki makes a backup first. If you change your mind, you can bring them back from it, and nobody else is affected.']] })) return;
    await call('user', { id: u.id, do: 'remove' }); toast(`${u.name} was removed.`); await again();
  };
  return h('div.cols', h('div', await requests(d, again), h('section.panel', { id: 'sv-list' }, h('header.bar', h('h2', plural(d.users.length, 'account')), d.users.length === 1 && h('p.muted', 'It\'s just you so far.')), table('Accounts', COLS, d.users.map(u => row(COLS, [h('div.who', face(u), h('span', u.name, u.owner && h('span.tag', u.name === S.user.name ? 'You, the owner' : 'Owner'), u.controls && h('span.tag', 'Parental controls'))), near(u.last), day(u.created)], { id: 'sv-u' + u.id, name: u.name, more: u.owner ? family(u, again) : [...family(u, again), d.backups.length > 0 && line('Lost some progress?', 'Puts only theirs back, from a backup.', act('Put it back…', bringWhen(u, d, again))), line(`${u.name} can't sign in`, 'Makes a code they can use to choose a new password.', act('Help them back in', reset(u))), line('Not using Kakueki any more', 'Deletes their account and progress.', act('Remove…', remove(u), '.warn', { 'aria-label': `Remove ${u.name}` }))] }))), !desk && h('p.note', 'You can see when people last studied, but not what they studied or how it went.'), d.backups.length > 0 && h('p.note', h('a', { href: '#/backups/saved' }, 'Bring back someone who was removed')))), h('div', add, choices(d)));
}
