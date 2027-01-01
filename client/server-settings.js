// Every choice in one place, in plain words. The ones set when Kakueki starts also show their technical names.
import { h, S } from './core.js';
import { signup } from './server-people.js';
import { channelName, daily } from './server-care.js';
import { homeButton } from './server-connect.js';
import { code, docs, guide, panel } from './server-ui.js';

export async function settings(d, again, page) {
  const desk = S.user.desktop, dock = d.net.docker, row = (title, text, button) => h('div.svset', h('div', h('strong', title), h('small', text)), button), go = (to, t, what) => h('a.btn', { href: '#/server/' + to, 'aria-label': `${t}: ${what}` }, t);
  const starts = [
    ['port', 'Port', `Now ${d.net.port}`, 'The number at the end of the address. Change it only if another program already uses this one. 4649 can be read yo-ro-shi-ku.', dock ? 'KAKUEKI_PORT' : 'PORT', '4700'],
    ['host', 'Who can reach the server', dock ? '' : d.home ? 'Your home network' : '', dock ? 'The address Docker listens on.' : 'Most people should use "Let my home network in" on the Connect page instead. This does the same from the start file.', dock ? 'KAKUEKI_BIND' : 'HOST', '0.0.0.0'],
    ['secure', 'Only send sign-ins over https', d.secure ? 'On' : 'Off', 'Turn this on once you open Kakueki at an https address. Signing in over plain http then stops working.', 'SECURE_COOKIE', '1'],
    ['signups', 'Always let people create accounts', d.envSignup ? 'On' : 'Off', 'Keeps new accounts open, whatever the switch above says. Best left off.', 'ALLOW_SIGNUP', '1'],
    ['data', 'Where everything is saved', '', 'The folder that holds accounts, progress, backups and your lesson changes. Move the folder\'s contents too, or Kakueki starts empty.', 'DATA_DIR', '/path/to/folder'],
    ['content', 'A different course folder', '', 'For trying out a course you\'re writing.', 'CONTENT_DIR', '/path/to/course'],
    ['engines', 'Your own voice programs', '', 'Where to find a VOICEVOX engine and a whisper.cpp server you run yourself. VOICE_ENGINES=0 stops Kakueki starting its own.', 'TTS_URL', 'http://127.0.0.1:50021', 'STT_URL=http://127.0.0.1:8090'],
  ];
  return [h('div.svcols', h('div', panel('People', signup(d, again)), panel('Safety', daily(d, again), row('Saved backups', 'Download, restore or delete them.', go('backups', 'Open', 'Backups'))), panel('Voice', row('Speech and listening', 'What\'s been added, and what you can add.', go('voice', 'Open', 'Voice')))),
    h('div', !desk && panel('Connections', dock || d.secure ? row('Other devices', 'They connect through the address you set up.', go('connect', 'Open', 'Connect')) : [h('p', d.home ? 'Devices on your home network can open Kakueki.' : 'Kakueki isn\'t letting your home network in.'), homeButton(d, page), h('small', 'Changing this restarts Kakueki.')]), panel('Updates', row(desk ? 'New versions' : `Following ${channelName(d.channel)}`, 'Kakueki only looks when you ask it to.', go('updates', desk ? 'Open' : 'Change', 'Updates'))))),
    !desk && h('section.panel.form', h('h2', 'Set when Kakueki starts'), h('p', 'These can\'t be changed from here, because Kakueki reads them once as it starts. Most people never need them.'), h('div.svstarts', starts.map(([id, title, state, text, name, value, more]) => h('details', { id: 'sv-' + id }, h('summary', h('strong', title), h('span', state || '')), h('div.svopen', h('p', text), h('p.muted', 'Technical name: ', h('code', name)), code(`${name}=${value}${more ? '\n' + more : ''}`, `an example of ${name}`))))), guide(docs(d, 'INSTALL', '7-settings'), 'See how to set these on your system'))];
}
