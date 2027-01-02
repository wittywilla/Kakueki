// Using a server away from home: each person's own choice, asked once, while they connect. Nothing is chosen for them, and leaving without choosing means home only.
// Hidden until both the server and the app say they can do it. Neither does yet. The words come from the remote access design.
import { h, api } from './core.js';
const bridge = (what, more = {}) => { const ios = globalThis.webkit?.messageHandlers?.kakuekiJoin; return ios ? ios.postMessage({ what, ...more }) : globalThis.KakuekiJoin?.ask ? globalThis.KakuekiJoin.ask({ what, ...more }) : null; }, lite = () => / KakuekiClient\//.test(navigator.userAgent);
// found: what GET /api/join said. Gives { id, name } for this device if there's something to ask about, or null.
export async function canAway(found, app = bridge) {
  if (found?.remote !== 1) return null; const me = await Promise.resolve().then(() => app('remote')).catch(() => null); return me?.id ? { id: me.id, name: me.name || '' } : null;
}
// The screen, in the order join.js's show() takes it after "where Back goes": Mike's mood, heading, first line, and the rest. pick(true) is home and away.
export function awayChoice({ server, pick, parent = false, already = false }) {
  const verb = already ? 'Use it' : 'Connect', choice = (yes, label) => h('button.btn.wide', { type: 'button', onclick: () => pick(yes) }, `${verb} ${label}`);
  return ['think', 'Do you want to use this server away from home?', `When you're out, Kakueki can connect to ${server} over the internet.`, h('div.panel.form.away', h('ul', h('li', 'What you send is encrypted.'), h('li', 'The server will see your internet address.'), h('li', lite() ? 'It doesn\'t work on every network. If it can\'t connect, you can use what\'s saved on this device until you\'re home.' : 'It doesn\'t work on every network. If it can\'t connect, keep studying. Your progress syncs when you\'re home.')),
    parent && h('p', h('strong', 'Parental controls are on, so a parent should choose this.')), choice(true, 'at home and away'), choice(false, 'at home only'), h('small', 'You can change this later in Settings.'))];
}
// Only once connecting has worked. It never throws, because the connection at home is fine either way.
export async function addAway(me, ask = api, app = bridge) {
  try { const { server } = await ask('join/device', { id: me.id, name: me.name }); if (!server?.id) return 'failed'; await app('remote', { server }); return 'added'; } catch (e) { return e.status === 403 ? 'elsewhere' : 'failed'; }
}
export const awaySays = { added: 'You can use it away from home too, if the network allows it.', failed: 'It works at home. We couldn\'t set it up for away. You can try again in Settings.', elsewhere: 'To use it away from home, open Settings once while you\'re on your home network.' };
// Kakueki Lite is already on its server when setup opens, so there it's a step of its own. found is null everywhere else, and on any server or app that can't do this.
let ready = null;
export const awayStep = () => ready;
export async function startAway() {
  ready = null; if (!lite() || !(globalThis.webkit?.messageHandlers?.kakuekiJoin || globalThis.KakuekiJoin?.ask)) return;
  const found = await api('join').catch(() => null), me = await canAway(found); if (me) ready = { me, server: found.name || location.host };
}
