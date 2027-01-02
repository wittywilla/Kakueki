// Using the server away from home: the owner's choice, help with the router, and a test with a phone.
// Nothing here shows until the server sends `remote`, and it's off until the owner has chosen. These pages only say what has been seen, never that it works.
import { h, fill, api, sheet, toast } from './core.js';
import { pic } from './server-art.js';
import { act, ask, call, clock, copyBtn, icon, lower, near } from './server-ui.js';

const go = (to, text, cls = '') => h('a.btn' + cls, { href: '#/' + to }, text), to = at => { location.hash = '#/' + at; }, points = list => h('ul.points', list.map(t => h('li.mind', icon('alert'), h('span', t))));
const SHARED = 'Your router\'s address isn\'t on the internet, so devices can\'t reach this computer from away. Your internet provider may share one address between several homes, or there may be a second router. Ask them for a public address, or use Tailscale.';

// What's wrong with a home's address on the internet, or null if nothing is.
export function addressTrouble(text) {
  const s = text.trim().toLowerCase().replace(/^\[(.*)\]$/, '$1'), four = s.split('.').map(Number), v4 = /^\d+(\.\d+){3}$/.test(s) && four.every(n => n < 256), v6 = /^[0-9a-f:.]+$/.test(s) && s.split(':').length > 2;
  const name = s.length < 254 && s.includes('.') && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/.test(s);
  if (s === 'localhost' || /\.(local|lan|home|internal|localhost|home\.arpa)$/.test(s) || (v4 && (four[0] === 10 || four[0] === 127 || four[0] === 0 || (four[0] === 192 && four[1] === 168) || (four[0] === 172 && four[1] > 15 && four[1] < 32) || (four[0] === 169 && four[1] === 254))) || (v6 && /^(::1?$|f[cd]|fe[89ab])/.test(s))) return 'That address only works inside your home. Use the one your router shows for the internet.';
  return v4 || v6 || name ? null : 'Enter a name or an address, without https:// or a slash.';
}

// How it's going, in words. look: the owner should do something about it.
export function awayState(r) {
  if (!r.on) return { name: 'Home only', says: r.on === null ? 'You haven\'t chosen yet, so it\'s off.' : 'Devices can\'t connect from away.' };
  const name = 'Home and away', look = (title, says, button) => ({ name, look: true, title, says, button });
  if (r.busy) return look('Devices can\'t connect from away', `Another program is using port ${r.port}, so devices can't connect from away.`, again => act('Try again', async () => { await call('remote', { on: true }); await again(); }));
  if (r.opening === 'shared') return look('Devices can\'t connect from away', 'Your internet provider may share your address with other homes, so this can\'t work right now.', () => go('devices/tailscale', 'See Tailscale'));
  if (!r.out) return look('Devices can\'t find your home', 'Add your home\'s address, or devices can\'t find it.', () => go('devices/away/router', 'Add it'));
  if (r.moved) return look('Your home\'s address has changed', 'Your home\'s address has changed. Devices find it again the next time they\'re at home.', () => go('devices/away/router', 'Check the address'));
  return r.last ? { name, says: `Last used from away: ${lower(near(r.last.ts))}.` } : { name, says: 'Nobody has connected from away yet.', button: () => go('devices/away/test', 'Test it') };
}
export const awayPanel = (r, again) => { const s = awayState(r); return h('section.panel.form', { id: 'sv-remote' }, h('h2', 'Away from home'), h('div', h('strong', s.name), h('p', s.says)), h('div.acts', s.button?.(again), go('devices/away', r.on === null ? 'Choose' : 'Change'))); };

// A quiet word for servers that were here before this was. It's shown once for the server, and answering it never needs the password.
export const invitation = done => { const answer = () => { done(); api('admin/remote', { do: 'invited' }).catch(() => {}); };
  return h('section.panel.form', { id: 'sv-invited' }, h('h2', 'You can now use this server away from home'), h('p', 'It\'s off. See what it needs, and decide if you want it.'), h('div.acts', h('a.btn', { href: '#/devices/away', onclick: answer }, 'See how'), h('button.btn', { type: 'button', onclick: () => { answer(); document.querySelector('.room').focus(); } }, 'No thanks'))); };

const screen = (title, ...kids) => h('section.panel.form.step', h('h2', { id: 'sv-away', tabindex: -1, 'data-first': '' }, title), ...kids);

// ---- The choice. Two equal buttons, and nothing chosen in advance. Leaving changes nothing.
function choice(d, after) {
  const r = d.remote, yes = async () => { if (!r.on) await call('remote', { on: true }); to('devices/away/router'); };
  const no = async () => {
    const ours = r.opening === 'open'; if (!r.on) { await call('remote', { on: false }); toast('Home only. You can change this at any time in Devices.'); return to(after); }
    if (!await ask('Stop letting devices connect from away?', null, 'Stop', { points: [[0, 'Anyone who\'s away now loses the connection. Their answers stay on their device.'], [1, 'Devices can still connect at home.'], ...(ours ? [] : [[0, 'If you changed your router yourself, remove the rule there too.']])] })) return;
    const now = await call('remote', { on: false }); if (ours && now.opening === 'silent') { sheet('Check your router', h('div.ask', h('h2', 'Check your router'), h('p', 'It\'s off in Kakueki. Your router didn\'t answer, so remove the rule there yourself.'))); document.querySelector('#sheet-root dialog').addEventListener('close', () => to('devices')); return; } to('devices'); toast('Home only. Devices can\'t connect from away.');
  };
  return screen('Where do you want to use this server?', h('p', 'At home, it works for everyone you let in. You can also let their devices connect when they\'re out.'), r.on !== null && h('p', 'Right now: ', h('strong', awayState(r).name)),
    h('h3', 'Before you choose "Home and away"'), points(['You\'ll need to change one setting on your router.', 'It doesn\'t work with every internet provider.', 'Anyone on the internet can reach the door it opens. Only devices you\'ve approved at home get in.', 'This computer has to be on and awake.']),
    h('details', h('summary', 'More about this'), h('dl.more-about', [
      ['Your internet provider', 'Some share one address between many homes. Then no setting on your router helps, and a private network such as Tailscale is the way to go.'],
      ['Your home\'s address can change', 'Devices learn the new one the next time they\'re at home. A name that follows your address (dynamic DNS) avoids the wait.'],
      ['Strangers', 'They can find out that something is there, and try to overload your internet connection. They can\'t see anyone\'s progress or sign in. Keep Kakueki up to date.'],
      ['Privacy', 'What\'s sent is encrypted. Your internet provider can see that a device is connecting to your home, but not what it sends. Nothing goes to the Kakueki project.'],
      ['People choose too', 'Turning this on doesn\'t connect anyone. Each person is asked on their own device.'],
      ['Already using Tailscale or your own web address?', 'Then you don\'t need this.'],
    ].map(([t, x]) => h('div', h('dt', t), h('dd', x))))),
    h('div.equal', act([pic('updates'), 'Home and away'], yes, '', { id: 'sv-away-yes' }), act([pic('status'), 'Home only'], no, '', { id: 'sv-away-no' })), h('p.muted', 'You can change this at any time in Devices.'));
}

// ---- The router. Kakueki only touches it if it's asked to.
function router(d) {
  let r = d.remote, mine = !r.canOpen, asking = 0; const say = h('p', { role: 'status', tabindex: -1 }), top = h('div.slot'), how = h('div.slot'), err = h('p.err', { role: 'alert', id: 'sv-out-err' }), box = h('input.type', { id: 'sv-out', value: r.out || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, inputmode: 'url', 'aria-describedby': 'sv-out-help sv-out-err', oninput: () => { err.textContent = ''; box.removeAttribute('aria-invalid'); } });
  const keep = async () => { const wrong = box.value.trim() ? addressTrouble(box.value) : 'Add your home\'s address, or devices can\'t find it.'; if (wrong) { err.textContent = wrong; box.setAttribute('aria-invalid', 'true'); box.focus(); return false; } const out = box.value.trim(); if (out !== r.out) r = await call('remote', { out }); return true; };
  const value = (v, what) => { const s = h('strong.addr', v); return [s, ' ', copyBtn(String(v), what, s)]; };
  const SAYS = { asking: 'Asking your router…', open: 'Your router says it\'s open. Now test it from outside.', refused: 'Your router said no. You can still do it yourself.', silent: 'Your router didn\'t answer. Many have this turned off. You can still do it yourself.', shared: SHARED };
  const open = async () => {
    r = await call('remote', { do: 'open' }); asking = Date.now(); draw(); say.focus({ preventScroll: true });
    while (r.opening === 'asking' && say.isConnected) { await new Promise(x => setTimeout(x, 1000)); if (Date.now() - asking > 15000) r = { ...r, opening: 'silent' }; else r = (await api('admin').catch(() => null))?.remote || r; } asking = 0;
    if (r.out && !box.value) box.value = r.out; draw();
  };
  const steps = () => h('div.stack', { id: 'sv-router' }, h('ol.steps',
    h('li', h('p', 'Open your router\'s settings. The address is often on a label on the router.')), h('li', h('p', 'Look for "Port forwarding". It may be under "Advanced", "NAT" or "Firewall".')),
    h('li', h('p', 'Add a rule with these:'), h('dl.rule', h('div', h('dt', 'Protocol'), h('dd', h('strong', 'UDP'))), h('div', h('dt', 'Port, outside and inside'), h('dd', value(r.port, 'the port'))), h('div', h('dt', 'Send it to'), h('dd', r.computer && h('span', r.computer), r.address ? value(r.address, 'the address') : h('span', 'This computer\'s address at home'))))),
    h('li', h('p', 'Save it. If the router can, have it always give this computer the same address.'))), h('p', `Is a firewall running on this computer? Let UDP port ${r.port} through there too.`), d.net.docker && h('p', `Kakueki runs in Docker, so publish UDP port ${r.port} there as well.`));
  const draw = () => {
    const o = r.opening, shared = o === 'shared', busy = o === 'asking'; say.textContent = (busy && !asking ? '' : SAYS[o]) || ''; if (o === 'refused' || o === 'silent') mine = true;
    fill(top, r.canOpen && !busy && o !== 'open' && !shared && h('div.equal', act(o ? 'Ask the router again' : 'Try to open it for me', open, '', { id: 'sv-open' }), !mine && h('button.btn', { type: 'button', onclick: () => { mine = true; draw(); how.querySelector('li').tabIndex = -1; how.querySelector('li').focus(); } }, 'I\'ll do it myself')),
      shared && h('div.acts', go('devices/tailscale', 'See Tailscale'), r.canOpen && act('Ask the router again', open, '', { id: 'sv-open' }), act('Use it at home only', async () => { await call('remote', { on: false }); toast('Home only. You can change this at any time in Devices.'); to('devices'); })));
    fill(how, !shared && !busy && (mine || o === 'open') && [o !== 'open' && steps(),
      h('form.stack', { onsubmit: async e => { e.preventDefault(); const b = e.target.querySelector('button.btn:not([aria-label])'); b.disabled = true; try { if (await keep()) toast('Saved.'); } catch (x) { err.textContent = x.status === 423 ? '' : x.message; } finally { b.disabled = false; } } }, h('label', { for: 'sv-out' }, 'Your home\'s address'), box, err, h('p.muted', { id: 'sv-out-help' }, 'Such as home.example.com or 203.0.113.7. If you have a name that follows your address, use that. Your router\'s settings show the address, often under "Internet" or "WAN".'), h('div.acts', h('button.btn', 'Save'))),
      h('div.acts', act('Continue', async () => { if (await keep()) to('devices/away/test'); }, '.main', { id: 'sv-on' }), go('devices', 'Finish later', '.quiet'))]);
  };
  draw(); return screen('Let devices in through your router', h('p', 'Your router keeps the internet out. Make one opening for Kakueki.'), r.busy && h('p.err', awayState(r).says), say, top, how);
}

// ---- The test. Only another device, out on the internet, can show that it works.
function test(d) {
  const first = d.remote.last?.ts || 0, began = Date.now(), say = h('p', h('strong')), line = h('div.seen', { role: 'status' }, say), end = h('div.acts', go('devices', 'I\'ll test it later')); let r = d.remote;
  const draw = () => {
    const through = r.last && r.last.ts !== first, text = through ? `${r.last.name} connected from away at ${clock(r.last.ts)}. You're all set.` : !r.ready ? 'No device is set up for this yet. Start with step 1.' : Date.now() - began > 120000 ? 'Nothing yet. Check that the phone isn\'t on Wi-Fi, that the port and the address are right, and that the rule is for UDP. Some providers and mobile networks don\'t allow it.' : 'Waiting for a device to connect from away…';
    if (say.textContent !== text) { say.firstChild.textContent = text; line.dataset.tone = through ? 'ok' : 'wait'; if (through) fill(end, go('devices', 'Done', '.main')); } return through;
  };
  const look = async () => { if (!line.isConnected) return; if (!document.hidden) { r = (await api('admin').catch(() => null))?.remote || r; if (draw()) return; } setTimeout(look, 5000); };
  draw(); setTimeout(look, 5000);
  return screen('Test it from outside', h('p', 'This computer can\'t check it from the inside, so use a phone.'), h('ol.steps', h('li', h('p', 'At home, open Kakueki on the phone and connect it to this server. Choose ', h('strong', 'Connect at home and away'), '.')), h('li', h('p', 'Turn off Wi-Fi on the phone, so it uses mobile data.')), h('li', h('p', 'Close Kakueki and open it again.'))), line, end);
}

// part: what comes after #/devices/ in the address. after: where "Home only" leads.
export const awayPage = (d, part, after) => [h('p', h('a.backto', { href: '#/devices' }, icon('back'), 'Devices')), part === 'away/router' && d.remote.on ? router(d) : part === 'away/test' && d.remote.on ? test(d) : choice(d, after)];
