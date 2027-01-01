// People: inviting them, helping them back in, removing them. And the reports they send.
import { h, fill, api, S, sheet, toast, copyText } from './core.js';
import { mike } from './mascot.js';
import { qrPicture } from './qr.js';
import { family } from './server-family.js';
import { act, ask, call, copyBtn, day, empty, face, near, panel, plural, toggle, when } from './server-ui.js';

export const signup = (d, again) => toggle('sv-signup', 'Let people create accounts', d.envSignup ? 'Always on, because this server was started with the ALLOW_SIGNUP setting.' : d.signup ? 'Anyone who can open this server can join. Turn it off once everyone\'s in.' : 'Nobody new can join until you turn this on.', d.signup, async on => { await call('settings', { signup: on }); toast(on ? 'New accounts are open.' : 'New accounts are closed.'); await again(); }, { disabled: d.envSignup });

export async function people(d, again) {
  const desk = S.user.desktop, n = desk ? {} : await api('admin/nearby').catch(() => ({})), local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), link = local ? n.link : location.origin + '/', shownLink = link && h('strong.svlink', link);
  const invite = !desk && h('section.panel.form', { id: 'sv-invite' }, h('h2', 'Invite someone'), h('ol.svsteps.svinvite',
    h('li', h('h3', 'Open new accounts'), signup(d, again)),
    h('li', h('h3', 'Send them your address'), link ? h('div.svqr.small', qrPicture(link, 'QR code for ' + link), h('div', h('p', shownLink), copyBtn(link, 'the address', shownLink), h('p.muted', local || link.startsWith('http:') ? 'It works for anyone on your home network.' : 'It works wherever this address does.'))) : [h('p', 'Other devices can\'t open this server yet.'), h('a.btn', { href: '#/server/connect' }, 'Connect a device first')]),
    h('li', h('h3', 'Close new accounts again'), h('p.muted', d.signup && !d.envSignup ? 'They\'re open now. Come back here when everyone has joined.' : 'Once everyone has joined, turn the switch off so nobody else can.'))));
  const reset = u => async () => {
    if (!await ask(`Help ${u.name} back in?`, 'Kakueki makes a code for you to give them. They use it to choose a new password on their own device.', 'Make a code', { points: [[1, 'All their progress is kept.'], [1, 'You never see their password.'], [1, 'Their old password works until they use the code.'], [0, 'Anyone who has the code can get into their account, so give it only to them.']] })) return;
    const r = await call('user', { id: u.id, do: 'reset' }); sheet('Reset code', h('div.svask', h('h2', `Reset code for ${u.name}`), h('p.svpass', { translate: 'no', id: 'sv-code' }, r.code), h('button.btn', { type: 'button', onclick: async () => toast(await copyText(r.code) ? 'Copied' : 'Couldn\'t copy it. Write it down instead.') }, 'Copy the code'), h('p', 'On the sign-in page, they choose "I forgot my password".'), h('p.muted', 'It works once, for 24 hours, and is only shown now.')));
  };
  const remove = u => async () => {
    if (!await ask(`Remove ${u.name}?`, null, `Remove ${u.name}`, { danger: true, type: u.name, points: [[0, `Their account, progress and settings are deleted${u.last ? `. They last studied on ${day(u.last)}` : ''}.`], [0, 'They\'re signed out everywhere, straight away.'], [1, 'Kakueki makes a backup first. Restoring it brings them back, but it takes everyone else back to that moment too.']] })) return;
    await call('user', { id: u.id, do: 'remove' }); toast(`${u.name} was removed.`); again();
  };
  const who = u => [face(u), h('span.svwho', h('strong', u.name, u.owner && h('span.svtag', u.name === S.user.name ? 'You, the owner' : 'Owner'), u.controls && h('span.svtag', 'Parental controls')), h('small', `Joined ${day(u.created)}`)), h('span.svlast', h('small', 'Last studied'), near(u.last))];
  return [h('div.svcols', h('section.panel.form', { id: 'sv-list' }, h('h2', plural(d.users.length, 'person', 'people')), h('ul.svpeople', d.users.map(u => h('li', u.owner ? [h('div.svperson', who(u)), h('div.svopen', family(u, again))] : h('details', { id: 'sv-u' + u.id }, h('summary.svperson', who(u)), h('div.svopen', h('div', h('p', `${u.name} can't sign in?`), act('Help them back in', reset(u))), family(u, again), h('div.svaway', h('p', 'Not using Kakueki any more?'), act(`Remove ${u.name}`, remove(u), '.svredline'))))))), d.users.length === 1 && !desk && h('p.muted', 'It\'s just you so far. Everyone you invite gets their own account and their own progress.'),
    !desk && h('small', 'You can see when people last studied, but not what they studied or how it went.')), invite || panel('New accounts', signup(d, again)))];
}

const KIND = { problem: 'Problem', lesson: 'Lesson mistake', idea: 'Idea' }; let showing = 'open';
export async function reports(d, again) {
  const { reports: all } = await api('admin/reports'), box = h('div.svreports'), desk = S.user.desktop, some = s => all.filter(r => (r.status === 'done') === (s === 'done'));
  if (!all.length) return empty(mike('happy', 120), 'No reports', desk ? 'If you spot a problem or a mistake, send one from Settings > Report an issue. It\'s kept here, and you choose whether to post it.' : 'People can send you one from Settings > Report an issue. They see exactly what\'s in it first, and only you can read it here.');
  const tabs = h('div.svfilter', { role: 'group', 'aria-label': 'Which reports to show' }), draw = () => {
    fill(tabs, [['open', 'To read'], ['done', 'Done']].map(([k, t]) => h('button.btn', { type: 'button', id: 'sv-show-' + k, 'aria-pressed': String(showing === k), onclick: () => { showing = k; draw(); document.getElementById('sv-show-' + k).focus(); } }, `${t} (${some(k).length})`)));
    fill(box, some(showing).length ? some(showing).map(r => one(r, again)) : empty(mike(showing === 'open' ? 'cheer' : 'happy', 110), showing === 'open' ? 'All read' : 'Nothing here yet', showing === 'open' ? 'There are no reports waiting for you.' : 'Reports you mark as done are kept here.'));
  }; draw(); return [tabs, box];
}
const one = (r, again) => h('section.panel.form', h('header.svreport', h('span.svtag', KIND[r.kind]), h('h2', r.name || 'Someone'), h('small', when(r.ts))), h('p.svtext', r.text), r.logs ? h('details', { id: 'sv-logs' + r.id }, h('summary', 'Technical details they chose to send'), h('pre.logbox', { tabindex: 0 }, r.logs)) : h('p.muted', 'Sent without technical details.'),
  h('div.svacts', r.status === 'open' ? act('Mark as done', async () => { await api('admin/report', { id: r.id, done: true }); toast('Marked as done.'); again(); }, '.main') : act('Open again', async () => { await api('admin/report', { id: r.id, done: false }); again(); }), act('Post to GitHub', () => toGitHub(r, again)), act('Delete', async () => { if (await ask('Delete this report?', `From ${r.name || 'someone'}, ${when(r.ts)}. You can't undo this.`, 'Delete it', { danger: true })) { await api('admin/report', { id: r.id, remove: true }); again(); } }, '.svredline.svend')));
// The owner edits the text, then posts it from GitHub's own page. The server never holds a GitHub key.
async function toGitHub(r, again) {
  const i = await api('admin/issue?id=' + r.id), title = h('input.type', { id: 'gh-t', value: i.title, maxlength: 120 }), text = h('textarea.type', { id: 'gh-b', rows: 6 }, i.text), withLogs = h('input', { type: 'checkbox', checked: !!i.logs, disabled: !i.logs, onchange: () => show() }), withServer = h('input', { type: 'checkbox', checked: false, disabled: !i.server, onchange: () => show() }), all = h('textarea.type.logbox', { id: 'gh-l', rows: 8, spellcheck: false });
  const show = () => { all.value = [i.version, withLogs.checked && `\n[App]\n${i.logs}`, withServer.checked && `\n[Server]\n${i.server}`].filter(Boolean).join('\n'); }; show();
  const whole = () => `${text.value.trim()}\n\n<details><summary>Technical details</summary>\n\n\`\`\`text\n${all.value.replaceAll('```', "'''").trim()}\n\`\`\`\n</details>\n`;
  const close = sheet('Post to GitHub', h('form.form.report', { onsubmit: async e => {
    e.preventDefault(); const full = whole(), link = b => `${i.url}?title=${encodeURIComponent(title.value)}&body=${encodeURIComponent(b)}`; let url = link(full);
    if (url.length > 7500) { url = link('Paste the report here. It was too long for the link, so Kakueki copied it for you.'); if (!await copyText(full)) return toast('This is too long to send. Shorten the technical details.'); }
    open(url, '_blank', 'noopener'); close(); if (await ask('Did you post it?', 'If you posted the issue on GitHub, you can mark this report as done.', 'Yes, mark as done')) { await api('admin/report', { id: r.id, done: true }); again(); }
  } }, h('h2', 'Post to GitHub'), h('p', h('strong', 'Anyone can read issues on GitHub. '), 'Check there\'s nothing private below. The reporter\'s name isn\'t included.'), h('label', { for: 'gh-t' }, 'Title'), title, h('label', { for: 'gh-b' }, 'Description'), text,
    h('label.switch', withLogs, h('span', h('strong', 'Include the app\'s log'), h('small', i.logs ? 'What the reporter chose to send.' : 'The reporter didn\'t send one.'))), h('label.switch', withServer, h('span', h('strong', 'Include the server\'s log'), h('small', i.server ? 'Warnings and errors from within half an hour of the report.' : 'It has no errors from around that time.'))),
    h('label', { for: 'gh-l' }, 'Technical details, exactly as they\'ll be posted'), all, h('button.btn.main.wide', 'Open GitHub'), h('small', 'GitHub opens with everything filled in. Nothing is posted until you press its button. You\'ll need a GitHub account.')));
}
