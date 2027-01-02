// Settings: the voice, where every other choice lives, and what can only be set when Kakueki starts.
import { h, api, S, toast } from './core.js';
import { donateButtons } from './donate.js';
import { awayState } from './server-away.js';
import { channelName } from './server-care.js';
import { voice } from './server-voice.js';
import { LOOKS, mini, moodOf, wear } from './server-art.js';
import { check } from './server-status.js';
import { act, call, code, docs, guide, icon, note, oops, out, panel, row, table, toggle } from './server-ui.js';

// The look goes on at once, and is kept with the owner's account, so it's the same on every device.
function looks(d, X) {
  const { parts, todo } = check(X, () => {}), tones = parts.map(p => p.tone), now = d.look || note.get('look') || 'kawaii';
  return h('section.panel.form', { id: 'sv-look' }, h('h2', 'How these pages look'), h('fieldset', h('legend.vh', 'Look'), h('div.looks', LOOKS.map(([id, name, about]) => h('label' + (id === now ? '.on' : ''), h('input', { type: 'radio', name: 'look', id: 'sv-look-' + id, value: id, checked: id === now, onchange: async e => { e.target.closest('.looks').querySelectorAll('label').forEach(l => l.classList.toggle('on', l.contains(e.target))); wear(id); note.set('look', id); d.look = id; try { await api('settings', { serverLook: id }); } catch { toast('This look is on, but it couldn\'t be saved for your other devices.'); } } }), mini(id, tones, moodOf(todo)), h('span', h('strong', name), h('small', about)))))), h('p.muted', 'Only you see this. Light or dark follows your choice in the learning app.'));
}
// Settings a server may not have yet. Each shows only if the server mentions it.
function naming(d, again) {
  if (d.name === undefined) return null; const box = h('input.type', { id: 'sv-name', maxlength: 40, value: d.name, autocomplete: 'off', 'aria-describedby': 'sv-name-help' });
  return h('form.panel.form', { onsubmit: async e => { e.preventDefault(); try { await call('settings', { name: box.value.trim() }); toast('Saved.'); await again(); } catch (x) { oops(x); } } }, h('h2', h('label', { for: 'sv-name' }, 'Server name')), h('p.muted', { id: 'sv-name-help' }, 'People see this when they connect. Leave it empty to show only the address.'), box, h('button.btn', 'Save'));
}
const keeping = (d, again) => d.original !== undefined && panel('Lessons you\'ve changed', toggle('sv-original', 'Let people keep the original lessons', 'Where you\'ve changed a lesson or switched it off, they can choose the one that came with Kakueki. Your own lessons stay for everyone.', d.original, async on => { await call('settings', { original: on }); await again(); }));

export async function settings(d, again, page, arg, X) {
  const desk = S.user.desktop, dock = d.net.docker, on = x => (x ? 'On' : 'Off'), COLS = ['Setting', 'Now', ''], START = ['Setting', 'Now', 'Technical name', ''];
  const places = [['New accounts', d.signup ? 'Open' : 'Closed', 'people/signup', 'People'], ['Daily backup', on(d.autoBackup), 'backups/daily', 'Backups'], !desk && ['Home network', dock || d.secure ? 'Set outside Kakueki' : d.home ? 'Can connect' : 'Can\'t connect', 'devices/phone', 'Devices'], !desk && d.remote && ['Away from home', d.remote.on === null ? 'Not chosen, so it\'s off' : awayState(d.remote).name, 'devices/away', 'Devices'], !desk && ['Where updates come from', channelName(d.channel), 'updates/channel', 'Updates']].filter(Boolean);
  const starts = [
    ['port', 'Port', String(d.net.port), 'The number at the end of the address. Change it only if another program already uses this one.', dock ? 'KAKUEKI_PORT' : 'PORT', '4700'],
    ['host', 'Who can reach the server', dock ? 'Set in Docker' : d.home ? 'Home network' : 'This computer', dock ? 'The address Docker listens on.' : 'Most people should use the button on the Devices page instead. This does the same from the start file.', dock ? 'KAKUEKI_BIND' : 'HOST', '0.0.0.0'],
    ['secure', 'Only send sign-ins over https', on(d.secure), 'Turn this on once you open Kakueki at an https address. Signing in over plain http then stops working.', 'SECURE_COOKIE', '1'],
    ['signups', 'Always let people create accounts', on(d.envSignup), 'Keeps new accounts open, whatever the switch on the People page says. Best left off.', 'ALLOW_SIGNUP', '1'],
    ['data', 'Where everything is saved', 'Not shown', 'The folder that holds accounts, progress, backups and your lesson changes. Move the folder\'s contents too, or Kakueki starts empty. Its place isn\'t shown here, to keep folder names private.', 'DATA_DIR', '/path/to/folder'],
    ['content', 'A different course folder', 'Not shown', 'For trying out a course you\'re writing.', 'CONTENT_DIR', '/path/to/course'],
    ['engines', 'Your own voice programs', 'Not shown', 'Where to find a VOICEVOX engine and a whisper.cpp server you run yourself. VOICE_ENGINES=0 stops Kakueki starting its own.', 'TTS_URL', 'http://127.0.0.1:50021', 'STT_URL=http://127.0.0.1:8090'],
  ];
  return h('div.cols', h('div', looks(d, X), await voice(d, page),
    !desk && h('section.panel', h('header.bar', h('h2', 'Set when Kakueki starts'), h('p.muted', 'Most people never need these. They can\'t be changed from here.')), table('Settings from when Kakueki starts', START, starts.map(([id, title, now, text, name, value, more]) => row(START, [title, now, h('code', name)], { id: 'sv-' + id, name: title, open: 'How', more: [h('p', text), code(`${name}=${value}${more ? '\n' + more : ''}`, `an example of ${name}`), guide(docs(d, 'INSTALL', '7-settings'), 'See how to set this on your system')] }))))), h('div', !desk && naming(d, again), keeping(d, again),
    h('section.panel', h('header.bar', h('h2', 'On other pages')), table('Settings on other pages', COLS, places.map(([t, v, to, where]) => row(COLS, [t, v, h('a.btn.quiet.go', { href: '#/' + to, 'aria-label': `Change ${t} on ${where}` }, where, icon('arrow'))])))),
    h('section.panel.form', h('h2', 'About Kakueki'), h('p', 'Free and open source. AI wrote most of the code and lessons, and no native speaker has checked the lessons yet.'), h('p', out('https://github.com/wittywilla/Kakueki', 'Source code'), ' · ', out('https://github.com/wittywilla/Kakueki/issues', 'Report a mistake')), donateButtons())));
}
