// Settings: the voice, where every other choice lives, and what can only be set when Kakueki starts.
import { h, S } from './core.js';
import { donateButtons } from './donate.js';
import { channelName } from './server-care.js';
import { voice } from './server-voice.js';
import { code, docs, guide, icon, out, row, table } from './server-ui.js';

export async function settings(d, again, page) {
  const desk = S.user.desktop, dock = d.net.docker, on = x => (x ? 'On' : 'Off'), COLS = ['Setting', 'Now', ''], START = ['Setting', 'Now', 'Technical name', ''];
  const places = [['New accounts', d.signup ? 'Open' : 'Closed', 'people/signup', 'People'], ['Daily backup', on(d.autoBackup), 'backups/daily', 'Backups'], !desk && ['Home network', dock || d.secure ? 'Set outside Kakueki' : d.home ? 'Can connect' : 'Can\'t connect', 'devices/phone', 'Devices'], !desk && ['Where updates come from', channelName(d.channel), 'updates/channel', 'Updates']].filter(Boolean);
  const starts = [
    ['port', 'Port', String(d.net.port), 'The number at the end of the address. Change it only if another program already uses this one.', dock ? 'KAKUEKI_PORT' : 'PORT', '4700'],
    ['host', 'Who can reach the server', dock ? 'Set in Docker' : d.home ? 'Home network' : 'This computer', dock ? 'The address Docker listens on.' : 'Most people should use the button on the Devices page instead. This does the same from the start file.', dock ? 'KAKUEKI_BIND' : 'HOST', '0.0.0.0'],
    ['secure', 'Only send sign-ins over https', on(d.secure), 'Turn this on once you open Kakueki at an https address. Signing in over plain http then stops working.', 'SECURE_COOKIE', '1'],
    ['signups', 'Always let people create accounts', on(d.envSignup), 'Keeps new accounts open, whatever the switch on the People page says. Best left off.', 'ALLOW_SIGNUP', '1'],
    ['data', 'Where everything is saved', 'Not shown', 'The folder that holds accounts, progress, backups and your lesson changes. Move the folder\'s contents too, or Kakueki starts empty. Its place isn\'t shown here, to keep folder names private.', 'DATA_DIR', '/path/to/folder'],
    ['content', 'A different course folder', 'Not shown', 'For trying out a course you\'re writing.', 'CONTENT_DIR', '/path/to/course'],
    ['engines', 'Your own voice programs', 'Not shown', 'Where to find a VOICEVOX engine and a whisper.cpp server you run yourself. VOICE_ENGINES=0 stops Kakueki starting its own.', 'TTS_URL', 'http://127.0.0.1:50021', 'STT_URL=http://127.0.0.1:8090'],
  ];
  return h('div.cols', h('div', await voice(d, page),
    !desk && h('section.panel', h('header.bar', h('h2', 'Set when Kakueki starts'), h('p.muted', 'Most people never need these. They can\'t be changed from here.')), table('Settings from when Kakueki starts', START, starts.map(([id, title, now, text, name, value, more]) => row(START, [title, now, h('code', name)], { id: 'sv-' + id, name: title, open: 'How', more: [h('p', text), code(`${name}=${value}${more ? '\n' + more : ''}`, `an example of ${name}`), guide(docs(d, 'INSTALL', '7-settings'), 'See how to set this on your system')] }))))), h('div',
    h('section.panel', h('header.bar', h('h2', 'On other pages')), table('Settings on other pages', COLS, places.map(([t, v, to, where]) => row(COLS, [t, v, h('a.btn.quiet.go', { href: '#/' + to, 'aria-label': `Change ${t} on ${where}` }, where, icon('arrow'))])))),
    h('section.panel.form', h('h2', 'About Kakueki'), h('p', 'Free and open source. AI wrote most of the code and lessons, and no native speaker has checked the lessons yet.'), h('p', out('https://github.com/wittywilla/Kakueki', 'Source code'), ' · ', out('https://github.com/wittywilla/Kakueki/issues', 'Report a mistake')), donateButtons())));
}
