// Using the connected server away from home, after the choice was made: the switch in Settings, the row for parents, and what's left to do once the server can be reached.
// The choice itself is in client/away.js. link.away is true, false, 'soon' (chosen, but not at home yet), 'leaving' (turned off, but the server hasn't heard), or missing: never asked.
import { h, fill, api, sheet, toast } from './core.js';
import { app, ask, linked, look, status } from './sync.js';
import { askFirst, controls } from './parental.js';
import { addAway, awayChoice, awaySays, canAway } from './away.js';

// The app keeps the address too, so nothing meant for another server can ever go to this one.
export const appFor = url => (what, more = {}) => app(what, more.server ? { server: { ...more.server, url } } : more);
// This device, and how its connection is. Null in an app that can't do this.
const device = () => Promise.resolve().then(() => app('remote')).then(d => (d?.id ? d : null), () => null), put = away => api('sync/link', { link: { away } }).then(look), quietly = (path, body) => ask(path, body, true);
export const chosen = async (me, run, url) => { const how = await addAway(me, run, appFor(url)); await put(how === 'added' ? true : how === 'elsewhere' ? 'soon' : false); return how; };

// Takes this device off the server's list. Four seconds at most, because leaving has to work without a connection too. False if the server hasn't heard.
const tell = me => Promise.race([quietly('join/device', { id: me.id, leave: true }).then(() => true, e => !e.lost), new Promise(r => { setTimeout(r, 4000, false); })]);
export async function leaveAway() { const me = await device(); if (!me) return true; const heard = linked()?.away ? await tell(me) : true; await Promise.resolve(app('remote', { server: null })).catch(() => {}); return heard; }
async function turn(on) {
  if (!await askFirst('server')) return; const me = await device(), l = linked(); if (!me || !l) return;
  if (on) { const how = await chosen(me, ask, l.url); if (how !== 'added') toast(how === 'failed' ? 'That didn\'t work. Try again in a moment.' : awaySays[how]); } else await put(await leaveAway() ? false : 'leaving');
}

const LOST = 'We can\'t reach your server right now. It may be off, or this network may not allow it. Your answers are saved on this device.';
// found: what GET /api/join said, or null if the server can't be reached. Gives [whether there's a switch, whether it's on, the line under it], or null to show nothing.
export function awayWords(away, me, found) {
  if (!me || (!found && !away)) return null; const on = away === true || away === 'soon'; if (found && found.remote !== 1) return on ? [false, true, 'The server\'s owner has turned this off. It still works at home.'] : null;
  if (!on) return [true, false, 'It only connects at home.']; if (away === 'soon') return [true, true, 'Almost there. Open Kakueki once on your home network to finish.'];
  if (me.state === 'removed' || (found?.devices && !found.devices.includes(me.id))) return [true, true, 'This device was removed from the server. Ask its owner, then connect again at home.'];
  return [true, true, me.state === 'away' ? 'Connected from away.' : me.state === 'home' || found ? 'Connected at home.' : LOST + (me.ever ? '' : ' Ask the server\'s owner if connecting from away is set up.')];
}
// asked: a promise of what GET /api/join says, if the page has it already.
export function awaySwitch(asked = quietly('join')) {
  let found = null, busy = false, seen = false, at = Date.now(), asking = false; const box = h('input', { type: 'checkbox', onchange: async () => { busy = true; box.disabled = true; try { await turn(box.checked); found = await quietly('join').catch(() => null); } catch (e) { toast(e.message); } finally { busy = false; box.disabled = false; draw(); } } });
  const line = h('small', { role: 'status' }), plain = h('p', { role: 'status' }), sw = h('label.switch', box, h('span', h('strong', 'Use this server away from home'), line)), el = h('div.form', { 'data-lock': 'server', hidden: true }, sw, plain);
  const say = (at, t) => { if (at.textContent !== t) at.textContent = t; };
  // An old answer says nothing about now, so while there's no connection the server is asked again. One that can't be reached at all gives null.
  async function renew() { if (asking || Date.now() - at < 10000) return; asking = true; try { found = await quietly('join'); } catch (e) { if (e.lost) found = null; } finally { asking = false; at = Date.now(); } if (!busy) draw(); }
  async function draw() { const me = await device(), w = awayWords(linked()?.away, me, found); if (me && linked()?.away === true && !['home', 'away', 'removed'].includes(me.state)) renew(); if (busy) return; el.hidden = !w; if (!w) return; sw.hidden = !w[0]; plain.hidden = w[0]; box.checked = w[1]; say(w[0] ? line : plain, w[2]); }
  const tick = setInterval(() => { if (el.isConnected) seen = true; else if (seen) return clearInterval(tick); if (seen && !document.hidden) draw(); }, 5000);
  Promise.resolve(asked).then(j => { found = j; }, () => {}).then(draw); return el;
}

// People who were connected before the owner turned this on are asked once. Closing it means home only. A child isn't asked: it's in the parents' page.
let asked = false, last = 0, going = false; const QUIET = /^#?\/?$|^#\/(progress|settings)/;
async function question(me, l) {
  const found = await quietly('join').catch(() => null); if (!found) return; asked = true; if (found.remote !== 1 || !await canAway(found, app)) return; const free = () => !controls() && linked()?.away === undefined && QUIET.test(location.hash) && !document.querySelector('dialog[open]'); if (!free()) { asked = false; return; }
  await put(false); const pick = async yes => { close(); if (!yes) return; try { const how = await chosen(me, ask, l.url); toast(awaySays[how]); } catch (e) { toast(e.message); } }, [, title, lead, panel] = awayChoice({ server: l.name || new URL(l.url).host, pick, already: true }), close = sheet(title, h('h2', title), h('p', lead), panel);
}
addEventListener('kk-sync', async () => {
  const s = status(), l = s.link; if (going || s.busy || Date.now() - last < 15000) return; if (l && (s.problem || !l.last || (l.away === undefined ? asked : typeof l.away === 'boolean'))) return;
  going = true; last = Date.now(); try {
    const me = await device(); if (!me) { asked = true; return; }
    if (!l) { if (me.server && !linked()) await app('remote', { server: null }); } // disconnected in some other way, such as erasing everything
    else if (l.away === 'soon') { if (await addAway(me, quietly, appFor(l.url)) === 'added') await put(true); } else if (l.away === 'leaving') { if (await tell(me)) await put(false); } else if (l.away === undefined) await question(me, l);
  } catch {} finally { going = false; }
});
